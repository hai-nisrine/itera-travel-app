import express from 'express';
import pool from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

// These columns are defined by Itera's schema and shared by both profiles.
const accessibilityFields = [
    'wheelchair_mobility_accessible',
    'visual_assistance',
    'deaf_sign_support',
    'sensory_friendly',
    'trained_personal_assistant',
    'service_animal_support',
    'medical_equipment_storage'
];

const meetsRequiredNeeds = accessibilityFields
    .map(field => `(p.${field} IS NOT TRUE OR a.${field} IS TRUE)`)
    .join('\n AND ');

router.get('/', authenticate, requireRole('traveler'), async (req, res) => {
    try {
        const { rows } = await pool.query(`
            SELECT t.id, t.title, t.description, t.departure_city, t.destination,
                   to_char(t.start_date, 'YYYY-MM-DD') AS start_date,
                   to_char(t.end_date, 'YYYY-MM-DD') AS end_date,
                   t.price_mad, t.image_url, o.agency_name
            FROM accessibility_profiles AS p
            CROSS JOIN trips AS t
            JOIN organizer_profiles AS o ON o.id = t.organizer_id
            LEFT JOIN trip_accessibility AS a ON a.trip_id = t.id
            WHERE p.user_id = $1
              AND t.status = 'published'
              AND ${meetsRequiredNeeds}
            ORDER BY t.start_date, t.id
            LIMIT 3
        `, [req.userId]);

        res.json(rows.map(trip => ({
            ...trip,
            price_mad: Number(trip.price_mad),
            reason: 'Supports all your stated accessibility needs.',
            match_percentage: null
        })));
    } catch (err) {
        console.error('Failed to load traveler matches:', err.message);
        res.status(500).json({ error: 'Could not load trip matches.' });
    }
});

export default router;
