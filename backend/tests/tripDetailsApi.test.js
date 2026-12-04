import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import tripsRoutes from '../routes/tripsRoutes.js';

process.env.JWT_SECRET = 'test-secret';

after(() => pool.end());

async function startServer(t) {
    const app = express();
    app.use('/api/trips', tripsRoutes);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise(resolve => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}`;
}

test('every seeded published trip has ordered itinerary days', async () => {
    const { rows: trips } = await pool.query(`
        SELECT t.id, t.title, (t.end_date - t.start_date + 1) AS expected_days,
               COUNT(ti.id)::int AS itinerary_days,
               ARRAY_AGG(ti.day_number ORDER BY ti.day_number) AS day_numbers
        FROM trips AS t
        LEFT JOIN trip_itinerary AS ti ON ti.trip_id = t.id
        WHERE t.status = 'published'
        GROUP BY t.id, t.title, t.start_date, t.end_date
    `);

    assert.ok(trips.length >= 14, 'Expected at least 14 published demo trips');
    for (const trip of trips) {
        assert.equal(
            trip.itinerary_days,
            Number(trip.expected_days),
            `Expected ${trip.expected_days} itinerary days for ${trip.title}`
        );
        const expectedSequence = Array.from({ length: trip.itinerary_days }, (_, i) => i + 1);
        assert.deepEqual(trip.day_numbers, expectedSequence, `Expected sequential days for ${trip.title}`);
    }
});

test('GET /api/trips/:id returns 404 for missing, invalid, or draft trips', async (t) => {
    const baseUrl = await startServer(t);

    const { rows: [traveler] } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'traveler')
        RETURNING id
    `, ['Trip Details 404', `td-404-${randomUUID()}@itera.test`, 'test-only']);
    t.after(() => pool.query('DELETE FROM users WHERE id = $1', [traveler.id]));

    const { rows: [organizer] } = await pool.query(`
        SELECT id FROM organizer_profiles LIMIT 1
    `);

    const { rows: [draftTrip] } = await pool.query(`
        INSERT INTO trips (
            organizer_id, title, description, departure_city, destination,
            start_date, end_date, price_mad, total_spots, spots_left, status
        )
        VALUES ($1, $2, 'Draft description', 'Casablanca', 'Rabat',
                DATE '2026-12-20', DATE '2026-12-21', 1000, 8, 8, 'draft')
        RETURNING id
    `, [organizer.id, `Draft Trip ${randomUUID()}`]);
    t.after(() => pool.query('DELETE FROM trips WHERE id = $1', [draftTrip.id]));

    const token = jwt.sign(
        { userId: traveler.id, role: 'traveler' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }
    );
    const headers = { Authorization: `Bearer ${token}` };

    const draftRes = await fetch(`${baseUrl}/api/trips/${draftTrip.id}`, { headers });
    assert.equal(draftRes.status, 404);

    const missingRes = await fetch(`${baseUrl}/api/trips/99999999`, { headers });
    assert.equal(missingRes.status, 404);

    const invalidRes = await fetch(`${baseUrl}/api/trips/not-a-number`, { headers });
    assert.equal(invalidRes.status, 404);
});

test('GET /api/trips/:id returns trip details, ordered itinerary, and only the user needs', async (t) => {
    const baseUrl = await startServer(t);

    const { rows: [traveler] } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, 'traveler')
        RETURNING id
    `, ['Trip Details User', `td-user-${randomUUID()}@itera.test`, 'test-only']);
    t.after(() => pool.query('DELETE FROM users WHERE id = $1', [traveler.id]));

    // User only needs wheelchair access (not visual_assistance)
    await pool.query(`
        INSERT INTO accessibility_profiles (user_id, wheelchair_mobility_accessible, visual_assistance)
        VALUES ($1, TRUE, FALSE)
    `, [traveler.id]);

    const { rows: [trip] } = await pool.query(`
        SELECT t.id
        FROM trips AS t
        JOIN trip_accessibility AS a ON a.trip_id = t.id
        WHERE t.title = 'Essaouira Accessible Riad'
          AND t.status = 'published'
        LIMIT 1
    `);

    const token = jwt.sign(
        { userId: traveler.id, role: 'traveler' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }
    );

    const res = await fetch(`${baseUrl}/api/trips/${trip.id}`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.id, trip.id);
    assert.equal(body.title, 'Essaouira Accessible Riad');
    assert.ok(body.agency_name);
    assert.equal(typeof body.spots_left, 'number');
    assert.ok(Array.isArray(body.activities) && body.activities.length > 0);
    assert.ok(Array.isArray(body.itinerary) && body.itinerary.length === 3);
    assert.deepEqual(body.itinerary.map(d => d.day_number), [1, 2, 3]);

    assert.equal(body.supports_your_needs.length, 1);
    assert.equal(body.supports_your_needs[0].key, 'wheelchair_mobility_accessible');
    assert.ok(body.supports_your_needs[0].description.length > 10);
});
