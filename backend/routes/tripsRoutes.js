import express from 'express';
import pool from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

const ACCESSIBILITY_NEEDS = [
    {
        column: 'wheelchair_mobility_accessible',
        label: 'Wheelchair & mobility access',
        description: 'Step-free access, accessible routes, and mobility-friendly accommodations throughout the trip.'
    },
    {
        column: 'visual_assistance',
        label: 'Visual assistance',
        description: 'Clear verbal descriptions, guided navigation, and visual-aid support during activities.'
    },
    {
        column: 'deaf_sign_support',
        label: 'Deaf / sign language support',
        description: 'Sign language interpretation or visual communication support arranged for guided sessions.'
    },
    {
        column: 'sensory_friendly',
        label: 'Sensory-friendly',
        description: 'Calm pacing, lower-stimulation environments, and quiet rest breaks built into the schedule.'
    },
    {
        column: 'trained_personal_assistant',
        label: 'Trained personal assistant',
        description: 'Dedicated support staff trained to assist travelers with daily mobility and care needs.'
    },
    {
        column: 'service_animal_support',
        label: 'Service animal support',
        description: 'Welcoming lodging, transport, and activity access for certified service animals.'
    },
    {
        column: 'medical_equipment_storage',
        label: 'Medical equipment storage',
        description: 'Safe, accessible storage and power access for mobility or medical equipment.'
    }
];
router.get('/featured', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                t.id,
                t.title,
                t.destination,
                t.image_url,
                t.price_mad,
                t.start_date,
                t.end_date,
                t.spots_left,
                a.wheelchair_mobility_accessible,
                a.visual_assistance,
                a.deaf_sign_support,
                a.sensory_friendly,
                a.trained_personal_assistant,
                a.service_animal_support,
                a.medical_equipment_storage
            FROM trips AS t
            JOIN trip_accessibility AS a ON a.trip_id = t.id
            WHERE t.status = 'published'
            AND (
                a.wheelchair_mobility_accessible = TRUE
                OR a.visual_assistance = TRUE
                OR a.deaf_sign_support = TRUE
                OR a.sensory_friendly = TRUE
                OR a.trained_personal_assistant = TRUE
                OR a.service_animal_support = TRUE
                OR a.medical_equipment_storage = TRUE
            )
              AND t.spots_left > 0
              AND t.start_date >= CURRENT_DATE
            ORDER BY t.start_date ASC
            LIMIT 5
        `);

        return res.json(result.rows);
    } catch (err) {
        console.error('Failed to load featured trips:', err.message);
        return res.status(500).json({
            error: 'Could not load featured trips.'
        });
    }
});

router.get('/:id', authenticate, requireRole('traveler'), async (req, res) => {
    const tripId = Number(req.params.id);
    if (!Number.isInteger(tripId) || tripId <= 0) {
        return res.status(404).json({ error: 'Trip not found.' });
    }

    try {
        const tripResult = await pool.query(
            `SELECT
                t.id,
                t.title,
                t.description,
                t.departure_city,
                t.destination,
                to_char(t.start_date, 'YYYY-MM-DD') AS start_date,
                to_char(t.end_date, 'YYYY-MM-DD') AS end_date,
                t.price_mad,
                t.total_spots,
                t.spots_left,
                t.image_url,
                t.status,
                o.agency_name,
                a.wheelchair_mobility_accessible,
                a.visual_assistance,
                a.deaf_sign_support,
                a.sensory_friendly,
                a.trained_personal_assistant,
                a.service_animal_support,
                a.medical_equipment_storage
            FROM trips AS t
            JOIN organizer_profiles AS o ON o.id = t.organizer_id
            LEFT JOIN trip_accessibility AS a ON a.trip_id = t.id
            WHERE t.id = $1
              AND t.status = 'published'`,
            [tripId]
        );

        if (tripResult.rows.length === 0) {
            return res.status(404).json({ error: 'Trip not found.' });
        }

        const row = tripResult.rows[0];

        const [itineraryResult, activitiesResult, profileResult, matchResult, existingRes] = await Promise.all([
            pool.query(
                `SELECT day_number, title, text
                 FROM trip_itinerary
                 WHERE trip_id = $1
                 ORDER BY day_number ASC`,
                [tripId]
            ),
            pool.query(
                `SELECT act.id, act.name
                 FROM trip_activities AS ta
                 JOIN activities AS act ON act.id = ta.activity_id
                 WHERE ta.trip_id = $1
                 ORDER BY act.name ASC`,
                [tripId]
            ),
            pool.query(
                `SELECT
                    wheelchair_mobility_accessible,
                    visual_assistance,
                    deaf_sign_support,
                    sensory_friendly,
                    trained_personal_assistant,
                    service_animal_support,
                    medical_equipment_storage
                 FROM accessibility_profiles
                 WHERE user_id = $1`,
                [req.userId]
            ),
            pool.query(
                `WITH selected_activities AS (
                    SELECT activity_id
                    FROM user_activities
                    WHERE user_id = $1
                )
                SELECT
                    (
                        SELECT COUNT(*)::int
                        FROM trip_activities AS ta
                        JOIN selected_activities AS sa ON sa.activity_id = ta.activity_id
                        WHERE ta.trip_id = $2
                    ) AS matching_activities,
                    (SELECT COUNT(*)::int FROM selected_activities) AS selected_count`,
                [req.userId, tripId]
            ),
            pool.query(
                `SELECT id, seats
                 FROM reservations
                 WHERE trip_id = $1
                   AND traveler_id = $2
                   AND status = 'reserved'
                 LIMIT 1`,
                [tripId, req.userId]
            )
        ]);

        const userProfile = profileResult.rows[0] || {};
        const travelerNeeds = ACCESSIBILITY_NEEDS
            .filter(need => userProfile[need.column] === true)
            .map(({ column, label, description }) => ({
                key: column,
                label,
                description
            }));

        const supportsYourNeeds = travelerNeeds.filter(need => row[need.key] === true);

        const { matching_activities = 0, selected_count = 0 } = matchResult.rows[0] || {};
        const matchPercentage = selected_count > 0
            ? Math.round((100 * matching_activities) / selected_count)
            : null;

        const activeReservation = existingRes.rows[0] || null;

        return res.json({
            id: row.id,
            title: row.title,
            description: row.description,
            departure_city: row.departure_city,
            destination: row.destination,
            start_date: row.start_date,
            end_date: row.end_date,
            price_mad: Number(row.price_mad),
            total_spots: row.total_spots,
            spots_left: row.spots_left,
            image_url: row.image_url,
            status: row.status,
            agency_name: row.agency_name,
            accessibility: {
                wheelchair_mobility_accessible: Boolean(row.wheelchair_mobility_accessible),
                visual_assistance: Boolean(row.visual_assistance),
                deaf_sign_support: Boolean(row.deaf_sign_support),
                sensory_friendly: Boolean(row.sensory_friendly),
                trained_personal_assistant: Boolean(row.trained_personal_assistant),
                service_animal_support: Boolean(row.service_animal_support),
                medical_equipment_storage: Boolean(row.medical_equipment_storage)
            },
            activities: activitiesResult.rows,
            itinerary: itineraryResult.rows,
            match_percentage: matchPercentage,
            supports_your_needs: supportsYourNeeds,
            traveler_needs: travelerNeeds,
            already_reserved: Boolean(activeReservation),
            reserved_seats: activeReservation ? activeReservation.seats : 0
        });
    } catch (err) {
        console.error('Failed to load trip details:', err.message);
        return res.status(500).json({ error: 'Could not load trip details.' });
    }
});

export default router;
