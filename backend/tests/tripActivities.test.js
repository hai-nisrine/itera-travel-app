import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import pool from '../config/db.js';

after(() => pool.end());

test('the seeded Essaouira trip has exactly its three listed activities', async () => {
    const { rows } = await pool.query(`
        SELECT a.name
        FROM trips AS t
        JOIN organizer_profiles AS o ON o.id = t.organizer_id
        JOIN users AS u ON u.id = o.user_id
        JOIN trip_activities AS ta ON ta.trip_id = t.id
        JOIN activities AS a ON a.id = ta.activity_id
        WHERE u.email = 'coast@itera.test'
          AND t.title = 'Essaouira Accessible Riad'
          AND t.start_date = DATE '2026-12-10'
        ORDER BY a.name
    `);

    assert.deepEqual(
        rows.map(row => row.name),
        ['beach', 'culture', 'relaxation']
    );
});