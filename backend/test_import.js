const mongoose = require('mongoose');
const Alumni = require('./models/Alumni');
const AlumniProgram = require('./models/AlumniProgram');
const xlsx = require('xlsx');

mongoose.connect('mongodb://127.0.0.1:27017/soptracer').then(async () => {
  console.log('Connected');
  const buffer = require('fs').readFileSync('c:/Users/dedio/Desktop/SOPTracer/TESTING1.xlsx');
  const workbook = xlsx.read(buffer, { type: 'buffer' });
  const data = xlsx.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
  
  let imported = 0; let skipped = 0;
  for (let rawRow of data) {
    const row = {};
    for (const key in rawRow) {
      row[key.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()] = rawRow[key];
    }
    const fName = row.FIRSTNAME; const lName = row.LASTNAME; const prog = row.PROGRAMTAKEN || row.COURSE;
    if (!fName || !lName || !prog) { skipped++; continue; }
    
    let baseUsername = `${fName.toString().trim().toLowerCase().replace(/\s+/g, '')}.${lName.toString().trim().toLowerCase().replace(/\s+/g, '')}`;
    let email = row.EMAIL ? row.EMAIL.toString().trim() : `${baseUsername}@soptracer.dummy.com`;
    
    try {
      let alumni = await Alumni.findOne({ email });
      if (!alumni) {
         let username = baseUsername;
         let checkUser = await Alumni.findOne({ username });
         if (checkUser) username = username + Math.floor(Math.random() * 1000);
         alumni = new Alumni({
           username, firstName: fName.toString(), lastName: lName.toString(), email,
           contactNumber: '00', birthday: new Date(), password: 'd'
         });
         await alumni.save();
      }
      const existingProgram = await AlumniProgram.findOne({ alumniId: alumni._id, programTaken: prog.toString() });
      if (!existingProgram) {
         await new AlumniProgram({ alumniId: alumni._id, programTaken: prog.toString(), yearGraduated: new Date().getFullYear(), isCompleted: true }).save();
      }
      imported++;
    } catch(e) {
      console.log('Row error:', e.message); process.exit(1);
    }
  }
  console.log('Success:', imported); process.exit(0);
});
