import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import authRoutes from '../routes/authRoutes.js';
import { createTestAgency, createTestTrip } from './helpers/tripFactory.js';

process.env.JWT_SECRET = 'test-secret';

let server;
let url;
let agency;
let tripId;
let travelerId;

before(async () => {
    const hash = await bcrypt.hash('right-password', 4);
    const traveler = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ('Delete Test', $1, $2, 'traveler') RETURNING id`,
        [`delete-${randomUUID()}@itera.test`, hash]
    );
    travelerId = traveler.rows[0].id;

    // our own upcoming trip (10 spots) with one seat reserved by the traveler,
    // so the test never depends on the seed dates or touches a demo trip
    agency = await createTestAgency();
    tripId = await createTestTrip(agency.id);
    await pool.query(
        `INSERT INTO reservations (trip_id, traveler_id, seats) VALUES ($1, $2, 1)`,
        [tripId, travelerId]
    );
    await pool.query('UPDATE trips SET spots_left = spots_left - 1 WHERE id = $1', [tripId]);

    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = `http://127.0.0.1:${server.address().port}/api/auth/me`;
});

after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    await pool.query('DELETE FROM users WHERE id = ANY($1)', [[travelerId]]);
    if (agency) await agency.cleanup();
    await pool.end();
});

const tokenFor = (userId, role) =>
    jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: '5m' });

const del = (token, body) => fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
});

test('agencies cannot use traveler account deletion', async () => {
    const res = await del(tokenFor(999999, 'organizer'), { password: 'x' });
    assert.equal(res.status, 403);
});

test('a wrong password does not delete the account', async () => {
    const res = await del(tokenFor(travelerId, 'traveler'), { password: 'wrong' });
    assert.equal(res.status, 400);
    const { rowCount } = await pool.query('SELECT 1 FROM users WHERE id = $1', [travelerId]);
    assert.equal(rowCount, 1);
});

test('a missing password is rejected', async () => {
    const res = await del(tokenFor(travelerId, 'traveler'), {});
    assert.equal(res.status, 400);
});

test('the right password deletes the account and gives the seats back', async () => {
    const before = (await pool.query('SELECT spots_left FROM trips WHERE id = $1', [tripId])).rows[0].spots_left;

    const res = await del(tokenFor(travelerId, 'traveler'), { password: 'right-password' });
    assert.equal(res.status, 200);

    const user = await pool.query('SELECT 1 FROM users WHERE id = $1', [travelerId]);
    assert.equal(user.rowCount, 0);
    const reservations = await pool.query('SELECT 1 FROM reservations WHERE traveler_id = $1', [travelerId]);
    assert.equal(reservations.rowCount, 0);

    const after = (await pool.query('SELECT spots_left FROM trips WHERE id = $1', [tripId])).rows[0].spots_left;
    assert.equal(after, before + 1);
});