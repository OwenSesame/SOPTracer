const bcrypt = require('../backend/node_modules/bcryptjs');

const hash = '$2b$12$r7bA8zzwXtkiaA5OQ.vQGOOForNLmUyfpua3217b5rMxaGBbXKraG';
const candidates = [
  'password', 'password123', 'Password123!', 'Password123', 'owen', 'owen123', 'Owen123!', 'Owen123',
  '12345678', '123456', 'dediosowen', 'admin123', 'Pass1234!', 'Owen@123', 'owen@123', 'Owen2006'
];

async function check() {
  for (const c of candidates) {
    if (await bcrypt.compare(c, hash)) {
      console.log('MATCH FOUND:', c);
      return;
    }
  }
  console.log('No match in candidates');
}
check();

