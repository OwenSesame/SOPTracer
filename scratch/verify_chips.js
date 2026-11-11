const axios = require('../backend/node_modules/axios');

async function check() {
  const login = await axios.post('http://localhost:5000/api/auth/login', {
    username: 'owen',
    password: 'Password123'
  });
  const res = await axios.post('http://localhost:5000/api/alumni/career-match', 
    { target_career_id: 'it_dev' },
    { headers: { Authorization: 'Bearer ' + login.data.token } }
  );

  console.log('--- Match Result ---');
  console.log('Main Card Match Percentage:', res.data.match_percentage + '%');
  console.log('Recommended Career Chips:');
  res.data.recommended_aligned_careers.forEach(c => {
    console.log(`  - [${c.id}] ${c.title}: ${c.match_score}% (${c.match_type})`);
  });
}

check().catch(console.error);

