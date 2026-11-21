const mongoose = require('mongoose');

const importBatchSchema = new mongoose.Schema({
  fingerprint: { type: String, required: true },
  adminId: { type: mongoose.Schema.Types.ObjectId, required: true },
  status: { type: String, enum: ['writing', 'complete', 'failed', 'undone'], required: true },
  imported: { type: Number, default: 0 },
  skipped: { type: Number, default: 0 },
  discarded: { type: Number, default: 0 }
}, { timestamps: true });

importBatchSchema.index({ adminId: 1, createdAt: -1 });
importBatchSchema.index({ fingerprint: 1 }, { unique: true, partialFilterExpression: { status: 'writing' } });

module.exports = mongoose.model('ImportBatch', importBatchSchema);
