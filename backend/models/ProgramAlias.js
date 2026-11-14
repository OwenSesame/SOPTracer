const mongoose = require('mongoose');

const ProgramAliasSchema = new mongoose.Schema({
  alias: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true
  },
  targetProgramName: {
    type: String,
    required: true,
    trim: true,
    uppercase: true
  },
  notes: {
    type: String,
    default: ''
  },
  addedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
    default: null
  },
  addedByUsername: {
    type: String,
    default: 'admin'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('ProgramAlias', ProgramAliasSchema);

