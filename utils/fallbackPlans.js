// utils/fallbackPlans.js
// 3 template diet plans — used when Gemini API fails / validation fails repeatedly
// All items are from foodDB.js. Macros are computed at runtime from foodDB values.

const { findFood, computeItemMacros } = require('./foodDB');
const { MEAL_PERCENTAGES } = require('./dietCalculator');

// ─── Helpers ───
const round1 = (n) => Math.round(n * 10) / 10;
const round5 = (n) => Math.round(n / 5) * 5;

// ─── Template Plans ───
// Grams are chosen so each plan totals roughly its stated target.
// At runtime, `scaleFactor = userTarget / templateCalories` adjusts portions.

const FALLBACK_PLANS = {
    weight_loss: {
        name: 'Weight Loss (Balanced)',
        description: '~1800 kcal high-protein plan for sustainable fat loss',
        meals: [
            { mealType: 'breakfast', items: [
                { name: 'Oatmeal', grams: 80 },
                { name: 'Whole Egg (boiled)', grams: 100 },
                { name: 'Brown Bread', grams: 100 },
                { name: 'Banana', grams: 100 }
            ]},
            { mealType: 'lunch', items: [
                { name: 'Chapati', grams: 80 },
                { name: 'Chicken Breast', grams: 120 },
                { name: 'Dal (toor)', grams: 150 },
                { name: 'Mixed Vegetables', grams: 150 }
            ]},
            { mealType: 'pre_workout', items: [
                { name: 'Apple', grams: 150 }
            ]},
            { mealType: 'post_workout', items: [
                { name: 'Whey Protein', grams: 30 },
                { name: 'Banana', grams: 100 }
            ]},
            { mealType: 'dinner', items: [
                { name: 'Chapati', grams: 60 },
                { name: 'Paneer Bhurji', grams: 80 },
                { name: 'Dal (moong)', grams: 150 },
                { name: 'Mixed Veg Curry', grams: 100 }
            ]}
        ]
    },

    muscle_gain: {
        name: 'Muscle Gain (High Protein)',
        description: '~2500 kcal plan with protein-rich meals for lean bulk',
        meals: [
            { mealType: 'breakfast', items: [
                { name: 'Oatmeal', grams: 100 },
                { name: 'Whole Egg (boiled)', grams: 150 },
                { name: 'Brown Bread', grams: 150 },
                { name: 'Banana', grams: 150 },
                { name: 'Almonds', grams: 20 }
            ]},
            { mealType: 'lunch', items: [
                { name: 'Chapati', grams: 100 },
                { name: 'Chicken Breast', grams: 200 },
                { name: 'Dal (toor)', grams: 180 },
                { name: 'Mixed Vegetables', grams: 200 }
            ]},
            { mealType: 'pre_workout', items: [
                { name: 'Banana', grams: 100 },
                { name: 'Dates', grams: 20 }
            ]},
            { mealType: 'post_workout', items: [
                { name: 'Whey Protein', grams: 20 },
                { name: 'Banana Shake', grams: 200 }
            ]},
            { mealType: 'dinner', items: [
                { name: 'Chapati', grams: 80 },
                { name: 'Grilled Chicken', grams: 150 },
                { name: 'Mixed Veg Curry', grams: 150 },
                { name: 'Curd (plain)', grams: 100 }
            ]}
        ]
    },

    maintenance: {
        name: 'Maintenance (Balanced)',
        description: '~2100 kcal balanced plan for weight maintenance',
        meals: [
            { mealType: 'breakfast', items: [
                { name: 'Oatmeal', grams: 80 },
                { name: 'Whole Egg (boiled)', grams: 100 },
                { name: 'Brown Bread', grams: 100 },
                { name: 'Banana', grams: 100 },
                { name: 'Greek Yogurt', grams: 100 }
            ]},
            { mealType: 'lunch', items: [
                { name: 'Brown Rice', grams: 150 },
                { name: 'Dal (toor)', grams: 150 },
                { name: 'Chicken Breast', grams: 150 },
                { name: 'Mixed Vegetables', grams: 150 },
                { name: 'Salad (cucumber+tomato)', grams: 100 }
            ]},
            { mealType: 'pre_workout', items: [
                { name: 'Banana', grams: 100 },
                { name: 'Black Coffee', grams: 200 }
            ]},
            { mealType: 'post_workout', items: [
                { name: 'Whey Protein', grams: 25 },
                { name: 'Banana', grams: 100 }
            ]},
            { mealType: 'dinner', items: [
                { name: 'Chapati', grams: 80 },
                { name: 'Paneer Bhurji', grams: 100 },
                { name: 'Dal (moong)', grams: 100 }
            ]}
        ]
    }
};

// ─── Compute template calories (from foodDB, not hardcoded) ───
function computeTemplateCalories(template) {
    let total = 0;
    template.meals.forEach(m => {
        m.items.forEach(item => {
            const food = findFood(item.name);
            if (food) total += (food.cal * item.grams) / 100;
        });
    });
    return Math.round(total);
}

// ─── Build plan for a user target ───
/**
 * @param {string} goal - weight_loss | muscle_gain | maintenance
 * @param {number} userTarget - user's daily calorie target (from dietCalculator)
 * @returns {Object} plan with meals + items + computed macros
 */
function buildFallbackPlan(goal, userTarget) {
    const template = FALLBACK_PLANS[goal] || FALLBACK_PLANS.maintenance;
    const templateCal = computeTemplateCalories(template);

    // Scale factor to hit userTarget
    const scale = (userTarget && templateCal > 0)
        ? userTarget / templateCal
        : 1;

    // Build scaled meals
    const meals = template.meals.map(m => {
        const items = m.items.map(item => {
            const food = findFood(item.name);
            if (!food) return null;

            let grams = round5(item.grams * scale);
            grams = Math.max(10, Math.min(grams, 500));   // safe clamp

            const macros = computeItemMacros(food, grams);
            return {
                name: food.name,
                emoji: food.emoji,
                grams,
                calories: macros.calories,
                protein: macros.protein,
                carbs: macros.carbs,
                fats: macros.fats,
                sugar: macros.sugar
            };
        }).filter(Boolean);

        if (items.length === 0) return null;

        const totalCalories = items.reduce((s, i) => s + i.calories, 0);
        const macros = {
            protein: round1(items.reduce((s, i) => s + i.protein, 0)),
            carbs:   round1(items.reduce((s, i) => s + i.carbs, 0)),
            fats:    round1(items.reduce((s, i) => s + i.fats, 0)),
            sugar:   round1(items.reduce((s, i) => s + i.sugar, 0))
        };

        const targetCalories = userTarget
            ? Math.round(userTarget * MEAL_PERCENTAGES[m.mealType])
            : totalCalories;

        return {
            mealType: m.mealType,
            targetCalories,
            totalCalories,
            macros,
            items
        };
    }).filter(Boolean);

    // Daily totals
    const actualCalories = meals.reduce((s, m) => s + m.totalCalories, 0);
    const dailyMacros = {
        protein: round1(meals.reduce((s, m) => s + m.macros.protein, 0)),
        carbs:   round1(meals.reduce((s, m) => s + m.macros.carbs, 0)),
        fats:    round1(meals.reduce((s, m) => s + m.macros.fats, 0))
    };

    const accuracy = userTarget
        ? Math.abs(actualCalories - userTarget) / userTarget
        : 0;

    return {
        source: 'fallback',
        template: goal,
        templateName: template.name,
        dailyTarget: userTarget,
        actualCalories,
        scaleFactor: Math.round(scale * 100) / 100,
        approximate: accuracy > 0.05,     // true if >5% off target
        macros: dailyMacros,
        meals
    };
}

// ─── Inspection helpers ───
function getFallbackGoals() {
    return Object.keys(FALLBACK_PLANS);
}

function getFallbackTemplate(goal) {
    return FALLBACK_PLANS[goal] || null;
}

module.exports = {
    FALLBACK_PLANS,
    buildFallbackPlan,
    getFallbackGoals,
    getFallbackTemplate,
    computeTemplateCalories
};