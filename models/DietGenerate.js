const mongoose = require('mongoose');

const dietGenerateSchema = new mongoose.Schema({
    user:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date:  { type: String, required: true },   // "YYYY-MM-DD"
    count: { type: Number, default: 0 }
});

dietGenerateSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('DietGenerate', dietGenerateSchema);