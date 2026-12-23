// utils/mealTemplates.js
// Pre-curated realistic meal combos
// Each main-meal template (snacks may have fewer foods): 3 foods (protein + carb + fat) → exact linear solve possible
// Every food must exist in foodDB

const MEAL_TEMPLATES = {
    breakfast: [
        ['Oatmeal', 'Banana', 'Almonds'],
        ['Whole Egg (boiled)', 'Brown Bread', 'Peanut Butter'],
        ['Poha', 'Sprouts (moong)', 'Paneer'],
        ['Dosa (plain)', 'Whole Egg (boiled)', 'Almonds'],
        ['Upma', 'Greek Yogurt', 'Peanut Butter'],
        ['Idli', 'Whole Egg (boiled)', 'Paneer'],
        ['Oatmeal', 'Whole Egg (boiled)', 'Banana'],
        ['Kale Chane (boiled)', 'Brown Bread', 'Almonds']
    ],
    lunch: [
        ['Brown Rice', 'Dal (toor)', 'Chicken Breast'],
        ['Chapati', 'Chicken Breast', 'Paneer Curry'],
        ['Brown Rice', 'Rajma', 'Paneer Curry'],
        ['Khichdi', 'Chicken Breast', 'Curd (plain)'],
        ['Chapati', 'Fish (grilled)', 'Palak Paneer'],
        ['Brown Rice', 'Chole', 'Chicken Breast'],
        ['Chapati', 'Dal (toor)', 'Paneer Curry'],
        ['Brown Rice', 'Dal (toor)', 'Fish (grilled)']
    ],
    pre_workout: [
        ['Banana'],
        ['Sweet Potato'],
        ['Apple', 'Almonds'],
        ['Rice Cakes', 'Honey'],
        ['Smoothie (banana)'],
        ['Banana', 'Black Coffee']
    ],
    post_workout: [
        ['Whey Protein', 'Banana', 'Almonds'],
        ['Whey Protein', 'Milk (full cream)', 'Almonds'],
        ['Banana Shake'],
        ['Chicken Breast', 'Banana', 'Almonds'],
        ['Paneer', 'Banana', 'Almonds'],
        ['Greek Yogurt', 'Banana', 'Almonds'],
        ['Egg White (boiled)', 'Banana', 'Almonds']
    ],
    dinner: [
        ['Chapati', 'Paneer Bhurji', 'Palak (spinach)'],
        ['Brown Rice', 'Fish (grilled)', 'Mixed Veg Curry'],
        ['Millet Roti', 'Grilled Chicken', 'Curd (plain)'],
        ['Chapati', 'Dal (moong)', 'Paneer Bhurji'],
        ['Brown Rice', 'Grilled Chicken', 'Palak (spinach)'],
        ['Millet Roti', 'Egg Curry', 'Mixed Veg Curry'],
        ['Chapati', 'Grilled Chicken', 'Palak (spinach)'],
        ['Brown Rice', 'Paneer Bhurji', 'Salad (green)']
    ]
};

module.exports = { MEAL_TEMPLATES };