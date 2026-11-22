const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');
const { canClaimImportedAccount } = require('../utils/importedAccountRecovery');

const pendingVerified = { approvalStatus: 'pending', isVerified: true };
const rosterFields = 'firstName lastName username programTaken studentNumber email batchId approvalStatus requiresPasswordChange updatedAt +importedAccountClaimId +registrationSourceId';

function studentNumberKey(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim().toUpperCase().replace(/[\s./-]/g, '');
  return /^[A-Z0-9]{1,40}$/.test(key) && !/^(?:NA|NONE|NULL|UNKNOWN|0+)$/.test(key) ? key : null;
}

function studentNumberPattern(key) {
  const separator = '[\\s./-]*';
  return new RegExp('^' + separator + key.split('').join(separator) + separator + '$', 'i');
}

function reviewDetails(application, records) {
  const key = studentNumberKey(application.studentNumber);
  const result = { kind: key ? 'new' : 'missing', candidates: [] };
  if (application.registrationLink) {
    result.kind = 'linking';
    records = records.filter(record => application.registrationLink.targetId.equals(record._id));
  } else {
    records = key ? records.filter(record => studentNumberKey(record.studentNumber) === key) : [];
    if (records.length > 0) result.kind = 'match';
  }
  result.candidates = records.map(record => ({
    _id: record._id,
    firstName: record.firstName,
    lastName: record.lastName,
    programTaken: record.programTaken,
    canLink: application.registrationLink
      ? true
      : canClaimImportedAccount(record) && !record.registrationSourceId
  }));
  return result;
}

async function describeRegistrations(applications) {
  const keys = [...new Set(applications.map(application => studentNumberKey(application.studentNumber)).filter(Boolean))];
  const targetIds = applications.flatMap(application => application.registrationLink ? [application.registrationLink.targetId] : []);
  const lookups = [];
  if (keys.length) lookups.push({ studentNumber: { $in: keys.map(studentNumberPattern) } });
  if (targetIds.length) lookups.push({ _id: { $in: targetIds } });
  const records = lookups.length
    ? await Alumni.find({ approvalStatus: 'approved', $or: lookups }).select(rosterFields).lean()
    : [];
  return applications.map(application => {
    const { registrationLink, ...fields } = application;
    return {
      ...fields,
      email: registrationLink?.email || fields.email,
      rosterReview: reviewDetails(application, records)
    };
  });
}

async function ensureApprovalProgram(alumni) {
  if (!alumni.programTaken) return;
  const filter = { alumniId: alumni._id, programTaken: alumni.programTaken };
  try {
    await AlumniProgram.updateOne(filter, {
      $setOnInsert: {
        yearGraduated: alumni.yearCompleted || null,
        semester: alumni.semester || 'N/A',
        isCompleted: alumni.userType !== 'present_taker',
        approvalLink: true
      }
    }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000 || !(await AlumniProgram.exists(filter))) throw error;
  }
}

function alreadyLinked(target, application, email) {
  return target?.registrationSourceId?.equals(application._id) && target.email === email;
}

async function linkRegistration(application, adminId, targetId) {
  let pending = application;
  const record = await Alumni.findById(targetId).select(rosterFields);
  const recipient = pending.registrationLink?.email || pending.email;
  if (!alreadyLinked(record, application, recipient)) {
    const reservation = record?.registrationSourceId;
    if (!canClaimImportedAccount(record) ||
        (reservation && !reservation.equals(application._id)) ||
        !studentNumberKey(application.studentNumber) ||
        studentNumberKey(record.studentNumber) !== studentNumberKey(application.studentNumber)) {
      return { status: 'match_conflict' };
    }

    if (!pending.registrationLink) {
      // Persist the review before changing either account's email.
      pending = await Alumni.findOneAndUpdate({
        _id: application._id, ...pendingVerified, registrationLink: null,
        __v: application.__v ?? { $exists: false }, proofDocumentPath: application.proofDocumentPath
      }, {
        $set: {
          registrationLink: { email: recipient, targetId: record._id, reviewedBy: adminId }
        },
        $unset: { passwordResetCode: 1 },
        $inc: { __v: 1 }
      }, { new: true }).select('+registrationLink');
      if (!pending) return { status: 'review_required' };
    }

    const rosterFilter = {
      _id: record._id, email: record.email, batchId: record.batchId, studentNumber: record.studentNumber,
      approvalStatus: 'approved', requiresPasswordChange: true, importedAccountClaimId: null
    };
    if (!reservation) {
      const reserved = await Alumni.updateOne({
        ...rosterFilter, updatedAt: record.updatedAt, registrationSourceId: null
      }, { $set: { registrationSourceId: application._id }, $inc: { __v: 1 } });

      if (!reserved.modifiedCount && !await Alumni.exists({ _id: record._id, registrationSourceId: application._id })) {
        await Alumni.updateOne({
          _id: application._id, ...pendingVerified, email: recipient, 'registrationLink.targetId': record._id
        }, { $unset: { registrationLink: 1 }, $inc: { __v: 1 } });
        return { status: 'match_conflict' };
      }
    }

    // The destination is now reserved for this application. A retry can resume any remaining step.
    await Alumni.updateOne({
      _id: application._id, ...pendingVerified, email: recipient, 'registrationLink.targetId': record._id
    }, { $set: { email: `registration-${application._id}@soptracer.dummy.com` }, $inc: { __v: 1 } });

    try {
      const changed = await Alumni.updateOne({
        ...rosterFilter, registrationSourceId: application._id
      }, {
        $set: { email: recipient, password: pending.password, isVerified: true, requiresPasswordChange: false },
        $unset: { passwordResetCode: 1, emailVerificationCode: 1 },
        $inc: { __v: 1 }
      });
      if (!changed.modifiedCount && !await Alumni.exists({
        _id: record._id, registrationSourceId: application._id, email: recipient
      })) return { status: 'match_conflict' };
    } catch (error) {
      if (error.code === 11000) return { status: 'email_conflict' };
      throw error;
    }
  }

  const finished = await Alumni.updateOne({
    _id: application._id, ...pendingVerified, 'registrationLink.targetId': record._id
  }, {
    $set: { approvalStatus: 'linked', linkedAlumniId: record._id },
    $unset: { registrationLink: 1, password: 1, passwordResetCode: 1, emailVerificationCode: 1 },
    $inc: { __v: 1 }
  });
  return finished.modifiedCount
    ? { status: 'linked', alumni: { _id: record._id, username: record.username, firstName: record.firstName, email: recipient, approvalStatus: 'approved' } }
    : { status: 'already_linked' };
}

async function approveRegistration(alumni, adminId, { targetId, proofReviewed } = {}) {
  if (alumni.approvalStatus === 'linked') return { status: 'already_linked' };
  if (alumni.isVerified !== true || !['pending', 'approved'].includes(alumni.approvalStatus)) {
    return { status: 'ineligible' };
  }
  if (alumni.approvalStatus === 'approved') {
    await ensureApprovalProgram(alumni);
    return { status: 'already_approved' };
  }

  if (alumni.registrationLink) {
    const savedTarget = alumni.registrationLink.targetId.toString();
    if (targetId !== savedTarget) return { status: 'review_required' };
    return linkRegistration(alumni, adminId, savedTarget);
  }

  const key = studentNumberKey(alumni.studentNumber);
  const matches = key
    ? await Alumni.find({ approvalStatus: 'approved', studentNumber: studentNumberPattern(key) }).select(rosterFields).lean()
    : [];
  if (matches.length) {
    if (proofReviewed !== true || !alumni.proofDocumentPath ||
        !matches.some(record => record._id.toString() === targetId && canClaimImportedAccount(record) && !record.registrationSourceId)) {
      return { status: 'review_required' };
    }
    return linkRegistration(alumni, adminId, targetId);
  }
  if (targetId || (!key && (proofReviewed !== true || !alumni.proofDocumentPath))) return { status: 'review_required' };

  await ensureApprovalProgram(alumni);
  try {
    const updated = await Alumni.findOneAndUpdate({
      _id: alumni._id, ...pendingVerified, registrationLink: null, __v: alumni.__v ?? { $exists: false }
    }, {
      approvalStatus: 'approved',
      approvedAt: new Date(),
      approvedBy: adminId,
      rejectionReason: null,
      requiresPasswordChange: false,
      ...(key ? { registrationStudentKey: key } : {}),
      $inc: { __v: 1 }
    }, { new: true });
    if (updated) return { status: 'approved', alumni: updated };
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.registrationStudentKey) return { status: 'review_required' };
    throw error;
  }
  const approved = await Alumni.exists({ _id: alumni._id, approvalStatus: 'approved', isVerified: true });
  return { status: approved ? 'already_approved' : 'ineligible' };
}

function rejectRegistration(id, reason) {
  return Alumni.findOneAndUpdate({ _id: id, ...pendingVerified, registrationLink: null }, {
    approvalStatus: 'rejected', rejectionReason: reason, $inc: { __v: 1 }
  }, { new: true });
}

module.exports = { pendingVerified, approveRegistration, rejectRegistration, describeRegistrations, studentNumberKey };
