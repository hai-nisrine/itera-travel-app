import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import matchesRoutes from '../routes/matchesRoutes.js';
import { createTestAgency, createTestTrip, daysFromToday } from './helpers/tripFactory.js';

process.env.JWT_SECRET = 'test-secret';

after(() => pool.end());

test('first login returns three published wheelchair-accessible trips with reasons', async (t) => {
    const { rows: [traveler] } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'traveler')
        RETURNING id
    `, ['Matches Test', `matches-${randomUUID()}@itera.test`, 'test-only']);

    t.after(() => pool.query('DELETE FROM users WHERE id = $1', [traveler.id]));

    // our own upcoming wheelchair trips, so the test doesn't depend on the seed dates
    const agency = await createTestAgency();
    t.after(agency.cleanup);
    for (const startIn of [5, 6, 7]) {
        await createTestTrip(agency.id, { startIn, needs: { wheelchair_mobility_accessible: true } });
    }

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
        assert.ok(
    ['Casablanca', 'Rabat', 'Marrakech', 'Fes', 'Tangier']
        .includes(trip.departure_city),
    'Trips must depart from Morocco'
);
    }
});

test('matches respect the traveler budget and destination', async (t) => {
    const { rows: [traveler] } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'traveler')
        RETURNING id
    `, ['Filter Test', `filter-${randomUUID()}@itera.test`, 'test-only']);

    t.after(() => pool.query('DELETE FROM users WHERE id = $1', [traveler.id]));

    // our own upcoming trip that fits: Essaouira, wheelchair, under the budget
    const agency = await createTestAgency();
    t.after(agency.cleanup);
    await createTestTrip(agency.id, {
        to: 'Essaouira', price: 2000, needs: { wheelchair_mobility_accessible: true }
    });

    await pool.query(`
        INSERT INTO accessibility_profiles (
            user_id, wheelchair_mobility_accessible
        )
        VALUES ($1, TRUE)
    `, [traveler.id]);

    await pool.query(`
        INSERT INTO user_preferences (
            user_id, budget_mad, destination
        )
        VALUES ($1, $2, $3)
    `, [traveler.id, 2500, 'Essaouira']);

    const app = express();
    app.use('/api/matches', matchesRoutes);

    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');

    t.after(() => new Promise(resolve => server.close(resolve)));

    const token = jwt.sign(
        { userId: traveler.id, role: 'traveler' },
        process.env.JWT_SECRET
    );

    const response = await fetch(
        `http://127.0.0.1:${server.address().port}/api/matches`,
        { headers: { Authorization: `Bearer ${token}` } }
    );

    assert.equal(response.status, 200);

    const trips = await response.json();

    assert.ok(trips.length > 0);
    assert.ok(trips.length <= 3);

    for (const trip of trips) {
        assert.ok(trip.price_mad <= 2500);
        assert.equal(trip.destination, 'Essaouira');
    }
});

test('matches respect travel dates and rank preferred activities', async (t) => {
    const { rows: [traveler] } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'traveler')
        RETURNING id
    `, ['Ranking Test', `ranking-${randomUUID()}@itera.test`, 'test-only']);

    t.after(() => pool.query(
        'DELETE FROM users WHERE id = $1', [traveler.id]
    ));

    await pool.query(`
        INSERT INTO accessibility_profiles (user_id)
        VALUES ($1)
    `, [traveler.id]);

    // travel window counted from today, with our own trips inside it:
    // one with both preferred activities (100%), one with one (50%), one with none (0%)
    const windowStart = daysFromToday(3);
    const windowEnd = daysFromToday(60);
    const agency = await createTestAgency();
    t.after(agency.cleanup);
    await createTestTrip(agency.id, { startIn: 10, activities: ['beach', 'culture'] });
    await createTestTrip(agency.id, { startIn: 11, activities: ['beach'] });
    await createTestTrip(agency.id, { startIn: 12, activities: ['hiking'] });

    await pool.query(`
        INSERT INTO user_preferences (user_id, start_date, end_date)
        VALUES ($1, $2, $3)
    `, [traveler.id, windowStart, windowEnd]);

    await pool.query(`
        INSERT INTO user_activities (user_id, activity_id)
        SELECT $1, id FROM activities
        WHERE name IN ('beach', 'culture')
    `, [traveler.id]);

    const app = express();
    app.use('/api/matches', matchesRoutes);

    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');

    t.after(() => new Promise(resolve => server.close(resolve)));

    const token = jwt.sign(
        { userId: traveler.id, role: 'traveler' },
        process.env.JWT_SECRET
    );

    const response = await fetch(
        `http://127.0.0.1:${server.address().port}/api/matches`,
        { headers: { Authorization: `Bearer ${token}` } }
    );

    assert.equal(response.status, 200);

    const trips = await response.json();

    assert.ok(trips.length > 0 && trips.length <= 3);

    for (const trip of trips) {
        assert.ok(trip.start_date >= windowStart);
        assert.ok(trip.end_date <= windowEnd);
        assert.ok([0, 50, 100].includes(trip.match_percentage));
    }

    const scores = trips.map(trip => trip.match_percentage);

    assert.equal(scores[0], 100);
    assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
});