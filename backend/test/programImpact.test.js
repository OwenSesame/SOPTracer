const assert = require('node:assert/strict');
const { test } = require('node:test');
const AlumniProgram = require('../models/AlumniProgram');
const Program = require('../models/Program');
const analytics = require('../utils/analyticsClient');
const { getProgramImpactLeaderboard } = require('../services/programImpact');

const cohort = {
  program_name: 'Fixture trade',
  totalAlumni: 4,
  employedCount: 2,
  employment_rate: 2 / 3,
  field_alignment: 1,
  tesda_rate: 1 / 4,
  evidence_counts: { employment: 3, field_alignment: 1, certification_cohort: 4, timeframe: 1 },
  avg_timeframe: 1,
  fast_hired_count: 1,
  within_6months_count: 1
};

test('program impact uses one scoring source for the entire cohort', async t => {
  const aggregate = t.mock.method(AlumniProgram, 'aggregate', async pipeline => {
    assert.ok(pipeline.some(stage => stage.$match?.['alumniData.approvalStatus'] === 'approved'));
    return [cohort, { ...cohort, program_name: 'Zero-score trade', employment_rate: 0,
      field_alignment: 0, tesda_rate: 0, avg_timeframe: 0 }];
  });
  t.mock.method(Program, 'find', async () => [{ name: cohort.program_name, isActive: false }]);
  const post = t.mock.method(analytics, 'post', async () => ({ data: [] }));

  const fallback = await getProgramImpactLeaderboard();
  assert.equal(fallback[0].mcpii_score, 71.7);
  assert.equal(fallback[0].tier_code, 'core');
  assert.equal(fallback[0].impact_tier, 'Tier 2 · Composite score');
  assert.deepEqual(fallback[0].evidence_counts, cohort.evidence_counts);
  assert.equal(fallback[0].catalog_status, 'historical');
  assert.equal(fallback[1].mcpii_score, 0);
  assert.equal(fallback[0].fast_hired_pct, 50);
  assert.equal(fallback[0].score_source, 'heuristic');
  assert.equal(fallback[0].emp_delta, undefined);

  const modelScores = fallback.map(({ program_name, tier_code, tier_badge, impact_tier, pillar_contributions, mcpii_score }) => ({
    program_name, tier_code, tier_badge, impact_tier, pillar_contributions, mcpii_score, score_source: 'model_weighted'
  })).reverse();
  post.mock.mockImplementation(async () => ({ data: modelScores }));
  const measured = await getProgramImpactLeaderboard();
  assert.deepEqual(measured.map(row => row.program_name), fallback.map(row => row.program_name));
  assert.ok(measured.every(row => row.score_source === 'model_weighted'));

  post.mock.mockImplementation(async () => ({ data: modelScores.slice(1) }));
  assert.deepEqual(await getProgramImpactLeaderboard(), fallback);

  post.mock.mockImplementation(async () => { throw new Error('offline fixture'); });
  assert.deepEqual(await getProgramImpactLeaderboard(), fallback);
  assert.equal(aggregate.mock.callCount(), 4);
});
