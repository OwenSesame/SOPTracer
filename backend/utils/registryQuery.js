const text = value => typeof value === 'string' ? value.trim().slice(0, 200) : '';

function literalRegex(value, exact = false) {
  const literal = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(exact ? '^\\s*' + literal + '\\s*$' : literal, 'i');
}

function programFilters(query) {
  const program = text(query.program);
  const year = text(query.year);
  const semester = text(query.semester);
  const fields = {};
  if (program && program !== 'All Programs') fields.programTaken = literalRegex(program, true);
  if (year && year !== 'All Years') fields.yearGraduated = year;
  if (semester && semester !== 'All Semesters') fields.semester = semester;
  return fields;
}

function registryPrimaryProgram(alumni, fields) {
  const programs = alumni.programs || [];
  const matching = programs.find(program => Object.entries(fields).every(([key, value]) =>
    value instanceof RegExp ? value.test(program[key] || '') : program[key] === value
  ));
  if (matching) return matching;
  if (fields.yearGraduated === alumni.yearGraduated && fields.yearGraduated) {
    return { programTaken: alumni.programTaken, yearGraduated: alumni.yearGraduated, semester: alumni.semester };
  }
  return programs[0] || {};
}

function registryQuery(query) {
  const alumni = { approvalStatus: 'approved' };
  const detail = {};
  const filters = [['employmentStatus', 'employmentStatus', 'All Status'], ['employmentStage', 'employmentStage']];
  for (const [param, field, all] of filters) {
    const value = text(query[param]);
    if (value && value !== all) alumni[field] = value;
  }
  const form = text(query.employmentForm);
  if (form) {
    const aliases = [
      ['Government', 'Public Sector', 'Public', 'Government Sector'],
      ['Private', 'Private Sector'],
      ['Freelancer', 'Freelance', 'Self-Employed', 'Self-Employed/Freelance', 'Self-Employed / Freelance']
    ].find(group => group.some(value => value.toLowerCase() === form.toLowerCase()));
    alumni.employmentForm = { $in: (aliases || [form]).map(value => literalRegex(value, true)) };
  }
  const programs = programFilters(query);
  if (Object.keys(programs).length) {
    const match = { programs: { $elemMatch: programs } };
    if (programs.yearGraduated && !programs.programTaken && !programs.semester) {
      detail.$and = [{ $or: [match, { yearGraduated: programs.yearGraduated }] }];
    } else {
      Object.assign(detail, match);
    }
  }

  const search = text(query.search);
  if (search) {
    const regex = literalRegex(search);
    detail.$or = [
      ...['firstName', 'lastName', 'username', 'studentNumber', 'email', 'companyName', 'jobTitle',
        'programs.programTaken', 'programs.yearGraduated', 'programs.semester', 'programs.tesdaCertification',
        'yearGraduated', 'semester', 'batchYear'].map(field => ({ [field]: regex })),
      { $expr: { $regexMatch: {
        input: { $concat: [{ $ifNull: ['$firstName', ''] }, ' ', { $ifNull: ['$lastName', ''] }] },
        regex
      } } },
      { $expr: { $regexMatch: {
        input: { $dateToString: { date: '$registrationDate', format: '%Y-%m-%d', onNull: '' } },
        regex
      } } }
    ];
  }

  return [
    { $match: alumni },
    { $lookup: { from: 'alumniprograms', localField: '_id', foreignField: 'alumniId', as: 'programs' } },
    { $match: detail },
    { $project: { password: 0, importedAccountClaimId: 0, emailVerificationCode: 0, passwordResetCode: 0, otpCode: 0, otpExpires: 0,
      otpAttempts: 0, otpLastSent: 0, savedResumeHtml: 0, __v: 0 } },
    { $sort: { registrationDate: -1, _id: -1 } }
  ];
}

module.exports = { registryQuery, programFilters, registryPrimaryProgram };
