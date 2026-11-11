const mongoose = require('../backend/node_modules/mongoose');

async function main() {
  await mongoose.connect('mongodb://localhost:27017/soptracer');
  const collection = mongoose.connection.db.collection('announcements');
  const items = await collection.find({}).sort({ createdAt: -1 }).toArray();
  console.log(`Found ${items.length} announcements.`);

  if (items.length >= 2) {
    await collection.updateOne(
      { _id: items[0]._id },
      {
        $set: {
          title: 'Batch 2026 TVET Commencement & Graduate Tracer Census',
          content: 'All graduating candidates under the Special Opportunity Program (SOP) across all 26 vocational clusters are advised to verify their graduate profile, acquired curricular competencies, and TESDA National Certification status. Participation in the institutional tracer census is required for formal academic clearance and post-training employment linkage.'
        }
      }
    );

    await collection.updateOne(
      { _id: items[1]._id },
      {
        $set: {
          title: 'TESDA National Certification Assessment & Assessment Center Schedules',
          content: 'The Institute Review and Training Directorate announces the upcoming institutional assessment schedules for Computer Systems Servicing, Shielded Metal Arc Welding, Bread and Pastry Production, and Commercial Cooking. Certified TVET candidates may review their modular competency requirements in their Alumni Profile.'
        }
      }
    );
    console.log('Successfully updated announcements to professional text!');
  }
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

