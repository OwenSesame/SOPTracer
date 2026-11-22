const assert = require('node:assert/strict');
const { test } = require('node:test');
const jwt = require('jsonwebtoken');
const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');
const Program = require('../models/Program');
const ProgramAlias = require('../models/ProgramAlias');
const analytics = require('../utils/analyticsClient');
const { namedQualification, programQualifications } = require('../utils/qualifications');
const router = require('../routes/alumni');

test('the career route scores completed training but skips profiles with only placeholder data', async t => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'disposable-career-test';
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  t.mock.method(Alumni, 'findById', () => ({ select: async () => ({
    programTaken: 'N/A', jobTitle: 'Fixture title', companyName: 'Fixture employer'
  }) }));
  const findPrograms = t.mock.method(AlumniProgram, 'find', async () => [
    { programTaken: 'N/A' }, { programTaken: 'Unfinished course', isCompleted: false }
  ]);
  t.mock.method(ProgramAlias, 'find', () => ({ select: async () => [{ alias: 'SOP_BC', targetProgramName: 'BASIC COMPUTER' }] }));
  const catalogProgram = {
    name: 'BASIC COMPUTER', competencies: ['Office productivity'], defaultTesdaCert: 'Computer Systems Servicing NC II'
  };
  t.mock.method(Program, 'find', () => ({ select: async () => [catalogProgram] }));
  let expectedMatchingCourses = ['BASIC COMPUTER'];
  const post = t.mock.method(analytics, 'post', async (path, payload) => {
    assert.equal(path, '/analytics/career-match');
    assert.deepEqual(payload.programs_taken, ['BASIC COMPUTER']);
    assert.deepEqual(payload.curriculum_competencies, ['Office productivity']);
    assert.deepEqual(payload.matching_certification_courses, expectedMatchingCourses);
    assert.equal(payload.alumni_skills, 'Spreadsheet formulas');
    assert.equal(payload.target_career_id, null);
    assert.equal(payload.has_tesda, undefined);
    return { data: { match_percentage: 63, target_role: { sop_track: 'BASIC COMPUTER' } } };
  });

  const stack = router.stack.find(layer => layer.route?.path === '/career-match').route.stack;
  const token = jwt.sign({ user: { id: 'fixture', role: 'alumni' } }, process.env.JWT_SECRET);
  const request = authorization => new Promise(resolve => {
    const req = { body: {}, header: () => authorization };
    const res = {
      code: 200,
      status(code) { this.code = code; return this; },
      json(body) { resolve({ code: this.code, body }); }
    };
    stack[0].handle(req, res, () => stack.at(-1).handle(req, res));
  });

  assert.equal((await request()).code, 401);
  assert.deepEqual((await request('Bearer ' + token)).body, { status: 'insufficient_profile' });
  assert.equal(post.mock.callCount(), 0);
  const completedProgram = {
    programTaken: 'SOP_BC', isCompleted: true, attainedSkills: ['Spreadsheet formulas'], tesdaCertification: 'Computer Systems Servicing NC II'
  };
  findPrograms.mock.mockImplementation(async () => [
    completedProgram,
    { programTaken: 'BASIC COMPUTER AIDED DESIGN W/ DRAFTING', isCompleted: false, attainedSkills: ['CAD'], tesdaCertification: 'Technical Drafting NC II' }
  ]);
  const getMatch = async () => {
    const result = await request('Bearer ' + token);
    assert.equal(result.code, 200);
    assert.equal(result.body.match_percentage, 63);
    return result.body.qualification_guidance;
  };
  assert.deepEqual(await getMatch(), {
    suggestion: 'Computer Systems Servicing NC II', recorded: ['Computer Systems Servicing NC II']
  });
  assert.equal(post.mock.callCount(), 1);

  catalogProgram.defaultTesdaCert = 'Contact Center Services NC II';
  expectedMatchingCourses = [];
  assert.deepEqual(await getMatch(), {
    suggestion: 'Contact Center Services NC II', recorded: ['Computer Systems Servicing NC II']
  });

  catalogProgram.previousTesdaQualifications = [' computer systems   servicing NC II '];
  expectedMatchingCourses = ['BASIC COMPUTER'];
  assert.deepEqual(await getMatch(), {
    suggestion: 'Contact Center Services NC II', recorded: ['Computer Systems Servicing NC II']
  });
  assert.equal(completedProgram.tesdaCertification, 'Computer Systems Servicing NC II');

  catalogProgram.defaultTesdaCert = 'Unknown NC II';
  catalogProgram.previousTesdaQualifications = [];
  completedProgram.tesdaCertification = 'Unknown NC II';
  expectedMatchingCourses = [];
  assert.deepEqual(await getMatch(), { suggestion: null, recorded: [] });
});

test('program qualifications require a name and omit duplicate options', () => {
  for (const value of ['', 'NC II', 'NC I / II', 'Unknown NC II', 'Unknown NC II certificate', 'TESDA National Certificate 2', 'N/A', 'None']) {
    assert.equal(namedQualification(value), null, value);
  }
  assert.deepEqual(programQualifications({
    defaultTesdaCert: ' Contact  Center Services NC II ',
    previousTesdaQualifications: ['NC II', 'CONTACT CENTER SERVICES NC II', 'Computer Systems Servicing NC II']
  }), {
    suggestion: 'Contact Center Services NC II',
    options: ['Contact Center Services NC II', 'Computer Systems Servicing NC II']
  });
});

test('staff catalog changes are reflected in the public qualification options', async t => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'disposable-catalog-test';
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const admin = require('../routes/admin');
  const publicRouter = require('../routes/auth');
  const AuditLog = require('../models/AuditLog');
  const program = { _id: 'catalog-fixture', name: 'BASIC COMPUTER', defaultTesdaCert: 'Unknown NC II', isActive: true };
  t.mock.method(Program, 'find', () => ({ sort: () => ({ lean: async () => [program] }) }));
  const update = t.mock.method(Program, 'findByIdAndUpdate', async (_id, changes) => Object.assign(program, changes));
  t.mock.method(AuditLog, 'create', async () => {});

  const call = (router, path, body, role) => new Promise(resolve => {
    const stack = router.stack.find(layer => layer.route?.path === path).route.stack;
    const authorization = role && 'Bearer ' + jwt.sign({ user: { id: 'fixture', role } }, process.env.JWT_SECRET);
    const req = { body, query: {}, params: { id: program._id }, header: () => authorization };
    const res = {
      code: 200,
      status(code) { this.code = code; return this; },
      json(data) { resolve({ code: this.code, data }); }
    };
    let index = 0;
    const next = () => stack[index++].handle(req, res, next);
    next();
  });

  const publicCatalog = async () => (await call(publicRouter, '/public-programs')).data[0];
  assert.equal((await publicCatalog()).qualificationSuggestion, null);
  const changes = {
    defaultTesdaCert: 'Contact Center Services NC II',
    previousTesdaQualifications: ['Computer Systems Servicing NC II']
  };
  assert.equal((await call(admin, '/programs/:id', changes, 'alumni')).code, 403);
  assert.equal(update.mock.callCount(), 0);
  assert.equal((await call(admin, '/programs/:id', changes, 'admin')).code, 200);
  assert.deepEqual((await publicCatalog()).qualificationOptions, [
    'Contact Center Services NC II', 'Computer Systems Servicing NC II'
  ]);
});
