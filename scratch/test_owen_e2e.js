const axios = require('../backend/node_modules/axios');

async function testOwenFull() {
  try {
    // 1. Login as Owen
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      username: 'owen',
      password: 'Password123'
    });
    const token = loginRes.data.token;
    console.log('Login successful for Owen, token obtained.');

    // 2. Call career match for Web Developer (it_dev)
    const matchRes = await axios.post('http://localhost:5000/api/alumni/career-match', {
      target_career_id: 'it_dev'
    }, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    console.log('--- Career Match Output for Owen ---');
    console.log('Target Role:', matchRes.data.target_role.title);
    console.log('Match Percentage:', matchRes.data.match_percentage + '%');
    console.log('Direct Count:', matchRes.data.direct_count);
    console.log('Acquired Count:', matchRes.data.acquired_count, 'out of', matchRes.data.total_competencies);
    console.log('Alignment Tier:', matchRes.data.alignment_tier);
    console.log('Curriculum Union:', matchRes.data.formula_breakdown?.curriculum_union);
    console.log('Acquired Skills:', matchRes.data.acquired_competencies.map(c => c.competency));
    console.log('Direct Skills:', matchRes.data.direct_competencies.map(c => c.competency));
    console.log('User Programs:', matchRes.data.user_programs);
  } catch (err) {
    console.error('Error in test:', err.response ? err.response.data : err.message);
  }
}

testOwenFull();
