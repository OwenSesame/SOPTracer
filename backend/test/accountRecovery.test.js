const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Resolver } = require('node:dns').promises;
const { once } = require('node:events');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Alumni = require('../models/Alumni');
const Admin = require('../models/Admin');
const Claim = require('../models/ImportedAccountClaim');
const Program = require('../models/Program');
const AuditLog = require('../models/AuditLog');
const mailer = require('../utils/mailer');
const { canRouteEmail, normalizeContactEmail } = require('../utils/emailAddress');

test('email checks distinguish malformed addresses, no-mail domains, and temporary DNS failures', async () => {
  assert.equal(normalizeContactEmail('  Alum+Tag@School.example  '), 'alum+tag@school.example');
  assert.equal(normalizeContactEmail('name@school'), null);
  assert.equal(normalizeContactEmail('name..tag@school.example'), null);
  assert.equal(normalizeContactEmail('name@wrong-.example'), null);
  assert.equal(normalizeContactEmail('blank@soptracer.dummy.com'), null);
  assert.equal(await canRouteEmail('name@school.example', {
    resolveMx: async () => [{ exchange: '', priority: 0 }]
  }), false);
  assert.equal(await canRouteEmail('name@school.example', {
    resolveMx: async () => [], resolve4: async () => ['192.0.2.1'], resolve6: async () => []
  }), true);
  const dnsError = code => Object.assign(new Error('Fixture DNS result'), { code });
  assert.equal(await canRouteEmail('name@missing.example', {
    resolveMx: async () => { throw dnsError('ENOTFOUND'); }
  }), false);
  assert.equal(await canRouteEmail('name@school.example', {
    resolveMx: async () => { throw dnsError('ETIMEOUT'); }
  }), true);
});

test('Gmail usernames follow provider rules while dotted usernames and plus tags still work', () => {
  assert.equal(normalizeContactEmail('Demo.Graduate+SOP@gmail.com'), 'demo.graduate+sop@gmail.com');
  assert.equal(normalizeContactEmail('demo.graduate@googlemail.com'), 'demo.graduate@googlemail.com');
  assert.equal(normalizeContactEmail('1234567890@gmail.com'), '1234567890@gmail.com');
  assert.equal(normalizeContactEmail('demo/graduate@gmail.com'), null);
  assert.equal(normalizeContactEmail('demo_graduate@googlemail.com'), null);
  assert.equal(normalizeContactEmail('1'.repeat(31) + '@gmail.com'), null);
  assert.equal(normalizeContactEmail('demo/graduate@school.example'), 'demo/graduate@school.example');
});

test('explicit development email simulation supports fabricated domains', async t => {
  const env = { NODE_ENV: process.env.NODE_ENV, EMAIL_SIMULATION: process.env.EMAIL_SIMULATION };
  t.after(() => {
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.NODE_ENV = 'development';
  process.env.EMAIL_SIMULATION = 'true';
  const resolveMx = t.mock.fn(async () => []);
  assert.equal(await canRouteEmail('fixture@fabricated.invalid', { resolveMx }), true);
  assert.equal(resolveMx.mock.callCount(), 0);
});

test('legacy claim intake is closed while staff review and password recovery still work', async t => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'disposable-account-recovery-test';
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const sendOtp = t.mock.method(mailer, 'sendOtpEmail', async () => ({ status: 'accepted' }));
  const sendReset = t.mock.method(mailer, 'sendPasswordResetEmail', async () => ({ status: 'accepted' }));
  t.mock.method(mailer, 'sendClaimApprovedEmail', async () => ({ status: 'accepted' }));
  const declineWithoutMatch = { id: new mongoose.Types.ObjectId(), state: 'pending', email: 'no-match@school.example' };
  const declineWithFollowUp = { id: new mongoose.Types.ObjectId(), state: 'pending', email: 'follow-up@school.example' };
  const declines = [declineWithoutMatch, declineWithFollowUp];
  const sendDecline = t.mock.method(mailer, 'sendClaimDeclinedEmail', async email => {
    assert.equal(declines.find(item => item.email === email).state, 'rejected');
    return { status: email === declineWithoutMatch.email ? 'accepted' : 'failed' };
  });
  t.mock.method(Resolver.prototype, 'resolveMx', async domain => domain === 'no-mail.example'
    ? [{ exchange: '', priority: 0 }] : [{ exchange: 'mx.school.example', priority: 10 }]);
  t.mock.method(Program, 'findOne', () => ({ select: () => ({ lean: async () => ({ name: 'BASIC COMPUTER' }) }) }));
  const id = new mongoose.Types.ObjectId();
  const claimId = new mongoose.Types.ObjectId();
  const batchId = new mongoose.Types.ObjectId();
  const imported = {
    id, batchId, username: 'fixture_import', email: 'fixture@soptracer.dummy.com', approvalStatus: 'approved',
    requiresPasswordChange: true, createdAt: new Date('2024-03-01'), updatedAt: new Date('2025-04-01'),
    save: async () => {}
  };
  const existingRegistration = {
    _id: new mongoose.Types.ObjectId(), isVerified: false, approvalStatus: 'pending',
    proofDocumentPath: '/uploads/proofs/fixture.pdf', save: async () => {}
  };
  let registrationQueries = 0;
  t.mock.method(Alumni, 'findOne', query => {
    if (query.$or && query.$or[0].email instanceof RegExp) {
      registrationQueries += 1;
      return { select: async () => existingRegistration };
    }
    if (query._id?.$ne) return Promise.resolve(null);
    return { select: async () => imported };
  });
  t.mock.method(Alumni, 'exists', async () => null);
  t.mock.method(Claim, 'findOne', async () => null);
  const createClaim = t.mock.method(Claim, 'create', async () => ({ id: claimId }));
  const claim = { id: claimId, state: 'pending', email: 'recovered@school.example' };
  t.mock.method(Claim, 'findById', async () => claim);
  t.mock.method(Claim, 'findOneAndUpdate', async (filter, update) => {
    if (update.$set?.state !== 'rejected') return Object.assign(claim, update);
    const request = declines.find(item => item.id.equals(filter._id) && item.state === filter.state);
    return request ? Object.assign(request, update.$set) : null;
  });
  t.mock.method(Claim, 'updateOne', async (_, update) => {
    Object.assign(claim, update);
    return { modifiedCount: 1 };
  });
  t.mock.method(Alumni, 'updateOne', async (filter, update) => {
    assert.equal(filter.updatedAt, imported.updatedAt);
    assert.equal(filter.batchId, batchId);
    assert.equal(filter.approvalStatus, 'approved');
    assert.equal(filter.email, 'fixture@soptracer.dummy.com');
    Object.assign(imported, update.$set);
    return { modifiedCount: 1 };
  });
  t.mock.method(Admin, 'findById', () => ({ select: () => ({ lean: async () => ({ username: 'fixture_admin' }) }) }));
  t.mock.method(AuditLog, 'create', async () => {});
  const app = express();
  app.use(express.json());
  app.use('/auth', require('../routes/auth'));
  app.use('/claims', require('../routes/accountClaims'));

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const post = (pathname, body, role) => {
    const headers = { 'content-type': 'application/json' };
    if (role) headers.Authorization = 'Bearer ' + jwt.sign({ user: { id, role } }, process.env.JWT_SECRET);
    return fetch('http://127.0.0.1:' + server.address().port + pathname,
      { method: 'POST', headers, body: JSON.stringify(body) });
  };
  const register = {
    first_name: 'Fixture', last_name: 'Graduate', username: 'fixture_register', privacy_consent: true,
    birthday: '2000-01-01', program_taken: 'BASIC COMPUTER', password: 'FabricatedPass42'
  };

  for (const email of ['wrong..name@school.example', 'name@no-mail.example', '1'.repeat(32) + '/12345@gmail.com']) {
    assert.equal((await post('/auth/register', { ...register, email })).status, 400);
  }
  const retiredCode = await post('/claims/code', { email: 'new@school.example' });
  assert.equal(retiredCode.status, 410);
  assert.equal((await retiredCode.json()).registrationPath, '/register');
  const retiredProof = await post('/claims/' + claimId + '/submit', { code: '123456' });
  assert.equal(retiredProof.status, 410);
  assert.equal((await retiredProof.json()).registrationPath, '/register');
  assert.equal(registrationQueries, 0);
  assert.equal(createClaim.mock.callCount(), 0);
  assert.equal(sendOtp.mock.callCount(), 0);
  assert.equal((await post('/auth/register', { ...register, email: ' New@School.example ' })).status, 200);
  assert.equal(existingRegistration.email, 'new@school.example');
  const retry = await post('/auth/register', { ...register, email: 'new@school.example' });
  assert.equal(retry.status, 429);
  assert.ok((await retry.json()).retryAfterSeconds > 0);
  assert.equal(sendOtp.mock.callCount(), 1);

  assert.equal((await post('/auth/register', { ...register, email: 'corrected@school.example' })).status, 200);
  assert.equal(existingRegistration.email, 'corrected@school.example');
  assert.equal(sendOtp.mock.callCount(), 2);

  const forgot = { identifier: imported.username };
  const placeholder = await post('/auth/forgot-password', forgot);
  assert.equal(placeholder.status, 409);
  assert.match((await placeholder.json()).message, /Register with your student number/);
  assert.equal(sendReset.mock.callCount(), 0);

  const review = '/claims/review/' + claimId + '/approve';
  assert.equal((await post(review, { username: imported.username, proofReviewed: true }, 'alumni')).status, 403);
  assert.equal((await post(review, { username: imported.username }, 'admin')).status, 400);
  imported.email = 'active@school.example';
  assert.equal((await post(review, { username: imported.username, proofReviewed: true }, 'admin')).status, 400);
  imported.email = 'fixture@soptracer.dummy.com';
  assert.equal((await post(review, { username: imported.username, proofReviewed: true }, 'admin')).status, 200);
  assert.equal(claim.state, 'approved');
  assert.equal(imported.email, claim.email);
  assert.equal((await post('/auth/forgot-password', forgot)).status, 200);
  assert.equal(sendReset.mock.calls[0].arguments[0], claim.email);

  const rejectPath = id => '/claims/review/' + id + '/reject';
  const unmatchedPath = rejectPath(declineWithoutMatch.id);
  assert.equal((await post(unmatchedPath, { nextStep: 'register' }, 'alumni')).status, 403);
  assert.equal((await post(unmatchedPath, { nextStep: 'invalid' }, 'admin')).status, 400);
  assert.equal(sendDecline.mock.callCount(), 0);

  const decisions = await Promise.all([
    post(unmatchedPath, { nextStep: 'register' }, 'admin'),
    post(unmatchedPath, { nextStep: 'register' }, 'admin')
  ]);
  assert.deepEqual(decisions.map(response => response.status).sort(), [200, 409]);
  assert.equal((await decisions.find(response => response.ok).json()).emailDelivery, 'accepted');
  assert.deepEqual(sendDecline.mock.calls[0].arguments, [declineWithoutMatch.email, 'register']);

  const rejected = await post(rejectPath(declineWithFollowUp.id), { nextStep: 'contact_office' }, 'admin');
  assert.equal(rejected.status, 200);
  assert.equal((await rejected.json()).emailDelivery, 'failed');
  assert.equal(declineWithFollowUp.state, 'rejected');
  assert.deepEqual(sendDecline.mock.calls[1].arguments, [declineWithFollowUp.email, 'contact_office']);
  assert.equal(sendDecline.mock.callCount(), 2);

  // Registration and password recovery used eight of the 20 shared email requests.
  for (let attempt = 0; attempt < 12; attempt += 1) {
    assert.equal((await post('/auth/resend-otp', {})).status, 400);
  }
  const limited = await post('/auth/forgot-password', forgot);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal(sendOtp.mock.callCount(), 2);
});
