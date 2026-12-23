
// Manual test script: log in, then generate a diet plan via the API.
require('dotenv').config();

const BASE = process.env.BASE_URL || 'http://localhost:5000';
const CREDENTIAL = process.env.TEST_EMAIL || 'your@email.com';   // 👈 enter your email
const PASSWORD   = process.env.TEST_PASS  || 'yourpassword';     // 👈 enter your password

async function main() {
    // 1. Login → JWT token
    console.log('🔐 Logging in...');
    const loginRes = await fetch(`${BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: CREDENTIAL, password: PASSWORD })
    });
    const loginData = await loginRes.json();
    if (!loginData.token) {
        console.log('❌ Login failed:', loginData);
        return;
    }
    console.log('✅ Logged in:', loginData.user?.fullName);

    const token = loginData.token;

    // 2. Call diet generate
    console.log('\n🤖 Generating diet plan...');
    const start = Date.now();
    const res = await fetch(`${BASE}/api/diet/generate`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            age: 25,
            weight: 75,
            height: 165,
            goal: 'weight_loss',
            activityLevel: 'moderate'
        })
    });

    const data = await res.json();
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`⏱️  Response in ${elapsed}s | status ${res.status}`);

    if (!data.success) {
        console.log('❌ Failed:', data);
        return;
    }

    console.log('\n✅ SUCCESS');
    console.log('   Source:', data.source, `(AI: ${data.source === 'ai' ? 'YES' : 'NO — fallback'})`);
    console.log('   Generates left today:', data.generatesLeft);
    console.log('   Daily target:', data.plan.dailyTarget, 'kcal');
    console.log('   Actual:', data.plan.actualCalories, 'kcal');
    console.log('   Macros:', JSON.stringify(data.plan.macros));

    console.log('\n📋 Meals:');
    data.plan.meals.forEach(m => {
        console.log(`\n  ${m.mealType.toUpperCase()} — ${m.totalCalories} kcal (target ${m.targetCalories})`);
        m.items.forEach(i => {
            console.log(`    • ${i.name} — ${i.grams}g (${i.calories} kcal)`);
        });
    });

    console.log('\n💾 Saved to Meal collection — dashboard pe check karo!');
}

main().catch(err => console.error('💥 Error:', err.message));