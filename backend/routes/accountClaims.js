const express = require('express');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { randomBytes, randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { rateLimit } = require('express-rate-limit');
const Alumni = require('../models/Alumni');
const Claim = require('../models/ImportedAccountClaim');
const AuditLog = require('../models/AuditLog');
const Admin = require('../models/Admin');
const adminAuth = require('../middleware/adminAuth');
const { createEmailCode, resendWait } = require('../utils/emailCodes');
const { sendOtpEmail, sendClaimApprovedEmail } = require('../utils/mailer');

const router = express.Router();
const proofs = path.join(__dirname, '../uploads/proofs');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 } });
const claimLimit = rateLimit({ windowMs: 15 * 60_000, max: 25, message: { message: 'Too many attempts. Try again in 15 minutes.' } });
const placeholderEmail = /@soptracer\.dummy\.com$/i;

async function recordReview(req, action, targetId, details) {
  try {
    const admin = await Admin.findById(req.user.id).select('username').lean();
    await AuditLog.create({ adminId: req.user.id, adminUsername: admin?.username, action, targetType: 'CLAIM', targetId, details });
  } catch {
    console.warn('Could not record imported account claim review in audit log.');
  }
}

function proofExtension(buffer) {
  if (buffer.subarray(0, 5).toString() === '%PDF-') return '.pdf';
  if (buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return '.png';
  if (buffer.subarray(0, 3).toString('hex') === 'ffd8ff') return '.jpg';
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return '.webp';
  return null;
}

router.post('/code', claimLimit, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || placeholderEmail.test(email)) {
    return res.status(400).json({ message: 'Enter an email address you can receive messages at.' });
  }
  const current = await Claim.findOne({ email });
  if (current && current.state !== 'verifying') {
    return res.status(409).json({ message: 'A new claim cannot be started with this email. Contact the SOP office for help.' });
  }
  const remaining = resendWait(current);
  if (remaining) return res.status(429).json({ message: `Wait ${remaining} seconds before requesting another code.` });
  const { code, challenge } = await createEmailCode(15);
  const fields = {
    state: 'verifying', codeHash: challenge.hash, requestedAt: challenge.requestedAt, codeExpires: challenge.expiresAt,
    attempts: 0, discardAfter: new Date(Date.now() + 24 * 60 * 60_000)
  };
  let claim;
  try {
    claim = current
      ? await Claim.findOneAndUpdate({ _id: current.id, state: current.state, requestedAt: current.requestedAt }, { $set: fields, $unset: { targetAlumniId: 1, reviewedBy: 1 } }, { returnDocument: 'after' })
      : await Claim.create({ email, ...fields });
  } catch (err) {
    if (err.code !== 11000) throw err;
  }
  if (!claim) return res.status(429).json({ message: 'Another code request is in progress. Please wait and try again.' });
  const delivery = await sendOtpEmail(email, code);
  if (delivery.status === 'failed') return res.status(503).json({ message: 'The verification email couldn’t be sent. Please try again in a minute.' });
  res.json({ claimId: claim.id, devOtp: delivery.status === 'simulated' ? code : undefined });
});

router.post('/:id/submit', claimLimit, (req, res, next) => {
  upload.single('proof')(req, res, err => {
    if (err) return res.status(400).json({ message: 'Upload a single proof document up to 5 MB.' });
    next();
  });
}, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id) || typeof req.body.code !== 'string' || !/^\d{6}$/.test(req.body.code)) {
    return res.status(400).json({ message: 'Enter the six-digit verification code.' });
  }
  const ext = req.file && proofExtension(req.file.buffer);
  if (!ext) return res.status(400).json({ message: 'Attach a PDF, JPEG, PNG, or WebP document as proof.' });
  const current = await Claim.findOneAndUpdate({ _id: req.params.id, state: 'verifying', codeExpires: { $gt: new Date() }, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } }).select('+codeHash');
  if (!current?.codeHash || !await bcrypt.compare(req.body.code, current.codeHash)) {
    return res.status(400).json({ message: 'The code is incorrect or expired. Request a new code after five failed attempts.' });
  }
  const filename = `claim-${randomUUID()}${ext}`;
  const file = path.join(proofs, filename);
  await fs.mkdir(proofs, { recursive: true });
  await fs.writeFile(file, req.file.buffer, { flag: 'wx' });
  let saved;
  try {
    saved = await Claim.updateOne({ _id: current.id, state: 'verifying', codeHash: current.codeHash }, {
      $set: { state: 'pending', proofPath: `/uploads/proofs/${filename}` }, $unset: { codeHash: 1, codeExpires: 1, discardAfter: 1 }
    });
  } catch (err) {
    if (!await Claim.exists({ _id: current.id, proofPath: `/uploads/proofs/${filename}` })) await fs.unlink(file);
    throw err;
  }
  if (!saved.modifiedCount) {
    await fs.unlink(file);
    return res.status(409).json({ message: 'The claim changed while you were submitting. Request a new code if needed.' });
  }
  res.status(201).json({ message: 'Your proof was submitted for SOP staff review.' });
});

router.get('/review', adminAuth, async (_req, res) => {
  const claims = await Claim.find({ state: { $in: ['pending', 'applying'] } })
    .select('email state proofPath targetAlumniId updatedAt').sort('updatedAt').limit(100).lean();
  res.json(claims);
});

router.post('/review/:id/reject', adminAuth, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.sendStatus(404);
  const result = await Claim.updateOne({ _id: req.params.id, state: 'pending' }, { state: 'rejected', reviewedBy: req.user.id });
  if (!result.modifiedCount) return res.status(409).json({ message: 'This claim can’t be rejected in its current state.' });
  await recordReview(req, 'REJECT_IMPORTED_CLAIM', req.params.id, 'Declined imported account claim.');
  res.json({ message: 'Claim declined.' });
});

router.post('/review/:id/approve', adminAuth, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.sendStatus(404);
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  if (!username || req.body.proofReviewed !== true) return res.status(400).json({ message: 'Enter the matching imported username and confirm that you reviewed the proof.' });

  let claim = await Claim.findById(req.params.id);
  if (!claim || !['pending', 'applying', 'approved'].includes(claim.state)) return res.status(404).json({ message: 'Claim not found in the review queue.' });
  if (claim.state === 'approved') return res.json({ message: 'This claim was already approved.' });

  const alumni = await Alumni.findOne({ username }).select('email batchId requiresPasswordChange createdAt updatedAt +importedAccountClaimId');
  const alreadyLinked = alumni?.importedAccountClaimId?.equals(claim.id) && alumni.email === claim.email;
  const untouched = alumni?.createdAt && alumni.updatedAt && +alumni.createdAt === +alumni.updatedAt;
  if (!alreadyLinked && !(untouched && alumni.batchId && alumni.requiresPasswordChange && placeholderEmail.test(alumni.email))) {
    return res.status(400).json({ message: 'This flow requires an untouched imported record with a placeholder email. Use the staff-assisted recovery process for edited records.' });
  }
  if (claim.state === 'pending') {
    claim = await Claim.findOneAndUpdate({ _id: claim.id, state: 'pending' }, { state: 'applying', targetAlumniId: alumni.id, reviewedBy: req.user.id }, { returnDocument: 'after' });
  }
  if (!claim || !claim.targetAlumniId.equals(alumni.id)) return res.status(409).json({ message: 'Another reviewer is applying this claim. Refresh the review queue.' });

  if (!alreadyLinked) {
    try {
      const password = await bcrypt.hash(randomBytes(32).toString('hex'), 12);
      const result = await Alumni.updateOne({ _id: alumni.id, email: alumni.email, updatedAt: alumni.updatedAt, requiresPasswordChange: true }, {
        $set: { email: claim.email, password, isVerified: true, importedAccountClaimId: claim.id }, $unset: { passwordResetCode: 1 }
      });
      if (!result.modifiedCount && !await Alumni.exists({ _id: alumni.id, importedAccountClaimId: claim.id })) {
        await Claim.updateOne({ _id: claim.id, state: 'applying' }, { $set: { state: 'pending' }, $unset: { targetAlumniId: 1 } });
        return res.status(409).json({ message: 'The imported record changed. Refresh the queue and review the claim again.' });
      }
    } catch (err) {
      if (err.code !== 11000) throw err;
      await Claim.updateOne({ _id: claim.id, state: 'applying' }, { $set: { state: 'pending' }, $unset: { targetAlumniId: 1 } });
      return res.status(409).json({ message: 'The verified email already belongs to another account.' });
    }
  }
  const reviewed = await Claim.updateOne({ _id: claim.id, state: 'applying' }, { state: 'approved' });
  let notification;
  if (reviewed.modifiedCount) {
    await recordReview(req, 'APPROVE_IMPORTED_CLAIM', claim.id, `Linked verified email to imported record ${alumni.id}.`);
    notification = await sendClaimApprovedEmail(claim.email);
  }
  const message = 'Email linked. The alumnus can now use Forgot password to set a password.';
  res.json({ message: notification?.status === 'failed' ? `${message} The approval email could not be sent.` : message });
});

module.exports = router;
