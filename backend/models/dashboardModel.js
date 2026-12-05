import pool from '../config/db.js';

// The organizer's published trips with reserved spots, newest first.
// "Who reserved" stays an empty list until the reservations table (migration 012) is merged.
export async function getOrganizerTrips(userId) {
    const result = await pool.query(
        `SELECT t.id, t.title, t.destination, t.departure_city,
                to_char(t.start_date, 'YYYY-MM-DD') AS start_date,
                to_char(t.end_date, 'YYYY-MM-DD') AS end_date,
                t.price_mad::float AS price_mad,
t.total_spots, t.spots_left, t.image_url,
(
    SELECT COALESCE(json_agg(booking ORDER BY booking.reserved_at DESC, booking.id DESC), '[]'::json)
    FROM (
        SELECT r.id, r.seats, r.created_at AS reserved_at,
               COALESCE(NULLIF(u.display_name, ''), u.name) AS name,
               u.email, COALESCE(u.phone_number, '') AS phone,
               a.additional_info AS note,
               ARRAY_REMOVE(ARRAY[
                   CASE WHEN a.wheelchair_mobility_accessible THEN 'Wheelchair or mobility access' END,
                   CASE WHEN a.visual_assistance THEN 'Visual assistance' END,
                   CASE WHEN a.deaf_sign_support THEN 'Deaf or sign-language support' END,
                   CASE WHEN a.sensory_friendly THEN 'Sensory-friendly' END,
                   CASE WHEN a.trained_personal_assistant THEN 'Trained personal assistant' END,
                   CASE WHEN a.service_animal_support THEN 'Service animal support' END,
                   CASE WHEN a.medical_equipment_storage THEN 'Medical equipment storage' END
               ], NULL) AS needs
        FROM reservations r
        JOIN users u ON u.id = r.traveler_id
        LEFT JOIN accessibility_profiles a ON a.user_id = u.id
        WHERE r.trip_id = t.id AND r.status = 'reserved'
    ) AS booking
) AS reservations         FROM trips t
         JOIN organizer_profiles o ON o.id = t.organizer_id
         WHERE o.user_id = $1 AND t.status = 'published'
         ORDER BY t.start_date DESC`,
        [userId]
    );

    return result.rows.map((trip) => ({
        ...trip,
        spots_reserved: trip.total_spots - trip.spots_left,
    }));
}

export function countTotals(trips) {
    return {
        published_trips: trips.length,
        reservations: trips.reduce((sum, t) => sum + t.reservations.length, 0),
        spots_left: trips.reduce((sum, t) => sum + t.spots_left, 0)
    };
}