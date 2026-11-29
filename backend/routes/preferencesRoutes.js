import express from 'express';
import pool from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

router.use(authenticate, requireRole('traveler'));

function validDate(value) {
    if (value === null) return true;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const date = new Date(value);
    return !Number.isNaN(date.getTime())
        && date.toISOString().slice(0, 10) === value;
}

router.get('/', async (req, res) => {
    try {
        const { rows } = await pool.query(`
            SELECT p.budget_mad, p.destination,
                   to_char(p.start_date, 'YYYY-MM-DD') AS start_date,
                   to_char(p.end_date, 'YYYY-MM-DD') AS end_date,
                   ARRAY(
                       SELECT ua.activity_id
                       FROM user_activities AS ua
                       WHERE ua.user_id = u.id
                       ORDER BY ua.activity_id
                   ) AS activity_ids
            FROM users AS u
            LEFT JOIN user_preferences AS p ON p.user_id = u.id
            WHERE u.id = $1
        `, [req.userId]);

        if (!rows.length) {
            return res.status(404).json({ error: 'Traveler account not found.' });
        }

        const preferences = rows[0];

        if (preferences.budget_mad !== null) {
            preferences.budget_mad = Number(preferences.budget_mad);
        }

        res.json(preferences);
    } catch (err) {
        console.error('Failed to load preferences:', err.message);
        res.status(500).json({ error: 'Could not load preferences.' });
    }
});

router.put('/', async (req, res) => {
    const {
        budget_mad = null,
        destination = null,
        start_date = null,
        end_date = null,
        activity_ids = []
    } = req.body ?? {};

    if (budget_mad !== null &&
        (!Number.isFinite(budget_mad) || budget_mad < 0 || budget_mad > 99999999.99)) {
        return res.status(400).json({ error: 'Invalid budget.' });
    }

    if (destination !== null &&
        (typeof destination !== 'string' ||
         !destination.trim() || destination.length > 100)) {
        return res.status(400).json({ error: 'Invalid destination.' });
    }

    if (!validDate(start_date) || !validDate(end_date) ||
        (start_date && end_date && end_date < start_date)) {
        return res.status(400).json({ error: 'Invalid travel dates.' });
    }

    if (!Array.isArray(activity_ids) ||
        activity_ids.length > 100 ||
        !activity_ids.every(id =>
            Number.isInteger(id) && id > 0 && id <= 2147483647
        )) {
        return res.status(400).json({ error: 'Invalid activities.' });
    }

    const uniqueIds = [...new Set(activity_ids)];
    let client;

    try {
        client = await pool.connect();
        await client.query('BEGIN');

        const { rows } = await client.query(`
            INSERT INTO user_preferences (
                user_id, budget_mad, destination, start_date, end_date
            )
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (user_id) DO UPDATE SET
                budget_mad = EXCLUDED.budget_mad,
                destination = EXCLUDED.destination,
                start_date = EXCLUDED.start_date,
                end_date = EXCLUDED.end_date
            RETURNING budget_mad
        `, [
            req.userId,
            budget_mad,
            destination?.trim() ?? null,
            start_date,
            end_date
        ]);

        await client.query(
            'DELETE FROM user_activities WHERE user_id = $1',
            [req.userId]
        );

        if (uniqueIds.length) {
            const result = await client.query(`
                INSERT INTO user_activities (user_id, activity_id)
                SELECT $1, id
                FROM activities
                WHERE id = ANY($2::int[])
            `, [req.userId, uniqueIds]);

            if (result.rowCount !== uniqueIds.length) {
                await client.query('ROLLBACK');
                return res.status(400).json({ error: 'Unknown activity.' });
            }
        }

        await client.query('COMMIT');

        res.json({
            budget_mad: rows[0].budget_mad === null
                ? null : Number(rows[0].budget_mad),
            destination: destination?.trim() ?? null,
            start_date,
            end_date,
            activity_ids: uniqueIds.sort((a, b) => a - b)
        });

    } catch (err) {
        if (client) await client.query('ROLLBACK').catch(() => {});
        console.error('Failed to save preferences:', err.message);
        res.status(500).json({ error: 'Could not save preferences.' });
    } finally {
        client?.release();
    }
});

export default router;
