import express from 'express';
import pool from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { rankTrips } from '../services/matchAgent.js';
import { takeAiCall } from '../controllers/draftChatController.js';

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

const NEED_LABELS = {
    wheelchair_mobility_accessible: 'Wheelchair & mobility access',
    visual_assistance: 'Visual assistance',
    deaf_sign_support: 'Deaf / sign language support',
    sensory_friendly: 'Sensory-friendly',
    trained_personal_assistant: 'Trained personal assistant',
    service_animal_support: 'Service animal support',
    medical_equipment_storage: 'Medical equipment storage'
};

// What the AI knows about the traveler: their needs, their own notes, filters and chosen activities
async function loadTraveler(userId) {
    const { rows } = await pool.query(`
        SELECT p.*, pref.budget_mad, pref.destination,
               to_char(pref.start_date, 'YYYY-MM-DD') AS pref_start,
               to_char(pref.end_date, 'YYYY-MM-DD') AS pref_end,
               ARRAY(SELECT a.name FROM user_activities ua JOIN activities a ON a.id = ua.activity_id
                     WHERE ua.user_id = p.user_id ORDER BY a.name) AS activity_names
        FROM accessibility_profiles AS p
        LEFT JOIN user_preferences AS pref ON pref.user_id = p.user_id
        WHERE p.user_id = $1
    `, [userId]);
    const r = rows[0] ?? {};
    return {
        needs: accessibilityFields.filter((f) => r[f] === true).map((f) => NEED_LABELS[f]),
        additional_info: r.additional_info ?? null,
        budget_mad: r.budget_mad == null ? null : Number(r.budget_mad),
        start_date: r.pref_start ?? null,
        end_date: r.pref_end ?? null,
        destination: r.destination ?? null,
        activities: r.activity_names ?? []
    };
}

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
                  AND t.start_date >= CURRENT_DATE
                  AND t.departure_city IN ( (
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
                           AS selected_count,
                       ARRAY(SELECT act.name FROM trip_activities AS ta2
                             JOIN activities AS act ON act.id = ta2.activity_id
                             WHERE ta2.trip_id = e.id ORDER BY act.name) AS activities
                FROM eligible_trips AS e
            )
            SELECT id, title, description, departure_city, destination,
                   to_char(start_date, 'YYYY-MM-DD') AS start_date,
                   to_char(end_date, 'YYYY-MM-DD') AS end_date,
                   price_mad, image_url, agency_name,
                   matching_activities, selected_count, activities
            FROM scored_trips
            ORDER BY matching_activities DESC, start_date ASC, id ASC
            LIMIT 25
        `, [req.userId]);

        // rows = every allowed trip, in the code order. The AI only re-orders them and explains;
        // if it can't, the code order and reason are used.
        const traveler = await loadTraveler(req.userId);
        const { rankedBy, picks } = await rankTrips(traveler, rows, {
            userId: req.userId,
            allowCall: () => takeAiCall(`match-${req.userId}`)
        });

        // remember which trips the agent showed, for the monitoring KPI (never breaks the page)
        if (picks.length > 0) {
            try {
                await pool.query(
                    'INSERT INTO match_logs (traveler_id, trip_ids, ranked_by) VALUES ($1, $2, $3)',
                    [req.userId, picks.map(({ trip }) => trip.id), rankedBy]
                );
            } catch (err) {
                console.error('Could not log matches:', err.message);
            }
        }
        
        res.json(picks.map(({ trip, reason }) => ({
            ...trip,
            price_mad: Number(trip.price_mad),
            match_percentage: trip.selected_count > 0
                ? Math.round(100 * trip.matching_activities / trip.selected_count)
                : null,
            reason: reason ?? (trip.selected_count > 0
                ? `Supports all your stated accessibility needs and matches ${trip.matching_activities} of your ${trip.selected_count} preferred activities.`
                : 'Supports all your stated accessibility needs.'),
            ranked_by: reason ? 'ai' : rankedBy === 'ai' ? 'ai' : 'rules'
        })));
    } catch (err) {
        console.error('Failed to load traveler matches:', err.message);
        res.status(500).json({ error: 'Could not load trip matches.' });
    }
});

export default router;
