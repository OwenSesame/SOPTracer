const assert = require('node:assert/strict');
const { test } = require('node:test');
const { SSF } = require('xlsx');
const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongoose').Types;
const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');
const Admin = require('../models/Admin');
const AuditLog = require('../models/AuditLog');
const mailer = require('../utils/mailer');
const { approveRegistration } = require('../services/registrationReview');
const { readSpreadsheetBirthday, readGraduationYear } = require('../utils/spreadsheetDates');
const { createEmailCode, resendWait } = require('../utils/emailCodes');

test('email codes are stored separately and have independent cooldowns', async () => {
  const { code, challenge } = await createEmailCode(10);
  const account = new Alumni({ emailVerificationCode: challenge });
  assert.match(code, /^\d{6}$/);
  assert.equal(await bcrypt.compare(code, account.emailVerificationCode.hash), true);
  assert.ok(resendWait(account.emailVerificationCode) > 0);
  assert.equal(resendWait(account.passwordResetCode), 0);
  account.passwordResetCode = (await createEmailCode(15)).challenge;
  assert.equal(account.emailVerificationCode.hash, challenge.hash);
});

test('approval links the program first and retries keep a single program record', async t => {
  const pending = { _id: 'fixture', approvalStatus: 'pending', isVerified: true, studentNumber: '0008-01', programTaken: 'Fixture program', __v: 2 };
  t.mock.method(Alumni, 'find', () => ({ select: () => ({ lean: async () => [] }) }));
  const link = t.mock.method(AlumniProgram, 'updateOne', async () => { throw new Error('Fixture write failed'); });
  const approve = t.mock.method(Alumni, 'findOneAndUpdate', async filter => {
    assert.equal(filter.isVerified, true);
    assert.equal(filter.approvalStatus, 'pending');
    assert.equal(filter.__v, 2);
    return { ...pending, approvalStatus: 'approved' };
  });

  assert.equal((await approveRegistration({ ...pending, isVerified: false }, 'admin')).status, 'ineligible');
  assert.equal(link.mock.callCount(), 0);
  await assert.rejects(approveRegistration(pending, 'admin'), /Fixture write failed/);
  assert.equal(approve.mock.callCount(), 0);
  link.mock.mockImplementation(async (filter, update, options) => {
    assert.deepEqual(filter, { alumniId: 'fixture', programTaken: 'Fixture program' });
    assert.equal(update.$setOnInsert.yearGraduated, null);
    assert.equal(options.upsert, true);
  });
  assert.equal((await approveRegistration(pending, 'admin')).status, 'approved');
  assert.equal((await approveRegistration({ ...pending, approvalStatus: 'approved' }, 'admin')).status, 'already_approved');
  assert.equal(approve.mock.callCount(), 1);
});

test('staff review resumes a roster link, preserves training, and blocks ordinary or bulk approval', async t => {
  t.mock.method(AuditLog, 'create', async () => {});
  const notify = t.mock.method(mailer, 'sendApprovalEmail', async () => ({ status: 'accepted' }));
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'disposable-roster-review-fixture';
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const adminId = new ObjectId();
  const chosenPassword = 'FabricatedPassword42';
  const chosenHash = await bcrypt.hash(chosenPassword, 4);
  const pending = {
    _id: new ObjectId(), firstName: 'Fixture', lastName: 'Graduate', username: 'fixture_registration',
    studentNumber: ' 0008-01 ', email: 'verified@example.test', password: chosenHash,
    isVerified: true, approvalStatus: 'pending', proofDocumentPath: '/uploads/proofs/fixture.pdf', __v: 0
  };
  const original = {
    _id: new ObjectId(), firstName: 'Fixture', lastName: 'Graduate', username: 'fixture_roster',
    studentNumber: '000801', email: 'fixture@soptracer.dummy.com', password: 'previous-fixture-hash',
    batchId: 'fixture-import', isVerified: true, approvalStatus: 'approved', requiresPasswordChange: true,
    updatedAt: new Date(), programTaken: 'Original Training', employmentStatus: 'Employed'
  };
  const unseen = { ...original, _id: new ObjectId(), studentNumber: '9999', email: 'other@soptracer.dummy.com' };
  const query = value => {
    const chain = {
      select: () => chain, sort: () => chain, lean: async () => value,
      then: (resolve, reject) => Promise.resolve(value).then(resolve, reject)
    };
    return chain;
  };
  t.mock.method(Alumni, 'find', filter => {
    if (filter.approvalStatus === 'approved') {
      const pattern = filter.studentNumber || filter.$or[0].studentNumber.$in[0];
      assert.ok(pattern.test(original.studentNumber));
      assert.equal(pattern.test(unseen.studentNumber), false);
      return query([{ ...original }]);
    }
    return query(pending.approvalStatus === 'pending' ? [{ ...pending }] : []);
  });
  t.mock.method(Admin, 'findOne', async () => null);
  t.mock.method(Alumni, 'findOne', async filter => {
    const match = [pending, original].find(row => {
      if (row.approvalStatus === filter.approvalStatus.$ne) return false;
      return filter.$or.some(term =>
        term.email?.test(row.email) || term.username?.test(row.username) ||
        (row.registrationLink && term['registrationLink.email']?.test(row.registrationLink.email))
      );
    });
    return match && { ...match, id: match._id.toString() };
  });
  t.mock.method(Alumni, 'findById', id => query([pending, original, unseen].find(row => row._id.equals(id))));
  t.mock.method(Alumni, 'exists', async filter => original._id.equals(filter._id) &&
    original.registrationSourceId?.equals(filter.registrationSourceId) &&
    (!filter.email || original.email === filter.email));
  t.mock.method(Alumni, 'findOneAndUpdate', (filter, update) => {
    assert.equal(filter.registrationLink, null);
    assert.equal(filter.proofDocumentPath, pending.proofDocumentPath);
    assert.equal(filter.__v, pending.__v);
    Object.assign(pending, update.$set);
    pending.__v++;
    return query({ ...pending });
  });
  const ensureProgram = t.mock.method(AlumniProgram, 'updateOne', async () => {});
  let interrupt = true;
  t.mock.method(Alumni, 'updateOne', async (filter, update) => {
    const row = original._id.equals(filter._id) ? original : pending;
    for (const field of ['email', 'approvalStatus', 'updatedAt']) {
      if (filter[field] !== undefined && filter[field] !== row[field]) return { modifiedCount: 0 };
    }
    if (row === original && filter.registrationSourceId !== null && !original.registrationSourceId?.equals(filter.registrationSourceId)) {
      return { modifiedCount: 0 };
    }
    if (update.$set?.password && interrupt) {
      interrupt = false;
      throw new Error('Fixture connection interrupted during link');
    }
    Object.assign(row, update.$set);
    for (const field of Object.keys(update.$unset || {})) delete row[field];
    return { modifiedCount: 1 };
  });

  const app = express();
  app.use(express.json());
  app.use('/admin', require('../routes/admin'));
  app.use('/auth', require('../routes/auth'));
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const request = (path, body, role = 'admin') => fetch('http://127.0.0.1:' + server.address().port + '/admin' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + jwt.sign({ user: { id: adminId, role } }, process.env.JWT_SECRET) },
    body: body && JSON.stringify(body)
  });
  const path = '/approve-registration/' + pending._id;
  const queue = '/pending-registrations';
  const login = () => fetch('http://127.0.0.1:' + server.address().port + '/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'verified@example.test', password: chosenPassword })
  });
  assert.equal((await request(queue, null, 'alumni')).status, 403);
  const [application] = await (await request(queue)).json();
  assert.equal(application.rosterReview.kind, 'match');
  assert.equal(application.rosterReview.candidates[0]._id, original._id.toString());
  assert.equal(application.rosterReview.candidates[0].email, undefined);
  assert.equal((await (await request('/bulk-approve', { ids: [pending._id] })).json()).needsReview, 1);
  assert.equal((await request(path, {})).status, 409);
  assert.equal((await request(path, { targetId: unseen._id, proofReviewed: true })).status, 409);
  assert.equal((await request(path, { targetId: original._id })).status, 409);
  assert.equal((await request(path, { targetId: original._id, proofReviewed: true }, 'alumni')).status, 403);
  assert.equal((await request(path, { targetId: original._id, proofReviewed: true })).status, 500);
  assert.equal(original.email, 'fixture@soptracer.dummy.com');
  const [interrupted] = await (await request(queue)).json();
  assert.equal(interrupted.rosterReview.kind, 'linking');
  assert.equal(interrupted.email, 'verified@example.test');
  assert.equal(interrupted.registrationLink, undefined);
  const pendingLogin = await login();
  assert.equal(pendingLogin.status, 403);
  assert.equal((await pendingLogin.json()).approvalStatus, 'pending');
  const linked = await request(path, { targetId: original._id, proofReviewed: true });
  assert.equal(linked.status, 200);
  assert.equal((await linked.json()).alumni._id, original._id.toString());
  assert.equal((await request(path, { targetId: original._id, proofReviewed: true })).status, 200);
  assert.equal(pending.approvalStatus, 'linked');
  assert.equal(pending.password, undefined);
  assert.equal(original.email, 'verified@example.test');
  assert.equal(original.password, chosenHash);
  assert.equal(original.programTaken, 'Original Training');
  assert.equal(original.employmentStatus, 'Employed');
  assert.equal(ensureProgram.mock.callCount(), 0);
  assert.deepEqual(notify.mock.calls.map(call => call.arguments), [['verified@example.test', 'Fixture', 'fixture_roster']]);
  const activeLogin = await login();
  assert.equal(activeLogin.status, 200);
  const { token } = await activeLogin.json();
  assert.equal(jwt.verify(token, process.env.JWT_SECRET).user.id, original._id.toString());
});

test('spreadsheet dates preserve blanks and reject rolled-over birthdays', () => {
  assert.equal(readSpreadsheetBirthday(), null);
  assert.equal(readSpreadsheetBirthday('2001-02-29'), null);
  assert.equal(readSpreadsheetBirthday('2000-02-29').toISOString(), '2000-02-29T00:00:00.000Z');
  const serial = 36600;
  assert.equal(readSpreadsheetBirthday(serial).getUTCDate(), SSF.parse_date_code(serial).d);
  assert.equal(readGraduationYear({}, null), null);
  assert.equal(readGraduationYear({}, '2023-2024'), '2023-2024');
  assert.equal(readGraduationYear({ YEARGRADUATED: '2024 - 2025' }, null), '2024-2025');
  assert.equal(readGraduationYear({ YEARGRADUATED: 'N/A' }, '2023-2024'), null);
});
