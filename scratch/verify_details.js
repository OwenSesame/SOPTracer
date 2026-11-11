const axios = require('../backend/node_modules/axios');

async function test() {
  const login = await axios.post('http://localhost:5000/api/auth/login', {
    username: 'owen',
    password: 'Password123'
  });
  const res = await axios.post('http://localhost:5000/api/alumni/career-match', 
    { target_career_id: 'it_dev' },
    { headers: { Authorization: 'Bearer ' + login.data.token } }
  );

  console.log('Role Title:', res.data.target_role.title);
  console.log('Match Percentage:', res.data.match_percentage + '%');
  console.log('Tier Badge:', res.data.tier_badge);
  console.log('Alignment Tier:', res.data.alignment_tier);
  console.log('Action Plan:', res.data.action_plan);
  console.log('Acquired Skills (' + res.data.acquired_count + '):', res.data.acquired_competencies.map(c => c.competency));
  console.log('Gaps (' + res.data.skill_gaps.length + '):', res.data.skill_gaps.map(g => g.competency));
}

test().catch(console.error);

