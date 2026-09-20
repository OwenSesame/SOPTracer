const mongoose = require('mongoose');
const Alumni = require('./models/Alumni');
const AlumniProgram = require('./models/AlumniProgram');

mongoose.connect('mongodb://127.0.0.1:27017/soptracer').then(async () => {
  console.log('Connected to DB');
  try {
    // Find all dummy alumni
    const dummies = await Alumni.find({ email: /@soptracer\.dummy\.com/ });
    const dummyIds = dummies.map(d => d._id);
    
    // Delete their programs
    const deletedPrograms = await AlumniProgram.deleteMany({ alumniId: { $in: dummyIds } });
    
    // Delete the alumni
    const deletedAlumni = await Alumni.deleteMany({ _id: { $in: dummyIds } });
    
    console.log(`Deleted ${deletedAlumni.deletedCount} dummy alumni and ${deletedPrograms.deletedCount} associated programs.`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
});
