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
