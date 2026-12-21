const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    mobile: {
        type: String,
        required: true,
        unique: true
    },
    password: {
        type: String,
        required: true,
        minlength: 6
    },
    gender: {
        type: String,
        enum: ['male', 'female'],
        default: 'female'
    },
    age: {
        type: Number,
        default: null
    },
    weight: {
        type: Number,
        default: null
    },
    goal: {
        type: String,
        enum: ['weight_loss', 'muscle_gain', 'maintenance'],
        default: 'maintenance'
    },
    weight:        { type: Number },
    height:        { type: Number, default: null },          
    activityLevel: { type: String, default: 'moderate' },
    initialWeight: { type: Number, default: null },   // 🆕 onboarding weight = start weight
}, {
    timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Compare password
userSchema.methods.comparePassword = async function(enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema, 'aurauser');