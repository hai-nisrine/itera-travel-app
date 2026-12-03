import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import organizerRoutes from '../routes/organizerRoutes.js';
import { validateOrganizerProfile } from '../validators/organizerProfileValidator.js';

process.env.JWT_SECRET = 'test-secret';

after(() => pool.end());

const good = {
    agency_name: 'Atlas Horizons',
    contact_name: 'Manal Bennani',
    email: 'Manal@Atlas.ma ',
    city: 'Marrakech',
    phone: '+212 600 000 001'
};

// ---------- validateOrganizerProfile ----------

test('validateOrganizerProfile cleans a valid body', () => {
    const { data, error } = validateOrganizerProfile(good);
    assert.equal(error, undefined);
    assert.equal(data.email, 'manal@atlas.ma');
});

test('validateOrganizerProfile requires every field', () => {
    for (const key of Object.keys(good)) {
        const { error } = validateOrganizerProfile({ ...good, [key]: '  ' });
        assert.match(error, /required/, `${key} should be required`);
    }
});

test('validateOrganizerProfile uses the sign-up length limits', () => {
    assert.match(validateOrganizerProfile({ ...good, agency_name: 'a'.repeat(151) }).error, /too long/);
    assert.match(validateOrganizerProfile({ ...good, city: 'a'.repeat(101) }).error, /too long/);
    assert.match(validateOrganizerProfile({ ...good, phone: '1'.repeat(31) }).error, /too long/);
});

test('validateOrganizerProfile rejects a bad email', () => {
    assert.match(validateOrganizerProfile({ ...good, email: 'not-an-email' }).error, /valid email/);
});

// ---------- API ----------

async function startServer(t) {
    const app = express();
    app.use(express.json());
    app.use('/api/organizer', organizerRoutes);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}/api/organizer`;
}

// a throwaway organizer with one published trip, deleted after the test
async function makeOrganizer(t) {
    const email = `org-${randomUUID()}@itera.test`;
    const { rows: [user] } = await pool.query(
        `INSERT INTO users (name, email, phone_number, password_hash, role)
         VALUES ('Test Contact', $1, '+212 600 000 999', 'x', 'organizer') RETURNING id`,
        [email]
    );
    const { rows: [profile] } = await pool.query(
        `INSERT INTO organizer_profiles (user_id, agency_name, contact_name, city, phone)
         VALUES ($1, 'Test Agency', 'Test Contact', 'Fes', '+212 600 000 999') RETURNING id`,
        [user.id]
    );
    const { rows: [trip] } = await pool.query(
        `INSERT INTO trips (organizer_id, title, description, departure_city, destination,
                            start_date, end_date, price_mad, total_spots, spots_left, status)
         VALUES ($1, 'Test trip', 'A test trip.', 'Fes', 'Ifrane',
                 CURRENT_DATE + 30, CURRENT_DATE + 32, 1500, 10, 7, 'published') RETURNING id`,
        [profile.id]
    );
    // other test files run at the same time and check every published trip has its itinerary
    await pool.query(
        `INSERT INTO trip_itinerary (trip_id, day_number, title, text)
         SELECT $1, d, 'Day ' || d, 'Test day.' FROM generate_series(1, 3) AS d`,
        [trip.id]
    );
    t.after(async () => {
        await pool.query('DELETE FROM trips WHERE id = $1', [trip.id]);
        await pool.query('DELETE FROM organizer_profiles WHERE id = $1', [profile.id]);
        await pool.query('DELETE FROM users WHERE id = $1', [user.id]);
    });
    const token = jwt.sign({ userId: user.id, role: 'organizer' }, process.env.JWT_SECRET);
    return { userId: user.id, email, token };
}

const auth = (token) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

test('travelers cannot open the organizer dashboard (403)', async (t) => {
    const base = await startServer(t);
    const token = jwt.sign({ userId: 1, role: 'traveler' }, process.env.JWT_SECRET);
    assert.equal((await fetch(`${base}/dashboard`, { headers: auth(token) })).status, 403);
    assert.equal((await fetch(`${base}/me`, { method: 'PUT', headers: auth(token), body: '{}' })).status, 403);
});

test('GET /dashboard returns the totals and the published trips', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);

    const res = await fetch(`${base}/dashboard`, { headers: auth(org.token) });
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.deepEqual(body.totals, { published_trips: 1, reservations: 0, spots_left: 7 });
    assert.equal(body.trips.length, 1);
    assert.equal(body.trips[0].title, 'Test trip');
    assert.equal(body.trips[0].spots_reserved, 3);
    assert.deepEqual(body.trips[0].reservations, []);
});

test('GET /me returns the agency with its login email', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);

    const body = await (await fetch(`${base}/me`, { headers: auth(org.token) })).json();
    assert.equal(body.agencyName, 'Test Agency');
    assert.equal(body.email, org.email);
    assert.equal(body.city, 'Fes');
});

test('PUT /me saves the agency and the login details together', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);
    const newEmail = `new-${randomUUID()}@itera.test`;

    const res = await fetch(`${base}/me`, {
        method: 'PUT',
        headers: auth(org.token),
        body: JSON.stringify({ ...good, email: newEmail })
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).agencyName, 'Atlas Horizons');

    const { rows: [user] } = await pool.query('SELECT name, email, phone_number FROM users WHERE id = $1', [org.userId]);
    assert.deepEqual(user, { name: 'Manal Bennani', email: newEmail, phone_number: '+212 600 000 001' });
});

test('PUT /me refuses an email another account uses (409)', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);
    const other = await makeOrganizer(t);

    const res = await fetch(`${base}/me`, {
        method: 'PUT',
        headers: auth(org.token),
        body: JSON.stringify({ ...good, email: other.email })
    });
    assert.equal(res.status, 409);
});

test('PUT /me with a missing field gets 400 and changes nothing', async (t) => {
    const base = await startServer(t);
    const org = await makeOrganizer(t);

    const res = await fetch(`${base}/me`, {
        method: 'PUT',
        headers: auth(org.token),
        body: JSON.stringify({ ...good, agency_name: '' })
    });
    assert.equal(res.status, 400);

    const { rows: [p] } = await pool.query('SELECT agency_name FROM organizer_profiles WHERE user_id = $1', [org.userId]);
    assert.equal(p.agency_name, 'Test Agency');
});