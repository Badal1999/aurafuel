// utils/planValidator.js
// Validates LLM raw meals against foodDB + targets
// Computes actual calories/macros from foodDB, checks tolerances, gives retry hint

const { findFood, computeItemMacros, SERVING_RULES } = require('./foodDB');

const round1 = (n) => Math.round(n * 10) / 10;

// ─── Tolerances ───
const TOL = {
    mealCalories:  0.12,    // ±12% per meal
    dailyCalories: 0.05,    // ±5% daily total
    macroDaily:    0.25     // ±25% daily macros (soft)
};

// ─── Limits ───
const GRAMS_MIN = 10;
const GRAMS_MAX = 400;

// ─── Fat-source suggestion (for retry hint) ───
const FAT_FOODS = ['Almonds', 'Paneer', 'Whole Egg (boiled)', 'Peanut Butter', 'Milk (full cream)', 'Paneer Bhurji'];

/**
 * @param {Array} rawMeals - [{ mealType, items: [{ name, grams }] }] from llmClient
 * @param {Object} targets - from dietCalculator.computePlanTargets()
 * @returns {Object} { ok, issues, warnings, hint, plan }
 */
function validatePlan(rawMeals, targets) {
    const issues = [];
    const warnings = [];
    const meals = [];

    // ─── 1. Item-level + per-meal checks ───
    for (const rm of rawMeals) {
        const mealType = rm.mealType;
        const items = [];

        for (const it of rm.items) {
            const food = findFood(it.name);
            if (!food) {
                issues.push(`"${it.name}" in ${mealType} is NOT in allowed food list — use exact names from the list`);
                continue;
            }

            let grams = Math.round(Number(it.grams));
            if (!grams || grams < GRAMS_MIN) {
                issues.push(`${food.name} (${mealType}): ${it.grams}g too low — min ${GRAMS_MIN}g`);
                grams = GRAMS_MIN;
            }
            if (grams > GRAMS_MAX) {
                warnings.push(`${food.name} (${mealType}): ${grams}g clamped to ${GRAMS_MAX}g`);
                grams = GRAMS_MAX;
            }

            // Special serving rule (Banana Shake 200-250g)
            const rule = SERVING_RULES[food.name.toLowerCase()];
            if (rule) {
                if (grams < rule.minGrams) {
                    issues.push(`${food.name} (${mealType}): must be ${rule.minGrams}-${rule.maxGrams}g — got ${grams}g`);
                    grams = rule.minGrams;
                } else if (grams > rule.maxGrams) {
                    issues.push(`${food.name} (${mealType}): must be ${rule.minGrams}-${rule.maxGrams}g — got ${grams}g`);
                    grams = rule.maxGrams;
                }
            }

            const macros = computeItemMacros(food, grams);
            items.push({
                name: food.name,
                emoji: food.emoji,
                grams,
                calories: macros.calories,
                protein: macros.protein,
                carbs: macros.carbs,
                fats: macros.fats,
                sugar: macros.sugar
            });
        }

        const totalCalories = items.reduce((s, i) => s + i.calories, 0);
        const macros = {
            protein: round1(items.reduce((s, i) => s + i.protein, 0)),
            carbs:   round1(items.reduce((s, i) => s + i.carbs, 0)),
            fats:    round1(items.reduce((s, i) => s + i.fats, 0))
        };

        const targetCal = targets.meals[mealType]?.targetCalories || 0;
        const diff = targetCal > 0 ? (totalCalories - targetCal) / targetCal : 0;

        if (targetCal > 0 && Math.abs(diff) > TOL.mealCalories) {
            const delta = totalCalories < targetCal
                ? `need +${Math.round(targetCal - totalCalories)} kcal (add more food or bigger grams)`
                : `too high by ${Math.round(totalCalories - targetCal)} kcal (reduce portions)`;
            issues.push(`${mealType}: ${totalCalories} kcal vs target ${targetCal} (${delta})`);
        }

        meals.push({
            mealType,
            targetCalories: targetCal,
            totalCalories,
            macros,
            items
        });
    }

    // ─── 2. Daily totals ───
    const actualCalories = meals.reduce((s, m) => s + m.totalCalories, 0);
    const dailyMacros = {
        protein: round1(meals.reduce((s, m) => s + m.macros.protein, 0)),
        carbs:   round1(meals.reduce((s, m) => s + m.macros.carbs, 0)),
        fats:    round1(meals.reduce((s, m) => s + m.macros.fats, 0))
    };

    const dailyDiff = targets.dailyTarget > 0
        ? (actualCalories - targets.dailyTarget) / targets.dailyTarget
        : 0;
    if (targets.dailyTarget > 0 && Math.abs(dailyDiff) > TOL.dailyCalories) {
        const delta = actualCalories < targets.dailyTarget
            ? `need +${Math.round(targets.dailyTarget - actualCalories)} kcal`
            : `too high by ${Math.round(actualCalories - targets.dailyTarget)} kcal`;
        issues.push(`daily total: ${actualCalories} kcal vs target ${targets.dailyTarget} (${delta})`);
    }

    // Macro checks (daily)
    for (const key of ['protein', 'carbs', 'fats']) {
        const target = targets.macros[key];
        const actual = dailyMacros[key];
        if (!target) continue;

        const d = (actual - target) / target;
        if (Math.abs(d) > TOL.macroDaily) {
            let msg = `daily ${key}: ${actual}g vs target ${target}g (${d > 0 ? '+' : ''}${Math.round(d * 100)}%)`;
            if (key === 'fats' && d < -TOL.macroDaily) {
                msg += ` — add fat-rich foods like ${FAT_FOODS.slice(0, 3).join(', ')}`;
            }
            // >40% off = hard fail; 25-40% = warning
            if (Math.abs(d) > 0.4) issues.push(msg);
            else warnings.push(msg);
        }
    }

    // ─── 3. Overall ───
    const ok = issues.length === 0;
    const hint = ok ? '' : issues.slice(0, 6).join('; ');

    return {
        ok,
        issues,
        warnings,
        hint,
        plan: {
            dailyTarget: targets.dailyTarget,
            actualCalories,
            macros: dailyMacros,
            meals
        }
    };
}

module.exports = { validatePlan, TOL };