const axios = require('../backend/node_modules/axios');

axios.post('http://localhost:5000/api/auth/login', {
  username: 'owen',
  password: 'Password123'
}).then(res => {
  console.log('Success status:', res.status);
  console.log('User:', res.data.user?.username, 'token length:', res.data.token?.length);
}).catch(err => {
  console.log('Status:', err.response?.status);
  console.log('Data:', err.response?.data);
});
