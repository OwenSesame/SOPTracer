const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Alumni = require('../models/Alumni');
const Admin = require('../models/Admin');
const Announcement = require('../models/Announcement');
const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Server cannot start securely.');
  process.exit(1);
}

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
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') {
    return next();
  }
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

// Helper: strip HTML tags to prevent stored XSS
const sanitize = (str) => (str || '').replace(/<[^>]*>/g, '').trim();

// @route   POST /api/auth/register
// @desc    Register new alumni account
router.post('/register', async (req, res) => {
  try {
    const { 
      first_name, middle_name, last_name, username, student_number,
      birthday, email, contact_number, password, privacy_consent 
    } = req.body;

    if (!privacy_consent) {
      return res.status(400).json({ message: 'Data Privacy Consent is required.' });
    }

    // Sanitize all text inputs to strip HTML/script tags
    const cleanUsername = sanitize(username).toLowerCase();
    const cleanEmail = sanitize(email).toLowerCase();
    const cleanFirstName = sanitize(first_name);
    const cleanLastName = sanitize(last_name);
    const cleanMiddleName = sanitize(middle_name);
    const cleanStudentNumber = sanitize(student_number);
    const cleanContact = sanitize(contact_number);

    // Validate required fields
    if (!cleanUsername || !cleanEmail || !cleanFirstName || !cleanLastName) {
      return res.status(400).json({ message: 'First name, last name, username, and email are required.' });
    }

    // Validate email format
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ message: 'Invalid email format.' });
    }

    // Validate username format (alphanumeric, dots, underscores, 3-30 chars)
    const usernameRegex = /^[a-zA-Z0-9._]{3,30}$/;
    if (!usernameRegex.test(cleanUsername)) {
      return res.status(400).json({ message: 'Username must be 3-30 characters, letters, numbers, dots, or underscores only.' });
    }

    // Validate password strength
    if (password && password.trim().length >= 6) {
      if (password.trim().length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters.' });
      }
      if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        return res.status(400).json({ message: 'Password must contain uppercase, lowercase, and a number.' });
      }
    }

    // Check if user already exists (case-insensitive)
    let existingAlumni = await Alumni.findOne({ 
      $or: [
        { email: new RegExp(`^${cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }, 
        { username: new RegExp(`^${cleanUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      ] 
    });

    if (existingAlumni) {
      return res.status(400).json({ message: 'User already exists with this email or username' });
    }

    // Support user-chosen password or auto-generate
    const rawPassword = (password && password.trim().length >= 6)
      ? password.trim()
      : crypto.randomBytes(6).toString('hex').toUpperCase();

    // Hash password
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    const newAlumni = new Alumni({
      firstName: cleanFirstName,
      middleName: cleanMiddleName,
      lastName: cleanLastName,
      username: cleanUsername,
      studentNumber: cleanStudentNumber || 'N/A',
      birthday: new Date(birthday),
      email: cleanEmail,
      contactNumber: cleanContact,
      password: hashedPassword,
      employmentStatus: 'Unemployed' // Default as per prototype
    });

    await newAlumni.save();

    res.status(201).json({ 
      message: 'Account created successfully',
      credentials: {
        username: newAlumni.username,
        password: rawPassword // Returned once upon generation / confirmation
      }
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: 'Server Error during registration' });
  }
});

// @route   POST /api/auth/login
// @desc    Authenticate user & get token (Admin or Alumni)
router.post('/login', checkLoginRateLimit, async (req, res) => {
  try {
    let { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    username = username.trim();
    password = password.trim();

    const escapedUsername = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const userRegex = new RegExp(`^${escapedUsername}$`, 'i');

    // 1. Check if Admin (search username case-insensitively)
    let admin = await Admin.findOne({ username: userRegex });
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
        return;
      }
    }

    // 2. Check if Alumni (match username OR email case-insensitively)
    let alumni = await Alumni.findOne({
      $or: [
        { username: userRegex },
        { email: userRegex }
      ]
    });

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
    res.status(500).json({ message: 'Server Error during login' });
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

    const salt = await bcrypt.genSalt(12);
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

// @route   GET /api/auth/public-programs
// @desc    Get active programs for landing page
router.get('/public-programs', async (req, res) => {
  try {
    const Program = require('../models/Program');
    const activePrograms = await Program.find({ isActive: true }).sort({ name: 1 });
    res.json(activePrograms);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
