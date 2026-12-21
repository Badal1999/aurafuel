// utils/deterministicPlanner.js
// Template-based deterministic planner — no LLM, no enumeration
// Picks curated template + linear solve for exact grams

const { fixMealMacros } = require('./macroFixer');
const { MEAL_TEMPLATES } = require('./mealTemplates');
const round1 = n => Math.round(n * 10) / 10;

// Simple string hash
function hashSeed(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
        h = ((h << 5) - h) + str.charCodeAt(i);
        h |= 0;
    }
    return Math.abs(h);
}

/**
 * Generate plan from templates
 * @param {Object} targets - from dietCalculator.computePlanTargets()
 * @param {number} seed - rotation seed
 * @returns {Object} plan
 */
function generateTemplatePlan(targets, seed = 0) {
    const mealOrder = ['breakfast', 'lunch', 'pre_workout', 'post_workout', 'dinner'];
    const meals = [];

    for (let i = 0; i < mealOrder.length; i++) {
        const mealType = mealOrder[i];
        const mealTarget = targets.meals[mealType];
        if (!mealTarget) continue;

        const templates = MEAL_TEMPLATES[mealType];
        if (!templates || templates.length === 0) continue;

        // Pick template by seed + meal index
        const idx = (seed + i) % templates.length;
        const template = templates[idx];

        const fixed = fixMealMacros(template, { ...mealTarget, mealType });
        if (fixed) meals.push(fixed);
    }

    const actualCalories = meals.reduce((s, m) => s + m.totalCalories, 0);
    const dailyMacros = {
        protein: round1(meals.reduce((s, m) => s + m.macros.protein, 0)),
        carbs:   round1(meals.reduce((s, m) => s + m.macros.carbs, 0)),
        fats:    round1(meals.reduce((s, m) => s + m.macros.fats, 0))
    };

    return {
        dailyTarget: targets.dailyTarget,
        actualCalories,
        macros: dailyMacros,
        meals
    };
}

module.exports = { generateTemplatePlan, hashSeed };