import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import pool from '../config/db.js';

after(() => pool.end());

const datasetUrl = new URL(
    '../../itera-poc-agent/data/Itera_PoC_15_Trips_10_Travelers.json',
    import.meta.url
);

function wheelchairSupport(value) {
    if (value === 'yes') return true;
    if (value === 'no') return false;
    return null;
}

test('published demo trips preserve their wheelchair support and activities', async () => {
    const dataset = JSON.parse(await readFile(datasetUrl, 'utf8'));

    const { rows } = await pool.query(`
        SELECT t.title, to_char(t.start_date, 'YYYY-MM-DD') AS start_date,
               a.trip_id IS NOT NULL AS has_accessibility_record,
               a.wheelchair_mobility_accessible,
               ARRAY(
                   SELECT act.name
                   FROM trip_activities AS ta
                   JOIN activities AS act ON act.id = ta.activity_id
                   WHERE ta.trip_id = t.id
                   ORDER BY act.name
               ) AS activities
        FROM trips AS t
        LEFT JOIN trip_accessibility AS a ON a.trip_id = t.id
        WHERE t.status = 'published'
    `);

    for (const trip of dataset.agency_trip_listings.filter(trip => trip.title !== 'Malaga Coastal Holiday')) {
        const matches = rows.filter(row =>
            row.title === trip.title && row.start_date === trip.start_date
        );
        assert.equal(matches.length, 1, `Expected one departure for ${trip.title}`);

        const [saved] = matches;
        assert.equal(saved.has_accessibility_record, true,
            `Missing accessibility record for ${trip.title}`);
        assert.equal(saved.wheelchair_mobility_accessible,
            wheelchairSupport(trip.accessibility.wheelchair_access),
            `Wheelchair support differs for ${trip.title}`);
        assert.deepEqual([...saved.activities].sort(), [...trip.activities].sort(),
            `Activities differ for ${trip.title}`);
    }
});