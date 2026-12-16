const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const WeightLog = require('../models/WeightLog');
const User = require('../models/User');

// GET /api/weight — last logs (sorted by date)
router.get('/', auth, async (req, res) => {
    try {
        const logs = await WeightLog.find({ user: req.user._id }).sort({ date: 1 });
        res.json({ logs });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// POST /api/weight — save/update today's weight
router.post('/', auth, async (req, res) => {
    try {
        const { date, weight } = req.body;
        if (!date || !weight || isNaN(weight)) {
            return res.status(400).json({ message: 'Valid date and weight required' });
        }

        const w = parseFloat(weight);
        const log = await WeightLog.findOneAndUpdate(
            { user: req.user._id, date },
            { weight: w },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        // User ka current weight bhi update kar do
        await User.findByIdAndUpdate(req.user._id, { weight: w });

        res.json({ log });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;