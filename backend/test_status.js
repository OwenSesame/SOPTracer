const mongoose = require('mongoose');
mongoose.connect('mongodb://127.0.0.1:27017/soptracer');
const Alumni = mongoose.model('Alumni', new mongoose.Schema({}, {strict: false}));
Alumni.aggregate([
  { $group: { _id: '$employmentStatus', count: { $sum: 1 } } }
]).then(res => {
  console.log('Statuses:', res);
  process.exit(0);
});
