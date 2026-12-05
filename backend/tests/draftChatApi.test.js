// Draft chat end to end against the test database, with the AI in mock mode (no API calls).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import organizerRoutes from '../routes/organizerRoutes.js';
import { resetAiCalls } from '../controllers/draftChatController.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.LLM_PROVIDER = 'mock';

let server;
let base;
let organizer;
let other;

const tag = Date.now();
const tokenFor = (userId) => jwt.sign({ userId, role: 'organizer' }, process.env.JWT_SECRET);

async function makeOrganizer(label) {
    const user = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, 'hashed-pw', 'organizer') RETURNING id`,
        [`Draft Chat ${label}`, `draftchat-${label}-${tag}@example.com`]
    );
    await pool.query(
        `INSERT INTO organizer_profiles (user_id, agency_name, contact_name, city, phone)
         VALUES ($1, $2, 'Test', 'Fès', '+212600000000')`,
        [user.rows[0].id, `Agency ${label}`]
    );
    return user.rows[0].id;
}

function call(userId, path, { method = 'GET', body } = {}) {
    return fetch(`${base}${path}`, {
        method,
        headers: { Authorization: `Bearer ${tokenFor(userId)}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body)
    }).then(async (res) => ({ status: res.status, body: await res.json() }));
}

before(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/organizer', organizerRoutes);
    server = app.listen(0);
    await once(server, 'listening');
    base = `http://127.0.0.1:${server.address().port}/api/organizer`;
    organizer = await makeOrganizer('a');
    other = await makeOrganizer('b');
    resetAiCalls();
});

after(async () => {
    await pool.query('DELETE FROM trips WHERE organizer_id IN (SELECT id FROM organizer_profiles WHERE user_id = ANY($1))', [[organizer, other]]);
    await pool.query('DELETE FROM users WHERE id = ANY($1)', [[organizer, other]]);
    server.close();
    resetAiCalls();
});

let draftId;

test('a new draft opens straight into the chat with Itera\'s first answer', async () => {
    const res = await call(organizer, '/drafts', {
        method: 'POST',
        body: { prompt: 'desert trip fes to merzouga mid december, 3 days, around 10 ppl, camp is wheelchair ok. Day 1 drive to the camp. Day 2 dunes and stargazing. Day 3 back to Fes' }
    });
    assert.equal(res.status, 201);
    draftId = res.body.draft.id;

    const chat = await call(organizer, `/drafts/${draftId}`);
    assert.equal(chat.status, 200);
    assert.deepEqual(chat.body.messages.map((m) => m.author), ['organizer', 'itera']);
    assert.deepEqual(chat.body.missing.sort(), ['price_mad', 'start_date']);
    assert.equal(chat.body.listing.destination, 'Merzouga');
    assert.equal(chat.body.photo, '/trips/merzouga.jpg');
});

test('another organizer gets 404 for this draft', async () => {
    const res = await call(other, `/drafts/${draftId}`);
    assert.equal(res.status, 404);
});

test('publish is refused while fields are missing', async () => {
    const res = await call(organizer, `/drafts/${draftId}/publish`, { method: 'POST' });
    assert.equal(res.status, 422);
    assert.ok(res.body.missing.includes('price_mad'));
});

test('answering in the chat fills the listing', async () => {
    const res = await call(organizer, `/drafts/${draftId}/messages`, { method: 'POST', body: { text: '3000 MAD per person' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.message.author, 'organizer');
    assert.equal(res.body.reply.author, 'itera');
    assert.equal(res.body.listing.price_mad, 3000);
    assert.deepEqual(res.body.missing, ['start_date']);
});

test('editing a field by hand saves it and makes the draft ready', async () => {
    const date = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const res = await call(organizer, `/drafts/${draftId}`, { method: 'PATCH', body: { start_date: date } });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.missing, []);
    assert.equal(res.body.draft.status, 'ready');
});

test('bad hand edits get 400', async () => {
    const res = await call(organizer, `/drafts/${draftId}`, { method: 'PATCH', body: { group_size: 0 } });
    assert.equal(res.status, 400);
});

test('search finds the chat by a word from it, only for its owner', async () => {
    const mine = await call(organizer, '/search?q=wheelchair');
    assert.equal(mine.status, 200);
    const hit = mine.body.results.find((r) => r.draftId === draftId);
    assert.ok(hit);
    assert.match(hit.snippet, /wheelchair/i);

    const theirs = await call(other, '/search?q=wheelchair');
    assert.equal(theirs.body.results.some((r) => r.draftId === draftId), false);

    const short = await call(organizer, '/search?q=w');
    assert.equal(short.status, 400);
});

test('publishing creates a published trip with its accessibility, then locks the draft', async () => {
    const res = await call(organizer, `/drafts/${draftId}/publish`, { method: 'POST' });
    assert.equal(res.status, 201);
    assert.equal(res.body.draft.status, 'published');

    const trip = await pool.query(
        `SELECT t.status, t.total_spots, t.spots_left, t.price_mad, t.end_date - t.start_date AS nights,
                a.wheelchair_mobility_accessible AS wheelchair, a.visual_assistance AS visual
         FROM trips t JOIN trip_accessibility a ON a.trip_id = t.id WHERE t.id = $1`,
        [res.body.tripId]
    );
    const row = trip.rows[0];
    assert.equal(row.status, 'published');
    assert.equal(row.total_spots, 10);
    assert.equal(row.spots_left, 10);
    assert.equal(Number(row.price_mad), 3000);
    assert.equal(row.nights, 2); // 3 days
    assert.equal(row.wheelchair, true);
    const days = await pool.query('SELECT day_number FROM trip_itinerary WHERE trip_id = $1 ORDER BY day_number', [res.body.tripId]);
    assert.deepEqual(days.rows.map((d) => d.day_number), [1, 2, 3]);
    assert.equal(row.visual, null); // never confirmed, so unknown

    const again = await call(organizer, `/drafts/${draftId}`, { method: 'PATCH', body: { price_mad: 1 } });
    assert.equal(again.status, 409);
    const chat = await call(organizer, `/drafts/${draftId}/messages`, { method: 'POST', body: { text: 'hello' } });
    assert.equal(chat.status, 409);
});
