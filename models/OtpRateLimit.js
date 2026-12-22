const mongoose = require('mongoose');

const otpRateLimitSchema = new mongoose.Schema({
    email:         { type: String, required: true, unique: true, index: true },
    attempts:      { type: Number, default: 0 },
    cooldownUntil: { type: Date, default: null },
    lastSentAt:    { type: Date, default: Date.now }
}, { timestamps: true });

// Auto-delete after 24 hours of inactivity (fresh start next day)
otpRateLimitSchema.index({ lastSentAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model('OtpRateLimit', otpRateLimitSchema);