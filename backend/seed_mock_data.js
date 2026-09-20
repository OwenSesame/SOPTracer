require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Alumni = require('./models/Alumni');
const AlumniProgram = require('./models/AlumniProgram');

const seedMockData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected for seeding mock data.');

    // Clear existing mock data first to ensure clean state
    await Alumni.deleteMany({ username: { $ne: 'admin' } });
    await AlumniProgram.deleteMany();

    const salt = await bcrypt.genSalt(10);
    const password = await bcrypt.hash('password123', salt);

    const mockAlumni = [
      {
        firstName: 'Juan', lastName: 'Dela Cruz', username: 'juandelacruz',
        birthday: new Date('1998-05-15'), email: 'juan@example.com',
        contactNumber: '09123456789', password,
        employmentStatus: 'Employed', employmentForm: 'Private',
        userType: 'graduate', timeframeToJob: '<1_month', salaryRange: '20k_35k', jobStability: 4, employmentType: 'Regular', fieldRelevance: 5
      },
      {
        firstName: 'Maria', lastName: 'Santos', username: 'mariasantos',
        birthday: new Date('1999-08-22'), email: 'maria@example.com',
        contactNumber: '09987654321', password,
        employmentStatus: 'Employed', employmentForm: 'Public',
        userType: 'graduate', timeframeToJob: '3-6_months', salaryRange: '10k_20k', jobStability: 3, employmentType: 'Contractual', fieldRelevance: 4
      },
      {
        firstName: 'Pedro', lastName: 'Reyes', username: 'pedroreyes',
        birthday: new Date('1997-12-05'), email: 'pedro@example.com',
        contactNumber: '09111111111', password,
        employmentStatus: 'Unemployed', employmentForm: null,
        userType: 'present_taker', timeframeToJob: 'N/A', salaryRange: 'N/A', jobStability: 3, employmentType: 'N/A', fieldRelevance: 3
      },
      {
        firstName: 'Ana', lastName: 'Lim', username: 'analim',
        birthday: new Date('2000-01-10'), email: 'ana@example.com',
        contactNumber: '09222222222', password,
        employmentStatus: 'Employed', employmentForm: 'Private',
        userType: 'graduate', timeframeToJob: '1-3_months', salaryRange: 'above_35k', jobStability: 5, employmentType: 'Regular', fieldRelevance: 5
      }
    ];

    const insertedAlumni = await Alumni.insertMany(mockAlumni);

    const mockPrograms = [
      {
        alumniId: insertedAlumni[0]._id,
        programTaken: 'COMPUTER SYSTEM SERVICING',
        yearGraduated: 2021,
        tesdaCertification: 'Computer Systems Servicing NC II',
        timeSpentSOP: '3 Months', isCompleted: true, attainedSkills: ['Hardware Troubleshooting', 'Networking'], assessmentResult: 'Competent', trainingSatisfaction: 5
      },
      {
        alumniId: insertedAlumni[1]._id,
        programTaken: 'FOOD AND BEVERAGE SERVICES',
        yearGraduated: 2022,
        tesdaCertification: 'Food and Beverage Services NC II',
        timeSpentSOP: '6 Months', isCompleted: true, attainedSkills: ['Customer Service', 'Table Setting'], assessmentResult: 'Competent', trainingSatisfaction: 4
      },
      {
        alumniId: insertedAlumni[2]._id,
        programTaken: 'BREAD AND PASTRY PRODUCTION',
        yearGraduated: 2020,
        tesdaCertification: 'None',
        timeSpentSOP: '2 Months', isCompleted: false, attainedSkills: ['Baking Basics'], assessmentResult: 'Not Yet Assessed', trainingSatisfaction: 3
      },
      {
        alumniId: insertedAlumni[3]._id,
        programTaken: 'ELECTRICAL INSTALLATION AND MAINTENANCE',
        yearGraduated: 2023,
        tesdaCertification: 'Electrical Installation and Maintenance NC II',
        timeSpentSOP: '3 Months', isCompleted: true, attainedSkills: ['Wiring', 'Safety Standards'], assessmentResult: 'Competent', trainingSatisfaction: 5
      }
    ];

    await AlumniProgram.insertMany(mockPrograms);

    console.log('Mock Data Seeded Successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding mock data:', error);
    process.exit(1);
  }
};

seedMockData();
