import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import activitiesRoutes from '../routes/activitiesRoutes.js';

process.env.JWT_SECRET = 'test-secret';

let server;
let url;

before(async () => {
    const app = express();
    app.use('/api/activities', activitiesRoutes);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = `http://127.0.0.1:${server.address().port}/api/activities`;
});

after(async () => {
    if (server) {
        await new Promise(resolve => server.close(resolve));
    }
    await pool.end();
});

test('a signed-out request for traveler activities receives 401', async () => {
    const response = await fetch(url);
    assert.equal(response.status, 401);
});

test('a traveler sees each seeded activity once with its database ID', async () => {
    const datasetUrl = new URL(
        '../../itera-poc-agent/data/Itera_PoC_15_Trips_10_Travelers.json',
        import.meta.url
    );
    const dataset = JSON.parse(await readFile(datasetUrl, 'utf8'));
    const expectedNames = [...new Set(
        dataset.agency_trip_listings.flatMap(trip => trip.activities)
    )].sort();

    const token = jwt.sign(
        { userId: 1, role: 'traveler' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }
    );
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
    });

    assert.equal(response.status, 200);
    const activities = await response.json();
    assert.ok(Array.isArray(activities));
    assert.deepEqual(activities.map(activity => activity.name).sort(), expectedNames);
    assert.ok(activities.every(activity => Number.isInteger(activity.id) && activity.id > 0));
    assert.equal(new Set(activities.map(activity => activity.id)).size, activities.length);
});
