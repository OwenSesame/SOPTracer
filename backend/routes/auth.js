const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Alumni = require('../models/Alumni');
const Admin = require('../models/Admin');
const Announcement = require('../models/Announcement');
const crypto = require('crypto');

// Temporary JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_development_only';

// Scalable Progressive Login Rate Limiter (In-Memory)
const loginAttempts = new Map();

const getIpRecord = (ip) => {
  if (!loginAttempts.has(ip)) {
    loginAttempts.set(ip, { failures: 0, lockoutUntil: 0 });
  }
  return loginAttempts.get(ip);
};

const checkLoginRateLimit = (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress;
  const record = getIpRecord(ip);

  if (Date.now() < record.lockoutUntil) {
    const remainingSeconds = Math.ceil((record.lockoutUntil - Date.now()) / 1000);
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;
    return res.status(429).json({ 
      message: `Too many failed attempts. Security cooldown active. Please try again in ${minutes > 0 ? minutes + 'm ' : ''}${seconds}s.` 
    });
  }
  next();
};

const handleLoginFailure = (ip) => {
  const record = getIpRecord(ip);
  record.failures += 1;

  // Trigger penalty every 5 failures
  if (record.failures % 5 === 0) {
    const penaltyLevel = record.failures / 5;
    let cooldownMinutes = 1;
    if (penaltyLevel === 1) cooldownMinutes = 1;
    else if (penaltyLevel === 2) cooldownMinutes = 5;
    else if (penaltyLevel === 3) cooldownMinutes = 10;
    else cooldownMinutes = 30; // 4th level and beyond is always 30 mins

    record.lockoutUntil = Date.now() + (cooldownMinutes * 60 * 1000);
  }
};

const handleLoginSuccess = (ip) => {
  loginAttempts.delete(ip);
};

// @route   POST /api/auth/register
// @desc    Register new alumni account
router.post('/register', async (req, res) => {
  try {
    const { 
      first_name, middle_name, last_name, username, student_number,
      birthday, email, contact_number, privacy_consent 
    } = req.body;

    if (!privacy_consent) {
      return res.status(400).json({ message: 'Data Privacy Consent is required.' });
    }

    // Check if user already exists
    let existingAlumni = await Alumni.findOne({ 
      $or: [{ email }, { username }] 
    });

    if (existingAlumni) {
      return res.status(400).json({ message: 'User already exists with this email or username' });
    }

    // Phase 1 Security Implementation: Cryptographically Secure Random Password
    const rawPassword = crypto.randomBytes(6).toString('hex').toUpperCase();

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    const newAlumni = new Alumni({
      firstName: first_name,
      middleName: middle_name,
      lastName: last_name,
      username,
      studentNumber: student_number || 'N/A',
      birthday: new Date(birthday),
      email,
      contactNumber: contact_number,
      password: hashedPassword,
      employmentStatus: 'Unemployed' // Default as per prototype
    });

    await newAlumni.save();

    res.status(201).json({ 
      message: 'Account created successfully',
      credentials: {
        username: newAlumni.username,
        password: rawPassword // Only returned once upon generation
      }
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/auth/login
// @desc    Authenticate user & get token (Admin or Alumni)
router.post('/login', checkLoginRateLimit, async (req, res) => {
  try {
    const { username, password } = req.body;

    // 1. Check if Admin
    let admin = await Admin.findOne({ username });
    if (admin) {
      const isMatch = await bcrypt.compare(password, admin.password);
      if (isMatch) {
        const payload = {
          user: { id: admin.id, role: 'admin' }
        };
        jwt.sign(payload, JWT_SECRET, { expiresIn: '10h' }, (err, token) => {
          if (err) throw err;
          handleLoginSuccess(req.ip || req.connection.remoteAddress);
          return res.json({ token, role: 'admin', user: { username: admin.username } });
        });
        return; // Important: Return here so we don't proceed to check Alumni
      }
    }

    // 2. Check if Alumni
    let alumni = await Alumni.findOne({ username });
    if (alumni) {
      const isMatch = await bcrypt.compare(password, alumni.password);
      if (isMatch) {
        const payload = {
          user: { id: alumni.id, role: 'alumni' }
        };
        jwt.sign(payload, JWT_SECRET, { expiresIn: '10h' }, (err, token) => {
          if (err) throw err;
          handleLoginSuccess(req.ip || req.connection.remoteAddress);
          return res.json({ 
            token, 
            role: 'alumni', 
            user: { 
              id: alumni.id,
              username: alumni.username, 
              firstName: alumni.firstName,
              lastName: alumni.lastName,
              email: alumni.email,
              contactNumber: alumni.contactNumber,
              birthday: alumni.birthday,
              employmentStatus: alumni.employmentStatus,
              employmentForm: alumni.employmentForm,
              employmentStage: alumni.employmentStage,
              testimonial: alumni.testimonial,
              imagePath: alumni.imagePath,
              requiresPasswordChange: alumni.requiresPasswordChange
            } 
          });
        });
        return;
      }
    }

    // If neither matched or password failed
    handleLoginFailure(req.ip || req.connection.remoteAddress);
    return res.status(400).json({ message: 'Invalid Credentials' });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

const auth = require('../middleware/auth');

// @route   POST /api/auth/change-password
// @desc    Change password (used for forced reset)
// @access  Private
router.post('/change-password', auth, async (req, res) => {
  try {
    const { newPassword } = req.body;
    
    // We expect basic client-side validation, but ensure length here
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    if (req.user.role === 'alumni') {
      await Alumni.findByIdAndUpdate(req.user.id, { 
        password: hashedPassword,
        requiresPasswordChange: false 
      });
      return res.json({ message: 'Password updated successfully. You are now secure.' });
    } else if (req.user.role === 'admin') {
      await Admin.findByIdAndUpdate(req.user.id, { password: hashedPassword });
      return res.json({ message: 'Admin password updated successfully.' });
    }

    return res.status(400).json({ message: 'Invalid role.' });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/auth/announcements
// @desc    Get active announcements for the login page
router.get('/announcements', async (req, res) => {
  try {
    const announcements = await Announcement.find({ isActive: true }).sort({ createdAt: -1 });
    res.json(announcements);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
