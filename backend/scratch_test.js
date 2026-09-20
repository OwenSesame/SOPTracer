const mongoose = require('mongoose');
const AlumniProgram = require('./models/AlumniProgram');

async function run() {
  await mongoose.connect('mongodb://127.0.0.1:27017/soptracer');
  
  const pipeline = [
    {
      $lookup: {
        from: 'alumnis',
        localField: 'alumniId',
        foreignField: '_id',
        as: 'alumniData'
      }
    },
    { $unwind: '$alumniData' },
    {
      $group: {
        _id: '$programTaken',
        totalAlumni: { $sum: 1 },
        employedCount: { 
          $sum: { $cond: [{ $eq: ['$alumniData.employmentStatus', 'Employed'] }, 1, 0] } 
        },
        totalFieldRelevance: { $sum: '$alumniData.fieldRelevance' },
        tesdaCount: { 
          $sum: { $cond: [{ $and: [{ $ne: ['$tesdaCertification', null] }, { $ne: ['$tesdaCertification', 'None'] }, { $ne: ['$tesdaCertification', ''] }] }, 1, 0] } 
        },
        timeframeScoreSum: {
          $sum: {
            $switch: {
              branches: [
                { case: { $eq: ['$alumniData.timeframeToJob', '<1_month'] }, then: 1.0 },
                { case: { $eq: ['$alumniData.timeframeToJob', '1-3_months'] }, then: 0.75 },
                { case: { $eq: ['$alumniData.timeframeToJob', '3-6_months'] }, then: 0.50 },
                { case: { $eq: ['$alumniData.timeframeToJob', '6-12_months'] }, then: 0.25 },
                { case: { $eq: ['$alumniData.timeframeToJob', '12+_months'] }, then: 0.0 }
              ],
              default: 0.0
            }
          }
        }
      }
    },
    {
      $project: {
        program_name: '$_id',
        employment_rate: { $divide: ['$employedCount', '$totalAlumni'] },
        field_alignment: { $divide: [{ $divide: ['$totalFieldRelevance', '$totalAlumni'] }, 5] },
        tesda_rate: { $divide: ['$tesdaCount', '$totalAlumni'] },
        avg_timeframe: { $divide: ['$timeframeScoreSum', '$totalAlumni'] },
        _id: 0
      }
    }
  ];

  const results = await AlumniProgram.aggregate(pipeline);
  console.log(JSON.stringify(results, null, 2));
  process.exit(0);
}
run();
