// utils/foodDB.js
// Curated food database — used by AI diet plan generator (Gemini prompt + validator)
// All values are per 100g

const FOOD_DB = {
    breakfast: [
        { name: 'Oatmeal',              emoji: '🥣', cal: 68,  protein: 2.5,  carbs: 12,   fats: 1.2,  sugar: 0.3 },
        { name: 'Whole Egg (boiled)',   emoji: '🥚', cal: 155, protein: 13,   carbs: 1.1,  fats: 11,   sugar: 0.2 },
        { name: 'Egg White (boiled)',   emoji: '🥚', cal: 52,  protein: 11,   carbs: 0.7,  fats: 0.2,  sugar: 0.1 },
        { name: 'Brown Bread',          emoji: '🍞', cal: 75,  protein: 3.5,  carbs: 14,   fats: 1,    sugar: 1.5 },
        { name: 'Banana',               emoji: '🍌', cal: 89,  protein: 1.1,  carbs: 23,   fats: 0.3,  sugar: 12 },
        { name: 'Greek Yogurt',         emoji: '🥛', cal: 59,  protein: 10,   carbs: 3.6,  fats: 0.7,  sugar: 3.2 },
        { name: 'Paneer',               emoji: '🧀', cal: 265, protein: 18,   carbs: 1.2,  fats: 21,   sugar: 0.5 },
        { name: 'Poha',                 emoji: '🍚', cal: 130, protein: 2.5,  carbs: 25,   fats: 3,    sugar: 1 },
        { name: 'Idli',                 emoji: '🍥', cal: 70,  protein: 2,    carbs: 14,   fats: 0.5,  sugar: 0.3 },
        { name: 'Upma',                 emoji: '🍚', cal: 150, protein: 4,    carbs: 26,   fats: 4,    sugar: 1.5 },
        { name: 'Sprouts (moong)',      emoji: '🌱', cal: 30,  protein: 3,    carbs: 5.6,  fats: 0.4,  sugar: 1 },
        { name: 'Almonds',              emoji: '🥜', cal: 579, protein: 21,   carbs: 22,   fats: 50,   sugar: 4 },
        { name: 'Dosa (plain)',         emoji: '🥞', cal: 168, protein: 4,    carbs: 30,   fats: 3,    sugar: 0.5 },
        { name: 'Kale Chane (boiled)',  emoji: '🫘', cal: 164, protein: 8.9,  carbs: 27,   fats: 2.6,  sugar: 2.5 }
    ],

    lunch: [
        { name: 'Brown Rice',               emoji: '🍚', cal: 111, protein: 2.6,  carbs: 23,   fats: 0.9,  sugar: 0.3 },
        { name: 'Chapati',                  emoji: '🫓', cal: 297, protein: 10,   carbs: 55,   fats: 4,    sugar: 1 },
        { name: 'Chicken Breast',           emoji: '🍗', cal: 165, protein: 31,   carbs: 0,    fats: 3.6,  sugar: 0 },
        { name: 'Fish (grilled)',           emoji: '🐟', cal: 206, protein: 22,   carbs: 0,    fats: 12,   sugar: 0 },
        { name: 'Dal (toor)',               emoji: '🍛', cal: 106, protein: 7,    carbs: 16,   fats: 2,    sugar: 1 },
        { name: 'Rajma',                    emoji: '🫘', cal: 127, protein: 8,    carbs: 20,   fats: 1.5,  sugar: 1.2 },
        { name: 'Chole',                    emoji: '🫘', cal: 140, protein: 8,    carbs: 22,   fats: 3,    sugar: 2 },
        { name: 'Paneer Curry',             emoji: '🧀', cal: 220, protein: 14,   carbs: 5,    fats: 16,   sugar: 2 },
        { name: 'Mixed Vegetables',         emoji: '🥗', cal: 45,  protein: 2,    carbs: 8,    fats: 0.5,  sugar: 3 },
        { name: 'Palak Paneer',             emoji: '🥬', cal: 180, protein: 12,   carbs: 5,    fats: 13,   sugar: 1 },
        { name: 'Khichdi',                  emoji: '🍲', cal: 120, protein: 4,    carbs: 20,   fats: 3,    sugar: 0.5 },
        { name: 'Salad (cucumber+tomato)',  emoji: '🥗', cal: 25,  protein: 1,    carbs: 4,    fats: 0.2,  sugar: 2 }
    ],

    pre_workout: [
        { name: 'Banana',         emoji: '🍌', cal: 89,  protein: 1.1,  carbs: 23,  fats: 0.3,  sugar: 12 },
        { name: 'Apple',          emoji: '🍎', cal: 52,  protein: 0.3,  carbs: 14,  fats: 0.2,  sugar: 10 },
        { name: 'Dates',          emoji: '🌴', cal: 282, protein: 2.5,  carbs: 75,  fats: 0.4,  sugar: 63 },
        { name: 'Peanut Butter',  emoji: '🥜', cal: 588, protein: 25,   carbs: 20,  fats: 50,   sugar: 6 },
        { name: 'Sweet Potato',   emoji: '🍠', cal: 86,  protein: 1.6,  carbs: 20,  fats: 0.1,  sugar: 4 },
        { name: 'Black Coffee',   emoji: '☕', cal: 2,   protein: 0.1,  carbs: 0,   fats: 0,    sugar: 0 },
        { name: 'Rice Cakes',     emoji: '🍘', cal: 35,  protein: 0.7,  carbs: 7,   fats: 0.3,  sugar: 0.2 },
        { name: 'Honey',          emoji: '🍯', cal: 304, protein: 0.3,  carbs: 82,  fats: 0,    sugar: 82 }
    ],

    post_workout: [
        { name: 'Whey Protein',        emoji: '🥛', cal: 380, protein: 78,   carbs: 6,    fats: 4,    sugar: 2 },
        { name: 'Chicken Breast',      emoji: '🍗', cal: 165, protein: 31,   carbs: 0,    fats: 3.6,  sugar: 0 },
        { name: 'Egg White (boiled)',  emoji: '🥚', cal: 52,  protein: 11,   carbs: 0.7,  fats: 0.2,  sugar: 0.1 },
        { name: 'Paneer',              emoji: '🧀', cal: 265, protein: 18,   carbs: 1.2,  fats: 21,   sugar: 0.5 },
        { name: 'Greek Yogurt',        emoji: '🥛', cal: 59,  protein: 10,   carbs: 3.6,  fats: 0.7,  sugar: 3.2 },
        { name: 'Milk (full cream)',   emoji: '🥛', cal: 61,  protein: 3.2,  carbs: 4.8,  fats: 3.3,  sugar: 5 },
        { name: 'Soya Chunks',         emoji: '🫘', cal: 345, protein: 52,   carbs: 33,   fats: 0.5,  sugar: 2 },
        { name: 'Tuna',                emoji: '🐟', cal: 130, protein: 28,   carbs: 0,    fats: 1.5,  sugar: 0 },
        { name: 'Boiled Chickpeas',    emoji: '🫘', cal: 139, protein: 7,    carbs: 22,   fats: 3,    sugar: 5 },
        { name: 'Banana Shake',        emoji: '🥤', cal: 100, protein: 2.3,  carbs: 20,   fats: 1.5,  sugar: 10 }
    ],

    dinner: [
        { name: 'Grilled Chicken',   emoji: '🍗', cal: 165, protein: 31,   carbs: 0,   fats: 3.6,  sugar: 0 },
        { name: 'Fish (grilled)',    emoji: '🐟', cal: 206, protein: 22,   carbs: 0,   fats: 12,   sugar: 0 },
        { name: 'Paneer Bhurji',     emoji: '🧀', cal: 230, protein: 16,   carbs: 3,   fats: 18,   sugar: 1 },
        { name: 'Dal (moong)',       emoji: '🍛', cal: 100, protein: 7,    carbs: 15,  fats: 1.5,  sugar: 0.8 },
        { name: 'Palak (spinach)',   emoji: '🥬', cal: 40,  protein: 3,    carbs: 4,   fats: 0.5,  sugar: 1 },
        { name: 'Tofu',              emoji: '🧈', cal: 76,  protein: 8,    carbs: 1.9, fats: 4.8,  sugar: 0.5 },
        { name: 'Curd (plain)',      emoji: '🥛', cal: 61,  protein: 3.5,  carbs: 4.7, fats: 3.3,  sugar: 4 },
        { name: 'Millet Roti',       emoji: '🫓', cal: 250, protein: 8,    carbs: 48,  fats: 3,    sugar: 1 },
        { name: 'Mixed Veg Curry',   emoji: '🥗', cal: 70,  protein: 2.5,  carbs: 10,  fats: 3,    sugar: 2 },
        { name: 'Oats Khichdi',      emoji: '🥣', cal: 110, protein: 5,    carbs: 18,  fats: 3,    sugar: 0.8 }
    ]
};

// ─── Flat lookup map (deduped by name, case-insensitive) ───
// Used by validator to match LLM-returned food names
const FOOD_MAP = {};
Object.values(FOOD_DB).forEach(items => {
    items.forEach(item => {
        const key = item.name.toLowerCase();
        if (!FOOD_MAP[key]) FOOD_MAP[key] = item;
    });
});

// ─── Special serving rules ───
// For the LLM prompt and validator
const SERVING_RULES = {
    'banana shake': {
        minGrams: 200,
        maxGrams: 250,
        note: 'Banana Shake must be 200-250g (gives 200-250 kcal). Use lower end for smaller targets.'
    }
};

// ─── Helpers ───

/**
 * Find food by name (case-insensitive, trims whitespace, handles parenthetical variations)
 */
function findFood(name) {
    if (!name || typeof name !== 'string') return null;
    const normalized = name.toLowerCase().trim();

    // Direct match
    if (FOOD_MAP[normalized]) return FOOD_MAP[normalized];

    // Try without parentheses e.g. "whole egg (boiled)" → "whole egg"
    const withoutParens = normalized.replace(/\s*\([^)]*\)/g, '').trim();
    if (FOOD_MAP[withoutParens]) return FOOD_MAP[withoutParens];

    // Try matching just the base name (first word(s) before parenthesis)
    for (const key of Object.keys(FOOD_MAP)) {
        const keyBase = key.replace(/\s*\([^)]*\)/g, '').trim();
        if (keyBase === withoutParens) return FOOD_MAP[key];
    }

    return null;
}

/**
 * Get food list for a specific meal type (for LLM prompt)
 */
function getFoodsForMeal(mealType) {
    return FOOD_DB[mealType] || [];
}

/**
 * Get all unique food names (for prompt listing)
 */
function getAllFoodNames() {
    return Object.keys(FOOD_MAP);
}

/**
 * Compute per-item macros given grams
 * Returns { calories, protein, carbs, fats, sugar } rounded to 1 decimal
 */
function computeItemMacros(food, grams) {
    const factor = grams / 100;
    const round1 = (n) => Math.round(n * 10) / 10;
    return {
        calories: Math.round(food.cal * factor),
        protein:  round1(food.protein * factor),
        carbs:    round1(food.carbs * factor),
        fats:     round1(food.fats * factor),
        sugar:    round1(food.sugar * factor)
    };
}

module.exports = {
    FOOD_DB,
    FOOD_MAP,
    SERVING_RULES,
    findFood,
    getFoodsForMeal,
    getAllFoodNames,
    computeItemMacros
};