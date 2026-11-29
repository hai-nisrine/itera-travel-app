import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import matchesRoutes from '../routes/matchesRoutes.js';

process.env.JWT_SECRET = 'test-secret';

after(() => pool.end());

test('first login returns three published wheelchair-accessible trips with reasons', async (t) => {
    const { rows: [traveler] } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'traveler')
        RETURNING id
    `, ['Matches Test', `matches-${randomUUID()}@itera.test`, 'test-only']);

    t.after(() => pool.query('DELETE FROM users WHERE id = $1', [traveler.id]));

    await pool.query(`
        INSERT INTO accessibility_profiles (user_id, wheelchair_mobility_accessible)
        VALUES ($1, TRUE)
    `, [traveler.id]);

    // A new traveler has an accessibility profile but no saved preferences.
    const app = express();
    app.use('/api/matches', matchesRoutes);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise(resolve => server.close(resolve)));

    const token = jwt.sign(
        { userId: traveler.id, role: 'traveler' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }
    );

    const response = await fetch(
        `http://127.0.0.1:${server.address().port}/api/matches`,
        { headers: { Authorization: `Bearer ${token}` } }
    );

    assert.equal(response.status, 200);
    const trips = await response.json();
    assert.ok(Array.isArray(trips));
    assert.equal(trips.length, 3);

    const ids = trips.map(trip => trip.id);
    assert.equal(new Set(ids).size, 3, 'Each card should show a different trip');

    const { rows: eligible } = await pool.query(`
        SELECT t.id
        FROM trips AS t
        JOIN trip_accessibility AS a ON a.trip_id = t.id
        WHERE t.id = ANY($1::int[])
          AND t.status = 'published'
          AND a.wheelchair_mobility_accessible IS TRUE
    `, [ids]);

    assert.equal(eligible.length, 3, 'Every returned trip must meet the required need');
    for (const trip of trips) {
        assert.equal(typeof trip.reason, 'string');
        assert.ok(trip.reason.trim().length > 0, 'Each card needs a reason');
    }
});
