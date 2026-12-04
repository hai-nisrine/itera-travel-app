import pool from '../config/db.js';

// same labels as the trip details page
const NEED_LABELS = {
    wheelchair_mobility_accessible: 'Wheelchair & mobility access',
    visual_assistance: 'Visual assistance',
    deaf_sign_support: 'Deaf / sign language support',
    sensory_friendly: 'Sensory-friendly',
    trained_personal_assistant: 'Trained personal assistant',
    service_animal_support: 'Service animal support',
    medical_equipment_storage: 'Medical equipment storage'
};

// The organizer's published trips, newest first, each with its active reservations ("Who reserved").
export async function getOrganizerTrips(userId) {
    const tripsResult = await pool.query(
        `SELECT t.id, t.title, t.destination, t.departure_city,
                to_char(t.start_date, 'YYYY-MM-DD') AS start_date,
                to_char(t.end_date, 'YYYY-MM-DD') AS end_date,
                t.price_mad::float AS price_mad,
                t.total_spots, t.spots_left, t.image_url
         FROM trips t
         JOIN organizer_profiles o ON o.id = t.organizer_id
         WHERE o.user_id = $1 AND t.status = 'published'
         ORDER BY t.start_date DESC`,
        [userId]
    );
    const trips = tripsResult.rows;
    if (trips.length === 0) return [];

    // one query for every reservation on these trips (cancelled ones left out)
    const reservationsResult = await pool.query(
        `SELECT r.id, r.trip_id, r.seats, r.created_at AS reserved_at,
                COALESCE(NULLIF(u.display_name, ''), u.name) AS name,
                u.email, u.phone_number AS phone,
                a.additional_info AS note,
                to_jsonb(a) AS profile
         FROM reservations r
         JOIN users u ON u.id = r.traveler_id
         LEFT JOIN accessibility_profiles a ON a.user_id = u.id
         WHERE r.trip_id = ANY($1::int[]) AND r.status = 'reserved'
         ORDER BY r.created_at DESC`,
        [trips.map((t) => t.id)]
    );

    const byTrip = new Map(trips.map((t) => [t.id, []]));
    for (const r of reservationsResult.rows) {
        const profile = r.profile || {};
        byTrip.get(r.trip_id).push({
            id: r.id,
            name: r.name,
            email: r.email,
            phone: r.phone,
            seats: r.seats,
            needs: Object.keys(NEED_LABELS).filter((k) => profile[k] === true).map((k) => NEED_LABELS[k]),
            note: r.note || null,
            reserved_at: r.reserved_at
        });
    }

    return trips.map((trip) => ({
        ...trip,
        spots_reserved: trip.total_spots - trip.spots_left,
        reservations: byTrip.get(trip.id)
    }));
}

export function countTotals(trips) {
    return {
        published_trips: trips.length,
        reservations: trips.reduce((sum, t) => sum + t.reservations.length, 0),
        spots_left: trips.reduce((sum, t) => sum + t.spots_left, 0)
    };
}