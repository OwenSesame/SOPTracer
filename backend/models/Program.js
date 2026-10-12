const mongoose = require('mongoose');

const ProgramSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  defaultTesdaCert: { type: String, default: 'None' },
  brief: { type: String, default: 'A vocational competency program offered by SOP.' },
  details: { type: String, default: 'This program provides robust training and competency development.' },
  icon: { type: String, default: 'bi-book-half' },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Program', ProgramSchema);
