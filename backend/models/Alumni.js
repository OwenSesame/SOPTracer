const mongoose = require('mongoose');

const AlumniSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  studentNumber: { type: String, default: 'N/A' },
  firstName: { type: String, required: true },
  middleName: { type: String },
  lastName: { type: String, required: true },
  birthday: { type: Date, required: true },
  email: { type: String, required: true, unique: true },
  contactNumber: { type: String, required: true },
  imagePath: { type: String },
  password: { type: String, required: true },
  requiresPasswordChange: { type: Boolean, default: false },
  isVerified: { type: Boolean, default: false },
  otpCode: { type: String, default: null },
  otpExpires: { type: Date, default: null },
  otpAttempts: { type: Number, default: 0 },
  otpLastSent: { type: Date, default: null },
  employmentStatus: { type: String, default: 'Unemployed' },
  companyName: { type: String, default: '' },
  jobTitle: { type: String, default: '' },
  employmentForm: { type: String }, // e.g., Private, Public
  employmentStage: { type: String }, // e.g., Local, Abroad
  
  // Proof of Affiliation & Admin Verification
  proofDocumentPath: { type: String, default: null },
  programTaken: { type: String, default: null },
  yearCompleted: { type: String, default: null },
  semester: { type: String, default: '1st Semester' },
  approvalStatus: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected'], 
    default: 'pending' 
  },
  rejectionReason: { type: String, default: null },
  approvedAt: { type: Date, default: null },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  
  // Track B: Dual-Track Questionnaire Fields (SOP Graduates Tracer)
  userType: { type: String, enum: ['present_taker', 'graduate'], default: 'graduate' },
  timeframeToJob: { type: String, enum: ['<1_month', '1-3_months', '3-6_months', '6-12_months', '12+_months', 'N/A'], default: 'N/A' },
  salaryRange: { type: String, enum: ['under_10k', '10k_20k', '20k_35k', 'above_35k', 'N/A'], default: 'N/A' },
  jobStability: { type: Number, min: 1, max: 5, default: 3 }, // 1 to 5 scale
  employmentType: { type: String, enum: ['Regular', 'Contractual', 'Casual', 'Self-Employed', 'N/A'], default: 'N/A' },
  fieldRelevance: { type: Number, min: 1, max: 5, default: 3 }, // 1 to 5 scale

  // Employed Career History Records
  employmentHistory: [{
    companyName: { type: String, required: true },
    jobTitle: { type: String, required: true },
    employmentForm: { type: String, default: 'Private Sector' },
    employmentStage: { type: String, default: 'Entry Level' },
    employmentType: { type: String, default: 'Regular' },
    salaryRange: { type: String, default: '20k_35k' },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: 'Present' },
    isCurrent: { type: Boolean, default: true },
    jobStability: { type: Number, min: 1, max: 5, default: 4 },
    fieldRelevance: { type: Number, min: 1, max: 5, default: 4 },
    createdAt: { type: Date, default: Date.now }
  }],

  registrationDate: { type: Date, default: Date.now },
  testimonial: { type: String },
  batchId: { type: String, default: null },
  savedResumeHtml: { type: String, default: '' }
});

// --- DB Indexes for Fast Queries ---
AlumniSchema.index({ employmentStatus: 1 });
AlumniSchema.index({ batchId: 1 });
AlumniSchema.index({ approvalStatus: 1 });
AlumniSchema.index({ isVerified: 1 });
AlumniSchema.index({ registrationDate: -1 });
AlumniSchema.index({ studentNumber: 1 });

module.exports = mongoose.model('Alumni', AlumniSchema);
