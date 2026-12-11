// Traveler matching with AI, the same design as the PoC (itera-poc-agent/traveler/recommend.js):
//   1. code filters (SQL in routes/matchesRoutes.js): only trips that support every need, budget, dates...
//   2. the AI ranks ONLY those trips and writes one reason per trip
//   3. code checks the answer: only allowed trip IDs, no duplicates, max 3
// If the AI fails, is too slow, is rate limited or the provider is mock, the code ranking is used,
// so Home always works.

import { callLLM } from './llm.js';

const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });

export const RANK_SCHEMA = obj({
    ranked: {
        type: 'array',
        items: obj({
            trip_id: { type: 'integer' },
            reason: { type: 'string', description: 'One sentence to the traveler (max 25 words) on why this trip fits them' }
        })
    }
});

export function buildRankPrompt() {
    return `You rank trips for one traveler on Itera, a platform for accessible group travel in Morocco.

Every trip you receive ALREADY supports all of the traveler's accessibility needs, budget and dates.
Your job is only to put them in the best order for this traveler and say why.

RULES
- Use only trip_id values from the list you receive. Return at most 3, best first, no duplicates.
- Rank by how well the trip fits the traveler's interests (activities) and their own notes (additional_info).
- reason: one short sentence to the traveler ("you"), max 25 words, that shows how the trip meets
  BOTH their accessibility needs (name them, for example "wheelchair access") AND their interests.
  Every trip supports all their needs, so you may say so. Use only facts from the trip data
  and the traveler's own words. Never invent services, accessibility features, prices or dates.
- Do not promise accessibility beyond the needs listed as supported. Do not mention needs the traveler doesn't have.`;
}

const MAX_TRIPS_FOR_AI = 25;
const MAX_REASON = 220;

// The AI's answer kept only where it is safe: allowed IDs, no duplicates, max 3, a usable reason.
// Missing places are filled from the code ranking so Home still shows 3 trips when it can.
export function checkRanking(answer, trips) {
    const byId = new Map(trips.map((t) => [Number(t.id), t]));
    const picked = [];
    for (const item of Array.isArray(answer?.ranked) ? answer.ranked : []) {
        const id = Number(item?.trip_id);
        if (!byId.has(id) || picked.some((p) => p.trip.id === byId.get(id).id)) continue;
        const reason = typeof item.reason === 'string' ? item.reason.trim() : '';
        picked.push({ trip: byId.get(id), reason: reason && reason.length <= MAX_REASON ? reason : null });
        if (picked.length === 3) break;
    }
    for (const trip of trips) {
        if (picked.length === 3) break;
        if (!picked.some((p) => p.trip.id === trip.id)) picked.push({ trip, reason: null });
    }
    return picked;
}

// ---------- cache: Home asks again on every filter change ----------

const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map();

export const clearMatchCache = () => cache.clear();

function cacheGet(key, now) {
    const hit = cache.get(key);
    if (!hit) return null;
    if (now - hit.at > CACHE_MS) {
        cache.delete(key);
        return null;
    }
    return hit.value;
}

function cacheSet(key, value, now) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value); // drop the oldest
    cache.set(key, { at: now, value });
}

function withTimeout(promise, ms) {
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(Error('timeout')), ms); });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * @param traveler { needs: [labels], additional_info, budget_mad, start_date, end_date, destination, activities: [names] }
 * @param trips    allowed trips in code order: { id, title, description, departure_city, destination, start_date, end_date, price_mad, activities }
 * @param options  userId (for the cache), provider, llm (fake AI in tests), timeoutMs, allowCall (rate limit check)
 * @returns { rankedBy: 'ai' | 'rules', picks: [{ trip, reason }] }
 */
export async function rankTrips(traveler, trips, { userId = 0, provider, llm, timeoutMs = 8000, allowCall = () => true, now = Date.now() } = {}) {
    const rules = () => ({ rankedBy: 'rules', picks: trips.slice(0, 3).map((trip) => ({ trip, reason: null })) });

    // LLM_PROVIDER_MATCHING picks the AI for traveler matching; without it, LLM_PROVIDER is used
    const chosen = provider ?? process.env.LLM_PROVIDER_MATCHING ?? process.env.LLM_PROVIDER ?? 'mock';
    if (trips.length === 0) return { rankedBy: 'rules', picks: [] };
    if (chosen === 'mock' && !llm) return rules();

    const shortlist = trips.slice(0, MAX_TRIPS_FOR_AI);
    const key = JSON.stringify([userId, traveler, shortlist.map((t) => t.id)]);
    const cached = cacheGet(key, now);
    if (cached) return cached;

    if (!allowCall()) return rules();

    try {
        const { data } = await withTimeout(
            (llm ?? callLLM)({
                system: buildRankPrompt(),
                prompt: [{
                    role: 'user',
                    text: JSON.stringify({
                        traveler,
                        trips: shortlist.map((t) => ({
                            trip_id: Number(t.id),
                            title: t.title,
                            description: String(t.description ?? '').slice(0, 500),
                            from: t.departure_city,
                            to: t.destination,
                            start_date: t.start_date,
                            end_date: t.end_date,
                            price_mad: Number(t.price_mad),
                            activities: t.activities ?? []
                        }))
                    })
                }],
                schema: RANK_SCHEMA,
                provider: chosen,
                timeoutMs
            }),
            timeoutMs + 1000
        );
        const result = { rankedBy: 'ai', picks: checkRanking(data, shortlist) };
        cacheSet(key, result, now);
        return result;
    } catch (err) {
        console.error('AI ranking failed, using the code ranking:', err.message);
        return rules();
    }
}
