require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');

const app = express();

const rateLimitMessage = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Security Alert: Rate Limit Exceeded</title>
  <style>
    body {
      background-color: #991b1b;
      color: #ffffff;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100vh;
      margin: 0;
      text-align: center;
    }
    .container {
      background: rgba(0, 0, 0, 0.2);
      padding: 40px 30px;
      border-radius: 12px;
      border-top: 6px solid #facc15;
      max-width: 500px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.3);
    }
    h1 {
      color: #facc15;
      font-size: 2.2rem;
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    p {
      font-size: 1.1rem;
      line-height: 1.6;
    }
    .icon {
      font-size: 4rem;
      margin-bottom: 10px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="icon">🛡️</div>
    <h1>Access Restricted</h1>
    <p>Our security systems have detected an unusually high number of network requests from your IP address.</p>
    <p style="color: #facc15; font-weight: bold; margin-top: 25px; padding: 10px; border: 2px dashed #facc15; border-radius: 8px;">
      Please wait 15 minutes before trying again.
    </p>
  </div>
</body>
</html>
`;

// Rate limiting: max 100 requests per 15 minutes
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 100,
  message: rateLimitMessage,
  headers: true,
});

app.use(limiter);

app.use(helmet({
  crossOriginResourcePolicy: false, // allow images to load across domains if needed
}));
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI, {
  serverSelectionTimeoutMS: 5000 // Fails fast (5s) instead of hanging if DB is down
})
.then(() => console.log('MongoDB connected successfully'))
.catch(err => console.error('MongoDB connection error:', err));

// Basic route
app.get('/api/health', (req, res) => {
  res.json({ status: 'API is running' });
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/alumni', require('./routes/alumni'));
app.use('/api/admin', require('./routes/admin'));

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
