// utils/dietCalculator.js
// Deterministic diet math — BMR → TDEE → Target → Macros → Meal splits
// No DB, no API. Pure functions only.

// ─── Constants ───

const ACTIVITY_FACTORS = {
    sedentary: 1.2,      // desk job, no exercise
    light:     1.375,    // 1-3 days/week exercise
    moderate:  1.55,     // 3-5 days/week exercise
    active:    1.725     // 6-7 days/week exercise
};

const GOAL_ADJUSTMENTS = {
    weight_loss: -500,   // ~0.5 kg/week loss
    muscle_gain: +400,   // lean bulk
    maintenance: 0
};

// Macro split percentages (of daily calories)
const MACRO_SPLITS = {
    weight_loss:  { protein: 0.30, carbs: 0.40, fats: 0.30 },
    muscle_gain:  { protein: 0.30, carbs: 0.45, fats: 0.25 },
    maintenance:  { protein: 0.25, carbs: 0.50, fats: 0.25 }
};

// Meal-wise % of daily target
const MEAL_PERCENTAGES = {
    breakfast:    0.25,
    lunch:        0.35,
    pre_workout:  0.05,
    post_workout: 0.10,
    dinner:       0.25
};

// Sanity limits (calories/day)
const MIN_CALORIES = { male: 1500, female: 1200 };
const MAX_CALORIES = 4000;

// ─── Valid ranges ───
const VALID_GENDERS  = ['male', 'female'];
const VALID_GOALS    = ['weight_loss', 'muscle_gain', 'maintenance'];
const VALID_ACTIVITY = ['sedentary', 'light', 'moderate', 'active'];

// ─── Core formulas ───

/**
 * BMR — Mifflin-St Jeor equation
 * @param {Object} p - { weight (kg), height (cm), age (yrs), gender }
 * @returns {number} BMR in kcal/day
 */
function calcBMR({ weight, height, age, gender }) {
    const base = 10 * weight + 6.25 * height - 5 * age;
    return gender === 'male'
        ? Math.round(base + 5)
        : Math.round(base - 161);
}

/**
 * TDEE — Total Daily Energy Expenditure
 */
function calcTDEE(bmr, activityLevel) {
    const factor = ACTIVITY_FACTORS[activityLevel] || ACTIVITY_FACTORS.moderate;
    return Math.round(bmr * factor);
}

/**
 * Daily calorie target based on goal (+ sanity clamping)
 */
function calcTarget(tdee, goal, gender) {
    const adj = GOAL_ADJUSTMENTS[goal] ?? 0;
    let target = tdee + adj;

    const min = MIN_CALORIES[gender] || 1200;
    if (target < min) target = min;
    if (target > MAX_CALORIES) target = MAX_CALORIES;

    return Math.round(target);
}

/**
 * Macro grams from daily target + goal-based split
 * Protein/Carbs = 4 kcal/g, Fats = 9 kcal/g
 */
function calcMacros(targetCalories, goal) {
    const split = MACRO_SPLITS[goal] || MACRO_SPLITS.maintenance;
    return {
        protein: Math.round((targetCalories * split.protein) / 4),
        carbs:   Math.round((targetCalories * split.carbs)   / 4),
        fats:    Math.round((targetCalories * split.fats)    / 9),
        percentages: split
    };
}

/**
 * Split daily target + macros across 5 meals
 * Returns per-meal { targetCalories, macros: { protein, carbs, fats } }
 */
function splitMeals(dailyTarget, macros) {
    const meals = {};
    for (const [mealType, pct] of Object.entries(MEAL_PERCENTAGES)) {
        meals[mealType] = {
            targetCalories: Math.round(dailyTarget * pct),
            macros: {
                protein: Math.round(macros.protein * pct),
                carbs:   Math.round(macros.carbs   * pct),
                fats:    Math.round(macros.fats    * pct)
            }
        };
    }
    return meals;
}

// ─── Validation ───

function validateUserInput(data) {
    const errors = [];
    const { age, weight, height, gender, goal, activityLevel } = data || {};

    if (!age || isNaN(age) || age < 10 || age > 100)     errors.push('Age must be 10-100');
    if (!weight || isNaN(weight) || weight < 30 || weight > 250) errors.push('Weight must be 30-250 kg');
    if (!height || isNaN(height) || height < 120 || height > 220) errors.push('Height must be 120-220 cm');
    if (!gender || !VALID_GENDERS.includes(gender))       errors.push('Gender must be male/female');
    if (!goal || !VALID_GOALS.includes(goal))             errors.push('Invalid goal');
    if (activityLevel && !VALID_ACTIVITY.includes(activityLevel)) {
        errors.push('Invalid activity level');
    }

    return { valid: errors.length === 0, errors };
}

// ─── Main: Full Plan Targets ───

/**
 * Main entry — takes user data, returns all targets
 *
 * @param {Object} userData - { age, weight, height, gender, goal, activityLevel? }
 * @returns {Object} {
 *   bmr, tdee, dailyTarget,
 *   macros: { protein, carbs, fats },
 *   macroSplit: { protein: %, carbs: %, fats: % },
 *   meals: { breakfast: { targetCalories, macros }, ... }
 * }
 * @throws {Error} If input invalid
 */
function computePlanTargets(userData) {
    const { valid, errors } = validateUserInput(userData);
    if (!valid) {
        throw new Error('Invalid user data: ' + errors.join('; '));
    }

    const { age, weight, height, gender, goal, activityLevel } = userData;
    const activity = activityLevel || 'moderate';   // default if missing

    const bmr = calcBMR({ weight, height, age, gender });
    const tdee = calcTDEE(bmr, activity);
    const dailyTarget = calcTarget(tdee, goal, gender);
    const macros = calcMacros(dailyTarget, goal);
    const meals = splitMeals(dailyTarget, macros);

    return {
        bmr,
        tdee,
        dailyTarget,
        macros: {
            protein: macros.protein,
            carbs:   macros.carbs,
            fats:    macros.fats
        },
        macroSplit: macros.percentages,
        meals
    };
}

module.exports = {
    // Constants (useful for tests / docs)
    ACTIVITY_FACTORS,
    GOAL_ADJUSTMENTS,
    MACRO_SPLITS,
    MEAL_PERCENTAGES,
    MIN_CALORIES,
    MAX_CALORIES,

    // Functions
    calcBMR,
    calcTDEE,
    calcTarget,
    calcMacros,
    splitMeals,
    validateUserInput,
    computePlanTargets
};