import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import pool from '../config/db.js';

after(() => pool.end());

test('the seeded Essaouira trip has confirmed wheelchair access', async () => {
    const { rows } = await pool.query(`
        SELECT a.wheelchair_mobility_accessible
        FROM trips AS t
        JOIN trip_accessibility AS a ON a.trip_id = t.id
        JOIN organizer_profiles AS o ON o.id = t.organizer_id
        JOIN users AS u ON u.id = o.user_id
        WHERE u.email = 'coast@itera.test'
          AND t.title = 'Essaouira Accessible Riad'
          AND t.start_date = DATE '2026-12-10'
    `);

    assert.equal(rows.length, 1, 'Expected one accessibility record for this departure');
    assert.equal(rows[0].wheelchair_mobility_accessible, true);
});