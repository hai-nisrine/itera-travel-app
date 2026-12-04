import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import pool from '../config/db.js';

after(() => pool.end());

const datasetUrl = new URL(
    '../../itera-poc-agent/data/Itera_PoC_15_Trips_10_Travelers.json',
    import.meta.url
);

test('every dataset trip is published with its expected route, date, and price', async () => {
    const dataset = JSON.parse(await readFile(datasetUrl, 'utf8'));
    const listings = dataset.agency_trip_listings.filter(trip => trip.title !== 'Malaga Coastal Holiday');
    assert.equal(listings.length, 14, 'Expected 14 published demo trips');

    const { rows } = await pool.query(`
        SELECT title, departure_city, destination,
               to_char(start_date, 'YYYY-MM-DD') AS start_date,
               price_mad
        FROM trips
        WHERE status = 'published'
    `);

    function tripKey(trip) {
        return JSON.stringify([
            trip.title,
            trip.departure_city,
            trip.destination,
            trip.start_date,
            Number(trip.price_mad),
        ]);
    }

    assert.ok(!rows.some(trip => trip.title === 'Malaga Coastal Holiday' && trip.departure_city === 'Seville'), 'Seville demo trip is still published');
    const published = new Set(rows.map(tripKey));
    const missing = listings
        .filter(trip => !published.has(tripKey(trip)))
        .map(trip => trip.title);

    assert.deepEqual(missing, [], 'Missing or mismatched published demo trips');
});