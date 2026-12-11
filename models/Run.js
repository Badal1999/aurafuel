const mongoose = require('mongoose');

const runSchema = new mongoose.Schema({
    userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date:      { type: String, required: true, index: true },
    runType:   { type: String, required: true },
    duration:  { type: Number, required: true },
    distance:  { type: Number, required: true },
    calories:  { type: Number, required: true },
    weight:    { type: Number },
    startTime: { type: Date },
    endTime:   { type: Date },
    createdAt: { type: Date, default: Date.now }
});

runSchema.index({ userId: 1, date: -1, createdAt: -1 });
module.exports = mongoose.model('Run', runSchema);