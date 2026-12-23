// utils/llmClient.js
// Groq API wrapper — OpenAI-compatible, fast, reliable
// Returns raw meals (name + grams only) — validator computes macros from foodDB

const { getFoodsForMeal } = require('./foodDB');

// ─── Config ───
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL   = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const GROQ_FALLBACK_MODELS = ['openai/gpt-20b', 'llama-3.1-8b-instant'];
const API_TIMEOUT_MS = 30000;
const MAX_RETRIES = 2;

// ─── Helpers ───
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── Build prompt ───
function buildPrompt(targets, hint = '') {
    const { dailyTarget, macros, meals, goal } = targets;

    const mealTargetLines = Object.entries(meals)
        .map(([type, m]) =>
            `  - ${type}: ${m.targetCalories} kcal | P${m.macros.protein}g C${m.macros.carbs}g F${m.macros.fats}g`
        )
        .join('\n');

    const foodLines = Object.entries({
        breakfast: 'BREAKFAST',
        lunch: 'LUNCH',
        pre_workout: 'PRE_WORKOUT',
        post_workout: 'POST_WORKOUT',
        dinner: 'DINNER'
    }).map(([key, label]) => {
        const names = getFoodsForMeal(key).map(f => f.name).join(', ');
        return `${label}: ${names}`;
    }).join('\n');

    const hintBlock = hint ? `\nPREVIOUS ATTEMPT ISSUE — FIX THIS:\n${hint}\n` : '';

    return `You are a nutritionist creating a personalized Indian diet plan.

USER TARGETS:
- Daily: ${dailyTarget} kcal (Protein ${macros.protein}g, Carbs ${macros.carbs}g, Fats ${macros.fats}g)
- Goal: ${goal}

MEAL TARGETS (each meal must hit ±10% of its calories):
${mealTargetLines}

ALLOWED FOODS (pick ONLY from the matching meal's list, use EXACT names):
${foodLines}
${hintBlock}
FAT REQUIREMENT (CRITICAL — MUST FOLLOW):
- Fat target: ${macros.fats}g/day (distributed as ~25-35% of each meal)
- EVERY meal (except pre_workout) MUST include ONE fat-rich food:
  • Breakfast options: Whole Egg (boiled), Almonds, Paneer, Peanut Butter
  • Lunch options: Fish (grilled), Paneer Curry, Palak Paneer, Paneer
  • Post-workout options: Paneer, Milk (full cream), Whole Egg (boiled), Almonds
  • Dinner options: Fish (grilled), Paneer Bhurji, Paneer, Tofu
- Without fat-rich foods, daily fat will be ~40% too low and plan will FAIL
- DO NOT pick only low-fat foods (chicken breast, egg white, greek yogurt) — fat must be included

RULES:
- Use EXACTLY 3 items per meal (except pre_workout: 1-2 items):
  • 1 PROTEIN-rich food
  • 1 CARB-rich food
  • 1 FAT-rich food (MUST — from fat options above)
- pre_workout (small meal): use 1-2 items only (no fat required)
- Use ONLY the exact food names from the allowed list
- Indian cuisine, no junk food

Return ONLY valid JSON:
{
  "meals": [
    {
      "mealType": "breakfast",
      "items": [
        { "name": "Oatmeal", "grams": 80 },
        { "name": "Banana", "grams": 100 }
      ]
    }
  ]
}`;
}

// ─── Call Groq API (single attempt) ───
async function callGroq(prompt, model = GROQ_MODEL) {
    if (!GROQ_API_KEY) {
        throw new Error('GROQ_API_KEY not set in environment');
    }

    const url = 'https://api.groq.com/openai/v1/chat/completions';

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
    const startTime = Date.now();

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GROQ_API_KEY}`
            },
                       body: JSON.stringify({
                model,
                messages: [
                    { role: 'system', content: 'You are a nutritionist. Return ONLY valid JSON. No explanation, no markdown.' },
                    { role: 'user', content: prompt }
                ],
                // ❌ response_format removed — it returned 400 with the reasoning model
                // ✅ reasoning_effort low → fewer thinking tokens, more room for the JSON
                reasoning_effort: 'low',
                temperature: 0.4,
                max_tokens: 4000
            }),
            signal: controller.signal
        });

        const elapsed = Date.now() - startTime;
        console.log(`[llmClient] Groq ${model} responded in ${elapsed}ms (status ${res.status})`);

        if (!res.ok) {
            const errBody = await res.text().catch(() => '');
            throw new Error(`Groq API ${res.status}: ${errBody.slice(0, 200)}`);
        }

        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (!text) throw new Error('Empty response from Groq');
        return text;
    } catch (err) {
        const elapsed = Date.now() - startTime;
        if (err.name === 'AbortError' || /aborted/i.test(err.message || '')) {
            throw new Error(`Groq timeout after ${elapsed}ms (${model})`);
        }
        throw err;
    } finally {
        clearTimeout(timeout);
    }
}

// ─── Parse JSON (strip fences, extract object) ───
function parsePlanJSON(text) {
    if (!text || typeof text !== 'string') return null;

    let cleaned = text.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');

    try {
        const parsed = JSON.parse(cleaned);
        if (parsed && Array.isArray(parsed.meals)) return parsed;
    } catch (e) {
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (match) {
            try {
                const parsed = JSON.parse(match[0]);
                if (parsed && Array.isArray(parsed.meals)) return parsed;
            } catch (e2) { /* fallthrough */ }
        }
    }
    return null;
}

// ─── Lightweight shape validation ───
function validateShape(parsed) {
    if (!parsed || !Array.isArray(parsed.meals)) return { ok: false, error: 'meals array missing' };
    if (parsed.meals.length !== 5) return { ok: false, error: `expected 5 meals, got ${parsed.meals.length}` };

    const required = ['breakfast', 'lunch', 'pre_workout', 'post_workout', 'dinner'];
    const found = parsed.meals.map(m => m.mealType).filter(Boolean);
    const missing = required.filter(r => !found.includes(r));
    if (missing.length) return { ok: false, error: `missing mealTypes: ${missing.join(', ')}` };

    for (const meal of parsed.meals) {
        if (!Array.isArray(meal.items) || meal.items.length === 0) {
            return { ok: false, error: `meal ${meal.mealType} has no items` };
        }
        for (const item of meal.items) {
            if (!item.name || typeof item.name !== 'string') {
                return { ok: false, error: `invalid item name in ${meal.mealType}` };
            }
            if (!item.grams || isNaN(item.grams) || item.grams <= 0) {
                return { ok: false, error: `invalid grams in ${meal.mealType}: ${item.name}` };
            }
        }
    }
    return { ok: true };
}

// ─── Main: Generate (model rotation + retry) ───
async function generateDietPlan(targets, opts = {}) {
    const hint = opts.hint || '';
    const prompt = buildPrompt(targets, hint);

    let lastError = null;
    let lastStatus = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        const model = attempt === 1
            ? GROQ_MODEL
            : (GROQ_FALLBACK_MODELS[attempt - 2] || GROQ_MODEL);

        try {
            const text = await callGroq(prompt, model);
            const parsed = parsePlanJSON(text);

            if (!parsed) {
                lastError = 'Invalid JSON from Groq';
                lastStatus = 200;
                continue;
            }

            const shape = validateShape(parsed);
            if (!shape.ok) {
                lastError = `Shape invalid: ${shape.error}`;
                lastStatus = 200;
                continue;
            }

            const meals = parsed.meals.map(m => ({
                mealType: m.mealType,
                items: m.items.map(i => ({
                    name: String(i.name).trim(),
                    grams: Math.round(Number(i.grams))
                }))
            }));

            return { success: true, meals, modelUsed: model };
        } catch (err) {
            lastError = err.message || 'Unknown error';

            const match = lastError.match(/Groq API (\d+)/);
            lastStatus = match ? Number(match[1]) : null;

            console.warn(`[llmClient] attempt ${attempt} (${model}) failed:`, lastError);

            if (attempt < MAX_RETRIES) {
                const isRateLimit = lastStatus === 429;
                const delay = isRateLimit ? 5000 : 1000;
                await sleep(delay);
            }
        }
    }

    let errorMsg = lastError || 'Unknown failure';
    if (lastStatus === 429) errorMsg = 'Groq rate limit hit (429) — try again shortly';
    else if (lastStatus === 503) errorMsg = 'Groq overloaded (503)';

    return { success: false, error: errorMsg, status: lastStatus };
}

module.exports = {
    generateDietPlan,
    buildPrompt,
    callGroq,
    parsePlanJSON,
    validateShape
};