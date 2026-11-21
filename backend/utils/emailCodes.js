const { randomInt } = require('node:crypto');
const bcrypt = require('bcryptjs');

const RESEND_SECONDS = 60;

async function createEmailCode(minutes) {
  const code = randomInt(100000, 1000000).toString();
  const hash = await bcrypt.hash(code, 10);
  const requestedAt = new Date();
  return { code, challenge: { hash, requestedAt, expiresAt: new Date(+requestedAt + minutes * 60_000) } };
}

function resendWait(challenge) {
  if (!challenge?.requestedAt) return 0;
  return Math.max(0, Math.ceil(RESEND_SECONDS - (Date.now() - +challenge.requestedAt) / 1000));
}

module.exports = { createEmailCode, resendWait };
