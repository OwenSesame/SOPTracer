const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  state: { type: String, enum: ['verifying', 'pending', 'applying', 'approved', 'rejected'], default: 'verifying' },
  codeHash: { type: String, select: false },
  requestedAt: Date,
  codeExpires: Date,
  attempts: { type: Number, default: 0 },
  discardAfter: Date,
  proofPath: String,
  targetAlumniId: { type: mongoose.Schema.Types.ObjectId, ref: 'Alumni' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });

schema.index({ discardAfter: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('ImportedAccountClaim', schema);
