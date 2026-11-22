const { Resolver } = require('node:dns').promises;

const EMAIL_FORMAT_MESSAGE = 'Enter a valid email address you can access, such as name@example.com.';
const EMAIL_DOMAIN_MESSAGE = 'This email domain does not accept mail. Check the spelling or use a different address.';

function isPlaceholderEmail(email) {
  return typeof email === 'string' && /@soptracer\.dummy\.com$/i.test(email.trim());
}

function normalizeContactEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!email || email.length > 254 || isPlaceholderEmail(email)) return null;

  const [mailbox, domain, extra] = email.split('@');
  if (extra !== undefined || !domain || mailbox.length > 64 ||
      !/^[a-z0-9.!#$%&'*+/=?^_{|}~-]+$/.test(mailbox) ||
      mailbox.startsWith('.') || mailbox.endsWith('.') || mailbox.includes('..')) return null;

  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const username = mailbox.split('+', 1)[0];
    if (!/^[a-z0-9]+(?:\.[a-z0-9]+)*$/.test(username) || username.replaceAll('.', '').length > 30) return null;
  }

  const labels = domain.split('.');
  if (labels.length < 2 || /^\d+$/.test(labels.at(-1)) ||
      !labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
  return email;
}

async function canRouteEmail(email, resolver = new Resolver({ timeout: 1200, tries: 1 })) {
  if (process.env.NODE_ENV === 'development' && process.env.EMAIL_SIMULATION === 'true') return true;

  const domain = email.split('@')[1];
  try {
    const records = await resolver.resolveMx(domain);
    if (records.length) return records.some(record => record.exchange && record.exchange !== '.');
  } catch (error) {
    if (error.code === 'ENOTFOUND') return false;
    if (error.code !== 'ENODATA') return true;
  }

  const addresses = await Promise.allSettled([resolver.resolve4(domain), resolver.resolve6(domain)]);
  return addresses.some(result => result.status === 'fulfilled'
    ? result.value.length > 0
    : !['ENODATA', 'ENOTFOUND'].includes(result.reason.code));
}

module.exports = { normalizeContactEmail, canRouteEmail, isPlaceholderEmail, EMAIL_FORMAT_MESSAGE, EMAIL_DOMAIN_MESSAGE };
