import express from 'express';
import pool from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

router.get('/', authenticate, requireRole('traveler'), async (req, res) => {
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

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Traveler account not found.' });
        }

        const preferences = rows[0];
        if (preferences.budget_mad !== null) {
            preferences.budget_mad = Number(preferences.budget_mad);
        }

        res.json(preferences);
    } catch (err) {
        console.error('Failed to load traveler preferences:', err.message);
        res.status(500).json({ error: 'Could not load preferences.' });
    }
});

export default router;
