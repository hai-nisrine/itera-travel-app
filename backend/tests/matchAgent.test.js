import test from 'node:test';
import assert from 'node:assert/strict';
import { rankTrips, checkRanking, clearMatchCache } from '../services/matchAgent.js';

const trips = [1, 2, 3, 4].map((id) => ({
    id, title: `Trip ${id}`, description: 'x', departure_city: 'Fes', destination: 'Merzouga',
    start_date: '2026-12-20', end_date: '2026-12-22', price_mad: 3000, activities: ['desert']
}));
const traveler = { needs: ['Wheelchair & mobility access'], additional_info: 'I love stargazing', activities: ['stargazing'] };
const fakeAI = (ranked) => async () => ({ data: { ranked } });

test('the AI order and reasons are used for allowed trips', async () => {
    clearMatchCache();
    const r = await rankTrips(traveler, trips, { llm: fakeAI([{ trip_id: 3, reason: 'Stars every night.' }, { trip_id: 1, reason: 'Short drive.' }, { trip_id: 2, reason: 'Desert camp.' }]) });
    assert.equal(r.rankedBy, 'ai');
    assert.deepEqual(r.picks.map((p) => p.trip.id), [3, 1, 2]);
    assert.equal(r.picks[0].reason, 'Stars every night.');
});

test('trips the AI invents or repeats are dropped, and the list is filled from the code order', () => {
    const picks = checkRanking({ ranked: [{ trip_id: 99, reason: 'made up' }, { trip_id: 2, reason: 'ok' }, { trip_id: 2, reason: 'again' }] }, trips);
    assert.deepEqual(picks.map((p) => p.trip.id), [2, 1, 3]);
    assert.equal(picks[1].reason, null); // filled from code, so it gets the code reason later
});

test('if the AI fails, the code ranking is used', async () => {
    clearMatchCache();
    const broken = async () => { throw Error('down'); };
    const r = await rankTrips(traveler, trips, { llm: broken });
    assert.equal(r.rankedBy, 'rules');
    assert.deepEqual(r.picks.map((p) => p.trip.id), [1, 2, 3]);
});

test('mock mode never calls the AI', async () => {
    const r = await rankTrips(traveler, trips, { provider: 'mock' });
    assert.equal(r.rankedBy, 'rules');
});

test('the same traveler and filters are answered from the cache, without a second AI call', async () => {
    clearMatchCache();
    let calls = 0;
    const counting = async () => { calls++; return { data: { ranked: [{ trip_id: 4, reason: 'r' }] } }; };
    await rankTrips(traveler, trips, { userId: 5, llm: counting });
    await rankTrips(traveler, trips, { userId: 5, llm: counting });
    assert.equal(calls, 1);
});

test('when the AI limit is reached, the code ranking is used', async () => {
    clearMatchCache();
    const r = await rankTrips(traveler, trips, { llm: fakeAI([]), allowCall: () => false });
    assert.equal(r.rankedBy, 'rules');
});
