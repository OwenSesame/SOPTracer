const mongoose = require('mongoose');

const AlumniProgramSchema = new mongoose.Schema({
  alumniId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Alumni',
    required: true
  },
  programTaken: {
    type: String,
    required: true
  },
  tesdaCertification: {
    type: String
  },
  tracerSource: { type: String, enum: ['spreadsheet'] },
  certificatePath: {
    type: String
  },
  yearGraduated: {
    type: String,
    required() { return !this.batchId && !this.approvalLink; }
  },
  approvalLink: { type: Boolean },
  semester: {
    type: String,
    default: 'N/A'
  },
  
  // Track A: Dual-Track Questionnaire Fields (Present SOP Takers)
  timeSpentSOP: { type: String, default: 'N/A' }, // e.g. '1-3 months'
  isCompleted: { type: Boolean, default: true },
  attainedSkills: [{ type: String }],
  assessmentResult: { type: String, enum: ['Competent', 'Pending', 'Not Yet Assessed', 'N/A'], default: 'N/A' },
  trainingSatisfaction: { type: Number, min: 1, max: 5, default: 3 }, // 1 to 5 scale

  addedAt: {
    type: Date,
    default: Date.now
  },
  batchId: {
    type: String,
    default: null
  }
});

// --- DB Indexes for Fast Aggregation ---
AlumniProgramSchema.index({ yearGraduated: 1 });
AlumniProgramSchema.index({ programTaken: 1 });
AlumniProgramSchema.index({ alumniId: 1 });
AlumniProgramSchema.index({ batchId: 1 });
AlumniProgramSchema.index({ alumniId: 1, programTaken: 1 }, {
  unique: true,
  partialFilterExpression: { approvalLink: true }
});

module.exports = mongoose.model('AlumniProgram', AlumniProgramSchema);
