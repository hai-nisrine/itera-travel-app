import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createListing, validateListing, normalizeListing, mockExtract, formatReply, ACCESSIBILITY_FIELDS
} from '../services/listingAgent.js';
import { validateListingEdit } from '../validators/listingEditValidator.js';
import { makeSnippet, takeAiCall, resetAiCalls } from '../controllers/draftChatController.js';

const TODAY = '2026-12-05';

const complete = () => normalizeListing({
    title: 'Merzouga Desert Escape',
    destination: 'Merzouga',
    departure_city: 'Fès', // stored as Fes
    start_date: '2026-12-15',
    duration_days: 3,
    price_mad: 3000,
    group_size: 10,
    itinerary: [{ day: 1, plan: 'Fes to Merzouga' }, { day: 2, plan: 'Dunes' }, { day: 3, plan: 'Back to Fes' }],
    accessibility: { wheelchair_mobility_accessible: 'yes' }
});

// ---------- validateListing ----------

test('an empty listing is missing every required field and accessibility', () => {
    const { missing } = validateListing(normalizeListing({}), TODAY);
    assert.deepEqual(missing.sort(), ['accessibility', 'departure_city', 'destination', 'duration_days', 'group_size', 'itinerary', 'price_mad', 'start_date']);
});

test('a complete listing has nothing missing and no problems', () => {
    assert.equal(validateListing(complete(), TODAY).isComplete, true);
});

test('city names are stored without accents, the way travelers search for them', () => {
    assert.equal(complete().departure_city, 'Fes');
});

test('every day of the trip needs a plan', () => {
    const shortPlan = { ...complete(), itinerary: [{ day: 1, plan: 'Fes to Merzouga' }] };
    assert.deepEqual(validateListing(shortPlan, TODAY).missing, ['itinerary']);
});

test('a past start date is a problem, not a missing field', () => {
    const { missing, problems } = validateListing({ ...complete(), start_date: '2026-11-01' }, TODAY);
    assert.deepEqual(missing, []);
    assert.equal(problems[0].field, 'start_date');
});

test('values outside the limits are problems, so the listing can\'t be published', () => {
    for (const bad of [{ group_size: 1000 }, { group_size: 0 }, { duration_days: 90 }, { price_mad: 2000000 }, { price_mad: 0.5 }]) {
        const { isComplete, problems } = validateListing({ ...complete(), ...bad }, TODAY);
        assert.equal(isComplete, false, JSON.stringify(bad));
        assert.equal(problems[0].field, Object.keys(bad)[0]);
    }
});

test('a group of 1000 is not kept: the group size goes back to missing and Itera explains the limit', async () => {
    const big = async () => ({ data: { off_topic: false, listing: { ...complete(), group_size: 1000 }, suggestions: [], questions: [] } });
    const result = await createListing([{ role: 'user', content: 'make it 1000 people' }], { llm: big, today: TODAY });
    assert.equal(result.status, 'needs_info');
    assert.equal(result.listing.group_size, null);
    assert.deepEqual(result.missing, ['group_size']);
    assert.match(result.questions[0].question, /from 1 to 200 travelers, so I couldn't use 1,000/);
});

test('the reply is split into short blocks with a numbered list', async () => {
    const result = await createListing(
        [{ role: 'user', content: 'desert trip fes to merzouga, 3 days, 10 people, wheelchair ok. Day 1 camp. Day 2 dunes. Day 3 back to Fes' }],
        { provider: 'mock', today: TODAY }
    );
    const blocks = result.reply.split('\n\n');
    assert.equal(blocks[0], 'I drafted the listing on the right.');
    assert.match(blocks[2], /^1\. .+\n2\. /);
});

test('unknown accessibility counts as missing, and all "no" is a problem', () => {
    const unknown = complete();
    unknown.accessibility.wheelchair_mobility_accessible = 'unknown';
    assert.ok(validateListing(unknown, TODAY).missing.includes('accessibility'));

    const allNo = complete();
    for (const f of ACCESSIBILITY_FIELDS) allNo.accessibility[f] = 'no';
    const { missing, problems } = validateListing(allNo, TODAY);
    assert.equal(missing.length, 0);
    assert.equal(problems[0].field, 'accessibility');
});

// ---------- mock mode ----------

test('mock reads the messy prompt from the sprint plan', () => {
    const found = mockExtract('desert trip fes to merzouga mid december, 3 days, around 10 ppl, camp is wheelchair ok and we have an adapted 4×4', TODAY);
    assert.equal(found.departure_city, 'Fes');
    assert.equal(found.destination, 'Merzouga');
    assert.equal(found.duration_days, 3);
    assert.equal(found.group_size, 10);
    assert.equal(found.start_date, undefined); // "mid december" is not an exact date
    assert.equal(found.accessibility.wheelchair_mobility_accessible, 'yes');
    assert.ok(found.activities.includes('desert'));
});

test('mock reads prices, dates and "not wheelchair accessible"', () => {
    const found = mockExtract('3,500 MAD per person, starting 15/12/2026, not wheelchair accessible', TODAY);
    assert.equal(found.price_mad, 3500);
    assert.equal(found.start_date, '2026-12-15');
    assert.equal(found.accessibility.wheelchair_mobility_accessible, 'no');
});

test('mock reads one itinerary entry per day', () => {
    const found = mockExtract('Day 1: fish market and cooking class. Day 2 riad brunch.', TODAY);
    assert.deepEqual(found.itinerary, [{ day: 1, plan: 'fish market and cooking class' }, { day: 2, plan: 'riad brunch' }]);
});

test('createListing in mock mode asks only about what is missing', async () => {
    const result = await createListing(
        [{ role: 'user', content: 'desert trip fes to merzouga, 3 days, around 10 ppl, wheelchair ok. Day 1 drive to the camp. Day 2 dunes. Day 3 back to Fes' }],
        { provider: 'mock', today: TODAY }
    );
    assert.equal(result.status, 'needs_info');
    assert.deepEqual(result.missing.sort(), ['price_mad', 'start_date']);
    assert.equal(result.questions.length, 2);
    assert.match(result.reply, /^I drafted the listing on the right/);
});

test('createListing keeps earlier values the AI forgets', async () => {
    const forgetful = async () => ({
        data: { off_topic: false, listing: { price_mad: 3000 }, suggestions: [], questions: [] }
    });
    const result = await createListing([{ role: 'user', content: '3000 MAD' }], {
        llm: forgetful, previousDraft: { ...complete(), price_mad: null }, today: TODAY
    });
    assert.equal(result.listing.destination, 'Merzouga');
    assert.equal(result.listing.accessibility.wheelchair_mobility_accessible, 'yes');
    assert.equal(result.status, 'ready');
});

test('createListing never lets the AI mark a need as supported without yes/no/unknown', async () => {
    const odd = async () => ({
        data: { off_topic: false, listing: { accessibility: { visual_assistance: 'maybe' } }, suggestions: [], questions: [] }
    });
    const result = await createListing([{ role: 'user', content: 'hi' }], { llm: odd, today: TODAY });
    assert.equal(result.listing.accessibility.visual_assistance, 'unknown');
});

test('off-topic messages keep the draft as it is', async () => {
    const offTopic = async () => ({ data: { off_topic: true, listing: {}, suggestions: [], questions: [] } });
    const result = await createListing([{ role: 'user', content: 'write me a poem' }], {
        llm: offTopic, previousDraft: complete(), today: TODAY
    });
    assert.equal(result.status, 'off_topic');
    assert.equal(result.listing.destination, 'Merzouga');
});

test('the reply says when nothing is missing', () => {
    const reply = formatReply({ status: 'ready', missing: [], suggestions: [], questions: [] });
    assert.match(reply, /press Publish/);
});

// ---------- hand edits ----------

test('hand edits accept clean values and clear empty ones', () => {
    const { changes } = validateListingEdit({ price_mad: '3500', destination: '  ', accessibility: { sensory_friendly: 'yes' } });
    assert.equal(changes.price_mad, 3500);
    assert.equal(changes.destination, null);
    assert.equal(changes.accessibility.sensory_friendly, 'yes');
});

test('hand edits reject bad dates, numbers, activities and unknown fields', () => {
    assert.ok(validateListingEdit({ start_date: '2026-02-31' }).error);
    assert.ok(validateListingEdit({ group_size: 2.5 }).error);
    assert.ok(validateListingEdit({ group_size: 201 }).error);
    assert.ok(validateListingEdit({ price_mad: 0.5 }).error);
    assert.ok(validateListingEdit({ activities: ['skydiving'] }).error);
    assert.ok(validateListingEdit({ status: 'published' }).error);
});

// ---------- search snippet and AI limit ----------

test('makeSnippet keeps the words around the match', () => {
    const s = makeSnippet('desert trip fes to merzouga mid december, 3 days, around 10 ppl, camp is wheelchair ok and we have an adapted 4×4', 'wheelchair', 10, 20);
    assert.match(s, /^….*wheelchair.*…$/);
});

test('an organizer gets 10 AI calls a minute', () => {
    resetAiCalls();
    const now = 1_000_000;
    for (let i = 0; i < 10; i++) assert.equal(takeAiCall(7, now + i), true);
    assert.equal(takeAiCall(7, now + 20), false);
    assert.equal(takeAiCall(8, now + 20), true); // other organizers aren't affected
    assert.equal(takeAiCall(7, now + 61000), true); // a minute later it works again
    resetAiCalls();
});
