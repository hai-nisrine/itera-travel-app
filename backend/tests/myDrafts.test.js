import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import organizerRoutes from '../routes/organizerRoutes.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

after(() => pool.end());

async function startServer(t) {
    const app = express();
    app.use(express.json());
    app.use('/api/organizer', organizerRoutes);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}/api/organizer`;
}

// a throwaway organizer (its drafts are deleted with it)
async function makeOrganizer(t) {
    const { rows: [user] } = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, 'x', 'organizer') RETURNING id`,
        [`Drafts Tester ${randomUUID()}`, `drafts-${randomUUID()}@itera.test`]
    );
    t.after(() => pool.query('DELETE FROM users WHERE id = $1', [user.id]));
    const token = jwt.sign({ userId: user.id, role: 'organizer' }, process.env.JWT_SECRET);
    return { id: user.id, headers: { Authorization: `Bearer ${token}` } };
}

const addDraft = (organizerId, title, status, listing = {}) =>
    pool.query(
        `INSERT INTO trip_drafts (organizer_id, prompt, title, status, listing) VALUES ($1, 'p', $2, $3, $4)`,
        [organizerId, title, status, JSON.stringify(listing)]
    );

test('?status= filters the drafts and counts cover every tab', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);
    await addDraft(org.id, 'Ready one', 'ready');
    await addDraft(org.id, 'Needs one', 'needs_info');
    await addDraft(org.id, 'Needs two', 'needs_info');
    await addDraft(org.id, 'Done one', 'published');

    const all = await (await fetch(`${base}/drafts`, { headers: org.headers })).json();
    assert.equal(all.drafts.length, 4);
    assert.deepEqual(all.counts, { all: 4, needs_info: 2, ready: 1, published: 1 });

    const ready = await (await fetch(`${base}/drafts?status=ready`, { headers: org.headers })).json();
    assert.deepEqual(ready.drafts.map((d) => d.title), ['Ready one']);
    assert.deepEqual(ready.counts, all.counts);

    const needs = await (await fetch(`${base}/drafts?status=needs_info`, { headers: org.headers })).json();
    assert.equal(needs.drafts.length, 2);
    assert.ok(needs.drafts.every((d) => d.status === 'needs_info'));
});

test('each draft says where it goes, how long it is and what is still missing', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);
    await addDraft(org.id, 'Marrakech weekend', 'needs_info', {
        destination: 'Marrakech',
        duration_days: 3,
        accessibility: { deaf_sign_support: 'yes' }
    });

    const { drafts: [draft] } = await (await fetch(`${base}/drafts`, { headers: org.headers })).json();
    assert.equal(draft.destination, 'Marrakech');
    assert.equal(draft.duration_days, 3);
    assert.equal(draft.photo, '/trips/marrakech.jpg');
    assert.deepEqual(draft.missing, ['departure city', 'start date', 'price', 'group size', 'daily plan']);
    assert.equal(draft.listing, undefined, 'the full listing stays on the draft chat page');
});

test('an unknown status gets 400', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);
    const res = await fetch(`${base}/drafts?status=archived`, { headers: org.headers });
    assert.equal(res.status, 400);
});

test('an organizer only sees their own drafts', async (t) => {
    const base = await startServer(t);
    const me = await makeOrganizer(t);
    const other = await makeOrganizer(t);
    await addDraft(other.id, 'Not mine', 'needs_info');

    const body = await (await fetch(`${base}/drafts`, { headers: me.headers })).json();
    assert.deepEqual(body.drafts, []);
    assert.deepEqual(body.counts, { all: 0, needs_info: 0, ready: 0, published: 0 });
});