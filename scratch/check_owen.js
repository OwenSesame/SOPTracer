const mongoose = require('../backend/node_modules/mongoose');
const Alumni = require('../backend/models/Alumni');

async function test() {
  await mongoose.connect('mongodb://127.0.0.1:27017/soptracer');
  const userRegex = new RegExp('^owen$', 'i');
  const alumni = await Alumni.findOne({ $or: [{ username: userRegex }, { email: userRegex }] }).lean();
  console.log('Owen doc:', JSON.stringify(alumni, null, 2));
  process.exit(0);
}
test().catch(e => { console.error(e); process.exit(1); });

