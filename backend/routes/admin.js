const { readSpreadsheetBirthday, readSpreadsheetYear, withoutSpreadsheetYear, readGraduationYear } = require('../utils/spreadsheetDates');
const { pendingVerified, approveRegistration, rejectRegistration, describeRegistrations } = require('../services/registrationReview');
const express = require('express');
const router = express.Router();
const analytics = require('../utils/analyticsClient');
const { buildProgramCatalogMap, getProgramImpactMetrics, getProgramImpactLeaderboard } = require('../services/programImpact');
const { registryQuery, programFilters, registryPrimaryProgram } = require('../utils/registryQuery');
const { createHash, randomBytes } = require('node:crypto');
const ImportBatch = require('../models/ImportBatch');
const { spreadsheetEmployment, spreadsheetCertificate } = require('../utils/spreadsheetEmployment');
const adminAuth = require('../middleware/adminAuth');
const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');
const Announcement = require('../models/Announcement');
const Program = require('../models/Program');
const ProgramAlias = require('../models/ProgramAlias');
const AuditLog = require('../models/AuditLog');
const mongoose = require('mongoose');
const multer = require('multer');
const xlsx = require('xlsx');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const { sendApprovalEmail, sendRejectionEmail } = require('../utils/mailer');

const logAdminAction = async ({ req, action, targetType, targetId, details }) => {
  try {
    const ip = req ? (req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || 'unknown') : 'unknown';
    await AuditLog.create({
      adminId: req?.user?.id || null,
      adminUsername: req?.user?.username || 'admin',
      action,
      targetType: targetType || 'SYSTEM',
      targetId: targetId ? targetId.toString() : null,
      details,
      ipAddress: typeof ip === 'string' ? ip.split(',')[0].trim() : 'unknown'
    });
  } catch (err) {
    console.error('Audit Log Error:', err.message);
  }
};

// Data Privacy Act (RA 10173 Section 11 & 16) Physical Disk Scrubbing Helper
const scrubAlumniDiskAssets = (alumniRecord) => {
  if (!alumniRecord) return;
  try {
    // 1. Scrub verification proof documents
    if (alumniRecord.proofDocumentPath) {
      const proofFile = path.resolve(__dirname, '..', alumniRecord.proofDocumentPath);
      if (fs.existsSync(proofFile)) {
        try { fs.unlinkSync(proofFile); } catch (e) { /* file already removed */ }
      }
    }
    // 2. Scrub user profile avatar folder
    const profileDir = path.resolve(__dirname, '..', 'uploads', 'profile', alumniRecord._id.toString());
    if (fs.existsSync(profileDir)) {
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
    }
    // 3. Scrub direct imagePath file if stored outside user profile folder
    if (alumniRecord.imagePath) {
      const avatarFile = path.resolve(__dirname, '..', alumniRecord.imagePath);
      if (fs.existsSync(avatarFile)) {
        try { fs.unlinkSync(avatarFile); } catch (e) { /* ignore */ }
      }
    }
  } catch (cleanErr) {
    console.warn(`[DISK SCRUB WARN for ${alumniRecord._id}]:`, cleanErr.message);
  }
};

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const diskStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'announcement-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadImage = multer({ 
  storage: diskStorage, 
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images are allowed'));
    }
  }
});

// Shared helper: load all persistent Program Alias mappings keyed by uppercase alias
const buildSavedAliasMap = async () => {
  const aliases = await ProgramAlias.find({}).lean();
  const aliasMap = new Map();
  aliases.forEach((a) => {
    if (a && a.alias && a.targetProgramName) {
      aliasMap.set(a.alias.trim().toUpperCase(), a.targetProgramName.trim().toUpperCase());
    }
  });
  return aliasMap;
};

// @route   GET /api/admin/metrics
// @desc    Get dashboard metrics (registry counts, employment status, etc.)
router.get('/metrics', adminAuth, async (req, res) => {
  try {


    const { program, year, semester } = req.query;

    // Gather distinct years, semesters, and all program names for the filter dropdowns
    const distinctYears = await AlumniProgram.distinct('yearGraduated', { yearGraduated: { $nin: [null, ''] } });
    distinctYears.sort((a, b) => {
      const yearA = parseInt(String(a).split('-')[0], 10) || 0;
      const yearB = parseInt(String(b).split('-')[0], 10) || 0;
      return yearB - yearA || String(b).localeCompare(String(a));
    });
    
    const distinctSemesters = await AlumniProgram.distinct('semester');
    distinctSemesters.sort();

    const distinctProgramsRaw = await AlumniProgram.distinct('programTaken');
    const distinctPrograms = [...new Set(
      distinctProgramsRaw.map(p => (p || '').toString().trim()).filter(Boolean)
    )].sort((a, b) => a.localeCompare(b));

    // Filter Logic
    let matchingAlumniIds = null;
    let programMatch = {};
    if (program) programMatch.programTaken = program;
    if (year) {
      const escapedYear = year.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-]/g, '\\s*-\\s*');
      programMatch.yearGraduated = { $regex: new RegExp(escapedYear, 'i') };
    }
    if (semester) programMatch.semester = semester;

    if (Object.keys(programMatch).length > 0) {
      const matchedPrograms = await AlumniProgram.find(programMatch).select('alumniId');
      matchingAlumniIds = [...new Set(matchedPrograms.map(p => p.alumniId.toString()))];
    }
    
    let baseMatch = { approvalStatus: 'approved' };
    if (matchingAlumniIds !== null) {
      baseMatch._id = { $in: matchingAlumniIds.map(id => new mongoose.Types.ObjectId(id)) };
    }

    const totalAlumni = await Alumni.countDocuments(baseMatch);
    const employedCount = await Alumni.countDocuments({ ...baseMatch, employmentStatus: 'Employed' });
    const unemployedCount = await Alumni.countDocuments({ ...baseMatch, employmentStatus: 'Unemployed' });
    const approvedProgramCohort = [
      ...(baseMatch._id ? [{ $match: { alumniId: baseMatch._id } }] : []),
      { $lookup: {
        from: Alumni.collection.name,
        localField: 'alumniId',
        foreignField: '_id',
        pipeline: [{ $match: { approvalStatus: 'approved' } }, { $project: { _id: 1 } }],
        as: 'approvedAlumni'
      } },
      { $match: { 'approvedAlumni.0': { $exists: true } } }
    ];

    // Program Distribution (Bar Chart - reads all recorded program tracks & historical cohorts)
    const programAggregation = await AlumniProgram.aggregate([
      { $match: { programTaken: { $nin: [null, ''] } } },
      ...approvedProgramCohort,
      { $group: { _id: '$programTaken', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } }
    ]);

    // TESDA Certification (Bar Chart)
    const tesdaAggregation = await AlumniProgram.aggregate([
      ...approvedProgramCohort,
      {
        $group: {
          _id: null,
          certified: { $sum: { $cond: [{ $and: [{ $ne: ['$tesdaCertification', null] }, { $ne: ['$tesdaCertification', 'None'] }, { $ne: ['$tesdaCertification', ''] }] }, 1, 0] } },
          uncertified: { $sum: { $cond: [{ $or: [{ $eq: ['$tesdaCertification', null] }, { $eq: ['$tesdaCertification', 'None'] }, { $eq: ['$tesdaCertification', ''] }] }, 1, 0] } }
        }
      }
    ]);
    const tesdaStats = tesdaAggregation.length > 0 ? tesdaAggregation[0] : { certified: 0, uncertified: 0 };

    // Graduation Timeline (Line Chart)
    const timelineAggregation = await AlumniProgram.aggregate([
      ...approvedProgramCohort,
      { $match: { yearGraduated: { $ne: null } } },
      { $group: { _id: '$yearGraduated', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    // Employed Career Analytics (Alters & enriches system metrics)
    const careerAggregation = await Alumni.aggregate([
      { $match: { ...baseMatch, employmentStatus: 'Employed' } },
      {
        $facet: {
          salaryDist: [
            { $group: { _id: '$salaryRange', count: { $sum: 1 } } }
          ],
          sectorDist: [
            { $group: { _id: '$employmentForm', count: { $sum: 1 } } }
          ],
          stageDist: [
            { $group: { _id: '$employmentStage', count: { $sum: 1 } } }
          ],
          timeframeDist: [
            { $group: { _id: '$timeframeToJob', count: { $sum: 1 } } }
          ],
          employmentTypeDist: [
            { $group: { _id: '$employmentType', count: { $sum: 1 } } }
          ],
          averages: [
            {
              $group: {
                _id: null,
                avgStability: { $avg: '$jobStability' },
                avgFieldRelevance: { $avg: '$fieldRelevance' }
              }
            }
          ]
        }
      }
    ]);

    const averages = careerAggregation[0]?.averages[0];
    const careerStats = careerAggregation.length > 0 ? {
      salaryDistribution: careerAggregation[0].salaryDist.filter(s => s._id && s._id !== 'N/A'),
      sectorDistribution: careerAggregation[0].sectorDist.filter(s => s._id && s._id !== 'N/A'),
      stageDistribution: careerAggregation[0].stageDist.filter(s => s._id && s._id !== 'N/A'),
      timeframeDistribution: careerAggregation[0].timeframeDist.filter(s => s._id && s._id !== 'N/A'),
      employmentTypeDistribution: careerAggregation[0].employmentTypeDist.filter(s => s._id && s._id !== 'N/A'),
      avgStability: averages?.avgStability == null ? null : Number(averages.avgStability.toFixed(1)),
      avgFieldRelevance: averages?.avgFieldRelevance == null ? null : Number(averages.avgFieldRelevance.toFixed(1))
    } : {
      salaryDistribution: [],
      sectorDistribution: [],
      stageDistribution: [],
      timeframeDistribution: [],
      employmentTypeDistribution: [],
      avgStability: null,
      avgFieldRelevance: null
    };

    res.json({
      totalAlumni,
      employmentStats: { employed: employedCount, unemployed: unemployedCount, unknown: totalAlumni - employedCount - unemployedCount },
      tesdaStats,
      timelineStats: timelineAggregation,
      programDistribution: programAggregation,
      careerStats,
      distinctYears,
      distinctSemesters,
      distinctPrograms
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/admin/employed-history
// @desc    Get comprehensive career history records of employed alumni
router.get('/employed-history', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const { program, year, semester } = req.query;

    let matchingAlumniIds = null;
    let programMatch = {};
    if (program) programMatch.programTaken = program;
    if (year) {
      const escapedYear = year.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-]/g, '\\s*-\\s*');
      programMatch.yearGraduated = { $regex: new RegExp(escapedYear, 'i') };
    }
    if (semester) programMatch.semester = semester;

    if (Object.keys(programMatch).length > 0) {
      const matchedPrograms = await AlumniProgram.find(programMatch).select('alumniId');
      matchingAlumniIds = [...new Set(matchedPrograms.map(p => p.alumniId.toString()))];
    }

    let query = { employmentStatus: 'Employed', approvalStatus: 'approved' };
    if (matchingAlumniIds !== null) {
      query._id = { $in: matchingAlumniIds.map(id => new mongoose.Types.ObjectId(id)) };
    }

    const employedAlumni = await Alumni.aggregate([
      { $match: query },
      {
        $lookup: {
          from: 'alumniprograms',
          localField: '_id',
          foreignField: 'alumniId',
          as: 'programs'
        }
      },
      {
        $project: {
          firstName: 1,
          lastName: 1,
          middleName: 1,
          username: 1,
          email: 1,
          studentNumber: 1,
          imagePath: 1,
          employmentStatus: 1,
          employmentForm: 1,
          employmentStage: 1,
          employmentType: 1,
          salaryRange: 1,
          timeframeToJob: 1,
          jobStability: 1,
          fieldRelevance: 1,
          employmentHistory: 1,
          programs: 1,
          registrationDate: 1
        }
      },
      { $sort: { registrationDate: -1 } }
    ]);

    res.json(employedAlumni);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/admin/registry
// @desc    Get list of all alumni for the registry tab
router.get('/registry', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const pipeline = registryQuery(req.query);
    if (req.query.page === undefined) return res.json(await Alumni.aggregate(pipeline));

    const page = Math.min(1000000, Math.max(1, Number.parseInt(req.query.page, 10) || 1));
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 20));
    const [result] = await Alumni.aggregate([...pipeline, {
      $facet: {
        records: [{ $skip: (page - 1) * pageSize }, { $limit: pageSize }],
        count: [{ $count: 'total' }]
      }
    }]);
    return res.json({ records: result.records, total: result.count[0]?.total ?? 0 });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/admin/export-registry
// @desc    Export filtered alumni registry & executive tracer accreditation summary as .xlsx or .csv
router.get('/export-registry', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const { program, year, employmentStatus, format = 'xlsx' } = req.query;
    const activeProgramFilters = programFilters(req.query);
    const alumniList = await Alumni.aggregate(registryQuery(req.query));

    // Build Sheet 1: Alumni Registry Rows
    const registryRows = alumniList.map((alumni) => {
      const primaryProg = registryPrimaryProgram(alumni, activeProgramFilters);
      const allProgs = (alumni.programs || []).map(p => p.programTaken).filter(Boolean).join('; ');
      const allCerts = (alumni.programs || [])
        .map(p => p.tesdaCertification)
        .filter(c => c && c !== 'None' && c !== 'N/A')
        .join('; ') || alumni.tesdaCertification || 'None';

      return {
        'Student Number': alumni.studentNumber || 'N/A',
        'Last Name': alumni.lastName || '',
        'First Name': alumni.firstName || '',
        'Middle Name': alumni.middleName || '',
        'Primary Program': primaryProg.programTaken || alumni.programTaken || 'N/A',
        'All Enrolled Programs': allProgs || 'N/A',
        'Graduation Year': primaryProg.yearGraduated || (!primaryProg.programTaken && alumni.yearGraduated) || 'N/A',
        'Semester': primaryProg.semester || 'N/A',
        'Employment Status': alumni.employmentStatus || 'Unknown',
        'Current Job Title': alumni.jobTitle || 'N/A',
        'Company / Employer': alumni.companyName || 'N/A',
        'Employment Stage': alumni.employmentStage || 'N/A',
        'Employment Type': alumni.employmentType || 'N/A',
        'Timeframe to First Job': alumni.timeframeToJob || 'N/A',
        'Field Alignment (1-5)': alumni.fieldRelevance ?? '',
        'Salary Range': alumni.salaryRange || 'N/A',
        'Job Stability': alumni.jobStability || 'N/A',
        'TESDA Certifications': allCerts,
        'Email Address': alumni.email || 'N/A',
        'Contact Number': alumni.contactNumber || 'N/A',
        'Registration Date': alumni.registrationDate ? new Date(alumni.registrationDate).toLocaleDateString('en-US') : 'N/A'
      };
    });

    // Build Sheet 2: Executive Tracer Summary
    const totalCount = alumniList.length;
    const employedCount = alumniList.filter(a => a.employmentStatus === 'Employed').length;
    const unemployedCount = alumniList.filter(a => a.employmentStatus === 'Unemployed').length;
    const knownStatusCount = employedCount + unemployedCount;
    const employmentYield = knownStatusCount ? `${(100 * employedCount / knownStatusCount).toFixed(2)}%` : 'N/A';

    const alignedList = alumniList.filter(a => a.employmentStatus === 'Employed' && a.fieldRelevance);
    const avgFieldAlignment = alignedList.length > 0
      ? Number((alignedList.reduce((sum, a) => sum + Number(a.fieldRelevance || 0), 0) / alignedList.length).toFixed(2))
      : 0;

    const tesdaCount = alumniList.filter(a =>
      (a.programs && a.programs.some(p => p.tesdaCertification && p.tesdaCertification !== 'None' && p.tesdaCertification !== 'N/A')) ||
      (a.tesdaCertification && a.tesdaCertification !== 'None' && a.tesdaCertification !== 'N/A')
    ).length;
    const tesdaYield = totalCount > 0 ? Number(((tesdaCount / totalCount) * 100).toFixed(2)) : 0;

    const fastHiredCount = alumniList.filter(a =>
      a.employmentStatus === 'Employed' && ['<1_month', '1-3_months'].includes(a.timeframeToJob)
    ).length;

    const summaryRows = [
      { 'Metric Category': 'Accreditation Metric', 'Value': '', 'Notes': 'Special Opportunity Program (SOP) Institutional Telemetry' },
      { 'Metric Category': 'Report Generation Date', 'Value': new Date().toLocaleString(), 'Notes': 'Official system extract' },
      { 'Metric Category': 'Applied Filters', 'Value': `Program: ${program || 'All'} | Year: ${year || 'All'} | Status: ${employmentStatus || 'All'}`, 'Notes': 'Scope of exported tracer data' },
      { 'Metric Category': 'Total Evaluated Graduates', 'Value': totalCount, 'Notes': 'Approved alumni records in selected cohort' },
      { 'Metric Category': 'Employed Graduates', 'Value': employedCount, 'Notes': 'Gainfully employed alumni' },
      { 'Metric Category': 'Unemployed Graduates', 'Value': unemployedCount, 'Notes': 'Job seeking or unplaced alumni' },
      { 'Metric Category': 'Employment status unknown', 'Value': totalCount - knownStatusCount, 'Notes': 'No reported employment status' },
      { 'Metric Category': 'Institutional Employment Yield (Ep)', 'Value': employmentYield, 'Notes': 'Among alumni with a recorded employment status' },
      { 'Metric Category': 'Average Field Alignment Rating (Ap)', 'Value': `${avgFieldAlignment} / 5.0`, 'Notes': 'Relevance of employment to SOP vocational training' },
      { 'Metric Category': 'TESDA Certified Graduates (Up)', 'Value': `${tesdaCount} (${tesdaYield}%)`, 'Notes': 'Graduates holding valid National Certificates (NC I / NC II / TM I)' },
      { 'Metric Category': 'Rapid Placement (<3 Months)', 'Value': `${fastHiredCount} graduates`, 'Notes': 'High-velocity market absorption rate' }
    ];

    const wb = xlsx.utils.book_new();

    const wsRegistry = xlsx.utils.json_to_sheet(registryRows.length > 0 ? registryRows : [{ 'Notice': 'No alumni match selected filters.' }]);
    wsRegistry['!cols'] = [
      { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 32 }, { wch: 34 },
      { wch: 16 }, { wch: 14 }, { wch: 18 }, { wch: 24 }, { wch: 24 }, { wch: 16 },
      { wch: 16 }, { wch: 20 }, { wch: 22 }, { wch: 16 }, { wch: 16 }, { wch: 26 },
      { wch: 28 }, { wch: 16 }, { wch: 16 }
    ];
    xlsx.utils.book_append_sheet(wb, wsRegistry, 'Alumni Registry');

    const wsSummary = xlsx.utils.json_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 60 }];
    xlsx.utils.book_append_sheet(wb, wsSummary, 'Accreditation Summary');

    const fileTimestamp = new Date().toISOString().slice(0, 10);
    const safeFormat = (format || 'xlsx').toString().toLowerCase();

    await logAdminAction({
      req,
      action: 'EXPORT_REPORT',
      targetType: 'SYSTEM',
      details: `Exported alumni registry report (${totalCount} records, format: ${safeFormat})`
    });

    if (safeFormat === 'csv') {
      const csvRows = registryRows.map(row => Object.fromEntries(Object.entries(row).map(([header, value]) => [
        header, typeof value === 'string' && /^(?:[\s\uFEFF]*[=+@-]|[\t\r\n])/.test(value) ? `'${value}` : value
      ])));
      const csvSheet = csvRows.length ? xlsx.utils.json_to_sheet(csvRows) : wsRegistry;
      const csvData = '\uFEFF' + xlsx.utils.sheet_to_csv(csvSheet);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="EARIST_SOP_Registry_${fileTimestamp}.csv"`);
      return res.status(200).send(csvData);
    }

    const excelBuffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="EARIST_SOP_Registry_${fileTimestamp}.xlsx"`);
    return res.status(200).send(excelBuffer);

  } catch (err) {
    console.error('Error exporting registry:', err);
    res.status(500).json({ message: 'Server error generating registry export' });
  }
});

// @route   DELETE /api/admin/alumni/:id
// @desc    Delete an alumni and their programs
router.delete('/alumni/:id', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const alumniId = req.params.id;
    
    // Check if alumni exists and is not admin
    const alumni = await Alumni.findById(alumniId);
    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }
    if (alumni.username === 'admin') {
      return res.status(400).json({ message: 'Cannot delete admin account' });
    }

    // RA 10173 Section 11 Right to Erasure: Scrub physical identity documents & avatar from disk
    scrubAlumniDiskAssets(alumni);

    // Delete alumni and their programs
    await AlumniProgram.deleteMany({ alumniId });
    await Alumni.deleteOne({ _id: alumniId });
    
    await logAdminAction({
      req,
      action: 'DELETE_ALUMNI',
      targetType: 'ALUMNI',
      targetId: alumniId,
      details: `Deleted alumni profile: ${alumni.firstName} ${alumni.lastName} (${alumni.username})`
    });

    res.json({ message: 'Alumni record deleted successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   PUT /api/admin/alumni/:id/reset-password
// @desc    Admin manually resets an alumni password (forced change on next login)
router.put('/alumni/:id/reset-password', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const alumni = await Alumni.findById(req.params.id);
    if (!alumni) {
      return res.status(404).json({ message: 'Alumni record not found' });
    }

    const crypto = require('crypto');
    let plainPassword = (req.body.newPassword || '').trim();
    if (!plainPassword) {
      // Generate an 8-character clean alphanumeric temporary password
      plainPassword = 'SOP-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    }

    if (plainPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const salt = await bcrypt.genSalt(12);
    alumni.password = await bcrypt.hash(plainPassword, salt);
    alumni.requiresPasswordChange = true;
    await alumni.save();

    await logAdminAction({
      req,
      action: 'RESET_ALUMNI_PASSWORD',
      targetType: 'ALUMNI',
      targetId: alumni._id.toString(),
      details: `Admin reset password for alumni: ${alumni.firstName} ${alumni.lastName} (${alumni.username || alumni.email})`
    });

    res.json({
      success: true,
      message: `Password successfully reset for ${alumni.firstName} ${alumni.lastName}.`,
      temporaryPassword: plainPassword,
      username: alumni.username,
      email: alumni.email
    });
  } catch (err) {
    console.error('Error resetting alumni password:', err);
    res.status(500).json({ message: 'Server error resetting alumni password' });
  }
});

// @route   GET /api/admin/program-impact
// @desc    Get aggregated metrics (Ep, Ap, Up, Tp) for MCPII calculation
router.get('/program-impact', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    res.json(await getProgramImpactMetrics());

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/admin/impact-analytics
// @desc    Get complete impact diagnostics & explainable leaderboard (batched proxy with fallback)
router.get('/impact-analytics', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const [modelDiagnostics, leaderboard] = await Promise.all([
      analytics.get('/analytics/model-diagnostics', { timeout: 3500 })
        .then(({ data }) => data)
        .catch(() => ({ status: 'unavailable' })),
      getProgramImpactLeaderboard()
    ]);
    res.json({ modelDiagnostics, leaderboard });
  } catch (err) {
    console.error('Impact analytics error:', err);
    res.status(500).json({ message: 'Server error retrieving impact analytics' });
  }
});

// @route   GET /api/admin/model-diagnostics
// @desc    Retrieve real-time machine learning model diagnostics and data provenance
router.get('/model-diagnostics', adminAuth, async (req, res) => {
  try {
    const diagRes = await analytics.get('/analytics/model-diagnostics', { timeout: 4000 });
    res.json(diagRes.data);
  } catch (err) {
    console.error('Error fetching model diagnostics:', err.message);
    res.status(500).json({ message: 'Unable to reach Python Analytics service' });
  }
});

// @route   POST /api/admin/retrain-model
// @desc    Trigger dynamic retraining of the Random Forest classifier across latest MongoDB records
router.post('/retrain-model', adminAuth, async (req, res) => {
  try {
    const retrainRes = await analytics.post('/analytics/retrain', {}, { timeout: 15000 });
    
    const diagnostics = retrainRes.data.diagnostics;
    await logAdminAction({
      req,
      action: 'RETRAIN_ML_MODEL',
      targetType: 'ANALYTICS',
      details: `Model evaluation: ${diagnostics.status}, ${diagnostics.total_samples} eligible records.`
    });

    res.json({
      success: true,
      message: retrainRes.data.message || 'Model successfully retrained.',
      diagnostics: diagnostics
    });
  } catch (err) {
    console.error('Error during model retraining:', err.message);
    res.status(500).json({ message: 'Model retraining failed. Python Analytics microservice returned an error.' });
  }
});

const normalizeProgramName = (raw) => {
  if (!raw) return 'UNKNOWN PROGRAM';
  const str = raw.toString().toUpperCase().trim();

  if (str === 'SOP_AB' || str === 'ADVANCE BAKING' || str.includes('ADVANCE BAKING')) return 'ADVANCE BAKING';
  if (str === 'SOP_AS' || str === 'AUTOMOTIVE SERVICING' || str.includes('AUTOMOTIVE')) return 'AUTOMOTIVE SERVICING';
  if (str === 'SOP_BAR' || str === 'BARTENDING' || str.includes('BARTENDING')) return 'BARTENDING';
  if (str === 'SOP_BC' || str === 'BASIC COMPUTER' || str.includes('BASIC COMPUTER')) return 'BASIC COMPUTER';
  if (str === 'SOP_CAD' || str === 'BASIC COMPUTER-AIDED DESIGN & DRAFTING' || str.includes('COMPUTER AIDED')) return 'COMPUTER AIDED DESIGN W/ APPLICATION';
  if (str === 'SOP_BE' || str === 'BELECTRONICS' || str.includes('BASIC ELECTRONICS')) return 'BASIC ELECTRONICS';
  if (str === 'SOP_BK' || str === 'BOOKKEEPING' || str.includes('BOOKKEEPING')) return 'BOOKKEEPING';
  if (str === 'SOP_BPP' || str === 'BPP' || str.includes('BREAD') || str.includes('PASTRY')) return 'BREAD AND PASTRY PRODUCTION';
  if (str === 'SOP_AP' || str === 'ARDUINO PROGRAMMING' || str.includes('ARDUINO')) return 'ARDUINO PROGRAMMING';
  if (str === 'SOP_CP' || str === 'COMPUTER PROGRAMMING' || str.includes('COMPUTER PROGRAMMING')) return 'COMPUTER PROGRAMMING';
  if (str === 'SOP_CSS' || str === 'CSS' || str.includes('COMPUTER SYSTEM')) return 'COMPUTER SYSTEM SERVICING';
  if (str === 'SOP_CK' || str === 'COOKERY' || str.includes('COOKERY')) return 'COOKERY';
  if (str === 'SOP_EIM' || str === 'EIM' || str.includes('ELECTRICAL INSTALLATION')) return 'ELECTRICAL INSTALLATION AND MAINTENANCE';
  if (str === 'EMERGENCY SERVICES' || str.includes('EMERGENCY SERVICES')) return 'EMERGENCY SERVICES';
  if (str === 'SOP_EM' || str.includes('EVENTS')) return 'EVENTS MANAGEMENT';
  if (str === 'SOP_FBS' || str === 'FBS' || str.includes('FOOD AND BEVERAGE')) return 'FOOD AND BEVERAGE SERVICES';
  if (str === 'SOP_FPP' || str === 'FOOD PROCESSING' || str.includes('FOOD PROCESSING')) return 'FOOD PROCESSING';
  if (str === 'SOP_GFD' || str === 'GFD' || str.includes('GARMENTS') || str.includes('FASHION')) return 'GARMENTS AND FASHION DESIGN';
  if (str === 'SOP_HH' || str.includes('HOUSEHOLD') || str.includes('HOUSEKEEPING')) return 'HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION';
  if (str === 'MOTOR AND MOTOR CONTROL' || str.includes('MOTOR AND MOTOR CONTROL')) return 'MOTOR AND MOTOR CONTROL';
  if (str === 'SOP_AERAA' || str.includes('MOTORCYCLE')) return 'MOTORCYCLE AND SMALL ENGINE SERVICING';
  if (str === 'SOP_RMT' || str.includes('REFLEXOLOGY') || str.includes('MASSAGE')) return 'REFLEXOLOGY';
  if (str === 'SOP_RAS' || str === 'RAC' || str.includes('REFRIGERATION')) return 'REFRIGERATION AND AIR - CONDITIONING SERVICES';
  if (str === 'SOP_SMAW' || str === 'SMAW' || str.includes('SHIELDED')) return 'SHIELDED METAL ARC WELDING';
  if (str === 'SOP_WPD' || str === 'WEB PAGE DEVELOPMENT' || str.includes('WEB PAGE')) return 'WEB PAGE DEVELOPMENT';

  return str; // Unrecognized code or custom historical track
};

const PROGRAM_CATEGORY_LABELS = {
  it: 'IT & CAD Design',
  industrial: 'Industrial Trades',
  automotive: 'Automotive & Engines',
  culinary: 'Culinary & Hospitality',
  services: 'Business & Services'
};

const extractExcelRowIdentity = (row) => {
  let fName = row.FIRSTNAME || row.FNAME || row.GIVENNAME || row.FIRST;
  let lName = row.LASTNAME || row.LNAME || row.SURNAME || row.FAMILYNAME || row.LAST;

  if ((!fName || !lName) && (row.FULLNAME || row.STUDENTNAME || row.NAME || row.ALUMNINAME)) {
    const full = (row.FULLNAME || row.STUDENTNAME || row.NAME || row.ALUMNINAME).toString().trim();
    if (full.includes(',')) {
      const parts = full.split(',').map(p => p.trim());
      lName = parts[0];
      fName = parts.slice(1).join(' ');
    } else {
      const parts = full.split(/\s+/);
      fName = parts[0];
      lName = parts.slice(1).join(' ') || parts[0];
    }
  }

  let prog = (
    row.PROGRAMTAKEN ||
    row.PRIMARYPROGRAM ||
    row.PROGRAM ||
    row.COURSE ||
    row.COURSEPROGRAM ||
    row.PROGRAMCOURSE ||
    row.SOPPROGRAM ||
    row.TRACK ||
    row.TRAININGPROGRAM ||
    row.VOCATIONALTRACK
  );

  if (!prog) {
    for (const key of Object.keys(row)) {
      if (key !== '_rawCells' && (key.includes('PROG') || key.includes('COURSE') || key.includes('TRACK'))) {
        const val = row[key];
        if (val && val.toString().trim()) {
          prog = val;
          break;
        }
      }
    }
  }

  if (!fName || !lName || !prog) return null;

  const firstName = fName.toString().trim();
  const lastName = lName.toString().trim();
  const rawProgram = prog.toString().trim();
  if (!firstName || !lastName || !rawProgram) return null;

  return {
    firstName,
    lastName,
    rawProgram,
    normalizedProgram: normalizeProgramName(rawProgram)
  };
};

// @route   POST /api/admin/import-registry
// @desc    Import alumni from an Excel file
const IMPORT_LEASE_MS = 10 * 60_000;

function expireAbandonedImports(filter) {
  return ImportBatch.updateMany({
    ...filter, status: 'writing', updatedAt: { $lt: new Date(Date.now() - IMPORT_LEASE_MS) }
  }, { status: 'failed' });
}

async function renewImportLease(batch) {
  const result = await ImportBatch.updateOne({ _id: batch._id, status: 'writing' }, { updatedAt: new Date() });
  if (!result.matchedCount) throw new Error('Import lease expired.');
}

router.get('/import-batches/latest', adminAuth, async (req, res) => {
  await expireAbandonedImports({ adminId: req.user.id });
  const batch = await ImportBatch.findOne({
    adminId: req.user.id, status: { $in: ['complete', 'failed'] }
  }).sort({ createdAt: -1 }).select('status imported createdAt').lean();
  res.json(batch);
});

router.post('/import-registry', [adminAuth, upload.single('file')], async (req, res) => {
  let batch;
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const workbook = xlsx.read(req.file.buffer, { type: 'buffer', raw: true, codepage: 65001 });
    const sheetName = workbook.Sheets['Alumni Registry'] ? 'Alumni Registry' : workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
    const matrix = xlsx.utils.sheet_to_json(sheet, { header: 1 });

    let headerRowIndex = -1;
    let headers = [];

    // Find the header row (scan first 20 rows)
    for (let i = 0; i < Math.min(20, matrix.length); i++) {
      const row = matrix[i];
      if (row && row.some) {
         const rowStr = row.map(cell => (cell||'').toString().replace(/[^a-zA-Z0-9]/g, '').toUpperCase());
         const hasFirstName = rowStr.some(h => ['FIRSTNAME', 'FNAME', 'GIVENNAME', 'FIRST'].includes(h));
         const hasLastName = rowStr.some(h => ['LASTNAME', 'LNAME', 'SURNAME', 'FAMILYNAME', 'LAST'].includes(h));
         const hasFullName = rowStr.some(h => ['FULLNAME', 'STUDENTNAME', 'NAME', 'ALUMNINAME'].includes(h));
         if ((hasFirstName && hasLastName) || hasFullName) {
           headerRowIndex = i;
           headers = rowStr;
           break;
         }
      }
    }

    if (headerRowIndex === -1) {
      return res.status(400).json({ message: 'Could not find FIRST NAME and LAST NAME (or NAME) headers in the Excel file.' });
    }

    // Intelligently scan the top rows (above the headers) for a Global Batch Year and Semester (e.g. "First Semester 2024-2025")
    let globalYear = null;
    let globalSemester = 'N/A';
    for (let i = 0; i < headerRowIndex; i++) {
        const topRowStr = (matrix[i] || []).join(' ').trim();
        const headerYear = readSpreadsheetYear(topRowStr);
        if (headerYear) {
            globalYear = headerYear;
            const remainder = withoutSpreadsheetYear(topRowStr);
            if (remainder) {
               const rLower = remainder.toLowerCase();
               if (rLower.includes('1st') || rLower.includes('first')) globalSemester = '1st Semester';
               else if (rLower.includes('2nd') || rLower.includes('second')) globalSemester = '2nd Semester';
               else if (rLower.includes('3rd') || rLower.includes('third')) globalSemester = '3rd Semester';
               else if (rLower.includes('summer')) globalSemester = 'Summer';
               else globalSemester = remainder; // Fallback to raw text
            }
            break;
        }
    }

    const data = [];
    for (let i = headerRowIndex + 1; i < matrix.length; i++) {
      const rowArray = matrix[i];
      if (!rowArray || rowArray.length === 0) continue;
      const rowObj = { _rawCells: rowArray };
      for (let j = 0; j < headers.length; j++) {
        if (headers[j]) {
          rowObj[headers[j]] = rowArray[j];
        }
      }
      // Check if it's completely empty (ignoring _rawCells)
      if (Object.keys(rowObj).filter(k => k !== '_rawCells').length > 0) {
        data.push(rowObj);
      }
    }

    if (!data || data.length === 0) {
      return res.status(400).json({ message: 'Excel file contains no valid data after headers.' });
    }

    // Preflight Check: Verify every program in Excel against MongoDB Program catalog BEFORE writing any records
    const [catalogMap, savedAliasMap] = await Promise.all([
      buildProgramCatalogMap(),
      buildSavedAliasMap()
    ]);
    const catalogKeys = new Set(catalogMap.keys());
    const importProgramKey = ({ rawProgram, normalizedProgram }) => {
      const raw = rawProgram.toUpperCase();
      const saved = savedAliasMap.get(raw);
      if (catalogKeys.has(saved)) return saved;
      if (catalogKeys.has(raw)) return raw;
      const normalized = normalizedProgram.toUpperCase();
      const normalizedAlias = savedAliasMap.get(normalized);
      return catalogKeys.has(normalizedAlias) ? normalizedAlias : normalized;
    };
    let resolutionMap = {};
    if (req.body.unknownProgramActions) {
      try {
        const parsedActions = JSON.parse(req.body.unknownProgramActions);
        if (parsedActions && typeof parsedActions === 'object') {
          Object.entries(parsedActions).forEach(([k, v]) => {
            resolutionMap[k.toString().trim().toUpperCase()] = v;
          });
        }
      } catch (parseErr) {
        return res.status(400).json({ message: 'Invalid unknownProgramActions JSON payload.' });
      }
    }
    const fallbackMode = (req.body.unknownProgramMode || '').toString().trim().toLowerCase();

    const unknownProgramsMap = new Map();
    let knownRowsCount = 0;
    let unknownRowsCount = 0;
    let skippedInvalidRows = 0;
    const missingDates = { birthday: 0, graduationYear: 0 };

    for (const row of data) {
      const idFields = extractExcelRowIdentity(row);
      if (!idFields) {
        skippedInvalidRows++;
        continue;
      }
      if (!readSpreadsheetBirthday(row.BIRTHDAY, date1904)) missingDates.birthday++;
      if (!readGraduationYear(row, globalYear)) missingDates.graduationYear++;
      const progKey = importProgramKey(idFields);
      if (catalogMap.has(progKey)) {
        knownRowsCount++;
        continue;
      }

      const explicitRule = resolutionMap[progKey];
      const hasValidRule =
        (explicitRule && ['create_historical', 'map_existing', 'discard'].includes(explicitRule.action)) ||
        fallbackMode === 'create_historical' ||
        fallbackMode === 'discard_unknown';

      unknownRowsCount++;
      if (!hasValidRule) {
        if (!unknownProgramsMap.has(progKey)) {
          unknownProgramsMap.set(progKey, {
            key: progKey,
            programName: idFields.normalizedProgram,
            rawVariants: new Set(),
            rowCount: 0,
            sampleAlumni: []
          });
        }
        const entry = unknownProgramsMap.get(progKey);
        entry.rawVariants.add(idFields.rawProgram);
        entry.rowCount++;
        if (entry.sampleAlumni.length < 3) {
          entry.sampleAlumni.push(`${idFields.firstName} ${idFields.lastName}`);
        }
      }
    }

    if (unknownProgramsMap.size > 0) {
      const existingCatalogList = Array.from(catalogMap.values())
        .map((p) => ({ _id: p._id, name: p.name, isActive: Boolean(p.isActive), category: p.category || 'services' }))
        .sort((a, b) => a.name.localeCompare(b.name));

      return res.json({
        requiresProgramResolution: true,
        message: 'Unrecognized program(s) detected in the spreadsheet. Create them as Historical Programs to preserve alumni history or explicitly discard those rows before importing.',
        totalParsedRows: data.length,
        knownRowsCount,
        unknownRowsCount,
        skippedInvalidRows,
        missingDates,
        existingPrograms: existingCatalogList,
        unknownPrograms: Array.from(unknownProgramsMap.values()).map((u) => ({
          ...u,
          rawVariants: Array.from(u.rawVariants)
        }))
      });
    }

    if (req.body.preview === 'true') {
      return res.json({ preview: true, knownRowsCount, unknownRowsCount, skippedInvalidRows, missingDates });
    }

    const fingerprint = createHash('sha256').update(req.file.buffer).digest('hex');
    await expireAbandonedImports({ fingerprint });
    if (await ImportBatch.exists({ fingerprint, status: 'failed' })) {
      return res.status(409).json({ message: 'Undo the incomplete import of this workbook before retrying.' });
    }
    batch = await ImportBatch.create({ fingerprint, adminId: req.user.id, status: 'writing' });
    const batchId = batch.id;

    // Apply Admin resolutions for unknown programs (Create Historical Programs first)
    const createdPrograms = [];
    const resolvedTargetByKey = new Map();

    for (const row of data) {
      const idFields = extractExcelRowIdentity(row);
      if (!idFields) continue;
      const progKey = importProgramKey(idFields);
      if (catalogMap.has(progKey) || resolvedTargetByKey.has(progKey)) continue;

      const rule = resolutionMap[progKey] || {
        action: fallbackMode === 'create_historical' ? 'create_historical' : 'discard',
        targetProgramName: idFields.normalizedProgram
      };

      if (rule.action === 'discard') {
        resolvedTargetByKey.set(progKey, { action: 'discard' });
        continue;
      }

      if (rule.action === 'map_existing') {
        const mappedUpper = (rule.targetProgramName || '').toString().trim().toUpperCase();
        const catalogTarget = catalogMap.get(mappedUpper);
        if (!catalogTarget) {
          throw new Error('Selected target program does not exist in the catalog.');
        }
        resolvedTargetByKey.set(progKey, { action: 'use_program', programName: catalogTarget.name });

        // Feature 4: Persistent Rulebook / Saved Alias Dictionary
        if (rule.rememberAlias) {
          try {
            await ProgramAlias.findOneAndUpdate(
              { alias: progKey },
              {
                alias: progKey,
                targetProgramName: catalogTarget.name,
                addedBy: req.user.id,
                addedByUsername: req.user.username || 'admin',
                notes: `Auto-saved from Excel import preflight by ${req.user.username || 'admin'}`
              },
              { upsert: true, new: true }
            );
            await logAdminAction({
              req,
              action: 'CREATE_PROGRAM_ALIAS',
              targetType: 'PROGRAM',
              details: `Saved persistent program alias: "${progKey}" -> "${catalogTarget.name}"`
            });
          } catch (aliasErr) {
            console.error('Failed to save persistent alias:', aliasErr.message);
          }
        }
        continue;
      }

      if (rule.action === 'create_historical') {
        const cleanName = (rule.targetProgramName || idFields.normalizedProgram || progKey).toString().trim().toUpperCase();
        if (!cleanName) {
          throw new Error('Historical program name is required.');
        }
        let existingDoc = catalogMap.get(cleanName) || await Program.findOne({ name: cleanName });
        if (!existingDoc) {
          const catKey = PROGRAM_CATEGORY_LABELS[rule.category] ? rule.category : 'services';
          existingDoc = new Program({
            name: cleanName,
            defaultTesdaCert: (rule.defaultTesdaCert || 'None').toString().trim() || 'None',
            brief: `Historical vocational program archived from EARIST tracer import records.`,
            details: `Preserved historical SOP program (${cleanName}) created during alumni spreadsheet import to protect institutional tracer records across metrics, impact diagnostics, and leaderboards.`,
            icon: 'bi-archive-fill',
            category: catKey,
            categoryLabel: PROGRAM_CATEGORY_LABELS[catKey],
            workshopType: 'Historical / Legacy Cohort Archive',
            trainingDuration: 'Historical Record',
            isActive: false
          });
          await existingDoc.save();
          createdPrograms.push(existingDoc.name);
        }
        catalogMap.set(cleanName, existingDoc);
        resolvedTargetByKey.set(progKey, { action: 'use_program', programName: existingDoc.name });
      }
    }

    if (createdPrograms.length > 0) {
      await logAdminAction({
        req,
        action: 'CREATE_HISTORICAL_PROGRAM',
        targetType: 'PROGRAM',
        details: `Created historical archive program(s) during Excel import: ${createdPrograms.join(', ')}`
      });
    }

    let imported = 0;
    let skipped = 0;
    let discarded = 0;

    for (const [rowIndex, row] of data.entries()) {
      await renewImportLease(batch);
      const idFields = extractExcelRowIdentity(row);
      if (!idFields) {
        skipped++;
        continue;
      }

      const { firstName, lastName } = idFields;
      const progKey = importProgramKey(idFields);
      let normalizedProgram = catalogMap.get(progKey)?.name || idFields.normalizedProgram;

      if (resolvedTargetByKey.has(progKey)) {
        const resolution = resolvedTargetByKey.get(progKey);
        if (resolution.action === 'discard') {
          discarded++;
          continue;
        }
        normalizedProgram = resolution.programName;
      }
      const middleName = (row.MIDDLENAME || row.MIDDLEINITIAL || row.MI || row.MN) 
        ? (row.MIDDLENAME || row.MIDDLEINITIAL || row.MI || row.MN).toString().trim() 
        : '';
      const studentNumber = (row.STUDENTNUMBER || row.STUDENTNO || row.STUDENTID || row.IDNO || row.CONTROLNUMBER || row.CONTROLNO) 
        ? (row.STUDENTNUMBER || row.STUDENTNO || row.STUDENTID || row.IDNO || row.CONTROLNUMBER || row.CONTROLNO).toString().trim() 
        : 'N/A';
      
      // Multi-strategy Email Detection:
      // 1. Direct match on common normalized email column headers
      let detectedEmail = (
        row.EMAIL ||
        row.EMAILADDRESS ||
        row.EMAILADD ||
        row.STUDENTEMAIL ||
        row.CONTACTEMAIL ||
        row.GMAIL ||
        row.PERSONALEMAIL ||
        row.ELECTRONICMAIL ||
        row.MAIL ||
        row.EMAILID
      );

      // 2. Scan all column keys in row containing 'EMAIL' or 'MAIL'
      if (!detectedEmail) {
        for (const key of Object.keys(row)) {
          if (key !== '_rawCells' && (key.includes('EMAIL') || key.includes('MAIL'))) {
            const val = row[key];
            if (val && typeof val === 'string' && val.includes('@')) {
              detectedEmail = val;
              break;
            }
          }
        }
      }

      // 3. Fallback: Scan every single cell in this row (including unlabelled or extra columns) for an '@' email pattern
      if (!detectedEmail) {
        const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
        const cellsToScan = [...(row._rawCells || []), ...Object.values(row)];
        for (const val of cellsToScan) {
          if (val && typeof val !== 'object') {
            const strVal = val.toString().trim();
            const match = strVal.match(emailRegex);
            if (match) {
              detectedEmail = match[0];
              break;
            }
          }
        }
      }

      // 4. Validate and sanitize detected email
      let email = '';
      if (detectedEmail) {
        const cleanEmailCandidate = detectedEmail.toString().trim().toLowerCase();
        const validEmailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (validEmailRegex.test(cleanEmailCandidate)) {
          email = cleanEmailCandidate;
        }
      }

      // 5. If row genuinely has no email, fallback to a unique dummy email
      let baseUsername = `${firstName.toLowerCase().replace(/\s+/g, '')}.${lastName.toLowerCase().replace(/\s+/g, '')}`;
      if (!email) {
        const identityKey = studentNumber && studentNumber !== 'N/A'
          ? `student:${studentNumber}`
          : `row:${fingerprint}:${rowIndex}`;
        const digest = createHash('sha256').update(identityKey).digest('hex');
        email = `${digest.slice(0, 32)}@soptracer.dummy.com`;
      }

      // Multi-strategy Contact Number Detection
      let detectedContact = (
        row.CONTACTNUMBER ||
        row.CONTACTNO ||
        row.CONTACT ||
        row.PHONENUMBER ||
        row.PHONENO ||
        row.PHONE ||
        row.MOBILENO ||
        row.MOBILE ||
        row.CELLPHONE
      );
      if (!detectedContact) {
        for (const key of Object.keys(row)) {
          if (key !== '_rawCells' && (key.includes('CONTACT') || key.includes('PHONE') || key.includes('MOBILE'))) {
            const val = row[key];
            if (val && val.toString().trim()) {
              detectedContact = val;
              break;
            }
          }
        }
      }
      if (!detectedContact && row._rawCells) {
        const phoneRegex = /(?:09|\+639)\d{9}|\b09\d{2}[-\s]?\d{3}[-\s]?\d{4}\b/;
        for (const val of row._rawCells) {
          if (val && typeof val !== 'object') {
            const strVal = val.toString().trim();
            const m = strVal.match(phoneRegex);
            if (m) {
              detectedContact = m[0];
              break;
            }
          }
        }
      }
      const contactNumber = detectedContact ? detectedContact.toString().trim().replace(/^'(?=\+\d)/, '') : '00000000000';
      const yearGraduated = readGraduationYear(row, globalYear);
      const yearText = String(row.YEARGRADUATED || row.GRADUATIONYEAR || row.YEARLEVEL || row.DATE || row.BATCHYEAR || '').trim();
      let extractedSemester = row.SEMESTER ? row.SEMESTER.toString().trim() : globalSemester === 'N/A' ? '' : globalSemester;
      
      // If no explicit SEMESTER column, try to extract it from the date column
      if (!extractedSemester && yearText) {
        const remainder = withoutSpreadsheetYear(yearText);
        if (remainder) extractedSemester = remainder;
      }
      
      // Standardize the extracted semester
      if (extractedSemester) {
         const rLower = extractedSemester.toLowerCase();
         if (rLower.includes('1st') || rLower.includes('first')) extractedSemester = '1st Semester';
         else if (rLower.includes('2nd') || rLower.includes('second')) extractedSemester = '2nd Semester';
         else if (rLower.includes('3rd') || rLower.includes('third')) extractedSemester = '3rd Semester';
         else if (rLower.includes('summer')) extractedSemester = 'Summer';
      }

      const semester = extractedSemester || 'N/A';
      const birthday = readSpreadsheetBirthday(row.BIRTHDAY, date1904);
      const singleReportCertificate = typeof row.TESDACERTIFICATIONS === 'string' &&
        !row.TESDACERTIFICATIONS.includes(';') && !String(row.ALLENROLLEDPROGRAMS ?? '').includes(';')
        ? row.TESDACERTIFICATIONS : null;
      const tesdaCertification = spreadsheetCertificate(row.TESDACERTIFICATION || singleReportCertificate);
      const employment = spreadsheetEmployment(row);
      let username = baseUsername;

      // Check if user already exists (by email)
      let alumni = await Alumni.findOne({ email });
      if (!alumni) {
         // Create new user
         const randomPassword = randomBytes(8).toString('hex').toUpperCase();
         const salt = await bcrypt.genSalt(12);
         const hashedPassword = await bcrypt.hash(randomPassword, salt);
         
         // Ensure username isn't taken by someone else
         let checkUser = await Alumni.findOne({ username });
         if (checkUser) {
           username = username + Math.floor(Math.random() * 1000);
         }
         
         const { companyName, jobTitle, employmentForm, employmentStage, employmentType,
           salaryRange, jobStability, fieldRelevance } = employment;
         const initialHistory = companyName && jobTitle ? [{
           companyName, jobTitle, employmentForm, employmentStage, employmentType, salaryRange,
           startDate: '', endDate: 'Present', isCurrent: true, jobStability, fieldRelevance
         }] : [];

         alumni = new Alumni({
           username,
           studentNumber,
           firstName,
           middleName,
           lastName,
           email,
           contactNumber,
           birthday,
           ...employment,
           employmentHistory: initialHistory,
           password: hashedPassword,
           userType: 'graduate',
           isVerified: true,
           requiresPasswordChange: true,
           approvalStatus: 'approved',
           batchId
         });
         await alumni.save();
      }

      // Check if program already exists for this user
      const existingProgram = await AlumniProgram.findOne({ 
        alumniId: alumni._id, 
        programTaken: normalizedProgram
      });

      if (!existingProgram) {
         const newProgram = new AlumniProgram({
           alumniId: alumni._id,
           programTaken: normalizedProgram,
           yearGraduated,
           semester,
           tesdaCertification,
           tracerSource: 'spreadsheet',
           isCompleted: true,
           batchId
         });
         await newProgram.save();
         imported++;
      } else {
         skipped++;
      }
    }

    await renewImportLease(batch);
    await ImportBatch.updateOne({ _id: batch._id, status: 'writing' }, {
      status: imported > 0 ? 'complete' : 'undone', imported, skipped, discarded
    });
    const finalBatchId = imported > 0 ? batchId : null;
    await logAdminAction({
      req,
      action: 'IMPORT_EXCEL',
      targetType: 'ALUMNI',
      targetId: finalBatchId,
      details: `Excel batch import: ${imported} records imported, ${skipped} skipped, ${discarded} discarded${createdPrograms.length > 0 ? `, created historical program(s): ${createdPrograms.join(', ')}` : ''}. (Batch ID: ${finalBatchId || 'NONE'})`
    });

    res.json({
      message: imported > 0 ? 'Import successful' : 'Import processed with no new records added.',
      imported,
      skipped,
      discarded,
      createdPrograms,
      batchId: finalBatchId
    });
  } catch (err) {
    if (!batch && err.code === 11000) {
      return res.status(409).json({ message: 'This workbook is already being imported.' });
    }
    console.error('Import failed:', err.name);
    if (batch) await ImportBatch.updateOne({ _id: batch._id, status: 'writing' }, { status: 'failed' }).catch(() => {});
    res.status(500).json({
      message: batch ? 'Import stopped. Review or undo the incomplete batch before retrying.' : 'Could not read the import file.',
      batchId: batch?.id
    });
  }
});

// @route   DELETE /api/admin/undo-import/:batchId
// @desc    Undo an import by deleting records created in that specific batch (preserves pre-existing alumni)
router.delete('/undo-import/:batchId', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    const { batchId } = req.params;
    if (!mongoose.isObjectIdOrHexString(batchId)) return res.status(400).json({ message: 'Invalid batch ID.' });
    await expireAbandonedImports({ _id: batchId });
    const batch = await ImportBatch.findById(batchId);
    if (batch?.status === 'undone') return res.json({ message: 'This import has already been undone.' });
    if (batch?.status === 'writing') return res.status(409).json({ message: 'The import is still in progress.' });

    // Standalone MongoDB is supported. Scope each delete to the batch so undo can be retried.
    const programResult = await AlumniProgram.deleteMany({ batchId });
    const createdAlumni = await Alumni.find({ batchId }).select('_id createdAt updatedAt requiresPasswordChange __v').lean();
    let deletedAlumniCount = 0;
    for (const alumni of createdAlumni) {
      if (!alumni.requiresPasswordChange || !alumni.createdAt || !alumni.updatedAt ||
          alumni.createdAt.getTime() !== alumni.updatedAt.getTime()) continue;
      if (await AlumniProgram.exists({ alumniId: alumni._id })) continue;
      const result = await Alumni.deleteOne({
        _id: alumni._id, batchId, updatedAt: alumni.updatedAt, __v: alumni.__v, requiresPasswordChange: true
      });
      deletedAlumniCount += result.deletedCount;
    }
    if (batch) await batch.updateOne({ status: 'undone' });

    const preservedAlumniCount = createdAlumni.length - deletedAlumniCount;
    await logAdminAction({
      req, action: 'UNDO_IMPORT', targetType: 'ALUMNI', targetId: batchId,
      details: `Removed ${deletedAlumniCount} untouched accounts and ${programResult.deletedCount} batch program records. Kept ${preservedAlumniCount} accounts.`
    });
    res.json({
      message: `Removed ${programResult.deletedCount} program records and ${deletedAlumniCount} untouched accounts. Kept ${preservedAlumniCount} accounts.`,
      preservedAlumniCount
    });
  } catch (err) {
    console.error('Undo Import Error:', err.message);
    res.status(500).json({ message: 'Server Error during undo' });
  }
});

// @route   GET /api/admin/announcements
// @desc    Get all announcements
router.get('/announcements', adminAuth, async (req, res) => {
  try {
    const announcements = await Announcement.find().sort({ createdAt: -1 });
    res.json(announcements);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/admin/announcements
// @desc    Create a new announcement
router.post('/announcements', adminAuth, async (req, res) => {
  try {
    const { title, content, imagePath, actionLink } = req.body;
    const newAnnouncement = new Announcement({
      title,
      content,
      imagePath,
      actionLink
    });
    const announcement = await newAnnouncement.save();
    res.json(announcement);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/admin/upload-image
// @desc    Upload an image for an announcement
router.post('/upload-image', adminAuth, (req, res) => {
  uploadImage.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Error uploading image' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded or invalid file format.' });
    }
    const imageUrl = `/uploads/${req.file.filename}`;
    res.json({ imageUrl });
  });
});

// @route   PUT /api/admin/announcements/:id
// @desc    Update an announcement (toggle active or edit)
router.put('/announcements/:id', adminAuth, async (req, res) => {
  try {
    const { title, content, imagePath, actionLink, isActive } = req.body;
    let announcement = await Announcement.findById(req.params.id);
    
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    if (title !== undefined) announcement.title = title;
    if (content !== undefined) announcement.content = content;
    if (imagePath !== undefined) announcement.imagePath = imagePath;
    if (actionLink !== undefined) announcement.actionLink = actionLink;
    if (isActive !== undefined) announcement.isActive = isActive;

    await announcement.save();
    res.json(announcement);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   DELETE /api/admin/announcements/:id
// @desc    Delete an announcement
router.delete('/announcements/:id', adminAuth, async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }
    await announcement.deleteOne();
    res.json({ message: 'Announcement removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Program Management

router.get('/programs', adminAuth, async (req, res) => {
  try {
    const [programs, counts] = await Promise.all([
      Program.find().sort({ name: 1 }).lean(),
      AlumniProgram.aggregate([
        { $match: { programTaken: { $nin: [null, ''] } } },
        { $group: { _id: '$programTaken', count: { $sum: 1 } } }
      ])
    ]);
    const countMap = new Map();
    counts.forEach((c) => {
      const key = (c._id || '').toString().trim().toUpperCase();
      countMap.set(key, (countMap.get(key) || 0) + (c.count || 0));
    });
    const enrichedPrograms = programs.map((prog) => ({
      ...prog,
      enrolledCount: countMap.get((prog.name || '').toString().trim().toUpperCase()) || 0
    }));
    res.json(enrichedPrograms);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server Error' });
  }
});

router.post('/programs', adminAuth, async (req, res) => {
  try {
    const newProgram = new Program(req.body);
    await newProgram.save();
    await logAdminAction({
      req,
      action: 'CREATE_PROGRAM',
      targetType: 'PROGRAM',
      targetId: newProgram._id,
      details: `Created program catalog entry "${newProgram.name}" (Active: ${Boolean(newProgram.isActive)})`
    });
    res.json(newProgram);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error adding program' });
  }
});

router.put('/programs/:id', adminAuth, async (req, res) => {
  try {
    const updated = await Program.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updated) {
      return res.status(404).json({ message: 'Program not found' });
    }
    await logAdminAction({
      req,
      action: 'UPDATE_PROGRAM',
      targetType: 'PROGRAM',
      targetId: updated._id,
      details: `Updated program catalog entry "${updated.name}" (Active: ${Boolean(updated.isActive)})`
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error updating program' });
  }
});

// @route   DELETE /api/admin/programs/:id
// @desc    Delete a program from Programs Offered catalog (preserves historical AlumniProgram records)
router.delete('/programs/:id', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    const program = await Program.findById(req.params.id);
    if (!program) {
      return res.status(404).json({ message: 'Program not found' });
    }

    const escapedName = program.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const historicalCount = await AlumniProgram.countDocuments({
      programTaken: { $regex: new RegExp(`^${escapedName}$`, 'i') }
    });

    await Program.findByIdAndDelete(req.params.id);

    await logAdminAction({
      req,
      action: 'DELETE_PROGRAM',
      targetType: 'PROGRAM',
      targetId: req.params.id,
      details: `Deleted program "${program.name}" from Programs Offered catalog (${historicalCount} historical graduate tracer record(s) preserved).`
    });

    res.json({
      success: true,
      message: `Program "${program.name}" deleted from catalog.`,
      deletedProgram: program,
      preservedAlumniRecords: historicalCount
    });
  } catch (err) {
    console.error('Error deleting program:', err);
    res.status(500).json({ message: 'Error deleting program' });
  }
});

// @route   GET /api/admin/program-aliases
// @desc    Get all registered program import aliases
router.get('/program-aliases', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    const aliases = await ProgramAlias.find().sort({ createdAt: -1 });
    res.json(aliases);
  } catch (err) {
    console.error('Error fetching program aliases:', err);
    res.status(500).json({ message: 'Error fetching program aliases' });
  }
});

// @route   POST /api/admin/program-aliases
// @desc    Add or update a program alias
router.post('/program-aliases', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    const { alias, targetProgramName, notes } = req.body;
    if (!alias || !alias.trim() || !targetProgramName || !targetProgramName.trim()) {
      return res.status(400).json({ message: 'Both alias and canonical target program name are required.' });
    }

    const cleanAlias = alias.trim().toUpperCase();
    const cleanTarget = targetProgramName.trim();

    const saved = await ProgramAlias.findOneAndUpdate(
      { alias: cleanAlias },
      {
        alias: cleanAlias,
        targetProgramName: cleanTarget,
        notes: notes ? notes.trim() : '',
        addedBy: req.user._id || null,
        addedByUsername: req.user.username || 'admin',
        createdAt: new Date()
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await logAdminAction({
      req,
      action: 'CREATE_PROGRAM_ALIAS',
      targetType: 'PROGRAM',
      details: `Saved persistent program alias: "${cleanAlias}" -> "${cleanTarget}"`
    });

    res.json({ success: true, alias: saved });
  } catch (err) {
    console.error('Error saving program alias:', err);
    res.status(500).json({ message: 'Error saving program alias' });
  }
});

// @route   DELETE /api/admin/program-aliases/:id
// @desc    Delete a registered program alias
router.delete('/program-aliases/:id', adminAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }
    const aliasDoc = await ProgramAlias.findById(req.params.id);
    if (!aliasDoc) {
      return res.status(404).json({ message: 'Program alias not found' });
    }

    await ProgramAlias.findByIdAndDelete(req.params.id);

    await logAdminAction({
      req,
      action: 'DELETE_PROGRAM_ALIAS',
      targetType: 'PROGRAM',
      details: `Deleted program alias: "${aliasDoc.alias}" -> "${aliasDoc.targetProgramName}"`
    });

    res.json({ success: true, message: `Program alias "${aliasDoc.alias}" removed.` });
  } catch (err) {
    console.error('Error deleting program alias:', err);
    res.status(500).json({ message: 'Error deleting program alias' });
  }
});

// Registry Editing

router.put('/registry/:id', adminAuth, async (req, res) => {
  try {
    const { firstName, lastName, studentNumber, email } = req.body;
    const alumni = await Alumni.findByIdAndUpdate(req.params.id, {
      firstName, lastName, studentNumber, email
    }, { new: true }).select('-password -otpCode -otpExpires -otpAttempts -otpLastSent -__v');
    res.json(alumni);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error updating alumni' });
  }
});

router.put('/registry/program/:id', adminAuth, async (req, res) => {
  try {
    const updated = await AlumniProgram.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error updating alumni program' });
  }
});

// Registration Approval Queue

// @route   GET /api/admin/pending-registrations
// @desc    Get all alumni registrations awaiting verification & proof approval
router.get('/pending-registrations', adminAuth, async (req, res) => {
  try {
    const pendingList = await Alumni.find(pendingVerified)
      .select('firstName middleName lastName username studentNumber email contactNumber birthday programTaken yearCompleted proofDocumentPath isVerified registrationDate createdAt +registrationLink')
      .sort({ registrationDate: -1 }).lean();
    res.json(await describeRegistrations(pendingList));
  } catch (err) {
    console.error('Error fetching pending registrations:', err);
    res.status(500).json({ message: 'Error retrieving pending registrations' });
  }
});

// @route   POST /api/admin/approve-registration/:id
// @desc    Approve alumni registration, activate account, and link program
router.post('/approve-registration/:id', adminAuth, async (req, res) => {
  try {
    const { targetId, proofReviewed } = req.body || {};
    if (targetId && (typeof targetId !== 'string' || !mongoose.isObjectIdOrHexString(targetId))) {
      return res.status(400).json({ message: 'Choose a valid roster record.' });
    }
    const alumni = await Alumni.findById(req.params.id).select('+registrationLink');
    if (!alumni) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    const result = await approveRegistration(alumni, req.user.id, { targetId, proofReviewed });
    if (result.status === 'review_required') {
      return res.status(409).json({ message: 'Review the proof and resolve the roster match before approving. Refresh to see the latest candidates.' });
    }
    if (result.status === 'match_conflict') {
      return res.status(409).json({ message: 'The matching record has changed or already has an active email. Check the registry before continuing.' });
    }
    if (result.status === 'email_conflict') {
      return res.status(409).json({ message: 'The verified email is now assigned to another account. Resolve the email conflict before continuing.' });
    }
    if (result.status === 'already_linked') {
      return res.json({ message: 'This registration was already linked to an existing record.' });
    }
    if (result.status === 'ineligible') {
      return res.status(409).json({ message: 'Only verified applications in the review queue can be approved.' });
    }
    if (result.status === 'already_approved') {
      return res.json({ message: 'Registration was already approved.', alumni: { _id: alumni._id, approvalStatus: 'approved' } });
    }

    const active = result.alumni;
    const notification = await sendApprovalEmail(active.email, active.firstName, active.username);

    await logAdminAction({
      req,
      action: 'APPROVE_REGISTRATION',
      targetType: 'REGISTRATION',
      targetId: alumni._id,
      details: result.status === 'linked'
        ? `Linked a verified registration to existing alumni record ${active._id}.`
        : `Approved registration for ${alumni.firstName} ${alumni.lastName} (${alumni.username}).`
    });

    res.json({
      message: result.status === 'linked' ? 'Registration linked to the existing alumni record.' : 'Alumni registration approved.',
      emailDelivery: notification.status,
      alumni: { _id: result.alumni._id, approvalStatus: result.alumni.approvalStatus }
    });
  } catch (err) {
    console.error('Error approving registration:', err);
    res.status(500).json({ message: 'Server error approving registration' });
  }
});

// @route   POST /api/admin/reject-registration/:id
// @desc    Reject alumni registration with formal explanation
router.post('/reject-registration/:id', adminAuth, async (req, res) => {
  try {
    const reason = req.body.reason?.trim() || 'Submitted proof document did not match institutional records.';
    const alumni = await rejectRegistration(req.params.id, reason);
    if (!alumni) {
      return res.status(409).json({ message: 'This application is no longer in the verified review queue.' });
    }

    // Dispatch rejection notice email
    const notification = await sendRejectionEmail(alumni.email, alumni.firstName, alumni.rejectionReason);

    await logAdminAction({
      req,
      action: 'REJECT_REGISTRATION',
      targetType: 'REGISTRATION',
      targetId: alumni._id,
      details: `Rejected registration for ${alumni.firstName} ${alumni.lastName}. Reason: ${alumni.rejectionReason}`
    });

    res.json({
      message: 'Alumni registration rejected.',
      emailDelivery: notification.status,
      alumni: { _id: alumni._id, approvalStatus: alumni.approvalStatus }
    });
  } catch (err) {
    console.error('Error rejecting registration:', err);
    res.status(500).json({ message: 'Server error rejecting registration' });
  }
});

// @route   POST /api/admin/bulk-approve
// @desc    Approve verified registrations and report outcomes per request
router.post('/bulk-approve', adminAuth, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No registration IDs provided' });
    }
    const validIds = ids.filter(id => typeof id === 'string' && mongoose.isObjectIdOrHexString(id));
    const requestedIds = [...new Set(validIds)];
    const candidates = await Alumni.find({ _id: { $in: requestedIds }, isVerified: true,
      approvalStatus: { $in: ['pending', 'approved'] } }).select('+registrationLink');

    const approvedNames = [];
    let alreadyApproved = 0;
    let needsReview = 0;
    let failed = 0;
    for (const alumni of candidates) {
      try {
        const result = await approveRegistration(alumni, req.user.id);
        if (result.status === 'already_approved') alreadyApproved++;
        if (result.status === 'review_required') needsReview++;
        if (result.status !== 'approved') continue;
        approvedNames.push(`${alumni.firstName} ${alumni.lastName}`);
        sendApprovalEmail(alumni.email, alumni.firstName, alumni.username).catch(() => {
          console.warn('[MAILER] A bulk approval notification could not be processed.');
        });
      } catch (error) {
        console.warn('A bulk approval could not be completed:', error.name);
        failed++;
      }
    }

    await logAdminAction({
      req,
      action: 'BULK_APPROVE',
      targetType: 'REGISTRATION',
      details: `Batch approved ${approvedNames.length} alumni registrations: ${approvedNames.slice(0, 5).join(', ')}${approvedNames.length > 5 ? '...' : ''}`
    });

    const skipped = requestedIds.length - approvedNames.length - alreadyApproved - needsReview - failed;
    res.json({
      success: failed === 0,
      message: `Approved ${approvedNames.length}. Already approved: ${alreadyApproved}. Individual review: ${needsReview}. Skipped: ${skipped}. Failed: ${failed}.`,
      count: approvedNames.length,
      alreadyApproved,
      needsReview,
      skipped,
      failed
    });
  } catch (err) {
    console.error('Error during bulk approval:', err);
    res.status(500).json({ message: 'Server error during bulk approval' });
  }
});

// @route   POST /api/admin/bulk-delete
// @desc    Delete multiple alumni records and their program attachments
router.post('/bulk-delete', adminAuth, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No alumni IDs provided' });
    }

    // Safety Barrier: Prevent accidental deletion of system administrator accounts
    const Admin = require('../models/Admin');
    const adminAccounts = await Admin.find({});
    const adminIds = adminAccounts.map(a => a._id.toString());
    const hasAdminId = ids.some(id => adminIds.includes(id.toString()) || id.toString() === req.user.id);

    const targetAlumni = await Alumni.find({ _id: { $in: ids } });
    const safeToDelete = targetAlumni.filter(a => a.username !== 'admin' && !adminIds.includes(a._id.toString()) && a._id.toString() !== req.user.id);

    if (hasAdminId || (targetAlumni.length > 0 && safeToDelete.length === 0)) {
      return res.status(400).json({ message: 'Cannot delete protected administrative accounts.' });
    }

    if (safeToDelete.length === 0) {
      return res.status(404).json({ message: 'No eligible alumni records found to delete.' });
    }

    // RA 10173 Compliance: Physical disk scrubbing for all erased alumni records
    safeToDelete.forEach(record => scrubAlumniDiskAssets(record));

    const safeIds = safeToDelete.map(a => a._id);
    const deleteResult = await Alumni.deleteMany({ _id: { $in: safeIds } });
    await AlumniProgram.deleteMany({ alumniId: { $in: safeIds } });

    await logAdminAction({
      req,
      action: 'BULK_DELETE',
      targetType: 'ALUMNI',
      details: `Batch deleted ${deleteResult.deletedCount} alumni profiles and scrubbed associated physical identity documents from disk.`
    });

    res.json({
      success: true,
      message: `Successfully deleted ${deleteResult.deletedCount} alumni record(s) and scrubbed physical assets.`,
      count: deleteResult.deletedCount
    });
  } catch (err) {
    console.error('Error during bulk delete:', err);
    res.status(500).json({ message: 'Server error during bulk delete' });
  }
});

// @route   GET /api/admin/audit-logs
// @desc    Retrieve chronological audit trail of all administrative actions with action filter, search, and date range
router.get('/audit-logs', adminAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page || '1', 10);
    const limit = parseInt(req.query.limit || '50', 10);
    const skip = (page - 1) * limit;

    const filter = {};

    // 1. Action filter
    if (req.query.action && req.query.action !== 'ALL') {
      filter.action = req.query.action.trim();
    }

    // 2. Keyword Search (adminUsername, details, ipAddress, targetType)
    if (req.query.search && req.query.search.trim()) {
      const s = req.query.search.trim();
      const regex = new RegExp(s.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i');
      filter.$or = [
        { adminUsername: regex },
        { details: regex },
        { targetType: regex },
        { ipAddress: regex }
      ];
    }

    // 3. Date Range filter
    if (req.query.startDate || req.query.endDate) {
      filter.timestamp = {};
      if (req.query.startDate) {
        const start = new Date(req.query.startDate);
        if (!isNaN(start.getTime())) filter.timestamp.$gte = start;
      }
      if (req.query.endDate) {
        const end = new Date(req.query.endDate);
        if (!isNaN(end.getTime())) {
          end.setHours(23, 59, 59, 999);
          filter.timestamp.$lte = end;
        }
      }
      if (Object.keys(filter.timestamp).length === 0) {
        delete filter.timestamp;
      }
    }

    const [total, logs, distinctActions] = await Promise.all([
      AuditLog.countDocuments(filter),
      AuditLog.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit),
      AuditLog.distinct('action')
    ]);

    res.json({
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
      logs,
      distinctActions: (distinctActions || []).sort()
    });
  } catch (err) {
    console.error('Error fetching audit logs:', err);
    res.status(500).json({ message: 'Server error fetching audit trail' });
  }
});

module.exports = router;

