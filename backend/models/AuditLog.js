const mongoose = require('mongoose');

const AuditLogSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null
  },
  adminUsername: {
    type: String,
    required: true,
    default: 'system'
  },
  action: {
    type: String,
    required: true,
    enum: [
      'APPROVE_REGISTRATION',
      'REJECT_REGISTRATION',
      'APPROVE_IMPORTED_CLAIM',
      'REJECT_IMPORTED_CLAIM',
      'BULK_APPROVE',
      'BULK_DELETE',
      'DELETE_ALUMNI',
      'UPDATE_ALUMNI',
      'RESET_ALUMNI_PASSWORD',
      'IMPORT_EXCEL',
      'UNDO_IMPORT',
      'CREATE_ANNOUNCEMENT',
      'UPDATE_ANNOUNCEMENT',
      'DELETE_ANNOUNCEMENT',
      'CREATE_PROGRAM',
      'CREATE_HISTORICAL_PROGRAM',
      'UPDATE_PROGRAM',
      'DELETE_PROGRAM',
      'CREATE_PROGRAM_ALIAS',
      'DELETE_PROGRAM_ALIAS',
      'EXPORT_REPORT',
      'RETRAIN_ML_MODEL'
    ]
  },
  targetType: {
    type: String,
    default: 'ALUMNI' // ALUMNI, REGISTRATION, PROGRAM, ANNOUNCEMENT, SYSTEM
  },
  targetId: {
    type: String,
    default: null
  },
  details: {
    type: String,
    required: true
  },
  ipAddress: {
    type: String,
    default: 'unknown'
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

AuditLogSchema.index({ timestamp: -1 });
AuditLogSchema.index({ action: 1 });
AuditLogSchema.index({ adminUsername: 1 });

module.exports = mongoose.model('AuditLog', AuditLogSchema);
