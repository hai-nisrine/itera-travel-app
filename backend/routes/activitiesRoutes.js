import express from 'express';
import pool from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

router.get('/', authenticate, requireRole('traveler'), async (req, res) => {
    try {
        const { rows } = await pool.query(
            'SELECT id, name FROM activities ORDER BY name'
        );
        res.json(rows);
    } catch (err) {
        console.error('Failed to load activities:', err.message);
        res.status(500).json({ error: 'Could not load activities.' });
    }
});

export default router;
