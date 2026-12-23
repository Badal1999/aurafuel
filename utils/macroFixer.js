// utils/macroFixer.js
// Take the foods chosen by the LLM and solve exact grams with linear algebra
// 3 foods + 3 macro targets = 3x3 system → exact solution

const { findFood, SERVING_RULES } = require('./foodDB');
const round1 = n => Math.round(n * 10) / 10;
const round5 = n => Math.round(n / 5) * 5;

// ─── 3x3 determinant ───
function det3(m) {
    return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
         - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
         + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
}

// ─── Cramer's rule: solve A*X = b ───
function solve3x3(A, b) {
    const d = det3(A);
    if (Math.abs(d) < 1e-6) return null;
    const result = [];
    for (let i = 0; i < 3; i++) {
        const Ai = A.map((row, r) => row.map((v, c) => c === i ? b[r] : v));
        result.push(det3(Ai) / d);
    }
    return result;
}

// Allowed gram range for a food (serving rule, or a default range).
function getBounds(food) {
    const rule = SERVING_RULES[food.name.toLowerCase()];
    if (rule) return { min: rule.minGrams, max: rule.maxGrams };
    return { min: 20, max: 300 };
}

// Total protein/carbs/fats/calories for foods at the given grams.
function computeMacros(foods, grams) {
    let P = 0, C = 0, F = 0, cal = 0;
    for (let i = 0; i < foods.length; i++) {
        const f = grams[i] / 100;
        P += foods[i].protein * f;
        C += foods[i].carbs   * f;
        F += foods[i].fats    * f;
        cal += foods[i].cal   * f;
    }
    return { P, C, F, cal };
}

function getCombinations(arr, k) {
    const result = [];
    function bt(start, cur) {
        if (cur.length === k) { result.push([...cur]); return; }
        for (let i = start; i < arr.length; i++) {
            cur.push(arr[i]);
            bt(i + 1, cur);
            cur.pop();
        }
    }
    bt(0, []);
    return result;
}

// ─── Exact linear solve (3 foods) ───
function tryExact(foods, target) {
    if (foods.length < 3) return null;

    const tP = target.macros.protein;
    const tC = target.macros.carbs;
    const tF = target.macros.fats;
    const tCal = target.targetCalories;

    const combos = foods.length === 3 ? [foods] : getCombinations(foods, 3);
    let best = null;

    for (const combo of combos) {
        const A = [
            [combo[0].protein, combo[1].protein, combo[2].protein],
            [combo[0].carbs,   combo[1].carbs,   combo[2].carbs],
            [combo[0].fats,    combo[1].fats,    combo[2].fats]
        ];
        const b = [tP, tC, tF];

        const X = solve3x3(A, b);
        if (!X) continue;

        const grams = X.map(x => x * 100);
        if (grams.some(g => g < 0)) continue;   // negative = impossible

        const bounds = combo.map(getBounds);
        if (!grams.every((g, i) => g >= bounds[i].min && g <= bounds[i].max)) continue;

        const m = computeMacros(combo, grams);
        const calErr = Math.abs(m.cal - tCal) / tCal;

        if (!best || calErr < best.calErr) {
            best = { foods: combo, grams, calErr };
        }
    }

    return best;
}

// ─── Fallback optimization (2 foods / exact fail) ───
function optimizeGrams(foods, target) {
    const bounds = foods.map(getBounds);
    const tP = target.macros.protein;
    const tC = target.macros.carbs;
    const tF = target.macros.fats;
    const tCal = target.targetCalories;

    let grams = foods.map(f => {
        const g = (tCal / foods.length) / (f.cal / 100);
        return round5(Math.max(20, Math.min(300, g)));
    });
    grams = grams.map((g, i) => Math.min(bounds[i].max, Math.max(bounds[i].min, g)));

    const err = (g) => {
        const m = computeMacros(foods, g);
        return Math.pow((m.P - tP) / tP, 2)
             + Math.pow((m.C - tC) / tC, 2)
             + Math.pow((m.F - tF) / tF, 2)
             + Math.pow((m.cal - tCal) / tCal, 2);
    };

    let bestE = err(grams);

    for (const deltas of [[20,-20,10,-10],[10,-10,5,-5],[5,-5]]) {
        for (let iter = 0; iter < 10; iter++) {
            let imp = false;
            for (let i = 0; i < foods.length; i++) {
                for (const d of deltas) {
                    const cand = [...grams];
                    cand[i] = Math.min(bounds[i].max, Math.max(bounds[i].min, cand[i] + d));
                    if (cand[i] === grams[i]) continue;
                    const e = err(cand);
                    if (e < bestE - 0.0001) { grams = cand; bestE = e; imp = true; }
                }
            }
            if (!imp) break;
        }
    }

    return { foods, grams };
}

function buildItem(food, grams) {
    const f = grams / 100;
    return {
        name: food.name,
        emoji: food.emoji,
        grams,
        calories: Math.round(food.cal * f),
        protein: round1(food.protein * f),
        carbs:   round1(food.carbs   * f),
        fats:    round1(food.fats    * f),
        sugar:   round1(food.sugar   * f)
    };
}

// ─── Main: fix one meal ───
function fixMealMacros(foodNames, mealTarget) {
    const foods = foodNames.map(n => findFood(n)).filter(Boolean);
    const seen = new Set();
    const unique = foods.filter(f => {
        const k = f.name.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });

    if (unique.length === 0) return null;

    // Try exact solve, fallback to optimize
    let result = tryExact(unique, mealTarget);
    if (!result) result = optimizeGrams(unique, mealTarget);

    // Round to 5g
    const grams = result.grams.map(round5);
    const items = result.foods.map((food, i) => buildItem(food, grams[i]));

    const totalCalories = items.reduce((s, i) => s + i.calories, 0);
    const macros = {
        protein: round1(items.reduce((s, i) => s + i.protein, 0)),
        carbs:   round1(items.reduce((s, i) => s + i.carbs,   0)),
        fats:    round1(items.reduce((s, i) => s + i.fats,    0))
    };

    return {
        mealType: mealTarget.mealType,
        targetCalories: mealTarget.targetCalories,
        totalCalories,
        macros,
        items
    };
}

// ─── Fix all 5 meals ───
function fixAllMeals(rawMeals, targets) {
    const mealOrder = ['breakfast', 'lunch', 'pre_workout', 'post_workout', 'dinner'];
    const meals = [];

    for (const mealType of mealOrder) {
        const raw = rawMeals.find(m => m.mealType === mealType);
        const mealTarget = targets.meals[mealType];
        if (!raw || !mealTarget) continue;

        const names = raw.items.map(i => i.name);
        const fixed = fixMealMacros(names, { ...mealTarget, mealType });
        if (fixed) meals.push(fixed);
    }

    const actualCalories = meals.reduce((s, m) => s + m.totalCalories, 0);
    const dailyMacros = {
        protein: round1(meals.reduce((s, m) => s + m.macros.protein, 0)),
        carbs:   round1(meals.reduce((s, m) => s + m.macros.carbs,   0)),
        fats:    round1(meals.reduce((s, m) => s + m.macros.fats,    0))
    };

    return {
        dailyTarget: targets.dailyTarget,
        actualCalories,
        macros: dailyMacros,
        meals
    };
}

module.exports = { fixMealMacros, fixAllMeals };