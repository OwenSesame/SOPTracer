// Comprehensive EARIST Special Opportunity Program (SOP) Vocational Catalog
// Mapped 1:1 to official EARIST workshop infographics and TESDA Competency Standards

export const PROGRAM_CATEGORIES = [
  { id: 'all', label: 'All Programs', icon: 'bi-grid-fill' },
  { id: 'it', label: 'IT & CAD Design', icon: 'bi-laptop' },
  { id: 'industrial', label: 'Industrial Trades', icon: 'bi-tools' },
  { id: 'automotive', label: 'Automotive & Engines', icon: 'bi-car-front-fill' },
  { id: 'culinary', label: 'Culinary & Hospitality', icon: 'bi-cup-hot-fill' },
  { id: 'services', label: 'Business & Services', icon: 'bi-briefcase-fill' }
];

export const SOP_PROGRAMS_METADATA = [
  // 1. IT & CAD
  {
    name: "COMPUTER PROGRAMMING",
    category: "it",
    categoryLabel: "Information Technology",
    infographic: "/assets/sop_infographics/35.png",
    images: ["/assets/sop_infographics/35.png", "/assets/sop_infographics/40.png"],
    defaultTesdaCert: "Programming (Java) NC III",
    trainingDuration: "320 Hours Competency-Based",
    workshopType: "Software Engineering & Computer Lab",
    brief: "Develop algorithmic logic, object-oriented software applications, and relational database systems.",
    whatToExpect: [
      "Hands-on coding in modern software lab workstations",
      "Object-oriented programming, data structures, and debugging",
      "Database schema design and backend CRUD integration",
      "Software development lifecycle and code versioning"
    ],
    toolsEquipment: ["Dual-Monitor PC Workstations", "Java IDEs (NetBeans / Eclipse / VS Code)", "MySQL / PostgreSQL", "Git / GitHub"],
    careerOutcomes: [
      "Junior Software Developer",
      "Java Application Programmer",
      "Technical QA Specialist",
      "Database Associate",
      "Backend API Support Developer",
      "Systems Analyst Trainee"
    ],
    icon: "bi-code-slash"
  },
  {
    name: "WEB PAGE DEVELOPMENT",
    category: "it",
    categoryLabel: "Information Technology",
    infographic: "/assets/sop_infographics/40.png",
    defaultTesdaCert: "Web Development NC III",
    trainingDuration: "280 Hours Competency-Based",
    workshopType: "Multimedia & Web Studio",
    brief: "Design and build interactive, responsive modern web applications from frontend UI to backend APIs.",
    whatToExpect: [
      "Semantic HTML5, CSS3, modern layout systems, and responsive design",
      "JavaScript DOM scripting, event handling, and asynchronous API calls",
      "UI/UX wireframing, color psychology, and web accessibility standards",
      "Full web project deployment and live hosting configurations"
    ],
    toolsEquipment: ["Modern Web Browsers & DevTools", "VS Code Studio", "CSS Flexbox & Grid Engines", "Local Web Servers (Node/Apache)"],
    careerOutcomes: [
      "Frontend Web Developer",
      "UI/UX Web Designer",
      "WordPress / Webflow Specialist",
      "Website Administrator",
      "E-Commerce Web Technician",
      "Responsive Web Support Specialist"
    ],
    icon: "bi-browser-edge"
  },
  {
    name: "COMPUTER SYSTEM SERVICING",
    category: "it",
    categoryLabel: "Information Technology",
    infographic: "/assets/sop_infographics/41.png",
    defaultTesdaCert: "Computer Systems Servicing NC II",
    trainingDuration: "280 Hours Competency-Based",
    workshopType: "Hardware Diagnostics & Networking Workshop",
    brief: "Master hardware teardown, component troubleshooting, OS deployment, and LAN networking.",
    whatToExpect: [
      "Motherboard assembly, component diagnostics, and power testing",
      "Operating system installation, driver configuration, and malware disinfection",
      "UTP cable crimping, router/switch configuration, and LAN setup",
      "Preventive maintenance and workplace safety compliance"
    ],
    toolsEquipment: ["Anti-Static Workbenches", "Digital Multimeters & Cable Testers", "Crimping Tools & Punch-Down Blocks", "LAN Hubs & Managed Switches"],
    careerOutcomes: [
      "Computer Systems Technician",
      "IT Support Helpdesk Associate",
      "Network Cabling Installer",
      "Computer Repair Entrepreneur",
      "Desktop Hardware Field Engineer",
      "Office LAN Support Specialist"
    ],
    icon: "bi-motherboard"
  },
  {
    name: "BASIC COMPUTER",
    category: "it",
    categoryLabel: "Information Technology",
    infographic: "/assets/sop_infographics/31.png",
    defaultTesdaCert: "Contact Center Services NC II (basic ICT)",
    trainingDuration: "200 Hours Competency-Based",
    workshopType: "Digital Literacy & Office Suite Lab",
    brief: "Fundamental digital skills covering office productivity suites, cloud collaboration, and professional typing.",
    whatToExpect: [
      "Touch typing proficiency and rapid alphanumeric data entry",
      "Word processing, business formatting, and executive document prep",
      "Spreadsheet formulation, data sorting, and chart generation",
      "Cloud storage, email protocols, and online collaboration etiquette"
    ],
    toolsEquipment: ["Personal Computer Terminals", "Office Suite (Word, Excel, PowerPoint)", "Typing Master Software", "Cloud Productivity Tools"],
    careerOutcomes: [
      "Data Entry Specialist",
      "Administrative Office Assistant",
      "Virtual Assistant Associate",
      "Billing Clerk",
      "Records Encoding Officer",
      "Frontline Document Specialist"
    ],
    icon: "bi-pc-display"
  },
  {
    name: "COMPUTER AIDED DESIGN W/ APPLICATION",
    category: "it",
    categoryLabel: "Information Technology",
    infographic: "/assets/sop_infographics/30.png",
    defaultTesdaCert: "Technical Drafting NC II",
    trainingDuration: "300 Hours Competency-Based",
    workshopType: "CAD Drafting & 3D Modeling Laboratory",
    brief: "Create architectural, mechanical, and structural 2D drafting and 3D digital design schematics.",
    whatToExpect: [
      "Precision orthographic projection and isometric mechanical drafting",
      "Architectural floor planning, elevation rendering, and sectioning",
      "Layer management, dimensioning standards, and plotting to scale",
      "3D solid modeling and rendering techniques"
    ],
    toolsEquipment: ["CAD Workstations & High-DPI Monitors", "Industry Standard CAD Software", "Large-Format Plotters", "Digitizer Tablets"],
    careerOutcomes: [
      "Junior CAD Operator",
      "Architectural Draftsperson",
      "Engineering Assistant",
      "3D Modeler",
      "BIM & CAD Detailer",
      "Structural Blueprint Designer"
    ],
    icon: "bi-pencil-square"
  },
  {
    name: "BASIC COMPUTER AIDED DESIGN W/ DRAFTING",
    category: "it",
    categoryLabel: "Information Technology",
    infographic: "/assets/sop_infographics/39.png",
    defaultTesdaCert: "Technical Drafting NC II",
    trainingDuration: "240 Hours Competency-Based",
    workshopType: "Technical Drafting Laboratory",
    brief: "Foundational drafting principles bridging manual board drafting and beginner digital CAD schematics.",
    whatToExpect: [
      "Technical lettering, drafting geometry, and standard line types",
      "Blueprint interpretation and geometric dimensioning tolerances",
      "Transition from drafting board to 2D vector CAD software",
      "Preparation of standard technical submittal sheets"
    ],
    toolsEquipment: ["Drafting Tables & T-Squares", "CAD Software Terminals", "Precision Drawing Instruments", "Scale Rulers"],
    careerOutcomes: [
      "Drafting Assistant",
      "Permit Drawing Aide",
      "Technical Estimator Trainee",
      "Junior Layout Artist",
      "Architectural Shop Drawing Aide",
      "Survey Plotting Clerk"
    ],
    icon: "bi-rulers"
  },

  // 2. INDUSTRIAL TRADES
  {
    name: "SHIELDED METAL ARC WELDING",
    category: "industrial",
    categoryLabel: "Industrial Trades",
    infographic: "/assets/sop_infographics/48.png",
    defaultTesdaCert: "Shielded Metal Arc Welding (SMAW) NC I / NC II",
    trainingDuration: "300 Hours Competency-Based",
    workshopType: "Industrial Welding & Metal Fabrication Bay",
    brief: "Heavy industrial training in structural welding across flat, horizontal, vertical, and overhead positions.",
    whatToExpect: [
      "Oxy-acetylene cutting, edge preparation, and metal beveling",
      "Arc striking, bead formation, and slag removal techniques",
      "Fillet and groove welding on carbon steel plates and structural pipes",
      "Non-destructive testing (NDT) inspection standards and weld flaw detection"
    ],
    toolsEquipment: ["Inverter & Transformer SMAW Machines", "Auto-Darkening Welding Helmets", "Angle Grinders & Chipping Hammers", "Oxy-Acetylene Torches"],
    careerOutcomes: [
      "Structural Welder (Local/Overseas)",
      "Pipe Fabrication Welder",
      "Metal Shop Fabricator",
      "Shipyard Welder",
      "Construction Steel Welder",
      "Heavy Equipment Repair Welder"
    ],
    icon: "bi-fire"
  },
  {
    name: "ELECTRICAL INSTALLATION AND MAINTENANCE",
    category: "industrial",
    categoryLabel: "Industrial Trades",
    infographic: "/assets/sop_infographics/27.png",
    defaultTesdaCert: "Electrical Installation and Maintenance NC II",
    trainingDuration: "320 Hours Competency-Based",
    workshopType: "Electrical Wiring & Mockup Bay",
    brief: "Comprehensive residential and commercial building wiring, distribution panels, and electrical safety standards.",
    whatToExpect: [
      "Philippine Electrical Code (PEC) guidelines and electrical blueprint reading",
      "EMT / PVC conduit bending, roughing-in, and wire pulling",
      "Circuit breaker panel installation, GFCI outlets, and lighting controls",
      "Insulation resistance testing (megger) and ground fault diagnosis"
    ],
    toolsEquipment: ["Conduit Benders (Hickeys)", "Multimeters & Megohmmeters", "Wire Strippers & Fish Tapes", "Mockup Residential Cubicles"],
    careerOutcomes: [
      "Licensed Master Electrician Trainee",
      "Building Maintenance Electrician",
      "Residential Wiring Contractor",
      "Electrical Estimator",
      "Commercial Panel Installer",
      "Solar PV Wiring Technician"
    ],
    icon: "bi-lightning-charge"
  },
  {
    name: "MOTOR AND MOTOR CONTROL",
    category: "industrial",
    categoryLabel: "Industrial Trades",
    infographic: "/assets/sop_infographics/28.png",
    defaultTesdaCert: "Industrial Automation and Control Servicing NC II",
    trainingDuration: "300 Hours Competency-Based",
    workshopType: "Industrial Automation & Electro-Mechanical Lab",
    brief: "Industrial electric motor installations, magnetic contactors, forward/reverse circuits, and automated controllers.",
    whatToExpect: [
      "Single-phase and three-phase AC induction motor fundamentals",
      "Magnetic contactor wiring, overload relay calibration, and ladder diagrams",
      "Pushbutton control logic (Jogging, Reversing, Star-Delta starters)",
      "Troubleshooting electro-mechanical faults in industrial automation boards"
    ],
    toolsEquipment: ["Industrial Control Benches", "Magnetic Contactors & Timers", "3-Phase Induction Motors", "Tachometers & Clamp Meters"],
    careerOutcomes: [
      "Industrial Automation Technician",
      "Motor Control Specialist",
      "Plant Electro-Mechanical Aide",
      "Factory Maintenance Crew",
      "Rewinding & Starter Technician",
      "Conveyor Controls Technician"
    ],
    icon: "bi-gear-wide"
  },
  {
    name: "REFRIGERATION AND AIR - CONDITIONING SERVICES",
    category: "industrial",
    categoryLabel: "Industrial Trades",
    infographic: "/assets/sop_infographics/43.png",
    defaultTesdaCert: "Refrigeration and Air-Conditioning Servicing NC II",
    trainingDuration: "300 Hours Competency-Based",
    workshopType: "HVAC-R Mechanical Workshop",
    brief: "Installation, maintenance, refrigerant recovery, and electrical troubleshooting of domestic and commercial cooling systems.",
    whatToExpect: [
      "Thermodynamic refrigeration cycle and pressure-enthalpy analysis",
      "Copper tubing flare, swage, and silver brazing with oxy-LPG torches",
      "System evacuation, leak detection, vacuum decay tests, and refrigerant charging",
      "Split-type inverter and window-type air conditioning servicing"
    ],
    toolsEquipment: ["Manifold Gauge Sets", "Rotary Vacuum Pumps & Recovery Units", "Oxy-LPG Brazing Torches", "Flaring & Swaging Toolsets"],
    careerOutcomes: [
      "HVAC-R Certified Technician",
      "Commercial Chiller Service Tech",
      "Appliance Service Shop Owner",
      "Cooling System Installer",
      "Inverter Split-AC Specialist",
      "Cold Storage Maintenance Tech"
    ],
    icon: "bi-snow"
  },
  {
    name: "BASIC ELECTRONICS",
    category: "industrial",
    categoryLabel: "Industrial Trades",
    infographic: "/assets/sop_infographics/44.png",
    defaultTesdaCert: "Consumer Electronics Servicing NC II",
    trainingDuration: "260 Hours Competency-Based",
    workshopType: "Electronics Circuit Bench & Soldering Lab",
    brief: "Component-level diagnostics, PCB through-hole & surface mount soldering, and audio/video appliance repair.",
    whatToExpect: [
      "Resistor color coding, capacitor values, and semiconductor testing",
      "Schematic reading, circuit breadboarding, and PCB trace troubleshooting",
      "Precision soldering, desoldering pump operations, and thermal safety",
      "Power supply assembly and audio amplifier circuit diagnosis"
    ],
    toolsEquipment: ["Temperature-Controlled Soldering Stations", "Digital Oscilloscopes & Signal Generators", "Analog & Digital Multimeters", "PCB Etching & Drilling Benches"],
    careerOutcomes: [
      "Consumer Electronics Technician",
      "Audio/Video Service Specialist",
      "PCB Assembly Operator",
      "Bench Repair Tech",
      "Appliance Board Diagnostic Tech",
      "Smart Home Sensor Installer"
    ],
    icon: "bi-cpu"
  },

  // 3. AUTOMOTIVE
  {
    name: "AUTOMOTIVE SERVICING",
    category: "automotive",
    categoryLabel: "Automotive Mechanics",
    infographic: "/assets/sop_infographics/45.png",
    defaultTesdaCert: "Automotive Servicing NC II",
    trainingDuration: "360 Hours Competency-Based",
    workshopType: "Automotive Garage & Overhauling Bay",
    brief: "Complete gasoline and diesel engine overhauling, automotive electrical circuits, underchassis, and wheel alignment.",
    whatToExpect: [
      "Engine cylinder head teardown, piston clearance, and valve lapping",
      "Fuel injection servicing, ignition timing, and compression testing",
      "Hydraulic brake bleeding, suspension bushing replacement, and rack inspection",
      "Automotive starter, alternator, and chassis harness wiring"
    ],
    toolsEquipment: ["Engine Test Stands & Cranes", "Torque Wrenches & Micrometers", "Hydraulic Vehicle Lifts", "OBD2 Diagnostic Scanners"],
    careerOutcomes: [
      "Certified Automotive Mechanic",
      "Underchassis Specialist",
      "Service Center Diagnostic Technician",
      "Fleet Maintenance Officer",
      "Auto Electrical & EFI Tech",
      "Lube & Brake Bay Specialist"
    ],
    icon: "bi-car-front"
  },
  {
    name: "MOTORCYCLE AND SMALL ENGINE SERVICING",
    category: "automotive",
    categoryLabel: "Automotive Mechanics",
    infographic: "/assets/sop_infographics/47.png",
    defaultTesdaCert: "Motorcycle/Small Engine Servicing NC II",
    trainingDuration: "280 Hours Competency-Based",
    workshopType: "Motorcycle Pit & Small Engine Lab",
    brief: "Four-stroke and two-stroke engine diagnostics, carburetor tuning, CVT transmission overhaul, and electrical wiring.",
    whatToExpect: [
      "Top-end engine overhaul, piston ring fitting, and clearance calibration",
      "Automatic CVT belt, roller, and clutch assembly servicing",
      "Carburetor cleaning, jetting tuning, and FI sensor diagnostics",
      "Motorcycle charging system, CDI/ECU, and brake bleeding"
    ],
    toolsEquipment: ["Motorcycle Work Lifts", "Clutch & Flywheel Pullers", "Micrometer & Feeler Gauges", "Battery Load Testers"],
    careerOutcomes: [
      "Motorcycle Master Mechanic",
      "Small Engine Repair Technician",
      "Motorcycle Dealership Service Crew",
      "Independent Shop Owner",
      "CVT & Scooter Tune-Up Specialist",
      "Generator & Pump Mechanic"
    ],
    icon: "bi-bicycle"
  },

  // 4. CULINARY & HOSPITALITY
  {
    name: "COOKERY",
    category: "culinary",
    categoryLabel: "Culinary & Hospitality",
    infographic: "/assets/sop_infographics/46.png",
    defaultTesdaCert: "Cookery NC II",
    trainingDuration: "320 Hours Competency-Based",
    workshopType: "Commercial Hot Kitchen Laboratory",
    brief: "Commercial food preparation, classical culinary knife skills, stocks, sauces, poultry, seafood, and plating.",
    whatToExpect: [
      "Knife cuts (julienne, brunoise, batonnet) and food safety sanitation (HACCP)",
      "Mother sauces preparation (Bechamel, Veloute, Espagnole, Tomato, Hollandaise)",
      "Meat fabrication, poultry handling, seafood cleaning, and temperature control",
      "A la carte service timing, banquet kitchen operations, and gourmet plating"
    ],
    toolsEquipment: ["Commercial Range Stoves & Steamers", "Chef Knives & Stainless Steel Prep Stations", "Sous-vide & Convection Equipment", "Plateware & Serving Chafers"],
    careerOutcomes: [
      "Line Cook / Commis Chef",
      "Restaurant Kitchen Supervisor",
      "Catering Kitchen Lead",
      "Culinary Entrepreneur",
      "Hotel Hot Kitchen Chef",
      "Commissary Prep Specialist"
    ],
    icon: "bi-egg-fried"
  },
  {
    name: "BREAD AND PASTRY PRODUCTION",
    category: "culinary",
    categoryLabel: "Culinary & Hospitality",
    infographic: "/assets/sop_infographics/34.png",
    defaultTesdaCert: "Bread and Pastry Production NC II",
    trainingDuration: "280 Hours Competency-Based",
    workshopType: "Commercial Bakery & Pastry Kitchen",
    brief: "Yeast bread doughs, artisanal pastries, pies, cookies, tarts, and basic cake decorating techniques.",
    whatToExpect: [
      "Baker's percentage formulation and dough kneading/proofing techniques",
      "Baking artisan rolls, pan de sal, baguettes, and laminated croissant doughs",
      "Pastry crusts, fruit pies, choux pastry, and delicate custard fillings",
      "Oven temperature management and commercial packaging standards"
    ],
    toolsEquipment: ["Heavy-Duty Deck & Convection Ovens", "Commercial Spiral Dough Mixers", "Proofing Cabinets & Dough Sheeters", "Pastry Tools & Piping Sets"],
    careerOutcomes: [
      "Commercial Baker",
      "Pastry Cook",
      "Bakeshop Operations Lead",
      "Home Bakery Entrepreneur",
      "Artisan Dough Specialist",
      "Hotel Morning Bake Crew"
    ],
    icon: "bi-pie-chart"
  },
  {
    name: "ADVANCE BAKING",
    category: "culinary",
    categoryLabel: "Culinary & Hospitality",
    infographic: "/assets/sop_infographics/37.png",
    images: ["/assets/sop_infographics/37.png", "/assets/sop_infographics/34.png"],
    defaultTesdaCert: "Bread and Pastry Production NC II",
    trainingDuration: "240 Hours Competency-Based",
    workshopType: "Specialty Confectionery Studio",
    brief: "Tiered cake assembly, Swiss meringue buttercream, fondant sculpting, and gourmet dessert artistry.",
    whatToExpect: [
      "Specialty sponge, chiffon, and butter cake stabilization for multi-tier structures",
      "Fondant rolling, sugar flower craft, and modern ganache drip styling",
      "European gateaux, mousse entremets, and mirror glaze techniques",
      "Event cake delivery protocols and high-end dessert pricing"
    ],
    toolsEquipment: ["Revolving Cake Turntables", "Fondant Extruders & Modeling Tools", "Airbrush Decorating Kits", "Precision Digital Scales"],
    careerOutcomes: [
      "Custom Cake Designer",
      "Pastry Sous Chef",
      "Specialty Dessert Caterer",
      "Boutique Pastry Chef",
      "Confectionery & Chocolate Artisan",
      "Hotel Garde Manger & Dessert Lead"
    ],
    icon: "bi-cake2"
  },
  {
    name: "FOOD AND BEVERAGE SERVICES",
    category: "culinary",
    categoryLabel: "Culinary & Hospitality",
    infographic: "/assets/sop_infographics/32.png",
    defaultTesdaCert: "Food and Beverage Services NC II",
    trainingDuration: "260 Hours Competency-Based",
    workshopType: "Dining Hall & Banquet Simulation Suite",
    brief: "Fine dining table setting, wine service, American/French/Russian service styles, and banquet operations.",
    whatToExpect: [
      "Napkin folding styles and formal dining cover layout",
      "Order sequence, menu orientation, and upselling dining techniques",
      "Beverage carrying tray mastery, banquet clearing, and crumbing",
      "Guest relations, complaint resolution, and 5-star hospitality etiquette"
    ],
    toolsEquipment: ["Fine Dining Cutlery & Chinaware", "Room Service Gueridon Trolleys", "Wine Service Buckets & Decanters", "Banquet Tablecloths & Napkins"],
    careerOutcomes: [
      "Dining Room Captain",
      "Hotel Banquet Server",
      "F&B Operations Associate",
      "Catering Operations Crew",
      "Restaurant Host / Sommelier Aide",
      "Cruise Ship Dining Steward"
    ],
    icon: "bi-cup-straw"
  },
  {
    name: "BARTENDING",
    category: "culinary",
    categoryLabel: "Culinary & Hospitality",
    infographic: "/assets/sop_infographics/33.png",
    defaultTesdaCert: "Bartending NC II",
    trainingDuration: "240 Hours Competency-Based",
    workshopType: "Professional Bar Station & Mixology Lounge",
    brief: "Classic cocktail mixing, mixology craft, bar flair, inventory tracking, and responsible alcohol service.",
    whatToExpect: [
      "Mastery of bar tools: cobbler/boston shakers, jiggers, strainers, and barspoons",
      "Classic IBA cocktail preparation (Martini, Old Fashioned, Margarita, Mojito)",
      "Fruit garnishing, syrup infusion, and glass rimming artistry",
      "Working flair, bar stock replenishment, and cost control procedures"
    ],
    toolsEquipment: ["Stainless Steel Underbar Stations", "Boston Shakers & Hawthorn Strainers", "Glassware (Highball, Coupe, Collins, Rocks)", "Speed Pourers & Mudlers"],
    careerOutcomes: [
      "Professional Bartender / Mixologist",
      "Beverage Bar Captain",
      "Cruise Ship Bar Crew",
      "Mobile Bar Entrepreneur",
      "Specialty Coffee & Mocktail Barista",
      "Hotel Lounge Beverage Supervisor"
    ],
    icon: "bi-tropical-storm"
  },
  {
    name: "FOOD PROCESSING",
    category: "culinary",
    categoryLabel: "Culinary & Hospitality",
    infographic: "/assets/sop_infographics/26.png",
    defaultTesdaCert: "Food Processing NC II",
    trainingDuration: "260 Hours Competency-Based",
    workshopType: "Food Technology & Preservation Lab",
    brief: "Thermal processing, curing, salting, smoking, and vacuum packaging to extend commercial food shelf-life.",
    whatToExpect: [
      "Meat processing: longganisa, tocino, bacon curing, and sausage stuffing",
      "Fish preservation: smoking (tinapa), drying, and fermentation protocols",
      "Fruit and vegetable preservation: jams, jellies, and pickling standards",
      "Sterilization, hermetic canning, vacuum sealing, and nutrition labeling"
    ],
    toolsEquipment: ["Heavy-Duty Meat Grinders & Stuffers", "Electric Smokehouse Cabinets", "Vacuum Packaging Chambers", "Autoclave Retort Steamers"],
    careerOutcomes: [
      "Food Processing Technician",
      "Meat Plant Quality Inspector",
      "Preserved Goods Producer",
      "Food Business Proprietor",
      "Canning & Thermal QA Aide",
      "Cold-Chain Packaging Coordinator"
    ],
    icon: "bi-box-seam"
  },
  {
    name: "HOUSEHOLD SERVICES / HOUSEKEEPING WITH HOTEL OPERATION",
    category: "culinary",
    categoryLabel: "Culinary & Hospitality",
    infographic: "/assets/sop_infographics/36.png",
    defaultTesdaCert: "Housekeeping NC II",
    trainingDuration: "260 Hours Competency-Based",
    workshopType: "Hotel Suite Simulation Room",
    brief: "Hotel guest room cleaning, bed making, linen handling, laundry operations, and public area sanitation.",
    whatToExpect: [
      "Hotel room turnover sequence: stripping, chemical application, and inspection",
      "Precision hospital corners bed making and duvet casing techniques",
      "Bathroom sanitation, stain removal, and restocking guest amenities",
      "Linen inventory management, fabric care, and housekeeping cart staging"
    ],
    toolsEquipment: ["Simulated Hotel Guestrooms", "Industrial Vacuum Cleaners", "Housekeeping Room Carts", "Linens, Pillows & Chemical Dispensers"],
    careerOutcomes: [
      "Hotel Room Attendant",
      "Cruise Ship Housekeeping Crew",
      "Public Area Cleaner",
      "Executive Housekeeper Trainee",
      "Hotel Laundry & Linen Supervisor",
      "Hospitality Stewarding Specialist"
    ],
    icon: "bi-house-heart"
  },

  // 5. SERVICES, BUSINESS & WELLNESS
  {
    name: "BOOKKEEPING",
    category: "services",
    categoryLabel: "Business & Services",
    infographic: "/assets/sop_infographics/29.png",
    defaultTesdaCert: "Bookkeeping NC III",
    trainingDuration: "292 Hours Competency-Based",
    workshopType: "Financial Accounting & Business Suite",
    brief: "General journal recording, subsidiary ledgers, trial balance formulation, and financial statements preparation.",
    whatToExpect: [
      "Double-entry bookkeeping and accounting equation transactions",
      "Posting to general ledgers, accounts payable, and accounts receivable",
      "Preparation of trial balances, adjustments, and closing entries",
      "Generation of balance sheets, income statements, and cash flow reports"
    ],
    toolsEquipment: ["Accounting Terminals", "Spreadsheet Accounting Templates", "Financial Calculators", "Tax & Ledger Ledgers"],
    careerOutcomes: [
      "Certified Bookkeeper",
      "Accounts Payable/Receivable Clerk",
      "Audit Assistant",
      "Freelance Accounting Aide",
      "Payroll & Tax Compliance Associate",
      "SME Financial Records Officer"
    ],
    icon: "bi-journal-check"
  },
  {
    name: "EVENTS MANAGEMENT",
    category: "services",
    categoryLabel: "Business & Services",
    infographic: "/assets/sop_infographics/38.png",
    defaultTesdaCert: "Events Management Services NC III",
    trainingDuration: "280 Hours Competency-Based",
    workshopType: "Event Planning & Coordination Conference Suite",
    brief: "Corporate conference, social gala, and community exhibition planning, logistics coordination, and crowd management.",
    whatToExpect: [
      "Event conceptualization, theme planning, and client brief formulation",
      "Program flow drafting, run-of-show scripting, and supplier contract negotiation",
      "On-site stage coordination, audiovisual cues, and timeline management",
      "Post-event financial reconciliations and client satisfaction surveys"
    ],
    toolsEquipment: ["Conference Facilities & Stage Setup", "Two-Way Radios & Headsets", "Event Management Software", "Floorplan Drafting Tools"],
    careerOutcomes: [
      "Event Coordinator",
      "Wedding Planner Associate",
      "Corporate Function Organizer",
      "Exhibition Officer",
      "Stage & Production Logistics Lead",
      "Conventions & Banquets Officer"
    ],
    icon: "bi-calendar-event"
  },
  {
    name: "GARMENTS AND FASHION DESIGN",
    category: "services",
    categoryLabel: "Business & Services",
    infographic: "/assets/sop_infographics/42.png",
    defaultTesdaCert: "Dressmaking NC II",
    trainingDuration: "300 Hours Competency-Based",
    workshopType: "Apparel Construction & Tailoring Atelier",
    brief: "Pattern drafting, fabric manipulation, industrial sewing machine operation, and garment assembly.",
    whatToExpect: [
      "Body measurement taking and standard block pattern drafting",
      "Industrial high-speed lockstitch, overlock, and edging machine operation",
      "Sewing blouses, casual dresses, trousers, and tailored garments",
      "Garment fitting, alteration techniques, and fashion embellishments"
    ],
    toolsEquipment: ["High-Speed Industrial Lockstitch Machines", "4-Thread Overlock (Edging) Machines", "Pattern Cutting Tables & Tailor Shears", "Dressmaker Forms & Mannequins"],
    careerOutcomes: [
      "Professional Dressmaker / Tailor",
      "Garment Factory Sample Maker",
      "Fashion Atelier Assistant",
      "Clothing Brand Entrepreneur",
      "Pattern Grading Technician",
      "Boutique Alterations Specialist"
    ],
    icon: "bi-scissors"
  },
  {
    name: "REFLEXOLOGY",
    category: "services",
    categoryLabel: "Business & Services",
    infographic: "/assets/sop_infographics/50.png",
    defaultTesdaCert: "Massage Therapy NC II / Hilot (Wellness Massage) NC II",
    trainingDuration: "260 Hours Competency-Based",
    workshopType: "Holistic Wellness & Massage Therapy Clinic",
    brief: "Foot and hand reflexology, traditional Filipino Hilot healing arts, ventosa cupping, and client consultation.",
    whatToExpect: [
      "Human anatomy, meridian pathways, and reflex zone mapping",
      "Hilot pressure strokes, banana leaf thermotherapy diagnostics, and banlaw",
      "Ventosa cupping technique, suction control, and thermal relaxation",
      "Draping protocols, professional hygiene, and client wellness assessment"
    ],
    toolsEquipment: ["Ergonomic Therapy Massage Beds", "Medicinal Glass Ventosa Cups", "Herbal Liniments & Essential Oils", "Thermal Draping Linens"],
    careerOutcomes: [
      "Licensed Massage Therapist",
      "Spa Wellness Practitioner",
      "Resort Therapist (Local/Overseas)",
      "Independent Wellness Specialist",
      "Holistic Hilot Practitioner",
      "Clinic Rehab Wellness Aide"
    ],
    icon: "bi-heart-pulse-fill"
  },
  {
    name: "EMERGENCY SERVICES",
    category: "services",
    categoryLabel: "Business & Services",
    infographic: "/assets/sop_infographics/49.png",
    defaultTesdaCert: "Emergency Medical Services NC II",
    trainingDuration: "320 Hours Competency-Based",
    workshopType: "First Response & Rescue Simulation Center",
    brief: "Basic life support (BLS), CPR with AED, trauma patient immobilization, splinting, and disaster response.",
    whatToExpect: [
      "High-performance adult, child, and infant CPR with Automated External Defibrillator",
      "Bleeding control, wound dressing, and triangular bandage splinting",
      "Spine board packaging, cervical collar application, and rescue carries",
      "Mass casualty triage (START method) and incident command simulations"
    ],
    toolsEquipment: ["Adult & Pediatric CPR Training Manikins", "AED Trainer Units", "Spine Boards & Kendrick Extrication Devices", "Trauma First Aid Jump Kits"],
    careerOutcomes: [
      "Emergency Medical Technician (EMT)",
      "Disaster Response Officer (LGU)",
      "Industrial First Aider",
      "Ambulance Crew Member",
      "Workplace Safety & BLS Marshal",
      "Barangay DRRMO First Responder"
    ],
    icon: "bi-shield-shaded"
  }
];

/**
 * Grouped career outcomes indexed cleanly by program for multi-select admin dropdowns and pickers.
 */
export const ALL_CAREER_PATHWAYS_BY_PROGRAM = SOP_PROGRAMS_METADATA.map((prog) => ({
  programName: prog.name,
  category: prog.category,
  categoryLabel: prog.categoryLabel,
  careers: Array.isArray(prog.careerOutcomes) ? prog.careerOutcomes : []
}));

/**
 * Complete deduplicated flat catalog of all aligned vocational job titles across all 25 SOP tracks.
 */
export const ALL_CAREER_PATHWAY_OPTIONS = Array.from(
  new Set(SOP_PROGRAMS_METADATA.flatMap((prog) => prog.careerOutcomes || []))
).sort((a, b) => a.localeCompare(b));
