// Eval for the traveler suggestion agent (services/matchAgent.js), run 5 times with the real AI.
//
// Criterion (C4 in "Evals for Agent Stories"): every recommendation comes with an explanation
// that addresses each need and preference the traveler entered, and shows how the trip meets it.
// Case 1 (typical): a wheelchair user, 3 nights in Marrakech, budget up to 3,000 MAD, likes culture.
//
//   cd backend
//   npm run eval:5             (needs LLM_PROVIDER_MATCHING=openai, OPENAI_API_KEY and OPENAI_MODEL)
//   npm run eval:5 -- --fake   (no AI: only checks that the script itself works)

import 'dotenv/config';
import { rankTrips, clearMatchCache } from '../services/matchAgent.js';

const RUNS = 5;
const fake = process.argv.includes('--fake');
const provider = fake ? 'fake' : (process.env.LLM_PROVIDER_MATCHING ?? process.env.LLM_PROVIDER);
if (!fake && (!provider || provider === 'mock')) {
    console.error('Set LLM_PROVIDER_MATCHING=openai, OPENAI_API_KEY and OPENAI_MODEL first. Mock mode has no AI to evaluate.');
    process.exit(1);
}

// What the traveler entered
const traveler = {
    needs: ['Wheelchair & mobility access'],
    additional_info: null,
    budget_mad: 3000,
    start_date: '2027-03-10',
    end_date: '2027-03-13',
    destination: 'Marrakech',
    activities: ['culture']
};

// The trips the code filter lets through for this traveler: all wheelchair accessible,
// in Marrakech, within budget and dates. The AI only ranks them and explains its picks.
const trips = [
    {
        id: 1, title: 'Marrakech Medina and Palaces', departure_city: 'Casablanca', destination: 'Marrakech',
        start_date: '2027-03-10', end_date: '2027-03-13', price_mad: 2800, activities: ['culture'],
        description: 'Guided tour of the medina, Bahia Palace and the Koutoubia. Wheelchair-accessible riad with step-free rooms and an adapted minibus with a ramp.'
    },
    {
        id: 2, title: 'Marrakech Gardens and Museums', departure_city: 'Rabat', destination: 'Marrakech',
        start_date: '2027-03-10', end_date: '2027-03-13', price_mad: 2500, activities: ['culture', 'relaxation'],
        description: 'Majorelle Garden, the Yves Saint Laurent museum and Dar Si Said museum. Step-free hotel and wheelchair-accessible transport.'
    },
    {
        id: 3, title: 'Marrakech Spa Escape', departure_city: 'Casablanca', destination: 'Marrakech',
        start_date: '2027-03-10', end_date: '2027-03-13', price_mad: 2900, activities: ['relaxation'],
        description: 'Three days of hammam and spa at a resort outside the city. Wheelchair-accessible rooms and pool lift.'
    },
    {
        id: 4, title: 'Marrakech Souks and Crafts', departure_city: 'Fes', destination: 'Marrakech',
        start_date: '2027-03-11', end_date: '2027-03-13', price_mad: 2200, activities: ['culture'],
        description: 'Souk visit with local artisans and a traditional cooking class. Accessible riad on a step-free street, adapted van.'
    }
];

// Words that show a reason talks about the need, and about the cultural interest
const NEED_WORDS = /wheelchair|mobility|step-free|ramp|accessible/i;
const CULTURE_WORDS = /cultur|medina|palace|museum|garden|souk|craft|artisan|histor|heritage|tradition|koutoubia|majorelle/i;

const fakeLLM = async () => ({
    data: { ranked: [1, 2, 4].map((id) => ({ trip_id: id, reason: 'You get a wheelchair-accessible riad and a guided medina tour.' })) }
});

console.log('Criterion: every recommendation explains how the trip meets the traveler\'s need and preference');
console.log('Case 1: wheelchair user, 3 nights in Marrakech, budget up to 3,000 MAD, likes culture');
console.log(`Provider: ${provider}\n`);

let passed = 0;
for (let run = 1; run <= RUNS; run++) {
    clearMatchCache();
    const { rankedBy, picks } = await rankTrips(traveler, trips, {
        userId: `eval-${run}`, provider, llm: fake ? fakeLLM : undefined, timeoutMs: 30000
    });

    const problems = [];
    if (rankedBy !== 'ai') problems.push('the AI did not answer');
    for (const { trip, reason } of picks) {
        if (!reason) { problems.push(`no reason for "${trip.title}"`); continue; }
        if (!NEED_WORDS.test(reason)) problems.push(`"${trip.title}" doesn't mention wheelchair access`);
        if (!CULTURE_WORDS.test(reason)) problems.push(`"${trip.title}" doesn't say how it meets the interest in culture`);
    }

    if (problems.length === 0) {
        passed++;
        console.log(`Run ${run}: PASS  (${picks.map((p) => p.trip.title).join(', ')})`);
    } else {
        console.log(`Run ${run}: FAIL  (${problems.join('; ')})`);
    }
    for (const { trip, reason } of picks) console.log(`         ${trip.title}: ${reason ?? '(no reason)'}`);
}

console.log(`\nResult: ${passed} / ${RUNS} passed`);
