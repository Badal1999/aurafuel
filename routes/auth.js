const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Otp = require('../models/Otp');
const OtpRateLimit = require('../models/OtpRateLimit');
const OtpIpLimit = require('../models/OtpIpLimit');
const auth = require('../middleware/auth');
require('dotenv').config();

const router = express.Router();

// ─── 🔒 Login attempt tracker (in-memory) ───
const loginAttempts = new Map();

setInterval(() => {
    const now = Date.now();
    for (const [key, val] of loginAttempts.entries()) {
        if (val.lockoutUntil && now >= val.lockoutUntil) {
            loginAttempts.delete(key);
        }
    }
}, 10 * 60 * 1000);

// ─── Generate JWT Token ───
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// ─── Brevo API configuration ───
const BREVO_API_KEY = process.env.BREVO_API_KEY;
const BREVO_SENDER = { email: process.env.EMAIL_USER, name: 'auraFuel ⚡' };

// ─── Helper: send email via Brevo HTTP API ───
async function sendEmail(to, subject, htmlContent) {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'api-key': BREVO_API_KEY
        },
        body: JSON.stringify({
            sender: BREVO_SENDER,
            to: [{ email: to }],
            subject,
            htmlContent
        })
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Brevo API error');
    }
    return response.json();
}

// ─── 🆕 Email normalization (Gmail +/. bypass fix) ───
function normalizeEmail(email) {
    if (!email || typeof email !== 'string') return '';
    const lower = email.toLowerCase().trim();
    const parts = lower.split('@');
    if (parts.length !== 2) return lower;
    const [local, domain] = parts;

    // Gmail: strip dots + remove +alias
    if (domain === 'gmail.com' || domain === 'googlemail.com') {
        const cleanLocal = local.split('+')[0].replace(/\./g, '');
        return `${cleanLocal}@gmail.com`;
    }
    // Other providers: strip +alias only
    const cleanLocal = local.split('+')[0];
    return `${cleanLocal}@${domain}`;
}

// ─── 🆕 Client IP extraction (proxy-safe) ───
function getClientIp(req) {
    const xff = req.headers['x-forwarded-for'];
    if (xff && typeof xff === 'string') {
        return xff.split(',')[0].trim();
    }
    return req.ip || req.socket?.remoteAddress || 'unknown';
}

// ─── 🆕 OTP email rate limit — atomic + escalating cooldown ───
async function checkAndUpdateOtpRateLimit(emailKey) {
    const now = new Date();

    // Step 1: Atomic update — only if cooldown expired or null
    const updated = await OtpRateLimit.findOneAndUpdate(
        {
            email: emailKey,
            $or: [
                { cooldownUntil: null },
                { cooldownUntil: { $lte: now } }
            ]
        },
        [
            { $set: {
                attempts: { $add: [{ $ifNull: ['$attempts', 0] }, 1] },
                lastSentAt: now
            }},
            { $set: {
                cooldownUntil: {
                    $add: [now, {
                        $multiply: [
                            { $switch: {
                                branches: [
                                    { case: { $lte: ['$attempts', 1] }, then: 60 },
                                    { case: { $lte: ['$attempts', 2] }, then: 120 },
                                    { case: { $lte: ['$attempts', 3] }, then: 180 }
                                ],
                                default: 900
                            }},
                            1000
                        ]
                    }]
                }
            }}
        ],
        { new: true }
    );

    if (updated) {
        let cooldownSec;
        if (updated.attempts <= 1) cooldownSec = 60;
        else if (updated.attempts === 2) cooldownSec = 120;
        else if (updated.attempts === 3) cooldownSec = 180;
        else cooldownSec = 900;
        return { allowed: true, cooldownSec };
    }

    // Step 2: No update — try creating fresh doc (first attempt for this email)
    try {
        await OtpRateLimit.create({
            email: emailKey,
            attempts: 1,
            lastSentAt: now,
            cooldownUntil: new Date(now.getTime() + 60 * 1000)
        });
        return { allowed: true, cooldownSec: 60 };
    } catch (err) {
        if (err.code === 11000) {
            // Duplicate — cooldown active OR race condition
            const existing = await OtpRateLimit.findOne({ email: emailKey });
            if (existing && existing.cooldownUntil && existing.cooldownUntil > now) {
                const retryAfter = Math.ceil((existing.cooldownUntil - now) / 1000);
                return { allowed: false, retryAfter };
            }
            return { allowed: false, retryAfter: 60 };
        }
        throw err;
    }
}

// ─── 🆕 IP rate limit — 20 OTPs/hour/IP ───
const IP_LIMIT_PER_HOUR = 20;

async function checkIpRateLimit(ip) {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    let record = await OtpIpLimit.findOne({ ip });

    if (!record || record.windowStart < oneHourAgo) {
        if (record) {
            record.attempts = 1;
            record.windowStart = now;
            await record.save();
        } else {
            await OtpIpLimit.create({ ip, attempts: 1, windowStart: now });
        }
        return { allowed: true };
    }

    if (record.attempts >= IP_LIMIT_PER_HOUR) {
        const retryAfter = Math.ceil((record.windowStart.getTime() + 60 * 60 * 1000 - now.getTime()) / 1000);
        return { allowed: false, retryAfter };
    }

    record.attempts += 1;
    await record.save();
    return { allowed: true };
}

// ─────────────────────────────────────────────
// ✅ Send OTP
// ─────────────────────────────────────────────
router.post('/send-otp', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ message: 'Email is required' });

        // 🆕 IP rate limit
        const clientIp = getClientIp(req);
        const ipCheck = await checkIpRateLimit(clientIp);
        if (!ipCheck.allowed) {
            return res.status(429).json({
                message: `Too many requests from this IP. Try again in ${ipCheck.retryAfter}s`,
                retryAfter: ipCheck.retryAfter
            });
        }

        // 🆕 Email rate limit (escalating cooldown)
        const emailKey = normalizeEmail(email);
        const rl = await checkAndUpdateOtpRateLimit(emailKey);
        if (!rl.allowed) {
            return res.status(429).json({
                message: `Too many OTP requests. Try again in ${rl.retryAfter}s`,
                retryAfter: rl.retryAfter
            });
        }

        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists with this email' });
        }

        await Otp.deleteMany({ email });

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await Otp.create({ email, otp });

        const html = `
             <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin:0; padding:0; background-color:#f5f5f5; font-family: 'Segoe UI', Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:440px; margin:30px auto; background:#ffffff; border-radius:20px; overflow:hidden; box-shadow:0 8px 24px rgba(0,0,0,0.06);">
            
            <!-- Header -->
            <tr>
                <td style="background:linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 100%); padding:30px 28px; text-align:center;">
                    <h1 style="color:#ffffff; font-size:26px; font-weight:700; margin:0; letter-spacing:-0.5px;">⚡ auraFuel</h1>
                    <p style="color:#b0b0b0; font-size:13px; margin:8px 0 0; font-weight:500;">IGNITE YOUR FITNESS JOURNEY</p>
                </td>
            </tr>
            
            <!-- Body -->
            <tr>
                <td style="padding:32px 28px;">
                    <h2 style="color:#1a1a1a; font-size:18px; font-weight:700; margin:0 0 8px;">Hey there! 👋</h2>
                    <p style="color:#555; font-size:14px; line-height:1.6; margin:0 0 6px;">You're just one step away from transforming your body and mind. Use the OTP below to verify your email and start your journey with <strong>auraFuel</strong>.</p>
                    
                    <!-- Motivational Quote -->
                    <table width="100%" cellpadding="12" style="background:#fafafa; border-left:4px solid #1a1a1a; border-radius:8px; margin:20px 0;">
                        <tr>
                            <td style="font-size:13px; color:#555; font-style:italic;">
                                ✨ <em>"The only bad workout is the one that didn't happen."</em>
                            </td>
                        </tr>
                    </table>
                    
                    <!-- OTP Box -->
                    <table width="100%" cellpadding="16" style="background:#1a1a1a; border-radius:14px; margin:20px 0; text-align:center;">
                        <tr>
                            <td>
                                <p style="color:#8c8c8c; font-size:11px; text-transform:uppercase; letter-spacing:1.5px; margin:0 0 6px;">Your One‑Time Password</p>
                                <h2 style="color:#ffffff; font-size:32px; font-weight:700; letter-spacing:6px; margin:0;">${otp}</h2>
                            </td>
                        </tr>
                    </table>
                    
                    <p style="color:#888; font-size:11px; text-align:center; margin:0;">This OTP expires in <strong>5 minutes</strong>. If you didn't request this, please ignore this email.</p>
                </td>
            </tr>
            
            <!-- Footer -->
            <tr>
                <td style="background:#fafafa; padding:20px 28px; text-align:center; border-top:1px solid #e5e5e5;">
                    <p style="color:#b0b0b0; font-size:11px; margin:0;">© 2026 auraFuel. All rights reserved.</p>
                    <p style="color:#b0b0b0; font-size:11px; margin:4px 0 0;">Fuel your aura. Fuel your life.</p>
                </td>
            </tr>
            
        </table>
    </body>
    </html>
    `;

        await sendEmail(email, 'Your OTP for auraFuel Registration', html);
        res.json({
            message: 'OTP sent successfully',
            cooldownSec: rl.cooldownSec
        });
    } catch (error) {
        console.error('Send OTP error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ─────────────────────────────────────────────
// ✅ Signup
// ─────────────────────────────────────────────
router.post('/signup', async (req, res) => {
    try {
        const { fullName, email, mobile, password, gender, age, weight, goal, otp } = req.body;
        if (!password || password.length < 10) {
            return res.status(400).json({ message: 'Password must be at least 10 characters' });
        }

        const existingUser = await User.findOne({ $or: [{ email }, { mobile }] });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists with this email or mobile' });
        }

        const otpRecord = await Otp.findOne({ email });
        if (!otpRecord) {
            return res.status(400).json({ message: 'OTP expired or not sent.' });
        }
        if (otpRecord.otp !== otp) {
            return res.status(400).json({ message: 'Invalid OTP' });
        }

        const user = await User.create({ fullName, email, mobile, password, gender, age, weight, goal });
        await Otp.deleteOne({ _id: otpRecord._id });

        // 🆕 Reset rate limit after successful signup
        await OtpRateLimit.deleteOne({ email: normalizeEmail(email) });

        const token = generateToken(user._id);
        res.status(201).json({
            message: 'Account created successfully',
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                mobile: user.mobile,
                gender: user.gender,
                age: user.age,
                weight: user.weight,
                initialWeight: user.initialWeight,
                height: user.height,
                activityLevel: user.activityLevel,
                goal: user.goal
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ─────────────────────────────────────────────
// ✅ Forgot Password (send OTP)
// ─────────────────────────────────────────────
router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ message: 'Email is required' });

        // 🆕 IP rate limit
        const clientIp = getClientIp(req);
        const ipCheck = await checkIpRateLimit(clientIp);
        if (!ipCheck.allowed) {
            return res.status(429).json({
                message: `Too many requests. Try again in ${ipCheck.retryAfter}s`,
                retryAfter: ipCheck.retryAfter
            });
        }

        // 🆕 Email rate limit (shared with signup)
        const emailKey = normalizeEmail(email);
        const rl = await checkAndUpdateOtpRateLimit(emailKey);
        if (!rl.allowed) {
            return res.status(429).json({
                message: `Too many OTP requests. Try again in ${rl.retryAfter}s`,
                retryAfter: rl.retryAfter
            });
        }

        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            return res.json({ message: 'If an account exists with this email, an OTP has been sent.', cooldownSec: rl.cooldownSec });
        }

        await Otp.deleteMany({ email });
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await Otp.create({ email, otp });

        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 400px; margin: 0 auto; padding: 20px; border: 1px solid #e5e5e5; border-radius: 10px;">
                <h2 style="color: #000;">⚡ auraFuel</h2>
                <p>Your password reset OTP is:</p>
                <h1 style="letter-spacing: 5px; color: #000;">${otp}</h1>
                <p style="color: #888; font-size: 12px;">Valid for 5 minutes.</p>
            </div>
        `;

        await sendEmail(email, 'Reset Your auraFuel Password', html);
        res.json({
            message: 'If an account exists with this email, an OTP has been sent.',
            cooldownSec: rl.cooldownSec
        });
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ─────────────────────────────────────────────
// ✅ Reset Password
// ─────────────────────────────────────────────
router.post('/reset-password', async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;
        if (!email || !otp || !newPassword) return res.status(400).json({ message: 'All fields are required' });
        if (newPassword.length < 10) return res.status(400).json({ message: 'Password must be at least 10 characters' });

        const otpRecord = await Otp.findOne({ email });
        if (!otpRecord) return res.status(400).json({ message: 'OTP expired or not sent' });
        if (otpRecord.otp !== otp) return res.status(400).json({ message: 'Invalid OTP' });

        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) return res.status(400).json({ message: 'User not found' });

        user.password = newPassword;
        await user.save();
        await Otp.deleteOne({ _id: otpRecord._id });

        // 🆕 Reset rate limit after successful password reset
        await OtpRateLimit.deleteOne({ email: normalizeEmail(email) });

        res.json({ message: 'Password reset successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ─────────────────────────────────────────────
// ✅ Login — 🔒 3 attempts, then 60s lockout
// ─────────────────────────────────────────────
router.post('/login', async (req, res) => {
    try {
        const { credential, password } = req.body;
        if (!credential || !password) {
            return res.status(400).json({ message: 'Credential and password required' });
        }

        const credKey = credential.toLowerCase().trim();

        // Lockout check
        const attempt = loginAttempts.get(credKey);
        if (attempt && attempt.lockoutUntil && Date.now() < attempt.lockoutUntil) {
            const retryAfter = Math.ceil((attempt.lockoutUntil - Date.now()) / 1000);
            return res.status(429).json({
                locked: true,
                retryAfter,
                message: `Too many failed attempts. Try again in ${retryAfter}s.`
            });
        }
        if (attempt && attempt.lockoutUntil && Date.now() >= attempt.lockoutUntil) {
            loginAttempts.delete(credKey);
        }

        const user = await User.findOne({
            $or: [
                { email: credKey },
                { mobile: credential.trim() }
            ]
        });

        const isValid = user && await user.comparePassword(password);

        if (!isValid) {
            const current = loginAttempts.get(credKey) || { count: 0, lockoutUntil: null };
            current.count++;

            if (current.count >= 3) {
                current.lockoutUntil = Date.now() + 60000;
                current.count = 0;
                loginAttempts.set(credKey, current);
                return res.status(429).json({
                    locked: true,
                    retryAfter: 60,
                    message: 'Too many failed attempts. Try again in 60s.'
                });
            }

            loginAttempts.set(credKey, current);
            return res.status(400).json({
                message: 'Invalid credentials',
                attemptsRemaining: 3 - current.count
            });
        }

        // Success → clear attempts
        loginAttempts.delete(credKey);

        const token = generateToken(user._id);
        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                mobile: user.mobile,
                gender: user.gender,
                age: user.age,
                weight: user.weight,
                initialWeight: user.initialWeight,
                height: user.height,
                activityLevel: user.activityLevel,
                goal: user.goal
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// ─────────────────────────────────────────────
// ✅ Get current user
// ─────────────────────────────────────────────
router.get('/me', auth, async (req, res) => {
    res.json({ user: req.user });
});

// ─────────────────────────────────────────────
// ✅ Update profile
// ─────────────────────────────────────────────
router.put('/me', auth, async (req, res) => {
    try {
        const { goal, age, weight, height, activityLevel } = req.body;
        const updateFields = {};
        if (goal) updateFields.goal = goal;
        if (age !== undefined) updateFields.age = age;
        if (height !== undefined) updateFields.height = height;
        if (activityLevel) updateFields.activityLevel = activityLevel;

        if (weight !== undefined) {
            updateFields.weight = weight;
            // Set initialWeight on first onboarding
            const existing = await User.findById(req.user._id).select('initialWeight');
            if (existing && !existing.initialWeight) {
                updateFields.initialWeight = weight;
            }
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updateFields },
            { new: true }
        ).select('-password');

        res.json({ message: 'Profile updated', user });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;