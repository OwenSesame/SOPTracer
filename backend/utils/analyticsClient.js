const axios = require('axios');
const { createHmac } = require('node:crypto');

const analytics = axios.create({
  baseURL: process.env.PYTHON_API_URL || 'http://127.0.0.1:8000',
  timeout: 4000,
  maxRedirects: 0
});

analytics.interceptors.request.use(config => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required for the analytics service');
  config.headers['X-SOPTracer-Service'] = createHmac('sha256', secret)
    .update('soptracer-analytics')
    .digest('hex');
  return config;
});

module.exports = analytics;
