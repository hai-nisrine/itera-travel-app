import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pool from '../config/db.js';

after(() => pool.end());

test('a traveler can save a budget without choosing dates or a destination', async () => {
    const client = await pool.connect();
    // traveler names are unique (014b), and test files run in parallel,
    // so every run gets its own name instead of a shared "Test Traveler"
    const id = randomUUID();

    try {
        await client.query('BEGIN');

        const { rows: [traveler] } = await client.query(`
            INSERT INTO users (name, email, password_hash, role)
            VALUES ($1, $2, $3, 'traveler')
            RETURNING id
        `, [`Preferences Tester ${id}`, `traveler-${id}@itera.test`, 'test-only']);

        await client.query(`
            INSERT INTO user_preferences (user_id, budget_mad)
            VALUES ($1, $2)
        `, [traveler.id, 2500]);

        const { rows: [saved] } = await client.query(`
            SELECT budget_mad, destination, start_date, end_date
            FROM user_preferences
            WHERE user_id = $1
        `, [traveler.id]);

        assert.equal(Number(saved.budget_mad), 2500);
        assert.equal(saved.destination, null);
        assert.equal(saved.start_date, null);
        assert.equal(saved.end_date, null);
    } finally {
        try {
            await client.query('ROLLBACK');
        } finally {
            client.release();
        }
    }
});