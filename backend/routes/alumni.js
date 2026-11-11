const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');
const Program = require('../models/Program');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = 'uploads/profile/' + req.user.id;
    if (!fs.existsSync(dir)){
        fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    cb(null, 'avatar-' + Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only .jpg, .png, and .webp image files are allowed.'));
    }
  }
});

// @route   GET /api/alumni/profile
// @desc    Get current logged in alumni profile and programs
router.get('/profile', auth, async (req, res) => {
  try {
    const alumni = await Alumni.findById(req.user.id).select('-password');
    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    // Fetch related programs
    const programs = await AlumniProgram.find({ alumniId: req.user.id });

    res.json({
      profile: alumni,
      programs: programs
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   PUT /api/alumni/profile
// @desc    Update alumni employment status or testimonial
router.put('/profile', auth, async (req, res) => {
  try {
    const { 
      employment_status, 
      employment_form, 
      employment_stage, 
      testimonial, 
      timeframeToJob, 
      salaryRange, 
      jobStability, 
      employmentType, 
      fieldRelevance,
      companyName,
      jobTitle
    } = req.body;

    let alumni = await Alumni.findById(req.user.id);
    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    if (employment_status) {
      alumni.employmentStatus = employment_status;
      if (employment_status === 'Unemployed') {
        alumni.employmentForm = '';
        alumni.employmentStage = '';
        alumni.timeframeToJob = 'N/A';
        alumni.salaryRange = 'N/A';
        alumni.jobStability = 3;
        alumni.employmentType = 'N/A';
        alumni.fieldRelevance = 3;
        alumni.companyName = '';
        alumni.jobTitle = '';
        if (alumni.employmentHistory && alumni.employmentHistory.length > 0) {
          alumni.employmentHistory.forEach(r => { r.isCurrent = false; });
        }
      } else {
        if (companyName) alumni.companyName = companyName.trim();
        if (jobTitle) alumni.jobTitle = jobTitle.trim();
        if (employment_form) alumni.employmentForm = employment_form;
        if (employment_stage) alumni.employmentStage = employment_stage;
        if (timeframeToJob) alumni.timeframeToJob = timeframeToJob;
        if (salaryRange) alumni.salaryRange = salaryRange;
        if (jobStability !== undefined) alumni.jobStability = Number(jobStability);
        if (employmentType) alumni.employmentType = employmentType;
        if (fieldRelevance !== undefined) alumni.fieldRelevance = Number(fieldRelevance);

        // Sync with active employmentHistory record if company & title are specified
        if (companyName && jobTitle) {
          if (!alumni.employmentHistory) alumni.employmentHistory = [];
          const currentRecord = alumni.employmentHistory.find(r => r.isCurrent);
          if (currentRecord) {
            currentRecord.companyName = companyName.trim();
            currentRecord.jobTitle = jobTitle.trim();
            if (employment_form) currentRecord.employmentForm = employment_form;
            if (employment_stage) currentRecord.employmentStage = employment_stage;
            if (employmentType) currentRecord.employmentType = employmentType;
            if (salaryRange) currentRecord.salaryRange = salaryRange;
            if (jobStability !== undefined) currentRecord.jobStability = Number(jobStability);
            if (fieldRelevance !== undefined) currentRecord.fieldRelevance = Number(fieldRelevance);
          } else {
            alumni.employmentHistory.forEach(r => { r.isCurrent = false; });
            alumni.employmentHistory.unshift({
              companyName: companyName.trim(),
              jobTitle: jobTitle.trim(),
              employmentForm: employment_form || 'Private Sector',
              employmentStage: employment_stage || 'Local',
              employmentType: employmentType || 'Regular',
              salaryRange: salaryRange || '20k_35k',
              startDate: new Date().getFullYear().toString(),
              endDate: 'Present',
              isCurrent: true,
              jobStability: jobStability !== undefined ? Number(jobStability) : 4,
              fieldRelevance: fieldRelevance !== undefined ? Number(fieldRelevance) : 4
            });
          }
        }
      }
    }
    
    if (testimonial !== undefined) alumni.testimonial = testimonial; // allow clearing

    await alumni.save();
    const updated = await Alumni.findById(req.user.id).select('-password');
    res.json(updated);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/alumni/profile/avatar
// @desc    Upload alumni profile picture
router.post('/profile/avatar', auth, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    const imagePath = req.file.path.replace(/\\/g, '/'); // Normalize path for windows

    // Scrub previous avatar from disk to prevent storage leakage
    const existing = await Alumni.findById(req.user.id).select('imagePath');
    if (existing && existing.imagePath && existing.imagePath !== imagePath) {
      try {
        const oldFile = path.resolve(__dirname, '..', existing.imagePath);
        if (fs.existsSync(oldFile)) {
          fs.unlinkSync(oldFile);
        }
      } catch (fErr) {
        console.warn('[AVATAR CLEANUP WARN]:', fErr.message);
      }
    }

    const alumni = await Alumni.findByIdAndUpdate(
      req.user.id,
      { $set: { imagePath: imagePath } },
      { new: true }
    ).select('-password');

    res.json(alumni);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/alumni/programs
// @desc    Add a new program record for the alumni
router.post('/programs', auth, async (req, res) => {
  try {
    const { 
      program_name, 
      year_graduated, 
      semester,
      tesda_certification, 
      timeSpentSOP, 
      isCompleted, 
      attainedSkills, 
      assessmentResult, 
      trainingSatisfaction 
    } = req.body;

    const newProgram = new AlumniProgram({
      alumniId: req.user.id,
      programTaken: program_name,
      yearGraduated: year_graduated,
      semester: semester || '1st Semester',
      tesdaCertification: tesda_certification,
      // Track A fields
      timeSpentSOP: timeSpentSOP || 'N/A',
      isCompleted: isCompleted !== undefined ? isCompleted : true,
      attainedSkills: attainedSkills ? (Array.isArray(attainedSkills) ? attainedSkills : attainedSkills.split(',').map(s => s.trim()).filter(s => s)) : [],
      assessmentResult: assessmentResult || 'N/A',
      trainingSatisfaction: trainingSatisfaction !== undefined ? trainingSatisfaction : 5
    });

    const program = await newProgram.save();

    // Synchronize root Alumni.programTaken
    const alumni = await Alumni.findById(req.user.id);
    if (alumni) {
      alumni.programTaken = program_name;
      await alumni.save();
    }

    res.json(program);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   DELETE /api/alumni/programs/:id
// @desc    Delete a program record
router.delete('/programs/:id', auth, async (req, res) => {
  try {
    const program = await AlumniProgram.findById(req.params.id);

    if (!program) {
      return res.status(404).json({ message: 'Program not found' });
    }

    // Ensure the program belongs to the logged-in user
    if (program.alumniId.toString() !== req.user.id) {
      return res.status(401).json({ message: 'User not authorized' });
    }

    await program.deleteOne();

    // Synchronize root Alumni.programTaken with remaining programs
    const remaining = await AlumniProgram.find({ alumniId: req.user.id });
    const alumni = await Alumni.findById(req.user.id);
    if (alumni) {
      alumni.programTaken = remaining.length > 0 ? remaining[0].programTaken : '';
      await alumni.save();
    }

    res.json({ message: 'Program removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/alumni/employment-history
// @desc    Add a career employment history record
router.post('/employment-history', auth, async (req, res) => {
  try {
    const { companyName, jobTitle, employmentForm, employmentStage, employmentType, salaryRange, startDate, endDate, isCurrent, jobStability, fieldRelevance } = req.body;

    if (!companyName || !jobTitle) {
      return res.status(400).json({ message: 'Company name and job title are required' });
    }

    const alumni = await Alumni.findById(req.user.id);
    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    const newRecord = {
      companyName: companyName.trim(),
      jobTitle: jobTitle.trim(),
      employmentForm: employmentForm || 'Private Sector',
      employmentStage: employmentStage || 'Entry Level',
      employmentType: employmentType || 'Regular',
      salaryRange: salaryRange || '20k_35k',
      startDate: startDate || '',
      endDate: isCurrent ? 'Present' : (endDate || ''),
      isCurrent: isCurrent !== undefined ? isCurrent : true,
      jobStability: jobStability !== undefined ? Number(jobStability) : 4,
      fieldRelevance: fieldRelevance !== undefined ? Number(fieldRelevance) : 4
    };

    if (newRecord.isCurrent) {
      if (alumni.employmentHistory && alumni.employmentHistory.length > 0) {
        alumni.employmentHistory.forEach(record => {
          record.isCurrent = false;
        });
      }
      alumni.employmentStatus = 'Employed';
      alumni.employmentForm = newRecord.employmentForm;
      alumni.employmentStage = newRecord.employmentStage;
      alumni.employmentType = newRecord.employmentType;
      alumni.salaryRange = newRecord.salaryRange;
      alumni.jobStability = newRecord.jobStability;
      alumni.fieldRelevance = newRecord.fieldRelevance;
    }

    if (!alumni.employmentHistory) alumni.employmentHistory = [];
    alumni.employmentHistory.unshift(newRecord);
    await alumni.save();

    res.json(alumni.employmentHistory);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   PUT /api/alumni/employment-history/:id
// @desc    Update a career employment history record
router.put('/employment-history/:id', auth, async (req, res) => {
  try {
    const alumni = await Alumni.findById(req.user.id);
    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    const historyItem = alumni.employmentHistory.id(req.params.id);
    if (!historyItem) {
      return res.status(404).json({ message: 'Employment record not found' });
    }

    const { companyName, jobTitle, employmentForm, employmentStage, employmentType, salaryRange, startDate, endDate, isCurrent, jobStability, fieldRelevance } = req.body;

    if (companyName) historyItem.companyName = companyName.trim();
    if (jobTitle) historyItem.jobTitle = jobTitle.trim();
    if (employmentForm) historyItem.employmentForm = employmentForm;
    if (employmentStage) historyItem.employmentStage = employmentStage;
    if (employmentType) historyItem.employmentType = employmentType;
    if (salaryRange) historyItem.salaryRange = salaryRange;
    if (startDate !== undefined) historyItem.startDate = startDate;
    if (endDate !== undefined) historyItem.endDate = isCurrent ? 'Present' : endDate;
    if (jobStability !== undefined) historyItem.jobStability = Number(jobStability);
    if (fieldRelevance !== undefined) historyItem.fieldRelevance = Number(fieldRelevance);

    if (isCurrent !== undefined) {
      historyItem.isCurrent = isCurrent;
      if (isCurrent) {
        alumni.employmentHistory.forEach(record => {
          if (record._id.toString() !== req.params.id) {
            record.isCurrent = false;
          }
        });
        alumni.employmentStatus = 'Employed';
        alumni.employmentForm = historyItem.employmentForm;
        alumni.employmentStage = historyItem.employmentStage;
        alumni.employmentType = historyItem.employmentType;
        alumni.salaryRange = historyItem.salaryRange;
        alumni.jobStability = historyItem.jobStability;
        alumni.fieldRelevance = historyItem.fieldRelevance;
      }
    }

    await alumni.save();
    res.json(alumni.employmentHistory);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   DELETE /api/alumni/employment-history/:id
// @desc    Delete a career employment history record
router.delete('/employment-history/:id', auth, async (req, res) => {
  try {
    const alumni = await Alumni.findById(req.user.id);
    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    alumni.employmentHistory = alumni.employmentHistory.filter(
      record => record._id.toString() !== req.params.id
    );

    if (alumni.employmentHistory.length > 0) {
      const hasCurrent = alumni.employmentHistory.some(r => r.isCurrent);
      if (!hasCurrent) {
        alumni.employmentHistory[0].isCurrent = true;
        const current = alumni.employmentHistory[0];
        alumni.employmentStatus = 'Employed';
        alumni.employmentForm = current.employmentForm;
        alumni.employmentStage = current.employmentStage;
        alumni.employmentType = current.employmentType;
        alumni.salaryRange = current.salaryRange;
        alumni.jobStability = current.jobStability;
        alumni.fieldRelevance = current.fieldRelevance;
      }
    }

    await alumni.save();
    res.json(alumni.employmentHistory);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

const axios = require('axios');

// @route   GET /api/alumni/analytics
// @desc    Get ML predictions and recommendations from Python Microservice
router.get('/analytics', auth, async (req, res) => {
  try {
    // 1. Get current alumni's programs to build their skill string
    const currentPrograms = await AlumniProgram.find({ alumniId: req.user.id });
    
    // If alumni has no programs, we can't really recommend anything based on skills
    if (currentPrograms.length === 0) {
      return res.json({ prediction: null, recommendations: [] });
    }
    
    const alumniSkills = currentPrograms.map(p => p.programTaken).join(' ');
    
    // 2. Fetch all OTHER employed alumni and their programs from MongoDB to use as "Historical Profiles"
    const employedAlumni = await Alumni.aggregate([
      { $match: { employmentStatus: 'Employed', _id: { $ne: req.user.id } } },
      {
        $lookup: {
          from: 'alumniprograms',
          localField: '_id',
          foreignField: 'alumniId',
          as: 'programs'
        }
      }
    ]);
    
    // Create a list of text strings representing successful alumni backgrounds
    // We combine their employment form/stage with their program names to create a "profile text"
    const historicalProfiles = employedAlumni.map(alumni => {
      const progs = alumni.programs.map(p => p.programTaken).join(' ');
      return `${alumni.employmentForm || ''} ${alumni.employmentStage || ''} ${progs}`.trim();
    }).filter(profile => profile.length > 0);

    // 3. Call Python FastAPI Microservice via Axios Proxy (with fault-tolerant fallback)
    const pythonApiUrl = process.env.PYTHON_API_URL || 'http://127.0.0.1:8000';
    
    const hasTesda = currentPrograms.some(p => p.tesdaCertification && p.tesdaCertification !== 'None' && p.tesdaCertification !== 'N/A') ? 1 : 0;
    const latestProgram = currentPrograms.length > 0 ? currentPrograms[currentPrograms.length - 1].programTaken : 'SOP Program';
    const avgSatisfaction = currentPrograms.length > 0
      ? (currentPrograms.reduce((acc, p) => acc + (p.trainingSatisfaction || 4), 0) / currentPrograms.length)
      : 4;

    let recommendations = [];
    if (historicalProfiles.length > 0) {
      try {
        const recRes = await axios.post(`${pythonApiUrl}/recommend`, {
          alumni_skills: alumniSkills,
          historical_profiles: historicalProfiles
        }, { timeout: 3500 });
        
        if (recRes.data && recRes.data.recommendations) {
          recommendations = recRes.data.recommendations.map(rec => ({
            title: rec.profile_text,
            matchScore: Math.round(rec.score * 100),
            reason: rec.reason || "Matched based on shared vocational skillset."
          }));
          recommendations = recommendations.filter((v,i,a)=>a.findIndex(t=>(t.title === v.title))===i);
        }
      } catch (recErr) {
        console.warn('[RECOMMENDATION WARNING] Python semantic matching service unreachable, using fallback:', recErr.message);
        recommendations = [
          {
            title: `${latestProgram} Specialist`,
            matchScore: 82,
            reason: "Curricular alignment with verified vocational competencies."
          }
        ];
      }
    }
    
    // Call Predict API (Adaptive Machine Learning Inference)
    let employabilityRate = 72.5;
    let hirabilityRecommendations = [];

    try {
      const predRes = await axios.post(`${pythonApiUrl}/analytics/alumni-hirability`, {
        program_name: latestProgram,
        has_tesda: hasTesda,
        completed_modules: currentPrograms.length || 1,
        satisfaction_rating: avgSatisfaction
      }, { timeout: 3500 });

      employabilityRate = predRes.data.hirability_rate;
      hirabilityRecommendations = predRes.data.recommendations;
    } catch (predErr) {
      console.warn('[HIRABILITY WARNING] Python ML service unreachable, computing mathematical baseline:', predErr.message);
      // Fault-tolerant mathematical baseline: guarantees student profile NEVER crashes if microservice is offline
      const baseYield = 0.70;
      const tesdaAdd = hasTesda ? 0.167 : 0.0;
      const modAdd = Math.min((currentPrograms.length || 1) * 0.03, 0.06);
      employabilityRate = Math.round((baseYield + tesdaAdd + modAdd) * 1000) / 10;
      
      if (!hasTesda) {
        hirabilityRecommendations.push({
          action: `Acquire TESDA National Certification for ${latestProgram}`,
          boost: '+16.7%',
          reason: `Certified alumni achieve higher placement rates because employers prioritize National Certificate (NC) holders.`,
          source: 'EARIST SOP Historical Tracer & TESDA Benchmark'
        });
      }
    }
    
    return res.json({
      employabilityRate,
      hirabilityRecommendations,
      recommendations
    });

  } catch (err) {
    console.error('Error generating alumni recommendations:', err.message);
    res.status(500).send('Server Error generating profile recommendations');
  }
});

// @route   GET /api/alumni/leaderboard
// @desc    Get aggregated metrics (Ep, Ap, Up, Tp) for MCPII calculation (Alumni view)
router.get('/leaderboard', auth, async (req, res) => {
  try {
    const pipeline = [
      {
        $lookup: {
          from: 'alumnis',
          localField: 'alumniId',
          foreignField: '_id',
          as: 'alumniData'
        }
      },
      { $unwind: '$alumniData' },
      {
        $group: {
          _id: '$programTaken',
          totalAlumni: { $sum: 1 },
          employedCount: { 
            $sum: { $cond: [{ $eq: ['$alumniData.employmentStatus', 'Employed'] }, 1, 0] } 
          },
          fastHiredCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$alumniData.employmentStatus', 'Employed'] },
                    { $in: ['$alumniData.timeframeToJob', ['<1_month', '1-3_months']] }
                  ]
                },
                1,
                0
              ]
            }
          },
          within6MonthsCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$alumniData.employmentStatus', 'Employed'] },
                    { $in: ['$alumniData.timeframeToJob', ['<1_month', '1-3_months', '3-6_months']] }
                  ]
                },
                1,
                0
              ]
            }
          },
          // Academic Standard: Field relevance and timeframe velocity are evaluated exclusively among Employed graduates
          employedFieldRelevanceSum: {
            $sum: {
              $cond: [
                { $eq: ['$alumniData.employmentStatus', 'Employed'] },
                { $ifNull: ['$alumniData.fieldRelevance', 3.8] },
                0
              ]
            }
          },
          tesdaCount: { 
            $sum: { $cond: [{ $and: [{ $ne: ['$tesdaCertification', null] }, { $ne: ['$tesdaCertification', 'None'] }, { $ne: ['$tesdaCertification', ''] }] }, 1, 0] } 
          },
          timeframeScoreSum: {
            $sum: {
              $cond: [
                { $eq: ['$alumniData.employmentStatus', 'Employed'] },
                {
                  $switch: {
                    branches: [
                      { case: { $eq: ['$alumniData.timeframeToJob', '<1_month'] }, then: 1.0 },
                      { case: { $eq: ['$alumniData.timeframeToJob', '1-3_months'] }, then: 0.75 },
                      { case: { $eq: ['$alumniData.timeframeToJob', '3-6_months'] }, then: 0.50 },
                      { case: { $eq: ['$alumniData.timeframeToJob', '6-12_months'] }, then: 0.25 },
                      { case: { $eq: ['$alumniData.timeframeToJob', '12+_months'] }, then: 0.0 }
                    ],
                    default: 0.50
                  }
                },
                0
              ]
            }
          }
        }
      },
      {
        $project: {
          program_name: '$_id',
          total_takers: '$totalAlumni',
          employed_count: '$employedCount',
          fast_hired_count: '$fastHiredCount',
          within_6months_count: '$within6MonthsCount',
          employment_rate: {
            $cond: [{ $gt: ['$totalAlumni', 0] }, { $divide: ['$employedCount', '$totalAlumni'] }, 0]
          },
          field_alignment: {
            $cond: [
              { $gt: ['$employedCount', 0] },
              { $divide: [{ $divide: ['$employedFieldRelevanceSum', '$employedCount'] }, 5] },
              0
            ]
          },
          tesda_rate: {
            $cond: [{ $gt: ['$totalAlumni', 0] }, { $divide: ['$tesdaCount', '$totalAlumni'] }, 0]
          },
          avg_timeframe: {
            $cond: [
              { $gt: ['$employedCount', 0] },
              { $divide: ['$timeframeScoreSum', '$employedCount'] },
              0
            ]
          },
          _id: 0
        }
      }
    ];

    const results = await AlumniProgram.aggregate(pipeline);
    const Program = require('../models/Program');
    const allCatalogPrograms = await Program.find({}).select('name isActive');
    const catalogMap = new Map(
      allCatalogPrograms
        .filter(c => c && c.name)
        .map(c => [c.name.trim().toUpperCase(), Boolean(c.isActive)])
    );
    const attachCatalogFlags = (row) => {
      const key = (row.program_name || '').trim().toUpperCase();
      const hasEntry = catalogMap.has(key);
      const isActive = hasEntry ? catalogMap.get(key) : false;
      return {
        ...row,
        in_catalog: hasEntry,
        is_active: isActive,
        catalog_status: hasEntry ? (isActive ? 'active' : 'historical') : 'legacy_unregistered'
      };
    };

    const pythonApiUrl = process.env.PYTHON_API_URL || 'http://127.0.0.1:8000';
    try {
      // 1. Call Python batched explainability endpoint (single server-to-server request)
      const batchPayload = results.map(p => ({
        program_name: p.program_name,
        employment_rate: p.employment_rate || 0,
        field_alignment: p.field_alignment || 0,
        tesda_rate: p.tesda_rate || 0,
        avg_timeframe: p.avg_timeframe || 0,
        total_takers: p.total_takers,
        employed_count: p.employed_count,
        fast_hired_count: p.fast_hired_count,
        within_6months_count: p.within_6months_count
      }));

      const expRes = await axios.post(`${pythonApiUrl}/analytics/batch-program-explainability`, batchPayload, { timeout: 4000 });
      const enriched = results.map((p, idx) => attachCatalogFlags({ ...p, ...(expRes.data[idx] || {}) }));
      enriched.sort((a, b) => (b.mcpii_score || 0) - (a.mcpii_score || 0));
      return res.json(enriched);
    } catch (pythonErr) {
      console.warn('[LEADERBOARD WARNING] Python batch service unavailable, using mathematical fallback:', pythonErr.message);
      // Mathematical fallback so system NEVER crashes if microservice is offline
      const enriched = results.map(p => {
        const e = p.employment_rate || 0;
        const a = p.field_alignment || 0;
        const u = p.tesda_rate || 0;
        const t = p.avg_timeframe || 0;
        const mcpii = (0.35 * e) + (0.30 * a) + (0.15 * u) + (0.20 * t);
        const rawScore = Math.round(mcpii * 1000) / 10;
        const empDelta = Math.round(((e - 0.642) * 100) * 10) / 10;
        return attachCatalogFlags({
          ...p,
          mcpii_score: rawScore,
          impact_tier: rawScore >= 72.0 ? "Tier 1: High Market Velocity" : (rawScore >= 55.0 ? "Tier 2: Core Vocational Track" : "Tier 3: Specialized Pathway"),
          tier_badge: rawScore >= 72.0 ? "High Market Velocity" : (rawScore >= 55.0 ? "Core Vocational Track" : "Specialized Pathway"),
          tier_code: rawScore >= 72.0 ? "high" : (rawScore >= 55.0 ? "core" : "specialized"),
          emp_delta: empDelta,
          comparative_summary: empDelta > 0 
            ? `Outperforms EARIST campus benchmark by +${empDelta}% in employment yield.` 
            : `Specialized vocational track aligned with technical trades.`,
          unique_aspects: "Hands-on competency training, safety protocols, and direct trade execution.",
          hiring_advantage: "Graduates demonstrate day-one tool competence.",
          human_advice: "Target industry partners seeking verified competency credentials."
        });
      });
      enriched.sort((a, b) => (b.mcpii_score || 0) - (a.mcpii_score || 0));
      return res.json(enriched);
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Security Helper: Sanitize ATS Resume Draft HTML (OWASP A03 Stored XSS Prevention)
function sanitizeResumeHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== 'string') return '';
  // 1. Remove dangerous script blocks completely including contents
  let clean = rawHtml.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gis, '');
  // 2. Remove dangerous executable/embed elements
  clean = clean.replace(/<(iframe|object|embed|applet|form|base|link|meta)\b[^>]*>(?:.*?<\/\1>)?/gis, '');
  // 3. Strip all inline event handlers (onerror, onload, onclick, etc.)
  clean = clean.replace(/\s*on[a-z]+\s*=\s*(['\"][^'\"]*['\"]|[^\s>]+)/gis, '');
  // 4. Neutralize javascript: or vbscript: URIs
  clean = clean.replace(/(href|src)\s*=\s*(['\"])\s*(javascript|vbscript):.*?\2/gis, '$1="#"');
  // 5. Clean CSS expressions or javascript behaviors in style attributes
  clean = clean.replace(/style\s*=\s*(['\"])(.*?)\1/gis, (match, quote, content) => {
    if (/expression|javascript:|behavior|binding/i.test(content)) return '';
    return match;
  });
  return clean;
}

// @route   PUT /api/alumni/resume-draft
// @desc    Save custom ATS resume draft HTML
router.put('/resume-draft', auth, async (req, res) => {
  try {
    const { resumeHtml } = req.body;
    if (typeof resumeHtml !== 'string') {
      return res.status(400).json({ message: 'Invalid resume content' });
    }

    const sanitizedHtml = sanitizeResumeHtml(resumeHtml);

    const alumni = await Alumni.findByIdAndUpdate(
      req.user.id,
      { $set: { savedResumeHtml: sanitizedHtml } },
      { new: true }
    ).select('-password');

    res.json({ message: 'Resume draft saved successfully', savedResumeHtml: alumni.savedResumeHtml });
  } catch (err) {
    console.error('Error saving resume draft:', err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET /api/alumni/career-benchmarks
// @desc    Retrieve standard vocational benchmarks for semantic career matching
router.get('/career-benchmarks', auth, async (req, res) => {
  try {
    const pythonUrl = process.env.PYTHON_API_URL || 'http://127.0.0.1:8000';
    const bRes = await axios.get(`${pythonUrl}/analytics/career-benchmarks`, { timeout: 3500 });
    res.json(bRes.data);
  } catch (err) {
    console.warn('[CAREER BENCHMARKS WARN]', err.message);
    res.status(500).json({ message: 'Unable to fetch benchmarks' });
  }
});

// @route   POST /api/alumni/career-match
// @desc    Evaluate semantic skill gaps and career match percentage via SentenceTransformers
router.post('/career-match', auth, async (req, res) => {
  try {
    const { target_career_id, target_career_title } = req.body;

    const alumni = await Alumni.findById(req.user.id).select('-password');
    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    const programs = await AlumniProgram.find({ alumniId: req.user.id });
    const progSet = new Set(programs.map(p => p.programTaken).filter(Boolean));
    if (progSet.size === 0 && alumni.programTaken && alumni.programTaken.trim()) {
      progSet.add(alumni.programTaken.trim());
    }
    const programsTaken = Array.from(progSet);

    // Extract all attained skills across enrolled programs and enrich with official curriculum competencies
    let skillsList = [];
    programs.forEach(p => {
      if (Array.isArray(p.attainedSkills)) {
        skillsList.push(...p.attainedSkills);
      }
    });

    if (programsTaken.length > 0) {
      const progDocs = await Program.find({ name: { $in: programsTaken } }).select('name brief details competencies');
      progDocs.forEach(d => {
        if (d.brief) skillsList.push(d.brief);
        if (d.details) skillsList.push(d.details);
        if (Array.isArray(d.competencies)) skillsList.push(...d.competencies);
      });
    }

    if (alumni.jobTitle) skillsList.push(alumni.jobTitle);
    if (alumni.companyName) skillsList.push(alumni.companyName);

    const PROGRAM_TO_BENCHMARK_MAP = {
      'WEB PAGE DEVELOPMENT': 'it_dev',
      'COMPUTER PROGRAMMING': 'it_dev',
      'COMPUTER SYSTEM SERVICING': 'it_support',
      'BASIC COMPUTER': 'it_support',
      'BASIC ELECTRONICS': 'it_support',
      'ARDUINO PROGRAMMING': 'it_support',
      'COOKERY': 'culinary_chef',
      'FOOD PROCESSING': 'culinary_chef',
      'BREAD AND PASTRY PRODUCTION': 'baking_pastry',
      'ADVANCE BAKING': 'baking_pastry',
      'FOOD AND BEVERAGE SERVICES': 'fb_hospitality',
      'BARTENDING': 'mixologist_bar',
      'AUTOMOTIVE SERVICING': 'automotive_mech',
      'MOTORCYCLE AND SMALL ENGINE SERVICING': 'automotive_mech',
      'SHIELDED METAL ARC WELDING': 'welding_smaw',
      'ELECTRICAL INSTALLATION AND MAINTENANCE': 'electrical_inst',
      'MOTOR AND MOTOR CONTROL': 'electrical_inst',
      'REFRIGERATION AND AIR - CONDITIONING SERVICES': 'hvac_r',
      'GARMENTS AND FASHION DESIGN': 'garment_design',
      'COMPUTER AIDED DESIGN W/ APPLICATION': 'cad_drafting',
      'BASIC COMPUTER AIDED DESIGN W/ DRAFTING': 'cad_drafting'
    };

    let resolvedTargetId = (!target_career_title && target_career_id) ? target_career_id : null;
    if (!target_career_title && !resolvedTargetId && programsTaken.length > 0) {
      for (const p of programsTaken) {
        if (PROGRAM_TO_BENCHMARK_MAP[p]) {
          resolvedTargetId = PROGRAM_TO_BENCHMARK_MAP[p];
          break;
        }
      }
    }

    const hasTesda = programs.some(p => p.tesdaCertification && p.tesdaCertification !== 'None' && p.tesdaCertification !== 'N/A') || 
      Boolean(alumni.tesdaCertification && alumni.tesdaCertification !== 'None' && alumni.tesdaCertification !== 'N/A');

    const alumniSkillsStr = skillsList.length > 0 ? skillsList.join(', ') : programsTaken.join(', ');

    const pythonUrl = process.env.PYTHON_API_URL || 'http://127.0.0.1:8000';
    const matchRes = await axios.post(`${pythonUrl}/analytics/career-match`, {
      alumni_skills: alumniSkillsStr,
      target_career_id: resolvedTargetId,
      target_career_title: target_career_title || null,
      programs_taken: programsTaken,
      has_tesda: hasTesda
    }, { timeout: 15000 });

    res.json(matchRes.data);
  } catch (err) {
    console.error('Career match error:', err.message);
    res.status(500).json({ message: 'Career match calculation failed. Python Analytics microservice returned an error.' });
  }
});

module.exports = router;
