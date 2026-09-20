const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Alumni = require('../models/Alumni');
const Admin = require('../models/Admin');

// Temporary JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_development_only';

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

    // Generate Default Password: Last name, uppercase, removing all spaces
    const cleanLastName = last_name.replace(/\s+/g, '');
    const rawPassword = cleanLastName.toUpperCase();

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
router.post('/login', async (req, res) => {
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
              imagePath: alumni.imagePath
            } 
          });
        });
        return;
      }
    }

    // If neither matched or password failed
    return res.status(400).json({ message: 'Invalid Credentials' });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
