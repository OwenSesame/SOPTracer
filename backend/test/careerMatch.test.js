const assert = require('node:assert/strict');
const { test } = require('node:test');
const jwt = require('jsonwebtoken');
const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');
const Program = require('../models/Program');
const ProgramAlias = require('../models/ProgramAlias');
const analytics = require('../utils/analyticsClient');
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
  t.mock.method(Program, 'find', () => ({ select: async () => [{
    name: 'BASIC COMPUTER', competencies: ['Office productivity'], defaultTesdaCert: 'Computer Systems Servicing NC II'
  }] }));
  const post = t.mock.method(analytics, 'post', async (path, payload) => {
    assert.equal(path, '/analytics/career-match');
    assert.deepEqual(payload.programs_taken, ['BASIC COMPUTER']);
    assert.deepEqual(payload.curriculum_competencies, ['Office productivity']);
    assert.deepEqual(payload.matching_certification_courses, ['BASIC COMPUTER']);
    assert.equal(payload.alumni_skills, 'Spreadsheet formulas');
    assert.equal(payload.target_career_id, null);
    assert.equal(payload.has_tesda, undefined);
    return { data: { match_percentage: 63 } };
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
  findPrograms.mock.mockImplementation(async () => [
    { programTaken: 'SOP_BC', isCompleted: true, attainedSkills: ['Spreadsheet formulas'], tesdaCertification: 'Computer Systems Servicing NC II' },
    { programTaken: 'BASIC COMPUTER AIDED DESIGN W/ DRAFTING', isCompleted: false, attainedSkills: ['CAD'], tesdaCertification: 'Technical Drafting NC II' }
  ]);
  assert.deepEqual((await request('Bearer ' + token)).body, { match_percentage: 63 });
  assert.equal(post.mock.callCount(), 1);
});
