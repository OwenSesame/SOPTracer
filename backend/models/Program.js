const mongoose = require('mongoose');

const ProgramSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  defaultTesdaCert: { type: String, default: 'None' },
  previousTesdaQualifications: { type: [String], default: undefined },
  brief: { type: String, default: 'A vocational competency program offered by SOP.' },
  details: { type: String, default: 'This program provides robust training and competency development.' },
  icon: { type: String, default: 'bi-book-half' },
  infographic: { type: String, default: '' },
  images: { type: [String], default: [] },
  category: { type: String, default: 'services' },
  categoryLabel: { type: String, default: '' },
  workshopType: { type: String, default: '' },
  trainingDuration: { type: String, default: '' },
  whatToExpect: { type: [String], default: [] },
  toolsEquipment: { type: [String], default: [] },
  careerOutcomes: { type: [String], default: [] },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
}, { strict: false });

module.exports = mongoose.model('Program', ProgramSchema);
