const axios = require('../backend/node_modules/axios');

async function test() {
  const login = await axios.post('http://localhost:5000/api/auth/login', {
    username: 'owen',
    password: 'Password123'
  });
  const res = await axios.get('http://localhost:5000/api/alumni/profile', {
    headers: { Authorization: 'Bearer ' + login.data.token }
  });

  console.log('Alumni root programTaken:', res.data.profile.programTaken);
  console.log('Programs array:', res.data.programs);
}

test().catch(console.error);

