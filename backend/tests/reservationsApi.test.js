import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import reservationRoutes from '../routes/reservationRoutes.js';
import userRoutes from '../routes/userRoutes.js';
import { createTestAgency, createTestTrip } from './helpers/tripFactory.js';

const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.JWT_SECRET = JWT_SECRET;

function makeToken(userId, role = 'traveler') {
    return jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: '1h' });
}

async function startTestServer() {
    const app = express();
    app.use(express.json());
    app.use('/api/trips', reservationRoutes);
    app.use('/api/users', userRoutes);

    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    return {
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((resolve) => server.close(resolve))
    };
}

test('POST /api/trips/:id/reservations creates reservation, decrements spots_left, and blocks duplicates with 409', async (t) => {
    const srv = await startTestServer();
    const email = `res-test-${Date.now()}@example.com`;
    const userRes = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ('Test Traveler', $1, 'hashed-pw', 'traveler')
         RETURNING id`,
        [email]
    );
    const travelerId = userRes.rows[0].id;

    // our own upcoming trip (10 spots), so the test doesn't depend on the seed dates
    const agency = await createTestAgency();
    t.after(agency.cleanup);
    const tripId = await createTestTrip(agency.id);
    const tripRes = await pool.query('SELECT id, spots_left FROM trips WHERE id = $1', [tripId]);

    t.after(async () => {
        await pool.query('DELETE FROM reservations WHERE traveler_id = $1', [travelerId]);
        if (tripRes.rows[0]) {
            await pool.query('UPDATE trips SET spots_left = $1 WHERE id = $2', [
                tripRes.rows[0].spots_left,
                tripRes.rows[0].id
            ]);
        }
        await pool.query('DELETE FROM users WHERE id = $1', [travelerId]);
        await srv.close();
    });

    assert.ok(tripRes.rows.length > 0, 'Expected at least one upcoming published trip with >= 2 spots');
    const trip = tripRes.rows[0];
    const token = makeToken(travelerId, 'traveler');

    const createResp = await fetch(`${srv.baseUrl}/api/trips/${trip.id}/reservations`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ seats: 1 })
    });

    assert.equal(createResp.status, 201);
    const created = await createResp.json();
    assert.equal(created.spots_left, trip.spots_left - 1);

    const dupResp = await fetch(`${srv.baseUrl}/api/trips/${trip.id}/reservations`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ seats: 1 })
    });
    assert.equal(dupResp.status, 409);

    const listResp = await fetch(`${srv.baseUrl}/api/users/me/reservations`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(listResp.status, 200);
    const listed = await listResp.json();
    assert.ok(Array.isArray(listed.upcoming));
    assert.equal(listed.upcoming.length, 1);
    assert.equal(listed.upcoming[0].trip_id, trip.id);

    const reservationId = listed.upcoming[0].id;
    const listUrl = `${srv.baseUrl}/api/users/me/reservations`;
    const cancelUrl = `${listUrl}/${reservationId}`;
    const headers = { Authorization: `Bearer ${token}` };

    // Simulate two cancellation requests arriving together.
    const responses = await Promise.all([
        fetch(cancelUrl, { method: 'DELETE', headers }),
        fetch(cancelUrl, { method: 'DELETE', headers })
    ]);
    for (const response of responses) {
        assert.equal(response.status, 200);
        assert.equal((await response.json()).status, 'cancelled');
    }

    // One booking was cancelled, so capacity should be back at its starting value.
    const capacity = await pool.query('SELECT spots_left FROM trips WHERE id = $1', [trip.id]);
    assert.equal(capacity.rows[0].spots_left, trip.spots_left);

    // Reload the same data the dashboard uses.
    const refreshed = await fetch(listUrl, { headers });
    assert.equal(refreshed.status, 200);
    const history = await refreshed.json();
    assert.equal(history.upcoming.length, 0);
    assert.ok(history.past.some(r => r.id === reservationId && r.status === 'cancelled'));
});

test('POST /api/trips/:id/reservations returns 422 when trip does not support traveler accessibility needs', async (t) => {
    const srv = await startTestServer();
    const email = `a11y-test-${Date.now()}@example.com`;
    const userRes = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ('A11y Traveler', $1, 'hashed-pw', 'traveler')
         RETURNING id`,
        [email]
    );
    const travelerId = userRes.rows[0].id;

    await pool.query(
        `INSERT INTO accessibility_profiles (user_id, service_animal_support)
         VALUES ($1, TRUE)`,
        [travelerId]
    );

    // our own upcoming trip that does NOT support service animals
    const agency = await createTestAgency();
    t.after(agency.cleanup);
    const tripId = await createTestTrip(agency.id, { needs: { service_animal_support: false } });
    const tripRes = { rows: [{ id: tripId }] };

    t.after(async () => {
        await pool.query('DELETE FROM accessibility_profiles WHERE user_id = $1', [travelerId]);
        await pool.query('DELETE FROM users WHERE id = $1', [travelerId]);
        await srv.close();
    });

    assert.ok(tripRes.rows.length > 0, 'Expected an upcoming published trip without service_animal_support');
    const token = makeToken(travelerId, 'traveler');

    const resp = await fetch(`${srv.baseUrl}/api/trips/${tripRes.rows[0].id}/reservations`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ seats: 1 })
    });

    assert.equal(resp.status, 422);
});