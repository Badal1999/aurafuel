const mongoose = require('mongoose');

const otpIpLimitSchema = new mongoose.Schema({
    ip:          { type: String, required: true, unique: true, index: true },
    attempts:    { type: Number, default: 0 },
    windowStart: { type: Date, default: Date.now }
});

// Auto-delete after 2 hours of inactivity
otpIpLimitSchema.index({ windowStart: 1 }, { expireAfterSeconds: 7200 });

module.exports = mongoose.model('OtpIpLimit', otpIpLimitSchema);