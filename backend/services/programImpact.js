const AlumniProgram = require('../models/AlumniProgram');
const Program = require('../models/Program');
const analytics = require('../utils/analyticsClient');

// Shared helper: load all Program catalog records (active + historical) keyed by uppercase name
const buildProgramCatalogMap = async () => {
  const allCatalogPrograms = await Program.find({});
  const catalogMap = new Map();
  allCatalogPrograms.forEach((p) => {
    if (p && p.name) {
      catalogMap.set(p.name.trim().toUpperCase(), p);
    }
  });
  return catalogMap;
};

const enrichProgramCatalogMeta = (programName, catalogMap) => {
  const key = (programName || '').toString().trim().toUpperCase();
  const entry = catalogMap.get(key);
  return {
    in_catalog: !!entry,
    is_active: entry ? Boolean(entry.isActive) : false,
    catalog_status: entry ? (entry.isActive ? 'active' : 'historical') : 'legacy_unregistered'
  };
}

// Shared helper: aggregate ALL AlumniProgram impact metrics without hiding historical/legacy tracks
async function getProgramImpactMetrics() {
  const pipeline = [
    {
      $match: {
        programTaken: { $nin: [null, ''] }
      }
    },
    {
      $lookup: {
        from: 'alumnis',
        localField: 'alumniId',
        foreignField: '_id',
        as: 'alumniData'
      }
    },
    { $unwind: '$alumniData' },
    { $match: { 'alumniData.approvalStatus': 'approved', isCompleted: { $ne: false } } },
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
        knownEmploymentCount: {
          $sum: { $cond: [{ $in: ['$alumniData.employmentStatus', ['Employed', 'Unemployed']] }, 1, 0] }
        },
        averageFieldRelevance: {
          $avg: { $cond: [{ $eq: ['$alumniData.employmentStatus', 'Employed'] }, '$alumniData.fieldRelevance', null] }
        },
        fieldRelevanceCount: {
          $sum: { $cond: [{ $and: [
            { $eq: ['$alumniData.employmentStatus', 'Employed'] },
            { $isNumber: '$alumniData.fieldRelevance' }
          ] }, 1, 0] }
        },
        knownTimeframeCount: {
          $sum: { $cond: [{ $and: [
            { $eq: ['$alumniData.employmentStatus', 'Employed'] },
            { $in: ['$alumniData.timeframeToJob', ['<1_month', '1-3_months', '3-6_months', '6-12_months', '12+_months']] }
          ] }, 1, 0] }
        },
        tesdaCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $not: [{ $in: [{ $toLower: { $ifNull: ['$tesdaCertification', ''] } }, ['', 'none', 'n/a', 'null', 'unknown']] }] },
                  { $or: [{ $eq: [{ $ifNull: ['$batchId', null] }, null] }, { $eq: ['$tracerSource', 'spreadsheet'] }] }
                ]
              },
              1,
              0
            ]
          }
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
                  default: 0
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
        employment_rate: {
          $cond: [{ $gt: ['$knownEmploymentCount', 0] }, { $divide: ['$employedCount', '$knownEmploymentCount'] }, 0]
        },
        field_alignment: { $divide: [{ $ifNull: ['$averageFieldRelevance', 0] }, 5] },
        tesda_rate: {
          $cond: [{ $gt: ['$totalAlumni', 0] }, { $divide: ['$tesdaCount', '$totalAlumni'] }, 0]
        },
        avg_timeframe: {
          $cond: [
            { $gt: ['$knownTimeframeCount', 0] },
            { $divide: ['$timeframeScoreSum', '$knownTimeframeCount'] },
            0
          ]
        },
        totalAlumni: '$totalAlumni',
        employedCount: '$employedCount',
        fast_hired_count: '$fastHiredCount',
        within_6months_count: '$within6MonthsCount',
        evidence_counts: {
          employment: '$knownEmploymentCount',
          field_alignment: '$fieldRelevanceCount',
          certification_cohort: '$totalAlumni',
          timeframe: '$knownTimeframeCount'
        },
        _id: 0
      }
    }
  ];

  const [rows, catalogMap] = await Promise.all([AlumniProgram.aggregate(pipeline), buildProgramCatalogMap()]);
  return rows.map((row) => ({
    ...row,
    ...enrichProgramCatalogMeta(row.program_name, catalogMap)
  }));
}

const defaultWeights = {
  employment_yield: 0.40, field_alignment: 0.30, tesda_value: 0.20, timeframe_velocity: 0.10
};

function fallbackScore(program) {
  const factors = {
    employment_yield: program.employment_rate,
    field_alignment: program.field_alignment,
    tesda_value: program.tesda_rate,
    timeframe_velocity: program.avg_timeframe
  };
  const points = Object.entries(defaultWeights).map(([key, weight]) => [key, weight * factors[key]]);
  const round = value => Math.round(value * 1000) / 10;
  const score = round(points.reduce((sum, [, value]) => sum + value, 0));
  const tierCode = score >= 72 ? 'high' : score >= 55 ? 'core' : 'specialized';
  return {
    mcpii_score: score,
    score_source: 'heuristic',
    tier_code: tierCode,
    diagnosis: 'Calculated from the available program records using default weights.',
    pillar_contributions: Object.fromEntries(points.map(([key, value]) => [key, round(value)])),
    comparative_summary: `${program.employedCount} alumni reported employment in this program cohort.`,
    fast_hired_pct: program.employedCount ? round(program.fast_hired_count / program.employedCount) : 0,
    within_6months_pct: program.employedCount ? round(program.within_6months_count / program.employedCount) : 0
  };
}

function validScore(score) {
  return Number.isFinite(score?.mcpii_score) &&
    ['heuristic', 'model_weighted'].includes(score?.score_source) &&
    ['high', 'core', 'specialized'].includes(score?.tier_code) &&
    Object.keys(defaultWeights).every(key => Number.isFinite(score.pillar_contributions?.[key]));
}

const tiers = { high: 1, core: 2, specialized: 3 };

async function getProgramImpactLeaderboard() {
  const programs = await getProgramImpactMetrics();
  if (!programs.length) return [];

  let scores;
  try {
    const payload = programs.map(({ totalAlumni, employedCount, ...program }) => ({
      ...program, total_takers: totalAlumni, employed_count: employedCount
    }));
    const { data } = await analytics.post('/analytics/batch-program-explainability', payload, { timeout: 6000 });
    if (Array.isArray(data) && data.length === programs.length && data.every(validScore)) {
      const byName = new Map(data.map(score => [score.program_name, score]));
      if (programs.every(program => byName.has(program.program_name))) scores = byName;
    }
  } catch (error) {
    console.warn('Program impact scoring unavailable:', error.message);
  }
  return programs.map(program => {
    const score = scores?.get(program.program_name) ?? fallbackScore(program);
    const tier = `Tier ${tiers[score.tier_code]}`;
    return { ...program, ...score, tier_badge: tier, impact_tier: `${tier} · Composite score` };
  }).sort((a, b) => b.mcpii_score - a.mcpii_score || a.program_name.localeCompare(b.program_name));
}

module.exports = { buildProgramCatalogMap, getProgramImpactMetrics, getProgramImpactLeaderboard };
