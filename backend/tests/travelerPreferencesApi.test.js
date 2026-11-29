import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import preferencesRoutes from '../routes/preferencesRoutes.js';

process.env.JWT_SECRET = 'test-secret';

let server;
let url;
let travelerId;

before(async () => {
    const { rows } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'traveler')
        RETURNING id
    `, ['Preferences Test', `prefs-${randomUUID()}@itera.test`, 'test-only']);
    travelerId = rows[0].id;

    const app = express();
    app.use(express.json());
    app.use('/api/users/me/preferences', preferencesRoutes);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = `http://127.0.0.1:${server.address().port}/api/users/me/preferences`;
});

after(async () => {
    try {
        if (server) await new Promise(resolve => server.close(resolve));
        if (travelerId) await pool.query('DELETE FROM users WHERE id = $1', [travelerId]);
    } finally {
        await pool.end();
    }
});

test('reading preferences requires login', async () => {
    const response = await fetch(url);
    assert.equal(response.status, 401);
});

test('a first-time traveler receives empty preferences', async () => {
    const token = jwt.sign(
        { userId: travelerId, role: 'traveler' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }
    );

    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
        budget_mad: null,
        destination: null,
        start_date: null,
        end_date: null,
        activity_ids: []
    });
});

test('a traveler can save and retrieve preferences', async () => {
    const token = jwt.sign(
        { userId: travelerId, role: 'traveler' },
        process.env.JWT_SECRET
    );

    const { rows } = await pool.query(
        'SELECT id FROM activities ORDER BY id LIMIT 2'
    );

    const preferences = {
        budget_mad: 3000,
        destination: 'Essaouira',
        start_date: '2026-12-01',
        end_date: '2026-12-31',
        activity_ids: rows.map(row => row.id)
    };

    const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
    };

    const saved = await fetch(url, {
        method: 'PUT',
        headers,
        body: JSON.stringify(preferences)
    });

    assert.equal(saved.status, 200);

    const retrieved = await fetch(url, { headers });

    assert.equal(retrieved.status, 200);
    assert.deepEqual(await retrieved.json(), preferences);
});

test('a negative budget is rejected', async () => {
    const token = jwt.sign(
        { userId: travelerId, role: 'traveler' },
        process.env.JWT_SECRET
    );

    const response = await fetch(url, {
        method: 'PUT',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ budget_mad: -500 })
    });

    assert.equal(response.status, 400);
});
