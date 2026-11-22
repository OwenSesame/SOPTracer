const { getProgramImpactLeaderboard } = require('../services/programImpact');
const { markCurrentJob, syncEmploymentSummary } = require('../utils/employment');
const { namedQualification, qualificationKey, programQualifications } = require('../utils/qualifications');
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Alumni = require('../models/Alumni');
const AlumniProgram = require('../models/AlumniProgram');
const Program = require('../models/Program');
const ProgramAlias = require('../models/ProgramAlias');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = 'uploads/profile/' + req.user.id;
    if (!fs.existsSync(dir)) {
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
      if (!['Employed', 'Unemployed'].includes(employment_status)) {
        return res.status(400).json({ message: 'Invalid employment status' });
      }
      if (employment_status === 'Unemployed') {
        markCurrentJob(alumni, null);
      } else {
        const current = alumni.employmentHistory.find(record => record.isCurrent);
        const details = {
          companyName: companyName?.trim() || current?.companyName || alumni.companyName,
          jobTitle: jobTitle?.trim() || current?.jobTitle || alumni.jobTitle,
          employmentForm: employment_form || current?.employmentForm || alumni.employmentForm,
          employmentStage: employment_stage || current?.employmentStage || alumni.employmentStage,
          employmentType: employmentType || current?.employmentType || alumni.employmentType,
          salaryRange: salaryRange || current?.salaryRange || alumni.salaryRange,
          jobStability: jobStability != null ? Number(jobStability) : (current ? current.jobStability : alumni.jobStability),
          fieldRelevance: fieldRelevance != null ? Number(fieldRelevance) : (current ? current.fieldRelevance : alumni.fieldRelevance)
        };
        if (current) {
          Object.assign(current, details);
          markCurrentJob(alumni, current);
        } else if (details.companyName && details.jobTitle) {
          alumni.employmentHistory.unshift({
            ...details, startDate: new Date().getFullYear().toString(), endDate: 'Present', isCurrent: true
          });
          markCurrentJob(alumni, alumni.employmentHistory[0]);
        } else {
          syncEmploymentSummary(alumni, details);
        }
        if (timeframeToJob) alumni.timeframeToJob = timeframeToJob;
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
      endDate: isCurrent !== false ? 'Present' : (endDate || ''),
      isCurrent: isCurrent !== false,
      jobStability: jobStability != null ? Number(jobStability) : null,
      fieldRelevance: fieldRelevance != null ? Number(fieldRelevance) : null
    };

    alumni.employmentHistory.unshift(newRecord);
    if (newRecord.isCurrent) markCurrentJob(alumni, alumni.employmentHistory[0]);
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
    if (endDate !== undefined) historyItem.endDate = endDate;
    if (jobStability !== undefined) historyItem.jobStability = jobStability === null ? null : Number(jobStability);
    if (fieldRelevance !== undefined) historyItem.fieldRelevance = fieldRelevance === null ? null : Number(fieldRelevance);

    if (isCurrent === true || (isCurrent === undefined && historyItem.isCurrent)) {
      markCurrentJob(alumni, historyItem);
    } else if (isCurrent === false && historyItem.isCurrent) {
      if (historyItem.endDate === 'Present') historyItem.endDate = '';
      markCurrentJob(alumni, null);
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

    const historyItem = alumni.employmentHistory.id(req.params.id);
    if (!historyItem) return res.status(404).json({ message: 'Employment record not found' });
    const wasCurrent = historyItem.isCurrent;
    historyItem.deleteOne();
    if (wasCurrent) markCurrentJob(alumni, null);

    await alumni.save();
    res.json(alumni.employmentHistory);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

const analytics = require('../utils/analyticsClient');

// @route   GET /api/alumni/analytics
// @desc    Get ML predictions and recommendations from Python Microservice
router.get('/analytics', auth, async (req, res) => {
  try {
    // 1. Get current alumni's programs to build their skill string
    const currentPrograms = await AlumniProgram.find({ alumniId: req.user.id, isCompleted: { $ne: false } }).sort({ addedAt: -1, _id: -1 });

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

    const hasTesda = currentPrograms.some(p => (!p.batchId || p.tracerSource === 'spreadsheet') && p.tesdaCertification && !['none', 'n/a', 'unknown', 'null'].includes(p.tesdaCertification.trim().toLowerCase())) ? 1 : 0;
    const latestProgram = currentPrograms[0].programTaken;
    const avgSatisfaction = currentPrograms.length > 0
      ? (currentPrograms.reduce((acc, p) => acc + (p.trainingSatisfaction || 4), 0) / currentPrograms.length)
      : 4;

    let recommendations = [];
    if (historicalProfiles.length > 0) {
      try {
        const recRes = await analytics.post('/recommend', {
          alumni_skills: alumniSkills,
          historical_profiles: historicalProfiles
        }, { timeout: 3500 });

        if (recRes.data && recRes.data.recommendations) {
          recommendations = recRes.data.recommendations.map(rec => ({
            title: rec.profile_text,
            matchScore: Math.round(rec.score * 100),
            reason: rec.reason || "Matched based on shared vocational skillset."
          }));
          recommendations = recommendations.filter((v, i, a) => a.findIndex(t => (t.title === v.title)) === i);
        }
      } catch (recErr) {
        console.warn('[RECOMMENDATION WARNING] Analytics service unavailable:', recErr.message);
      }
    }

    // Call Predict API (Adaptive Machine Learning Inference)
    let employabilityRate = null;
    let scoreSource = "unavailable";
    let hirabilityRecommendations = [];

    try {
      const predRes = await analytics.post('/analytics/alumni-hirability', {
        program_name: latestProgram,
        has_tesda: hasTesda,
        completed_modules: currentPrograms.length || 1,
        satisfaction_rating: avgSatisfaction
      }, { timeout: 3500 });

      employabilityRate = predRes.data.hirability_rate;
      scoreSource = predRes.data.score_source;
      hirabilityRecommendations = predRes.data.recommendations;
    } catch (predErr) {
      console.warn('[HIRABILITY WARNING] Analytics service unavailable:', predErr.message);
    }

    return res.json({
      employabilityRate,
      scoreSource,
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
    const leaderboard = await getProgramImpactLeaderboard();
    res.json(leaderboard.map(({ totalAlumni, employedCount, ...program }) => ({
      ...program,
      total_takers: totalAlumni,
      employed_count: employedCount
    })));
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
    const bRes = await analytics.get('/analytics/career-benchmarks', { timeout: 3500 });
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

    const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toUpperCase() : '';
    const isReported = value => !['', 'N/A', 'NA', 'NONE', 'NULL', 'UNKNOWN'].includes(clean(value));
    const programs = await AlumniProgram.find({ alumniId: req.user.id });
    const completed = programs.filter(program => program.isCompleted !== false && isReported(program.programTaken));
    if (!programs.length && alumni.userType !== 'present_taker' && isReported(alumni.programTaken)) {
      completed.push({ programTaken: alumni.programTaken, tesdaCertification: alumni.tesdaCertification, batchId: alumni.batchId });
    }
    if (!completed.length) return res.json({ status: 'insufficient_profile' });

    const rawNames = [...new Set(completed.map(program => clean(program.programTaken)))];
    const savedAliases = await ProgramAlias.find({ alias: { $in: rawNames } }).select('alias targetProgramName');
    const aliases = new Map(savedAliases.map(({ alias, targetProgramName }) => [clean(alias), clean(targetProgramName)]));
    const canonicalName = name => aliases.get(clean(name)) || clean(name);
    const programsTaken = [...new Set(completed.map(program => canonicalName(program.programTaken)))];
    const namePatterns = programsTaken.map(name => new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'));
    const catalog = await Program.find({ name: { $in: namePatterns } })
      .select('name competencies defaultTesdaCert previousTesdaQualifications');
    const catalogByName = new Map(catalog.map(program => [clean(program.name), program]));
    const curriculum = catalog.flatMap(program => Array.isArray(program.competencies)
      ? program.competencies.filter(isReported) : []);
    const reportedSkills = completed.flatMap(program => Array.isArray(program.attainedSkills)
      ? program.attainedSkills.filter(isReported) : []);
    const recordedByCourse = new Map();
    const certifiedCourses = new Set();
    for (const program of completed) {
      const course = canonicalName(program.programTaken);
      const earned = namedQualification(program.tesdaCertification);
      if (!earned) continue;

      if (!recordedByCourse.has(course)) recordedByCourse.set(course, new Map());
      const key = qualificationKey(earned);
      recordedByCourse.get(course).set(key, earned);

      if ((!program.batchId || program.tracerSource === 'spreadsheet') &&
          programQualifications(catalogByName.get(course)).options.some(option => qualificationKey(option) === key)) {
        certifiedCourses.add(course);
      }
    }

    const matchRes = await analytics.post('/analytics/career-match', {
      alumni_skills: [...new Set(reportedSkills)].join(', '),
      curriculum_competencies: [...new Set(curriculum)],
      target_career_id: !target_career_title && target_career_id ? target_career_id : null,
      target_career_title: target_career_title || null,
      programs_taken: programsTaken,
      matching_certification_courses: [...certifiedCourses]
    }, { timeout: 15000 });
    const track = clean(matchRes.data?.target_role?.sop_track);
    if (!track) return res.json(matchRes.data);

    const targetProgram = programsTaken.includes(track)
      ? catalogByName.get(track)
      : await Program.findOne({ name: new RegExp('^' + track.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') })
        .select('defaultTesdaCert previousTesdaQualifications');
    const { suggestion } = programQualifications(targetProgram);
    res.json({
      ...matchRes.data,
      qualification_guidance: {
        suggestion,
        recorded: [...(recordedByCourse.get(track)?.values() || [])]
      }
    });
  } catch (err) {
    if (err.response?.status === 422) {
      return res.status(422).json({ message: 'Choose a valid career track or search for a job title.' });
    }
    console.error('Career match error:', err.message);
    res.status(500).json({ message: 'Career match calculation failed. Python Analytics microservice returned an error.' });
  }
});

module.exports = router;
