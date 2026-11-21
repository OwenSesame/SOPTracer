require('dotenv').config({ path: require('path').resolve(__dirname, '.env') });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Trust reverse proxy headers (e.g. Cloudflare CF-Connecting-IP, X-Forwarded-For)
app.set('trust proxy', 1);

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

// Rate limiting: generous 2000 requests per 15 minutes for development & rich dashboards
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 2000,
  message: { message: 'Too many requests from this IP address, please try again in a few minutes.' },
  headers: true,
  skip: (req) => {
    const ip = req.ip || req.connection.remoteAddress;
    return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  }
});

app.use(limiter);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false, // Let reverse-proxy / Vite handle CSP in multi-origin environments
  hsts: { maxAge: 31536000, includeSubDomains: true },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  permissionsPolicy: {
    features: { camera: [], microphone: [], geolocation: [] }
  }
}));

// CORS — Dynamic origin resolver supporting localhost, custom domains, and LAN IPs
const customClientUrls = process.env.CLIENT_URL 
  ? process.env.CLIENT_URL.split(',').map(u => u.trim().replace(/\/$/, '')) 
  : [];

const defaultAllowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  ...customClientUrls
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (curl, server-to-server, mobile native, or same-origin)
    if (!origin) return callback(null, true);

    // Explicitly allowed origins
    if (defaultAllowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    // Allow LAN network addresses (e.g., PC acting as server accessed via Wi-Fi/Ethernet)
    const isLocalNetwork = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin);
    if (isLocalNetwork) {
      return callback(null, true);
    }

    // If custom domain is set in production without protocol
    if (process.env.APP_DOMAIN && origin.includes(process.env.APP_DOMAIN)) {
      return callback(null, true);
    }

    // In dev / self-host mode, if wildcard is requested via env
    if (process.env.CORS_ALLOW_ALL === 'true') {
      return callback(null, true);
    }

    callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body parsing with size limits to prevent payload DoS
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const path = require('path');
const fs = require('fs');
const auth = require('./middleware/auth');
const frontendDirectory = path.resolve(__dirname, '../frontend/dist');
const frontendIndex = path.join(frontendDirectory, 'index.html');
const serveFrontend = process.env.SERVE_FRONTEND === 'true';
if (serveFrontend && !fs.existsSync(frontendIndex)) {
  throw new Error('The frontend build is missing. Run npm run build in frontend before starting the public server.');
}

// Disable X-Powered-By to stop leaking server tech
app.disable('x-powered-by');

// =========================================================================
// DATA PRIVACY ACT (RA 10173) COMPLIANCE: PROTECTED PROOFS ENDPOINT
// =========================================================================
// Blocks unauthenticated public access to government IDs and student documents.
// Only authenticated administrators or the document owner may access proofs.
app.use('/uploads/proofs', auth, async (req, res) => {
  try {
    const rawFilename = path.basename(req.path);
    if (!rawFilename || rawFilename === '.' || rawFilename === '/') {
      return res.status(400).json({ message: 'Invalid document request.' });
    }

    const safeFilename = path.basename(rawFilename);
    const proofDirectory = path.join(__dirname, 'uploads', 'proofs');
    const filePath = path.join(proofDirectory, safeFilename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Requested verification document not found.' });
    }

    // Administrators have institutional clearance to verify applicants
    if (req.user && req.user.role === 'admin') {
      res.set('Cache-Control', 'private, no-store');
      return res.sendFile(safeFilename, { root: proofDirectory });
    }

    // Alumni can only access their own verification document
    const Alumni = require('./models/Alumni');
    const alumni = await Alumni.findById(req.user.id).select('proofDocumentPath');
    if (alumni?.proofDocumentPath && path.basename(alumni.proofDocumentPath) === safeFilename) {
      res.set('Cache-Control', 'private, no-store');
      return res.sendFile(safeFilename, { root: proofDirectory });
    }

    return res.status(403).json({ message: 'Access denied. You do not have authorization to view this document.' });
  } catch (err) {
    console.error('[PROOF SECURITY ERROR]', err.message);
    return res.status(500).json({ message: 'Secure file access failure.' });
  }
});

// Non-confidential static assets (promotional announcements, avatars)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// Static fallbacks for frontend public assets
if (!serveFrontend) {
  app.use('/assets', express.static(path.join(__dirname, '../frontend/public/assets')));
  app.use('/img', express.static(path.join(__dirname, '../frontend/public/img')));
}

// Connect to MongoDB with auto-retry resilience
let isDbConnecting = false;
const connectDB = async () => {
  if (isDbConnecting || mongoose.connection.readyState === 1) return;
  isDbConnecting = true;
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000
    });
    isDbConnecting = false;
    console.log('MongoDB connected successfully');

  // Seed Default Programs ONLY when collection is empty (preserves admin deletions & edits)
  const Program = require('./models/Program');
  const existingProgramCount = await Program.countDocuments();
  if (existingProgramCount === 0) {
    console.log('Seeding initial default programs...');
  const defaultPrograms = [
      { title: 'ADVANCE BAKING', icon: 'bi-cake2', brief: 'Master advanced techniques in baking.', details: 'The Advance Baking program focuses on intricate pastry arts, artisan bread making, and advanced dessert presentation. Designed for those seeking careers as professional pastry chefs. Aligned with Bread and Pastry Production NC II.', cert: 'Bread and Pastry Production NC II' },
      { title: 'AUTOMOTIVE SERVICING', icon: 'bi-car-front', brief: 'Expertise in vehicle diagnostics and repair.', details: 'This program provides comprehensive training in automotive electrical systems, engine repair, and vehicle maintenance, preparing graduates for the fast-paced automotive service industry. Aligned with Automotive Servicing NC II.', cert: 'Automotive Servicing NC II' },
      { title: 'BARTENDING', icon: 'bi-cup-straw', brief: 'Art of mixology and beverage preparation.', details: 'Learn the craft of creating classic and modern cocktails. The Bartending program emphasizes beverage knowledge, customer service, and bar operations compliant with international hospitality standards. Aligned with Bartending NC II.', cert: 'Bartending NC II' },
      { title: 'BASIC COMPUTER', icon: 'bi-pc-display', brief: 'Fundamental digital literacy skills.', details: 'Designed for beginners, this course covers essential computer operations, internet navigation, and proficiency in standard office productivity software. Aligned with Computer Systems Servicing NC II.', cert: 'Computer Systems Servicing NC II' },
      { title: 'BASIC COMPUTER AIDED DESIGN W/ DRAFTING', icon: 'bi-vector-pen', brief: 'Introduction to technical drafting.', details: 'Learn the principles of technical drawing and basic CAD software operations, essential for entering fields like architecture, engineering, and industrial design. Aligned with Technical Drafting NC II.', cert: 'Technical Drafting NC II' },
      { title: 'BASIC ELECTRONICS', icon: 'bi-cpu', brief: 'Core concepts in electronic circuits.', details: 'A foundational program covering circuit fundamentals, electronic component identification, soldering techniques, and basic troubleshooting. Aligned with Electronic Products Assembly and Servicing NC II.', cert: 'Electronic Products Assembly and Servicing NC II' },
      { title: 'BOOKKEEPING', icon: 'bi-journal-check', brief: 'Maintain precise financial records.', details: 'Train in financial transaction recording, ledger management, and financial reporting. This program aligns with industry accounting standards to produce reliable bookkeepers. Aligned with Bookkeeping NC III.', cert: 'Bookkeeping NC III' },
      { title: 'BREAD AND PASTRY PRODUCTION', icon: 'bi-cake2', brief: 'Develop baking fundamentals and pastry creation.', details: 'A hands-on program focused on the preparation and presentation of breads, pastries, and other bakery products, adhering to strict hygiene and quality standards. Aligned with Bread and Pastry Production NC II.', cert: 'Bread and Pastry Production NC II' },
      { title: 'COMPUTER AIDED DESIGN W/ APPLICATION', icon: 'bi-bezier2', brief: 'Advanced digital drafting solutions.', details: 'An intensive course focusing on complex 2D and 3D modeling using industry-standard CAD applications, preparing students for professional drafting careers. Aligned with Technical Drafting NC II.', cert: 'Technical Drafting NC II' },
      { title: 'COMPUTER PROGRAMMING', icon: 'bi-code-slash', brief: 'Logic and software development.', details: 'Master core programming languages, algorithms, and software development lifecycles. This program equips learners to build reliable software solutions and is aligned with Programming NC IV standards.', cert: 'Programming NC IV' },
      { title: 'COMPUTER SYSTEM SERVICING', icon: 'bi-motherboard', brief: 'Learn hardware troubleshooting and networking.', details: 'Equips learners with essential skills to install, configure, and troubleshoot computer systems and networks, perfectly aligned with Computer Systems Servicing NC II standards.', cert: 'Computer Systems Servicing NC II' },
      { title: 'COOKERY', icon: 'bi-egg-fried', brief: 'Culinary skills for commercial kitchens.', details: 'Dive into commercial food preparation, hot and cold kitchen operations, and culinary techniques required to thrive in professional culinary environments. Aligned with Cookery NC II.', cert: 'Cookery NC II' },
      { title: 'ELECTRICAL INSTALLATION AND MAINTENANCE', icon: 'bi-lightning-charge', brief: 'Acquire critical skills in electrical safety.', details: 'Provides robust training in residential and commercial electrical wiring. Emphasizes strict safety protocols, circuit installation, and maintenance. Aligned with Electrical Installation and Maintenance NC II.', cert: 'Electrical Installation and Maintenance NC II' },
      { title: 'EMERGENCY SERVICES', icon: 'bi-heart-pulse', brief: 'First response and disaster management.', details: 'Comprehensive training in basic life support, emergency response, and rescue operations to prepare individuals for high-stakes emergency situations. Aligned with Emergency Medical Services NC II.', cert: 'Emergency Medical Services NC II' },
      { title: 'EVENTS MANAGEMENT', icon: 'bi-calendar-event', brief: 'Plan and execute successful events.', details: 'Learn the intricacies of event planning, coordination, supplier management, and execution for corporate, social, and public events. Aligned with Events Management Services NC III.', cert: 'Events Management Services NC III' },
      { title: 'FOOD AND BEVERAGE SERVICES', icon: 'bi-cup-hot', brief: 'Master hospitality and dining services.', details: 'Trains individuals in delivering excellent dining experiences, covering table setting, order taking, and customer relations for hotels and restaurants. Aligned with Food and Beverage Services NC II.', cert: 'Food and Beverage Services NC II' },
      { title: 'FOOD PROCESSING', icon: 'bi-box-seam', brief: 'Safe food preservation techniques.', details: 'Focuses on the salting, curing, smoking, and packaging of food products, emphasizing food safety standards and shelf-life extension. Aligned with Food Processing NC II.', cert: 'Food Processing NC II' },
      { title: 'GARMENTS AND FASHION DESIGN', icon: 'bi-scissors', brief: 'Apparel creation and tailoring.', details: 'A creative program teaching pattern drafting, fabric cutting, sewing techniques, and fashion design principles for the garments industry. Aligned with Dressmaking NC II.', cert: 'Dressmaking NC II' },
      { title: 'HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION', icon: 'bi-house-heart', brief: 'Professional cleaning and maintenance.', details: 'Covers standard procedures for residential and hotel housekeeping, including room preparation, cleaning techniques, and guest relations. Aligned with Housekeeping NC II.', cert: 'Housekeeping NC II' },
      { title: 'MOTOR AND MOTOR CONTROL', icon: 'bi-gear-wide', brief: 'Industrial motor operations.', details: 'Specialized training in the installation, maintenance, and troubleshooting of electric motors and industrial control systems. Aligned with Electronic Products Assembly and Servicing NC II.', cert: 'Electronic Products Assembly and Servicing NC II' },
      { title: 'MOTORCYCLE AND SMALL ENGINE SERVICING', icon: 'bi-wrench', brief: 'Small engine diagnostics and repair.', details: 'Hands-on training in the repair and maintenance of motorcycles and small engines, focusing on mechanical and electrical systems. Aligned with Motorcycle/Small Engine Servicing NC II.', cert: 'Motorcycle/Small Engine Servicing NC II' },
      { title: 'REFLEXOLOGY', icon: 'bi-person-arms-up', brief: 'Therapeutic massage and wellness.', details: 'Learn traditional and modern reflexology techniques, focusing on pressure points, anatomy, and holistic wellness practices. Aligned with Massage Therapy NC II.', cert: 'Massage Therapy NC II' },
      { title: 'REFRIGERATION AND AIR - CONDITIONING SERVICES', icon: 'bi-snow', brief: 'Refrigeration and Air-Conditioning.', details: 'Trains learners in the installation, servicing, and repair of domestic and commercial refrigeration and air-conditioning units. Aligned with RAC Servicing NC II.', cert: 'RAC Servicing NC II' },
      { title: 'SHIELDED METAL ARC WELDING', icon: 'bi-fire', brief: 'Shielded Metal Arc Welding techniques.', details: 'Rigorous industrial training in basic and advanced welding techniques, focusing on structural integrity and safety standards. Aligned with SMAW NC II.', cert: 'SMAW NC II' },
      { title: 'WEB PAGE DEVELOPMENT', icon: 'bi-browser-edge', brief: 'Design and build modern websites.', details: 'Covers front-end and back-end web development, HTML/CSS, UI/UX principles, and responsive design for creating professional websites. Aligned with Web Development NC III.', cert: 'Web Development NC III' },
      { title: 'ARDUINO PROGRAMMING', icon: 'bi-cpu-fill', brief: 'Microcontroller programming.', details: 'Legacy program. Covers basic Arduino electronics and C++ programming for embedded systems.', cert: 'None', isActive: false }
  ];

  const INFOGRAPHIC_SEED = {
    'ADVANCE BAKING': '/assets/sop_infographics/37.png',
    'AUTOMOTIVE SERVICING': '/assets/sop_infographics/45.png',
    'BARTENDING': '/assets/sop_infographics/33.png',
    'BASIC COMPUTER': '/assets/sop_infographics/31.png',
    'BASIC COMPUTER AIDED DESIGN W/ DRAFTING': '/assets/sop_infographics/39.png',
    'BASIC ELECTRONICS': '/assets/sop_infographics/44.png',
    'BOOKKEEPING': '/assets/sop_infographics/29.png',
    'BREAD AND PASTRY PRODUCTION': '/assets/sop_infographics/34.png',
    'COMMERCIAL COOKING': '/assets/sop_infographics/46.png',
    'COMPUTER AIDED DESIGN W/ APPLICATION': '/assets/sop_infographics/30.png',
    'COMPUTER PROGRAMMING': '/assets/sop_infographics/35.png',
    'COMPUTER SYSTEM SERVICING': '/assets/sop_infographics/41.png',
    'COOKERY': '/assets/sop_infographics/46.png',
    'ELECTRICAL INSTALLATION AND MAINTENANCE': '/assets/sop_infographics/27.png',
    'EMERGENCY SERVICES': '/assets/sop_infographics/49.png',
    'EVENTS MANAGEMENT': '/assets/sop_infographics/38.png',
    'FOOD AND BEVERAGE SERVICES': '/assets/sop_infographics/32.png',
    'FOOD PROCESSING': '/assets/sop_infographics/26.png',
    'GARMENTS AND FASHION DESIGN': '/assets/sop_infographics/42.png',
    'HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION': '/assets/sop_infographics/36.png',
    'MOTOR AND MOTOR CONTROL': '/assets/sop_infographics/28.png',
    'MOTORCYCLE AND SMALL ENGINE SERVICING': '/assets/sop_infographics/47.png',
    'REFLEXOLOGY': '/assets/sop_infographics/50.png',
    'REFRIGERATION AND AIR - CONDITIONING SERVICES': '/assets/sop_infographics/43.png',
    'SHIELDED METAL ARC WELDING': '/assets/sop_infographics/48.png',
    'WEB PAGE DEVELOPMENT': '/assets/sop_infographics/40.png',
    'ARDUINO PROGRAMMING': '/assets/sop_infographics/35.png'
  };

  const PROGRAM_CATEGORY_SEED = {
    'COMPUTER PROGRAMMING': { category: 'it', categoryLabel: 'IT & CAD Design' },
    'WEB PAGE DEVELOPMENT': { category: 'it', categoryLabel: 'IT & CAD Design' },
    'COMPUTER SYSTEM SERVICING': { category: 'it', categoryLabel: 'IT & CAD Design' },
    'BASIC COMPUTER': { category: 'it', categoryLabel: 'IT & CAD Design' },
    'BASIC COMPUTER AIDED DESIGN W/ DRAFTING': { category: 'it', categoryLabel: 'IT & CAD Design' },
    'COMPUTER AIDED DESIGN W/ APPLICATION': { category: 'it', categoryLabel: 'IT & CAD Design' },
    'ARDUINO PROGRAMMING': { category: 'it', categoryLabel: 'IT & CAD Design' },

    'ELECTRICAL INSTALLATION AND MAINTENANCE': { category: 'industrial', categoryLabel: 'Industrial Trades' },
    'MOTOR AND MOTOR CONTROL': { category: 'industrial', categoryLabel: 'Industrial Trades' },
    'BASIC ELECTRONICS': { category: 'industrial', categoryLabel: 'Industrial Trades' },
    'REFRIGERATION AND AIR - CONDITIONING SERVICES': { category: 'industrial', categoryLabel: 'Industrial Trades' },
    'SHIELDED METAL ARC WELDING': { category: 'industrial', categoryLabel: 'Industrial Trades' },

    'AUTOMOTIVE SERVICING': { category: 'automotive', categoryLabel: 'Automotive & Engines' },
    'MOTORCYCLE AND SMALL ENGINE SERVICING': { category: 'automotive', categoryLabel: 'Automotive & Engines' },

    'ADVANCE BAKING': { category: 'culinary', categoryLabel: 'Culinary & Hospitality' },
    'BREAD AND PASTRY PRODUCTION': { category: 'culinary', categoryLabel: 'Culinary & Hospitality' },
    'COOKERY': { category: 'culinary', categoryLabel: 'Culinary & Hospitality' },
    'COMMERCIAL COOKING': { category: 'culinary', categoryLabel: 'Culinary & Hospitality' },
    'FOOD PROCESSING': { category: 'culinary', categoryLabel: 'Culinary & Hospitality' },
    'FOOD AND BEVERAGE SERVICES': { category: 'culinary', categoryLabel: 'Culinary & Hospitality' },
    'BARTENDING': { category: 'culinary', categoryLabel: 'Culinary & Hospitality' },
    'HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION': { category: 'culinary', categoryLabel: 'Culinary & Hospitality' },

    'BOOKKEEPING': { category: 'services', categoryLabel: 'Business & Services' },
    'GARMENTS AND FASHION DESIGN': { category: 'services', categoryLabel: 'Business & Services' },
    'REFLEXOLOGY': { category: 'services', categoryLabel: 'Business & Services' },
    'EMERGENCY SERVICES': { category: 'services', categoryLabel: 'Business & Services' },
    'EVENTS MANAGEMENT': { category: 'services', categoryLabel: 'Business & Services' }
  };

  for (const prog of defaultPrograms) {
    const defaultPoster = INFOGRAPHIC_SEED[prog.title] || '/assets/sop_infographics/35.png';
    const catInfo = PROGRAM_CATEGORY_SEED[prog.title] || { category: 'services', categoryLabel: 'Business & Services' };
    const existing = await Program.findOne({ name: prog.title });
    const updateObj = {
      defaultTesdaCert: prog.cert,
      brief: prog.brief,
      details: prog.details,
      icon: prog.icon,
      category: catInfo.category,
      categoryLabel: catInfo.categoryLabel,
      isActive: prog.isActive !== undefined ? prog.isActive : true
    };
    if (!existing || !existing.infographic || !existing.infographic.trim() || existing.infographic.startsWith('/assets/sop_infographics/')) {
      updateObj.infographic = defaultPoster;
    }
    await Program.findOneAndUpdate(
      { name: prog.title },
      {
        $setOnInsert: { name: prog.title },
        $set: updateObj
      },
      { upsert: true, returnDocument: 'after' }
    );
  }
    console.log('Default programs seeded successfully with categories and infographics.');
  } else {
    console.log(`Programs collection already populated (${existingProgramCount} records); preserving admin customizations.`);
  }
  } catch (err) {
    isDbConnecting = false;
    console.error('MongoDB connection error. Auto-retrying in 3 seconds...', err.message);
    setTimeout(connectDB, 3000);
  }
};

connectDB();

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB connection lost. Reconnecting in 3 seconds...');
  setTimeout(connectDB, 3000);
});

// Basic route
app.get('/api/health', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
      return res.json({ status: 'API is running', database: 'ready' });
    }
  } catch {
    // The connection can go offline between the state check and the ping.
  }
  return res.status(503).json({ status: 'not ready', database: 'unavailable' });
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/alumni', require('./routes/alumni'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/account-claims', require('./routes/accountClaims'));

if (serveFrontend) {
  app.use(express.static(frontendDirectory, { index: false }));
  app.get('/{*page}', (req, res, next) => {
    if (/^\/(api|uploads|assets|img|info)(\/|$)/i.test(req.path) || path.extname(req.path) || !req.accepts('html')) {
      return next();
    }
    res.set('Cache-Control', 'no-cache');
    return res.sendFile(frontendIndex);
  });
}

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const host = process.env.BIND_HOST || '0.0.0.0';
app.listen(PORT, host, () => {
  console.log(`Server running on port ${PORT} (${host})`);
});
