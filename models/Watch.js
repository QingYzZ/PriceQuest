const mongoose = require('mongoose');

const watchSchema = new mongoose.Schema({
  owner: { type: String, required: true, select: false },
  gameId: { type: String, required: true, match: /^[1-9]\d{0,9}$/ },
  title: { type: String, required: true, trim: true, maxlength: 300 },
  steamId: { type: String, default: '' },
  targetCents: { type: Number, required: true, min: 0, max: 999999, validate: Number.isInteger },
  note: { type: String, trim: true, maxlength: 200, default: '' }
}, { timestamps: true });

// Saving the same game twice updates the existing target for this browser.
watchSchema.index({ owner: 1, gameId: 1 }, { unique: true });
module.exports = mongoose.model('Watch', watchSchema);
