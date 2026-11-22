const assert = require('node:assert/strict');
const { test } = require('node:test');
const nodemailer = require('nodemailer');
const Alumni = require('../models/Alumni');

test('verification mail uses Brevo SMTP and keeps failed codes out of responses', async t => {
  const environment = {
    NODE_ENV: 'production',
    EMAIL_SIMULATION: 'true',
    SMTP_HOST: 'smtp-relay.brevo.com',
    SMTP_PORT: '587',
    SMTP_SECURE: 'false',
    EMAIL_USER: 'fixture@smtp-brevo.com',
    EMAIL_PASS: 'fixture-only',
    EMAIL_FROM: 'SOPTracer <notifications@example.invalid>',
    JWT_SECRET: 'disposable-mail-test-secret'
  };
  const previous = Object.fromEntries(Object.keys(environment).map(key => [key, process.env[key]]));
  Object.assign(process.env, environment);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const sendMail = t.mock.fn(async () => { throw Object.assign(new Error('Fixture rejection'), { code: 'EAUTH' }); });
  const transport = t.mock.method(nodemailer, 'createTransport', options => {
    assert.equal(options.host, 'smtp-relay.brevo.com');
    assert.equal(options.port, 587);
    assert.equal(options.secure, false);
    assert.equal(options.requireTLS, true);
    return { sendMail };
  });
  const router = require('../routes/auth');
  const handler = router.stack.find(layer => layer.route?.path === '/resend-otp').route.stack.at(-1).handle;
  const account = { email: 'tester@example.invalid', firstName: 'Tester', save: async () => {} };
  t.mock.method(Alumni, 'findOne', () => ({ select: async () => account }));
  const requestCode = async () => {
    account.emailVerificationCode = null;
    const res = {
      code: 200,
      status(code) { this.code = code; return this; },
      json(body) { this.body = body; return this; }
    };
    await handler({ body: { email: account.email } }, res);
    return res;
  };

  const failed = await requestCode();
  assert.equal(failed.code, 503);
  assert.equal(failed.body.emailDelivery, 'failed');
  assert.equal(failed.body.retryAfterSeconds, 60);
  assert.equal(failed.body.devOtp, undefined);
  assert.equal(transport.mock.callCount(), 1);

  sendMail.mock.mockImplementation(async () => ({ accepted: [account.email] }));
  const accepted = await requestCode();
  assert.equal(accepted.code, 200);
  assert.equal(accepted.body.emailDelivery, 'accepted');
  assert.equal(sendMail.mock.calls[1].arguments[0].from, environment.EMAIL_FROM);
  assert.match(sendMail.mock.calls[1].arguments[0].html, /Valid for 10 minutes/);
  assert.equal(accepted.body.devOtp, undefined);

  process.env.NODE_ENV = 'development';
  const simulated = await requestCode();
  assert.equal(simulated.body.emailDelivery, 'simulated');
  assert.match(simulated.body.devOtp, /^\d{6}$/);
  assert.equal(sendMail.mock.callCount(), 2);

  process.env.NODE_ENV = 'production';
  const { sendClaimDeclinedEmail } = require('../utils/mailer');
  await sendClaimDeclinedEmail(account.email, 'register');
  assert.match(sendMail.mock.calls.at(-1).arguments[0].html, /Register your Alumni Profile/);
  await sendClaimDeclinedEmail(account.email, 'contact_office');
  assert.match(sendMail.mock.calls.at(-1).arguments[0].html, /Contact the EARIST SOP office/);
});
