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
         VALUES ('Drafts Tester', $1, 'x', 'organizer') RETURNING id`,
        [`drafts-${randomUUID()}@itera.test`]
    );
    t.after(() => pool.query('DELETE FROM users WHERE id = $1', [user.id]));
    const token = jwt.sign({ userId: user.id, role: 'organizer' }, process.env.JWT_SECRET);
    return { id: user.id, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } };
}

test('a new draft starts as "needs info" with every required field missing', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);

    const res = await fetch(`${base}/drafts`, {
        method: 'POST',
        headers: org.headers,
        body: JSON.stringify({ prompt: 'A quiet trip to Ifrane for 6 people' })
    });
    assert.equal(res.status, 201);
    const { draft } = await res.json();

    assert.equal(draft.status, 'needs_info');
    assert.deepEqual(draft.missing_fields, ['destination', 'dates', 'price', 'group size', 'accessibility']);
    assert.equal(draft.destination, null);
    assert.ok(draft.updated_at);
});

test('?status= filters the drafts and counts cover every tab', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);
    await pool.query(
        `INSERT INTO trip_drafts (organizer_id, prompt, title, status, missing_fields)
         VALUES ($1, 'p1', 'Ready one', 'ready', '{}'),
                ($1, 'p2', 'Needs one', 'needs_info', '{dates}'),
                ($1, 'p3', 'Needs two', 'needs_info', '{price}')`,
        [org.id]
    );

    const all = await (await fetch(`${base}/drafts`, { headers: org.headers })).json();
    assert.equal(all.drafts.length, 3);
    assert.deepEqual(all.counts, { all: 3, needs_info: 2, ready: 1 });

    const ready = await (await fetch(`${base}/drafts?status=ready`, { headers: org.headers })).json();
    assert.deepEqual(ready.drafts.map((d) => d.title), ['Ready one']);
    assert.deepEqual(ready.counts, { all: 3, needs_info: 2, ready: 1 });

    const needs = await (await fetch(`${base}/drafts?status=needs_info`, { headers: org.headers })).json();
    assert.equal(needs.drafts.length, 2);
    assert.ok(needs.drafts.every((d) => d.status === 'needs_info'));
});

test('an unknown status gets 400', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);
    const res = await fetch(`${base}/drafts?status=published`, { headers: org.headers });
    assert.equal(res.status, 400);
});

test('an organizer only sees their own drafts', async (t) => {
    const base = await startServer(t);
    const me = await makeOrganizer(t);
    const other = await makeOrganizer(t);
    await pool.query(`INSERT INTO trip_drafts (organizer_id, prompt, title) VALUES ($1, 'x', 'Not mine')`, [other.id]);

    const body = await (await fetch(`${base}/drafts`, { headers: me.headers })).json();
    assert.deepEqual(body.drafts, []);
    assert.deepEqual(body.counts, { all: 0, needs_info: 0, ready: 0 });
});