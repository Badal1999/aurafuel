const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Meal = require('../models/Meal');

const { computePlanTargets } = require('../utils/dietCalculator');
const { generateTemplatePlan, hashSeed } = require('../utils/deterministicPlanner');

function localDate() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

const round1 = (n) => Math.round(n * 10) / 10;

async function savePlanToDb(userId, plan) {
    const today = localDate();
    for (const meal of plan.meals) {
        const sugar = round1((meal.items || []).reduce((s, i) => s + (i.sugar || 0), 0));
        await Meal.findOneAndUpdate(
            { user: userId, date: today, mealType: meal.mealType },
            {
                user: userId,
                date: today,
                mealType: meal.mealType,
                items: meal.items,
                totalCalories: meal.totalCalories,
                targetCalories: meal.targetCalories,
                macros: {
                    protein: meal.macros?.protein || 0,
                    carbs:   meal.macros?.carbs   || 0,
                    fats:    meal.macros?.fats    || 0,
                    sugar
                }
            },
            { upsert: true, new: true }
        );
    }
}

router.post('/generate', auth, async (req, res) => {
    try {
        const { age, weight, height, goal, activityLevel, nonce = 0 } = req.body;
        const gender = req.user.gender;

        if (!age || !weight || !height || !goal || !gender) {
            return res.status(400).json({
                success: false,
                error: 'MISSING_FIELDS',
                message: 'age, weight, height, goal required'
            });
        }

        let targets;
        try {
            targets = computePlanTargets({
                age: Number(age),
                weight: Number(weight),
                height: Number(height),
                gender, goal, activityLevel
            });
        } catch (e) {
            return res.status(400).json({
                success: false,
                error: 'INVALID_INPUT',
                message: e.message
            });
        }

        // Template-based generation
        const today = localDate();
        const seed = hashSeed(`${req.user._id}-${today}`) + Number(nonce);

        const startTime = Date.now();
        const plan = generateTemplatePlan(targets, seed);
        const elapsed = Date.now() - startTime;

        console.log(`[diet] template plan — seed ${seed} (nonce ${nonce}), ${elapsed}ms`);
        plan.meals.forEach(m => {
            console.log(`  ${m.mealType}: ${m.items.map(i => i.name + ' ' + i.grams + 'g').join(', ')}`);
        });

        // Save
        try {
            await savePlanToDb(req.user._id, plan);
        } catch (e) {
            console.error('[diet] DB save failed:', e);
        }

        res.json({
            success: true,
            source: 'deterministic',
            plan,
            nonce: Number(nonce)
        });

    } catch (err) {
        console.error('[diet] unexpected:', err);
        res.status(500).json({
            success: false,
            error: 'SERVER_ERROR',
            message: 'Something went wrong. Please try again.'
        });
    }
});

module.exports = router;