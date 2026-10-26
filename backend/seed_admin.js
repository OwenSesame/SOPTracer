require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const Admin = require('./models/Admin');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected for seeding.');

    // Check if admin exists
    const existingAdmin = await Admin.findOne({ username: 'admin' });
    if (existingAdmin) {
      console.log('Admin already exists.');
      process.exit(0);
    }

    // Generate a strong random password instead of hardcoded 'admin123'
    const generatedPassword = crypto.randomBytes(10).toString('hex');

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(generatedPassword, salt);

    const newAdmin = new Admin({
      username: 'admin',
      password: hashedPassword
    });

    await newAdmin.save();
    console.log('=== DEFAULT ADMIN ACCOUNT CREATED ===');
    console.log(`Username: admin`);
    console.log(`Password: ${generatedPassword}`);
    console.log('=====================================');
    console.log('IMPORTANT: Save this password now. It will NOT be shown again.');
    process.exit(0);

  } catch (error) {
    console.error('Error seeding admin:', error);
    process.exit(1);
  }
};

seedAdmin();
