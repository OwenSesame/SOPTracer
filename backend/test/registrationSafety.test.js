const assert = require('node:assert/strict');
const { test } = require('node:test');
const { SSF } = require('xlsx');
const bcrypt = require('bcryptjs');
const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');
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
  const pending = { _id: 'fixture', approvalStatus: 'pending', isVerified: true, programTaken: 'Fixture program', __v: 2 };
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
