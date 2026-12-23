// Run model: one recorded run per document (summary, route and elevation).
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

    // 🆕 Route data (for the map and chart)
    route: [{
        lat: Number,
        lon: Number,
        alt: Number,      // altitude in meters
        t:   Number       // seconds since run start
    }],

    // 🆕 Elevation summary
    elevationGain: { type: Number, default: 0 },
    elevationLoss: { type: Number, default: 0 },
    netElevation:  { type: Number, default: 0 },
    maxElevation:  { type: Number, default: null },
    minElevation:  { type: Number, default: null },

    createdAt: { type: Date, default: Date.now }
});

runSchema.index({ userId: 1, date: -1, createdAt: -1 });

module.exports = mongoose.model('Run', runSchema);