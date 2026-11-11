const axios = require('../backend/node_modules/axios');

async function testMatch() {
  try {
    const payload = {
      alumni_skills: "Web development, python, programming",
      programs_taken: ['COMPUTER PROGRAMMING', 'COMPUTER SYSTEM SERVICING'],
      has_tesda: false,
      target_career_id: 'it_dev'
    };
    const res = await axios.post('http://127.0.0.1:8000/analytics/career-match', payload);
    console.log('Target Role:', res.data.target_role.title);
    console.log('Match Percentage:', res.data.match_percentage + '%');
    console.log('Direct Count:', res.data.direct_count);
    console.log('Foundational Count:', res.data.foundational_count);
    console.log('Acquired Count:', res.data.acquired_count, 'out of', res.data.total_competencies);
    console.log('Curriculum Union:', res.data.formula_breakdown?.curriculum_union);
    console.log('Direct Competencies:', res.data.direct_competencies);
    console.log('Acquired Competencies:', res.data.acquired_competencies.map(c => c.name));
    console.log('Skill Gaps:', res.data.skill_gaps.map(g => g.name));
  } catch (err) {
    console.error('Error:', err.response ? err.response.data : err.message);
  }
}

testMatch();
