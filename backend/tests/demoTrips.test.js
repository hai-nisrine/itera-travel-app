import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import pool from '../config/db.js';

after(() => pool.end());

test('the seed provides a published trip owned by a demo organizer', async () => {
    const demoEmails = [
        'atlas@itera.test',
        'coast@itera.test',
        'sahara@itera.test',
    ];

    const { rows } = await pool.query(`
        SELECT EXISTS (
            SELECT 1
            FROM trips AS t
            JOIN organizer_profiles AS o ON o.id = t.organizer_id
            JOIN users AS u ON u.id = o.user_id
            WHERE t.status = 'published'
              AND u.email = ANY($1::text[])
        ) AS has_demo_trip
    `, [demoEmails]);

    assert.equal(
        rows[0].has_demo_trip,
        true,
        'Expected at least one published trip owned by a seeded organizer'
    );
}); 