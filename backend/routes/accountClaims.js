const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const Alumni = require('../models/Alumni');
const Claim = require('../models/ImportedAccountClaim');
const AuditLog = require('../models/AuditLog');
const Admin = require('../models/Admin');
const adminAuth = require('../middleware/adminAuth');
const { canClaimImportedAccount } = require('../utils/importedAccountRecovery');
const { sendClaimApprovedEmail, sendClaimDeclinedEmail } = require('../utils/mailer');

const router = express.Router();

async function recordReview(req, action, targetId, details) {
  try {
    const admin = await Admin.findById(req.user.id).select('username').lean();
    await AuditLog.create({ adminId: req.user.id, adminUsername: admin?.username, action, targetType: 'CLAIM', targetId, details });
  } catch {
    console.warn('Could not record imported account claim review in audit log.');
  }
}

router.post(['/code', '/:id/submit'], (_req, res) => {
  res.status(410).json({
    message: 'Imported account claims now go through alumni registration.',
    registrationPath: '/register'
  });
});

router.get('/review', adminAuth, async (_req, res) => {
  const claims = await Claim.find({ state: { $in: ['pending', 'applying'] } })
    .select('email state proofPath targetAlumniId updatedAt').sort('updatedAt').limit(100).lean();
  res.json(claims);
});

router.post('/review/:id/reject', adminAuth, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.sendStatus(404);
  const nextStep = req.body?.nextStep ?? 'contact_office';
  if (!['register', 'contact_office'].includes(nextStep)) {
    return res.status(400).json({ message: 'Choose a next step for the alumnus.' });
  }
  const claim = await Claim.findOneAndUpdate(
    { _id: req.params.id, state: 'pending' },
    { $set: { state: 'rejected', reviewedBy: req.user.id } },
    { returnDocument: 'after', projection: { email: 1 } }
  );
  if (!claim) return res.status(409).json({ message: 'This claim has already left the review queue.' });
  await recordReview(req, 'REJECT_IMPORTED_CLAIM', req.params.id,
    nextStep === 'register' ? 'No matching record. Advised registration.' : 'Declined claim. Referred to the SOP office.');
  const delivery = await sendClaimDeclinedEmail(claim.email, nextStep);
  res.json({ message: 'Claim declined.', emailDelivery: delivery.status });
});

router.post('/review/:id/approve', adminAuth, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.sendStatus(404);
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  if (!username || req.body.proofReviewed !== true) return res.status(400).json({ message: 'Enter the matching imported username and confirm that you reviewed the proof.' });

  let claim = await Claim.findById(req.params.id);
  if (!claim || !['pending', 'applying', 'approved'].includes(claim.state)) return res.status(404).json({ message: 'Claim not found in the review queue.' });
  if (claim.state === 'approved') return res.json({ message: 'This claim was already approved.' });

  const alumni = await Alumni.findOne({ username }).select('email batchId approvalStatus requiresPasswordChange updatedAt +importedAccountClaimId +registrationSourceId');
  const alreadyLinked = alumni?.importedAccountClaimId?.equals(claim.id) && alumni.email === claim.email;
  if (!alreadyLinked && await Alumni.exists({ approvalStatus: 'pending', 'registrationLink.email': claim.email })) {
    return res.status(409).json({ message: 'This email is already being linked from a verified registration.' });
  }
  if (!alreadyLinked && (!canClaimImportedAccount(alumni) || alumni.registrationSourceId)) {
    return res.status(400).json({ message: 'This record is not eligible for an imported-account claim. Use the staff-assisted recovery process.' });
  }
  if (claim.state === 'pending') {
    claim = await Claim.findOneAndUpdate({ _id: claim.id, state: 'pending' }, { state: 'applying', targetAlumniId: alumni.id, reviewedBy: req.user.id }, { returnDocument: 'after' });
  }
  if (!claim?.targetAlumniId?.equals(alumni.id)) return res.status(409).json({ message: 'Another reviewer is applying this claim. Refresh the review queue.' });

  if (!alreadyLinked) {
    try {
      const password = await bcrypt.hash(randomBytes(32).toString('hex'), 12);
      const result = await Alumni.updateOne({
        _id: alumni.id, email: alumni.email, batchId: alumni.batchId, approvalStatus: 'approved',
        updatedAt: alumni.updatedAt, requiresPasswordChange: true, importedAccountClaimId: null, registrationSourceId: null
      }, {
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
