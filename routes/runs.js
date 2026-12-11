const express = require('express');
const router = express.Router();
const Run = require('../models/Run');
const auth = require('../middleware/auth');   // tumhara existing auth middleware

// POST — startTime/endTime accept
router.post('/', auth, async (req, res) => {
    try {
        const { date, runType, duration, distance, calories, weight, startTime, endTime } = req.body;
        if (!date || !runType || !duration || !distance) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        const run = await Run.create({
            userId: req.user._id,
            date, runType, duration, distance,
            calories: calories || 0,
            weight: weight || null,
            startTime: startTime ? new Date(startTime) : null,
            endTime:   endTime   ? new Date(endTime)   : null
        });
        res.status(201).json({ run });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

// GET / — 🆕 ALL runs (naya endpoint)
router.get('/', auth, async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 100, 200);
        const runs = await Run.find({ userId: req.user._id })
            .sort({ date: -1, createdAt: -1 })
            .limit(limit);
        res.json({ runs });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});
// GET /api/runs/today
router.get('/today', auth, async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        const runs = await Run.find({ userId: req.user._id, date: today }).sort({ createdAt: -1 });
        res.json({ runs });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

// DELETE /api/runs/:id
router.delete('/:id', auth, async (req, res) => {
    try {
        const run = await Run.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
        if (!run) return res.status(404).json({ error: 'Not found' });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;