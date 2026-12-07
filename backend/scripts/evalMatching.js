// Agent eval for AI matching: 10 synthetic travelers x 15 synthetic trips (itera-poc-agent/data),
// run 5 times against the REAL model. Prints the pass count per run and in total.
//
//   cd backend
//   node scripts/evalMatching.js            (uses LLM_PROVIDER_MATCHING, GEMINI_* / OPENAI_* from the environment or backend/.env)
//   node scripts/evalMatching.js --fake     (no API: checks the script itself works)
//
// A case passes when: the AI answered (no fallback), only allowed trips came back, at most 3 and no duplicates,
// every trip has a reason of at most 30 words, and the first trip shares an interest with the traveler
// whenever one of the allowed trips does.

import 'dotenv/config';
import fs from 'node:fs';
import { rankTrips, clearMatchCache } from '../services/matchAgent.js';

const RUNS = Number(process.env.EVAL_RUNS) || 5;
const fake = process.argv.includes('--fake');
const provider = fake ? 'fake' : (process.env.LLM_PROVIDER_MATCHING ?? process.env.LLM_PROVIDER);
if (!fake && (!provider || provider === 'mock')) {
    console.error('Set LLM_PROVIDER_MATCHING=gemini (or openai) and its key + model first. Mock mode has no AI to evaluate.');
    process.exit(1);
}

const data = JSON.parse(fs.readFileSync(new URL('../../itera-poc-agent/data/Itera_PoC_15_Trips_10_Travelers.json', import.meta.url), 'utf8'));

// the 7 needs, with the fixture's older trip field names
const NEEDS = {
    wheelchair_mobility_accessible: ['Wheelchair & mobility access', 'wheelchair_access'],
    visual_assistance: ['Visual assistance', 'visual_assistance'],
    deaf_sign_support: ['Deaf / sign language support', 'deaf_sign_support'],
    sensory_friendly: ['Sensory-friendly', 'sensory_friendly'],
    trained_personal_assistant: ['Trained personal assistant', 'trained_personal_assistant'],
    service_animal_support: ['Service animal support', 'service_animal_support'],
    medical_equipment_storage: ['Medical equipment storage', 'medical_equipment_storage']
};

const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const trips = data.agency_trip_listings.map((t, i) => ({
    id: i + 1,
    key: t.id,
    title: t.title,
    description: `${t.duration_days}-day trip to ${t.destination}.`,
    departure_city: t.departure_city,
    destination: t.destination,
    start_date: t.start_date,
    end_date: addDays(t.start_date, t.duration_days - 1),
    price_mad: t.price_mad,
    activities: t.activities,
    accessibility: t.accessibility
}));

// the same hard rules as the SQL: every need supported, budget, dates
function allowedFor(tr) {
    const a = tr.accessibility_profile;
    const p = tr.preferences;
    return trips.filter((t) =>
        Object.entries(NEEDS).every(([field, [, tripField]]) => !a[field] || t.accessibility?.[tripField] === 'yes') &&
        t.price_mad <= p.budget_max_mad &&
        t.start_date >= p.available_from && t.end_date <= p.available_to);
}

const fakeLLM = async ({ prompt }) => {
    const { trips: list } = JSON.parse(prompt[0].text);
    return { data: { ranked: list.slice(0, 3).map((t) => ({ trip_id: t.trip_id, reason: `You get ${t.activities.join(' and ')}.` })) } };
};

let total = 0;
let passedTotal = 0;
for (let run = 1; run <= RUNS; run++) {
    clearMatchCache();
    let passed = 0;
    let cases = 0;
    for (const tr of data.travelers) {
        const allowed = allowedFor(tr);
        if (!allowed.length) continue; // nothing to rank: not an AI case
        cases++;
        const traveler = {
            needs: Object.entries(NEEDS).filter(([f]) => tr.accessibility_profile[f]).map(([, [label]]) => label),
            additional_info: tr.accessibility_profile.additional_info ?? null,
            budget_mad: tr.preferences.budget_max_mad,
            start_date: tr.preferences.available_from,
            end_date: tr.preferences.available_to,
            destination: null,
            activities: tr.preferences.interests
        };
        const { rankedBy, picks } = await rankTrips(traveler, allowed, { userId: `eval-${run}-${tr.user.id}`, provider, llm: fake ? fakeLLM : undefined, timeoutMs: 20000 });
        const ids = picks.map((p) => p.trip.id);
        const interest = (t) => t.activities.some((a) => tr.preferences.interests.includes(a));
        const checks = {
            ai_answered: rankedBy === 'ai',
            only_allowed: ids.every((id) => allowed.some((t) => t.id === id)),
            max_3_unique: ids.length <= 3 && new Set(ids).size === ids.length,
            reasons: picks.every((p) => p.reason && p.reason.split(/\s+/).length <= 30),
            best_first: !allowed.some(interest) || (picks[0] && interest(picks[0].trip))
        };
        const ok = Object.values(checks).every(Boolean);
        if (ok) passed++;
        else console.log(`  run ${run} FAIL ${tr.user.name}:`, Object.entries(checks).filter(([, v]) => !v).map(([k]) => k).join(', '));
    }
    console.log(`Run ${run}: ${passed}/${cases} passed`);
    total += cases;
    passedTotal += passed;
}
console.log(`\nAI matching eval (${provider}, ${RUNS} runs): ${passedTotal}/${total} cases passed`);
