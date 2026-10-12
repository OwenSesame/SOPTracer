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
  crossOriginResourcePolicy: false, // allow images to load across domains if needed
}));
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI, {
  serverSelectionTimeoutMS: 5000 // Fails fast (5s) instead of hanging if DB is down
})
.then(async () => {
  console.log('MongoDB connected successfully');
  
  // Seed or Update Default Programs
  const Program = require('./models/Program');
  console.log('Synchronizing default programs...');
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
  for (const prog of defaultPrograms) {
    await Program.findOneAndUpdate(
      { name: prog.title },
      {
        $setOnInsert: { name: prog.title },
        $set: {
          defaultTesdaCert: prog.cert,
          brief: prog.brief,
          details: prog.details,
          icon: prog.icon,
          isActive: prog.isActive !== undefined ? prog.isActive : true
        }
      },
      { upsert: true, returnDocument: 'after' }
    );
  }
  console.log('Programs synchronized successfully.');
})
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
