const mongoose = require('mongoose');
const AlumniProgram = require('../backend/models/AlumniProgram');

async function run() {
  await mongoose.connect('mongodb://localhost:27017/sop-tracer');
  console.log('Connected');
  
  const res = await AlumniProgram.aggregate([
    {
      $lookup: {
        from: 'alumnis', // default mongoose pluralization of 'Alumni'
        localField: 'alumniId',
        foreignField: '_id',
        as: 'alumniData'
      }
    },
    { $unwind: '$alumniData' }
  ]);
  
  console.log('Count:', res.length);
  
  const raw = await AlumniProgram.find();
  console.log('Raw AlumniProgram count:', raw.length);
  
  process.exit(0);
}
run();
