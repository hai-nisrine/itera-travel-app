import express from 'express';
import pool from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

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
            WITH selected_activities AS (
                SELECT activity_id
                FROM user_activities
                WHERE user_id = $1
            ),
            eligible_trips AS (
                SELECT t.id, t.title, t.description,
                       t.departure_city, t.destination,
                       t.start_date, t.end_date,
                       t.price_mad, t.image_url, o.agency_name
                FROM accessibility_profiles AS p
                CROSS JOIN trips AS t
                JOIN organizer_profiles AS o ON o.id = t.organizer_id
                LEFT JOIN trip_accessibility AS a ON a.trip_id = t.id
                LEFT JOIN user_preferences AS pref ON pref.user_id = p.user_id
                WHERE p.user_id = $1
                  AND t.status = 'published'
                  AND t.departure_city IN (
    'Casablanca', 'Rabat', 'Marrakech', 'Fes', 'Tangier'
)
                  AND ${meetsRequiredNeeds}
                  AND (pref.budget_mad IS NULL OR t.price_mad <= pref.budget_mad)
                  AND (pref.destination IS NULL OR
                       lower(t.destination) = lower(pref.destination))
                  AND (pref.start_date IS NULL OR t.start_date >= pref.start_date)
                  AND (pref.end_date IS NULL OR t.end_date <= pref.end_date)
            ),
            scored_trips AS (
                SELECT e.*,
                       (
                           SELECT COUNT(*)::int
                           FROM trip_activities AS ta
                           JOIN selected_activities AS sa
                               ON sa.activity_id = ta.activity_id
                           WHERE ta.trip_id = e.id
                       ) AS matching_activities,
                       (SELECT COUNT(*)::int FROM selected_activities)
                           AS selected_count
                FROM eligible_trips AS e
            )
            SELECT id, title, description, departure_city, destination,
                   to_char(start_date, 'YYYY-MM-DD') AS start_date,
                   to_char(end_date, 'YYYY-MM-DD') AS end_date,
                   price_mad, image_url, agency_name,
                   matching_activities, selected_count
            FROM scored_trips
            ORDER BY matching_activities DESC, start_date ASC, id ASC
            LIMIT 3
        `, [req.userId]);

        res.json(rows.map(trip => ({
            ...trip,
            price_mad: Number(trip.price_mad),
            match_percentage: trip.selected_count > 0
                ? Math.round(100 * trip.matching_activities / trip.selected_count)
                : null,
            reason: trip.selected_count > 0
                ? `Supports all your stated accessibility needs and matches ${trip.matching_activities} of your ${trip.selected_count} preferred activities.`
                : 'Supports all your stated accessibility needs.'
        })));
    } catch (err) {
        console.error('Failed to load traveler matches:', err.message);
        res.status(500).json({ error: 'Could not load trip matches.' });
    }
});

export default router;
