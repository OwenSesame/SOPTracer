const mongoose = require('../backend/node_modules/mongoose');
const Alumni = require('../backend/models/Alumni');
const Admin = require('../backend/models/Admin');
const bcrypt = require('../backend/node_modules/bcryptjs');

async function test() {
  await mongoose.connect('mongodb://127.0.0.1:27017/soptracer');
  const userRegex = new RegExp('^owen$', 'i');
  const admin = await Admin.findOne({ username: userRegex });
  console.log('Admin:', admin);
  const alumni = await Alumni.findOne({ $or: [{ username: userRegex }, { email: userRegex }] });
  console.log('Alumni found:', alumni ? { id: alumni._id, username: alumni.username, isVerified: alumni.isVerified, approvalStatus: alumni.approvalStatus } : null);
  if (alumni) {
    const pw1 = await bcrypt.compare('password', alumni.password);
    console.log('Password match with "password":', pw1);
    const pw2 = await bcrypt.compare('password123', alumni.password);
    console.log('Password match with "password123":', pw2);
    const pw3 = await bcrypt.compare('Password123!', alumni.password);
    console.log('Password match with "Password123!":', pw3);
  }
  process.exit(0);
}
test().catch(err => { console.error('Error in test:', err); process.exit(1); });

