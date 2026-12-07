import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import accessibilityRoutes from '../routes/accessibilityRoutes.js';

process.env.JWT_SECRET = 'test-secret';

let server;
let url;
let travelerId;
let token;

before(async () => {
    const { rows } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'traveler')
        RETURNING id
    `, ['Consent Test', `consent-${randomUUID()}@itera.test`, 'test-only']);
    travelerId = rows[0].id;
    token = jwt.sign({ userId: travelerId, role: 'traveler' }, process.env.JWT_SECRET, { expiresIn: '5m' });

    const app = express();
    app.use(express.json());
    app.use('/api/accessibility', accessibilityRoutes);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = `http://127.0.0.1:${server.address().port}/api/accessibility`;
});

after(async () => {
    try {
        if (server) await new Promise(resolve => server.close(resolve));
        if (travelerId) {
            await pool.query('DELETE FROM accessibility_profiles WHERE user_id = $1', [travelerId]);
            await pool.query('DELETE FROM users WHERE id = $1', [travelerId]);
        }
    } finally {
        await pool.end();
    }
});

const post = (body) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body)
});

test('accessibility needs are not saved without consent', async () => {
    const response = await post({ wheelchair_mobility_accessible: true });
    assert.equal(response.status, 400);
});

test('accessibility needs are saved with a consent date when the traveler agrees', async () => {
    const response = await post({ wheelchair_mobility_accessible: true, consent: true });
    assert.equal(response.status, 200);
    const { profile } = await response.json();
    assert.equal(profile.wheelchair_mobility_accessible, true);
    assert.ok(profile.consent_given_at, 'consent date should be stored');
});
