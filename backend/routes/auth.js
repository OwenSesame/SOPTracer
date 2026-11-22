const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Alumni = require('../models/Alumni');
const Admin = require('../models/Admin');
const Announcement = require('../models/Announcement');
const Program = require('../models/Program');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { sendOtpEmail, sendPasswordResetEmail } = require('../utils/mailer');
const { createEmailCode, resendWait } = require('../utils/emailCodes');
const { programQualifications } = require('../utils/qualifications');
const emailRequestLimit = require('../middleware/emailRequestLimit');
const { normalizeContactEmail, canRouteEmail, isPlaceholderEmail, EMAIL_FORMAT_MESSAGE, EMAIL_DOMAIN_MESSAGE } = require('../utils/emailAddress');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Server cannot start securely.');
  process.exit(1);
}

const verificationEmailResponse = (result, otpCode, successMessage) => ({
  message: result.status === 'failed'
    ? 'We could not send the verification email. Use Resend code to try again after the cooldown.'
    : result.status === 'simulated' ? 'A development verification code is available below.' : successMessage,
  emailDelivery: result.status,
  ...(result.status === 'simulated' ? { devOtp: otpCode } : {})
});

// Multer storage for institutional affiliation proof documents
const proofDir = path.join(__dirname, '..', 'uploads', 'proofs');
if (!fs.existsSync(proofDir)) {
  fs.mkdirSync(proofDir, { recursive: true });
}

const proofStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, proofDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const cleanExt = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext) ? ext : '.jpg';
    const uniqueSuffix = Date.now() + '-' + crypto.randomBytes(6).toString('hex');
    cb(null, `proof-${uniqueSuffix}${cleanExt}`);
  }
});

const uploadProof = multer({
  storage: proofStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Please upload a JPEG, PNG, WEBP image, or PDF document.'), false);
    }
  }
});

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
// @desc    Register new alumni account with proof of affiliation upload
router.post('/register', emailRequestLimit, uploadProof.single('proof_document'), async (req, res) => {
  const cleanupUploadedFile = () => {
    if (req.file && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (e) { /* ignore cleanup error */ }
    }
  };

  try {
    const { 
      first_name, middle_name, last_name, username, student_number,
      birthday, email, contact_number, password, confirm_password, privacy_consent,
      program_taken, year_completed, semester 
    } = req.body;

    if (!privacy_consent || privacy_consent === 'false') {
      cleanupUploadedFile();
      return res.status(400).json({ message: 'Data Privacy Consent is required.' });
    }

    // Sanitize all text inputs to strip HTML/script tags
    const cleanUsername = sanitize(username).toLowerCase();
    const cleanEmail = normalizeContactEmail(email);
    const cleanFirstName = sanitize(first_name);
    const cleanLastName = sanitize(last_name);
    const cleanMiddleName = sanitize(middle_name);
    const cleanStudentNumber = sanitize(student_number);
    const cleanContact = sanitize(contact_number);
    let cleanProgram = sanitize(program_taken);
    const cleanYear = sanitize(year_completed);
    const cleanSemester = sanitize(semester) || '1st Semester';

    // Validate required fields
    if (!cleanUsername || !cleanFirstName || !cleanLastName) {
      cleanupUploadedFile();
      return res.status(400).json({ message: 'First name, last name, and username are required.' });
    }

    if (!cleanEmail) {
      cleanupUploadedFile();
      return res.status(400).json({ message: EMAIL_FORMAT_MESSAGE });
    }

    if (!cleanProgram) {
      cleanupUploadedFile();
      return res.status(400).json({ message: 'Please select the SOP Program you completed or attended.' });
    }

    const programName = cleanProgram.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const program = await Program.findOne({ name: new RegExp(`^${programName}$`, 'i') }).select('name').lean();
    if (!program) {
      cleanupUploadedFile();
      return res.status(400).json({ message: 'This program is no longer in the registration catalog. Select another program or contact the SOP office.' });
    }
    cleanProgram = program.name;

    // Validate username format (alphanumeric, dots, underscores, 3-30 chars)
    const usernameRegex = /^[a-zA-Z0-9._]{3,30}$/;
    if (!usernameRegex.test(cleanUsername)) {
      cleanupUploadedFile();
      return res.status(400).json({ message: 'Username must be 3-30 characters, letters, numbers, dots, or underscores only.' });
    }

    const reservedUsernames = ['admin', 'administrator', 'root', 'support', 'registrar', 'earist', 'system', 'superuser', 'moderator'];
    if (reservedUsernames.includes(cleanUsername.toLowerCase())) {
      cleanupUploadedFile();
      return res.status(400).json({ message: 'That username is reserved for institutional administration. Please choose a different username.' });
    }

    // Validate password: strictly requires min 8 chars, uppercase, lowercase, number unless in dev environment with explicit test bypass
    const cleanPassword = (password || '').trim();
    if (!cleanPassword) {
      cleanupUploadedFile();
      return res.status(400).json({ message: 'Password is required.' });
    }

    if (confirm_password !== undefined && cleanPassword !== (confirm_password || '').trim()) {
      cleanupUploadedFile();
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const isBypassPassword = process.env.NODE_ENV === 'development' && cleanPassword === 'password123';
    if (!isBypassPassword) {
      if (cleanPassword.length < 8) {
        cleanupUploadedFile();
        return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
      }
      if (!/[A-Z]/.test(cleanPassword)) {
        cleanupUploadedFile();
        return res.status(400).json({ message: 'Password must contain at least one uppercase letter (A-Z).' });
      }
      if (!/[a-z]/.test(cleanPassword)) {
        cleanupUploadedFile();
        return res.status(400).json({ message: 'Password must contain at least one lowercase letter (a-z).' });
      }
      if (!/[0-9]/.test(cleanPassword)) {
        cleanupUploadedFile();
        return res.status(400).json({ message: 'Password must contain at least one number (0-9).' });
      }
    }

    if (!await canRouteEmail(cleanEmail)) {
      cleanupUploadedFile();
      return res.status(400).json({ message: EMAIL_DOMAIN_MESSAGE });
    }

    // Check if user already exists (case-insensitive)
    const emailMatch = new RegExp(`^${cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    const existingAlumni = await Alumni.findOne({
      $or: [
        { email: emailMatch },
        { approvalStatus: 'pending', 'registrationLink.email': emailMatch },
        { username: new RegExp(`^${cleanUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      ] 
    }).select('+emailVerificationCode');

    if (existingAlumni) {
      if (existingAlumni.approvalStatus === 'linked' ||
          (existingAlumni.approvalStatus === 'approved' && !emailMatch.test(existingAlumni.email))) {
        cleanupUploadedFile();
        return res.status(400).json({ message: 'That username is already taken. Choose a different username to register.' });
      }
      // 1. Account is already approved
      if (existingAlumni.approvalStatus === 'approved') {
        cleanupUploadedFile();
        return res.status(400).json({ 
          message: 'An active, approved account already exists with this email or username. Please sign in.',
          approvalStatus: 'approved'
        });
      }

      // 2. Account is already submitted and pending admin review
      if (existingAlumni.isVerified && existingAlumni.approvalStatus === 'pending') {
        cleanupUploadedFile();
        return res.status(400).json({ 
          message: 'An application with this email or username is already under review by the EARIST SOP Administration. Please wait for institutional approval or sign in to check your status.',
          approvalStatus: 'pending'
        });
      }

      const remainingSeconds = !existingAlumni.isVerified && existingAlumni.email === cleanEmail
        ? resendWait(existingAlumni.emailVerificationCode)
        : 0;
      if (remainingSeconds) {
        cleanupUploadedFile();
        return res.status(429).json({
          message: `Please wait ${remainingSeconds} second(s) before requesting another verification code.`,
          retryAfterSeconds: remainingSeconds
        });
      }

      // Conflict check against other verified accounts
      const emailConflict = await Alumni.findOne({ 
        _id: { $ne: existingAlumni._id }, 
        email: new RegExp(`^${cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        isVerified: true
      });
      const usernameConflict = await Alumni.findOne({ 
        _id: { $ne: existingAlumni._id }, 
        username: new RegExp(`^${cleanUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        isVerified: true
      });

      if (emailConflict || usernameConflict) {
        cleanupUploadedFile();
        return res.status(400).json({ message: 'That email or username is already registered and verified by another user.' });
      }

      // 3. User was previously rejected: allow resubmission with updated proof
      if (existingAlumni.approvalStatus === 'rejected') {
        if (!req.file && !existingAlumni.proofDocumentPath) {
          cleanupUploadedFile();
          return res.status(400).json({ 
            message: `Your previous application was not approved: "${existingAlumni.rejectionReason || 'Submitted proof did not match records'}". Please upload an updated proof of affiliation document to resubmit.`,
            approvalStatus: 'rejected',
            rejectionReason: existingAlumni.rejectionReason
          });
        }

        const salt = await bcrypt.genSalt(12);
        const hashedPassword = await bcrypt.hash(cleanPassword, salt);

        if (cleanFirstName) existingAlumni.firstName = cleanFirstName;
        if (cleanMiddleName !== undefined) existingAlumni.middleName = cleanMiddleName;
        if (cleanLastName) existingAlumni.lastName = cleanLastName;
        if (cleanUsername) existingAlumni.username = cleanUsername;
        if (cleanStudentNumber) existingAlumni.studentNumber = cleanStudentNumber;
        if (birthday && !isNaN(new Date(birthday).getTime())) {
          existingAlumni.birthday = new Date(birthday);
        } else if (!existingAlumni.birthday) {
          existingAlumni.birthday = new Date('2000-01-01');
        }
        if (cleanEmail) existingAlumni.email = cleanEmail;
        if (cleanContact) existingAlumni.contactNumber = cleanContact;
        if (cleanPassword) existingAlumni.password = hashedPassword;
        if (cleanProgram) existingAlumni.programTaken = cleanProgram;
        if (cleanYear) existingAlumni.yearCompleted = cleanYear;
        if (cleanSemester) existingAlumni.semester = cleanSemester;
        if (req.file) {
          existingAlumni.proofDocumentPath = `/uploads/proofs/${req.file.filename}`;
        }
        existingAlumni.approvalStatus = 'pending';
        existingAlumni.rejectionReason = undefined;
        existingAlumni.registrationDate = new Date();
        existingAlumni.requiresPasswordChange = false;

        // On resubmission, always dispatch a fresh verification OTP to verify the user's email
        const { code: otpCode, challenge } = await createEmailCode(10);
        existingAlumni.emailVerificationCode = challenge;
        existingAlumni.isVerified = false; // require OTP re-confirmation
        await existingAlumni.save();
        const mailRes = await sendOtpEmail(cleanEmail, otpCode, cleanFirstName);
        return res.status(200).json({
          ...verificationEmailResponse(mailRes, otpCode, 'Application resubmitted! Please enter the 6-digit verification code sent to your email.'),
          email: cleanEmail,
          username: existingAlumni.username,
          requiresVerification: true,
          pendingApproval: true,
          resubmitted: true
        });
      }

      const salt = await bcrypt.genSalt(12);
      const hashedPassword = await bcrypt.hash(cleanPassword, salt);

      const { code: otpCode, challenge } = await createEmailCode(10);

      existingAlumni.firstName = cleanFirstName;
      existingAlumni.middleName = cleanMiddleName;
      existingAlumni.lastName = cleanLastName;
      existingAlumni.username = cleanUsername;
      existingAlumni.studentNumber = cleanStudentNumber || 'N/A';
      existingAlumni.birthday = new Date(birthday);
      existingAlumni.email = cleanEmail;
      existingAlumni.contactNumber = cleanContact;
      existingAlumni.password = hashedPassword;
      existingAlumni.programTaken = cleanProgram;
      existingAlumni.yearCompleted = cleanYear || new Date().getFullYear().toString();
      existingAlumni.semester = cleanSemester;
      if (req.file) {
        existingAlumni.proofDocumentPath = `/uploads/proofs/${req.file.filename}`;
      } else if (!existingAlumni.proofDocumentPath) {
        return res.status(400).json({ 
          message: 'Proof of affiliation (Certificate of Completion, Student ID, or Enrollment Form) is required.' 
        });
      }
      existingAlumni.emailVerificationCode = challenge;
      existingAlumni.approvalStatus = 'pending';
      existingAlumni.requiresPasswordChange = false;

      await existingAlumni.save();
      const mailRes = await sendOtpEmail(cleanEmail, otpCode, cleanFirstName);

      return res.status(200).json({ 
        ...verificationEmailResponse(mailRes, otpCode, 'Registration details updated! Please check your email for your 6-digit verification code.'),
        email: cleanEmail,
        username: existingAlumni.username,
        requiresVerification: true,
        pendingApproval: true
      });
    }

    // Require proof file for new registrations
    if (!req.file) {
      return res.status(400).json({ 
        message: 'Proof of affiliation (Certificate of Completion, Student ID, or Enrollment Form) is required.' 
      });
    }

    // User password
    const rawPassword = cleanPassword;

    // Hash password
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    // Generate cryptographically secure 6-digit OTP (valid for 10 minutes)
    const { code: otpCode, challenge } = await createEmailCode(10);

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
      isVerified: false,
      emailVerificationCode: challenge,
      employmentStatus: 'Unknown',
      proofDocumentPath: `/uploads/proofs/${req.file.filename}`,
      programTaken: cleanProgram,
      yearCompleted: cleanYear || new Date().getFullYear().toString(),
      semester: cleanSemester,
      approvalStatus: 'pending',
      requiresPasswordChange: false
    });

    await newAlumni.save();

    // Dispatch verification email
    const mailRes = await sendOtpEmail(cleanEmail, otpCode, cleanFirstName);

    res.status(201).json({ 
      ...verificationEmailResponse(mailRes, otpCode, 'Account created! Please check your email for the 6-digit verification code.'),
      email: cleanEmail,
      username: newAlumni.username,
      requiresVerification: true,
      pendingApproval: true
    });

  } catch (err) {
    cleanupUploadedFile();
    console.error('Registration error:', err.message);
    if (err.code === 11000) {
      const duplicateField = Object.keys(err.keyPattern || {})[0] || 'credential';
      return res.status(400).json({ 
        message: `An account with that ${duplicateField === 'email' ? 'email address' : 'username'} is already registered. Please sign in or use a different ${duplicateField}.` 
      });
    }
    res.status(500).json({ message: 'Registration processing error. Please try again later.' });
  }
});

// @route   POST /api/auth/verify-otp
// @desc    Verify 6-digit email OTP and activate account (with brute-force limit)
router.post('/verify-otp', async (req, res) => {
  try {
    let { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and 6-digit OTP code are required.' });
    }

    email = (email || '').trim().toLowerCase();
    otp = (otp || '').trim();

    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const alumni = await Alumni.findOne({ email: new RegExp(`^${escapedEmail}$`, 'i') }).select('+emailVerificationCode');

    if (!alumni) {
      return res.status(404).json({ message: 'No account found with this email address.' });
    }

    if (alumni.isVerified) {
      return res.status(200).json({ message: 'Account is already verified. You can sign in directly.', alreadyVerified: true });
    }

    const challenge = alumni.emailVerificationCode;
    if (!challenge?.hash) {
      return res.status(400).json({ message: 'No active verification code found. Please request a new code.' });
    }

    // 1. Expiration check
    if (new Date() > challenge.expiresAt) {
      alumni.emailVerificationCode = null;
      await alumni.save();
      return res.status(400).json({ message: 'Verification code has expired. Please request a new code.' });
    }

    // 2. Brute-force lockout check (max 5 failed attempts per OTP)
    if ((challenge.attempts || 0) >= 5) {
      return res.status(429).json({ message: 'Too many incorrect attempts. For your security, this verification code has been invalidated. Please request a new code.' });
    }

    // 3. Cryptographic hash comparison
    const isMatch = await bcrypt.compare(otp, challenge.hash);
    if (!isMatch) {
      challenge.attempts = (challenge.attempts || 0) + 1;
      await alumni.save();
      const remaining = Math.max(0, 5 - challenge.attempts);
      return res.status(400).json({ 
        message: remaining > 0 
          ? `Invalid verification code. You have ${remaining} attempt(s) remaining.` 
          : 'Too many incorrect attempts. Please request a new code.'
      });
    }

    // OTP verified successfully: mark verified, queue for administrative approval, and wipe sensitive OTP fields
    alumni.isVerified = true;
    alumni.approvalStatus = 'pending';
    alumni.requiresPasswordChange = false;
    alumni.emailVerificationCode = null;
    await alumni.save();

    // Check if account is still awaiting institutional proof approval
    if (alumni.approvalStatus === 'pending') {
      return res.json({
        message: 'Email successfully verified! Your proof of affiliation has been submitted to the EARIST SOP Administration for review. You will receive an email once your application is approved.',
        pendingApproval: true,
        email: alumni.email
      });
    }

    // Auto-login: generate JWT token (only if already approved)
    const payload = {
      user: { id: alumni.id, role: 'alumni' }
    };

    jwt.sign(payload, JWT_SECRET, { expiresIn: '10h' }, (err, token) => {
      if (err) throw err;
      return res.json({
        message: 'Email successfully verified! Welcome to SOPTracer.',
        token,
        role: 'alumni',
        user: {
          id: alumni.id,
          username: alumni.username,
          firstName: alumni.firstName,
          lastName: alumni.lastName,
          email: alumni.email,
          employmentStatus: alumni.employmentStatus
        }
      });
    });

  } catch (err) {
    console.error('Verify OTP error:', err.message);
    res.status(500).json({ message: 'Server error during OTP verification.' });
  }
});

// @route   POST /api/auth/resend-otp
// @desc    Resend fresh 6-digit OTP to alumni email (with 60-second flood protection)
router.post('/resend-otp', emailRequestLimit, async (req, res) => {
  try {
    let { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email address is required.' });
    }

    email = (email || '').trim().toLowerCase();
    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const alumni = await Alumni.findOne({ email: new RegExp(`^${escapedEmail}$`, 'i') }).select('+emailVerificationCode');

    if (!alumni) {
      return res.status(404).json({ message: 'No account found with this email.' });
    }

    if (alumni.isVerified) {
      return res.status(400).json({ message: 'This account is already verified. You can sign in directly.' });
    }

    const remainingSeconds = resendWait(alumni.emailVerificationCode);
    if (remainingSeconds) {
      return res.status(429).json({
        message: `Please wait ${remainingSeconds} second(s) before requesting another verification code.`,
        retryAfterSeconds: remainingSeconds
      });
    }

    const { code: otpCode, challenge } = await createEmailCode(10);
    alumni.emailVerificationCode = challenge;
    await alumni.save();

    const mailRes = await sendOtpEmail(alumni.email, otpCode, alumni.firstName);

    return res.status(mailRes.status === 'failed' ? 503 : 200).json({
      ...verificationEmailResponse(mailRes, otpCode, 'A new verification code was submitted for email delivery.'),
      retryAfterSeconds: 60
    });
  } catch (err) {
    console.error('Resend OTP error:', err.message);
    res.status(500).json({ message: 'Server error resending verification code.' });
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
      approvalStatus: { $ne: 'linked' },
      $or: [
        { username: userRegex },
        { email: userRegex },
        { approvalStatus: 'pending', 'registrationLink.email': userRegex }
      ]
    });

    if (alumni) {
      const isMatch = await bcrypt.compare(password, alumni.password);
      if (isMatch) {
        if (alumni.isVerified === false) {
          return res.status(403).json({
            message: 'Your email address is not yet verified. Please enter the verification code sent to your email.',
            requiresVerification: true,
            email: alumni.email
          });
        }

        if (alumni.approvalStatus === 'pending') {
          return res.status(403).json({
            message: 'Your registration is currently under review by the EARIST SOP Administration. You will be able to sign in once your proof of enrollment is approved.',
            approvalStatus: 'pending'
          });
        }

        if (alumni.approvalStatus === 'rejected') {
          return res.status(403).json({
            message: `Your registration was not approved: ${alumni.rejectionReason || 'Submitted proof did not match institutional records.'}`,
            approvalStatus: 'rejected',
            rejectionReason: alumni.rejectionReason
          });
        }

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
    const { newPassword, currentPassword } = req.body;
    const cleanNewPassword = (newPassword || '').trim();
    
    if (!cleanNewPassword) {
      return res.status(400).json({ message: 'New password is required.' });
    }

    const isBypass = process.env.NODE_ENV === 'development' && cleanNewPassword === 'password123';
    if (!isBypass) {
      if (cleanNewPassword.length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
      }
      if (!/[A-Z]/.test(cleanNewPassword)) {
        return res.status(400).json({ message: 'Password must contain at least one uppercase letter (A-Z).' });
      }
      if (!/[a-z]/.test(cleanNewPassword)) {
        return res.status(400).json({ message: 'Password must contain at least one lowercase letter (a-z).' });
      }
      if (!/[0-9]/.test(cleanNewPassword)) {
        return res.status(400).json({ message: 'Password must contain at least one number (0-9).' });
      }
    }

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(cleanNewPassword, salt);

    if (req.user.role === 'alumni') {
      const alumni = await Alumni.findById(req.user.id);
      if (!alumni) return res.status(404).json({ message: 'Alumni record not found.' });
      if (currentPassword) {
        const isMatch = await bcrypt.compare(currentPassword.trim(), alumni.password);
        if (!isMatch) {
          return res.status(400).json({ message: 'Current password does not match.' });
        }
      }
      alumni.password = hashedPassword;
      alumni.requiresPasswordChange = false;
      await alumni.save();
      return res.json({ message: 'Password updated successfully. You are now secure.' });
    } else if (req.user.role === 'admin') {
      const admin = await Admin.findById(req.user.id);
      if (!admin) return res.status(404).json({ message: 'Administrator record not found.' });
      if (currentPassword) {
        const isMatch = await bcrypt.compare(currentPassword.trim(), admin.password);
        if (!isMatch) {
          return res.status(400).json({ message: 'Current password does not match.' });
        }
      }
      admin.password = hashedPassword;
      await admin.save();
      return res.json({ message: 'Admin password updated successfully.' });
    }

    return res.status(400).json({ message: 'Invalid role.' });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/auth/forgot-password
// @desc    Initiate self-service password reset by dispatching a 6-digit OTP to user's registered email
router.post('/forgot-password', emailRequestLimit, async (req, res) => {
  try {
    const { identifier } = req.body;
    const cleanId = typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';

    if (!cleanId) {
      return res.status(400).json({ message: 'Please provide your registered email address or username.' });
    }

    // Search alumni by email or username
    const alumni = await Alumni.findOne({
      approvalStatus: { $ne: 'linked' },
      $or: [
        { email: cleanId },
        { username: cleanId },
        { approvalStatus: 'pending', 'registrationLink.email': cleanId }
      ]
    }).select('+passwordResetCode +registrationLink');

    if (!alumni) {
      return res.status(404).json({ 
        message: 'No account found with that email or username. Check your spelling or register if you have never signed in.'
      });
    }

    if (alumni.registrationLink) {
      return res.status(409).json({ message: 'Your registration is still under staff review. Wait for the approval email before resetting a password.' });
    }

    if (isPlaceholderEmail(alumni.email)) {
      return res.status(409).json({ message: 'This account has no recovery email. Register with your student number and an email you can access so SOP staff can review your record.' });
    }

    const remainingSeconds = resendWait(alumni.passwordResetCode);
    if (remainingSeconds) {
      return res.status(429).json({
        message: `Please wait ${remainingSeconds} second(s) before requesting another reset code.`,
        retryAfterSeconds: remainingSeconds
      });
    }

    const { code: otpCode, challenge } = await createEmailCode(15);
    alumni.passwordResetCode = challenge;
    await alumni.save();

    // Dispatch email
    const mailResult = await sendPasswordResetEmail(alumni.email, otpCode, alumni.firstName);

    if (mailResult.status === 'failed') {
      return res.status(503).json({ message: 'We could not send the password reset email. Please try again later.' });
    }

    // Masked email for display: j***e@example.com
    const emailParts = alumni.email.split('@');
    const maskedName = emailParts[0].length <= 2 
      ? emailParts[0][0] + '***' 
      : emailParts[0][0] + '***' + emailParts[0][emailParts[0].length - 1];
    const maskedEmail = `${maskedName}@${emailParts[1]}`;

    return res.json({
      message: mailResult.status === 'simulated' ? 'A development reset code is available below.'
        : `A 6-digit password reset code was submitted for delivery to ${maskedEmail}.`,
      targetEmail: alumni.email,
      maskedEmail,
      devOtp: mailResult.status === 'simulated' ? otpCode : undefined
    });

  } catch (err) {
    console.error('Error in /forgot-password:', err.message);
    res.status(500).json({ message: 'Server error processing password reset request.' });
  }
});

// @route   POST /api/auth/reset-password
// @desc    Verify OTP and update user's password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, otpCode, newPassword } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otpCode || '').trim();
    const cleanPass = (newPassword || '').trim();

    if (!cleanEmail || !cleanOtp || !cleanPass) {
      return res.status(400).json({ message: 'Email, verification code, and new password are required.' });
    }

    const alumni = await Alumni.findOne({ email: cleanEmail }).select('+passwordResetCode');
    if (!alumni) {
      return res.status(404).json({ message: 'Account not found.' });
    }

    const challenge = alumni.passwordResetCode;
    if (!challenge?.hash || new Date() > challenge.expiresAt) {
      return res.status(400).json({ message: 'No active password reset code. Please request a new one.' });
    }
    if ((challenge.attempts || 0) >= 5) {
      return res.status(429).json({ message: 'Too many failed attempts. Please request a new reset code.' });
    }
    const isMatch = await bcrypt.compare(cleanOtp, challenge.hash);

    if (!isMatch) {
      challenge.attempts = (challenge.attempts || 0) + 1;
      await alumni.save();
      const remaining = 5 - challenge.attempts;
      return res.status(400).json({ 
        message: remaining > 0 
          ? `Invalid 6-digit verification code. ${remaining} attempt(s) remaining.` 
          : 'Too many failed attempts. This code has been revoked. Please request a new one.' 
      });
    }

    // Password Complexity Validation
    if (cleanPass.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }
    if (!/[A-Z]/.test(cleanPass)) {
      return res.status(400).json({ message: 'Password must contain at least one uppercase letter (A-Z).' });
    }
    if (!/[a-z]/.test(cleanPass)) {
      return res.status(400).json({ message: 'Password must contain at least one lowercase letter (a-z).' });
    }
    if (!/[0-9]/.test(cleanPass)) {
      return res.status(400).json({ message: 'Password must contain at least one number (0-9).' });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(cleanPass, salt);

    alumni.password = hashedPassword;
    alumni.passwordResetCode = null;
    alumni.requiresPasswordChange = false;
    await alumni.save();

    return res.json({
      success: true,
      message: 'Password successfully updated! You can now log in with your new credentials.'
    });

  } catch (err) {
    console.error('Error in /reset-password:', err.message);
    res.status(500).json({ message: 'Server error updating password.' });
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
    if (req.query.scope === 'registration') {
      const programs = await Program.find().select('name categoryLabel isActive').sort({ isActive: -1, name: 1 });
      return res.json(programs);
    }
    const activePrograms = await Program.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json(activePrograms.map(program => {
      const { suggestion, options } = programQualifications(program);
      return { ...program, qualificationSuggestion: suggestion, qualificationOptions: options };
    }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/auth/public-stats
// @desc    Get aggregate institutional stats for landing page
router.get('/public-stats', async (req, res) => {
  try {
    const Program = require('../models/Program');
    const totalAlumni = await Alumni.countDocuments({ isApproved: { $ne: false } });
    const employedAlumni = await Alumni.countDocuments({
      isApproved: { $ne: false },
      employmentStatus: 'Employed'
    });
    const totalPrograms = await Program.countDocuments({ isActive: true });

    const fallbackAlumni = totalAlumni > 0 ? totalAlumni : 786;
    const fallbackPrograms = totalPrograms > 0 ? totalPrograms : 26;
    const employmentYield = fallbackAlumni > 0 
      ? Number(((employedAlumni / fallbackAlumni) * 100).toFixed(1))
      : 70.6;

    res.json({
      alumniCount: fallbackAlumni,
      programsCount: fallbackPrograms,
      employmentYield: employmentYield > 0 ? employmentYield : 70.6,
      civicAccess: '100%'
    });
  } catch (err) {
    console.error('Error fetching public stats:', err.message);
    res.json({
      alumniCount: 786,
      programsCount: 26,
      employmentYield: 70.6,
      civicAccess: '100%'
    });
  }
});

module.exports = router;
