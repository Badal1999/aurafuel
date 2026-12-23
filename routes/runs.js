// Run routes: create a run and list runs (route data is omitted from lists).
const express = require('express');
const router = express.Router();
const Run = require('../models/Run');
const auth = require('../middleware/auth');

// POST — save run (with route + elevation)
router.post('/', auth, async (req, res) => {
    try {
        const {
            date, runType, duration, distance, calories, weight,
            startTime, endTime,
            route, elevationGain, elevationLoss,
            netElevation, maxElevation, minElevation
        } = req.body;

        if (!date || !runType || !duration || !distance) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const run = await Run.create({
            userId: req.user._id,
            date, runType, duration, distance,
            calories: calories || 0,
            weight: weight || null,
            startTime: startTime ? new Date(startTime) : null,
            endTime:   endTime   ? new Date(endTime)   : null,
            route: Array.isArray(route) ? route : [],
            elevationGain: elevationGain || 0,
            elevationLoss: elevationLoss || 0,
            netElevation:  netElevation  || 0,
            maxElevation:  maxElevation  || null,
            minElevation:  minElevation  || null
        });

        res.status(201).json({ run });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

// GET /today
router.get('/today', auth, async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        const runs = await Run.find({ userId: req.user._id, date: today })
            .select('-route')   // 🆕 exclude the route (it is heavy for a list)
            .sort({ createdAt: -1 });
        res.json({ runs });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

// GET / — all runs (list, no route)
router.get('/', auth, async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 100, 200);
        const runs = await Run.find({ userId: req.user._id })
            .select('-route')   // 🆕 route exclude
            .sort({ date: -1, createdAt: -1 })
            .limit(limit);
        res.json({ runs });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

// 🆕 GET /:id — single run with full details (route included)
router.get('/:id', auth, async (req, res) => {
    try {
        const run = await Run.findOne({ _id: req.params.id, userId: req.user._id });
        if (!run) return res.status(404).json({ error: 'Run not found' });
        res.json({ run });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

// DELETE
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