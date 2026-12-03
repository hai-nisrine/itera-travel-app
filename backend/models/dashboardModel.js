import pool from '../config/db.js';

// The organizer's published trips with reserved spots, newest first.
// "Who reserved" stays an empty list until the reservations table (migration 012) is merged.
export async function getOrganizerTrips(userId) {
    const result = await pool.query(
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

    return result.rows.map((trip) => ({
        ...trip,
        spots_reserved: trip.total_spots - trip.spots_left,
        reservations: []
    }));
}

export function countTotals(trips) {
    return {
        published_trips: trips.length,
        reservations: trips.reduce((sum, t) => sum + t.reservations.length, 0),
        spots_left: trips.reduce((sum, t) => sum + t.spots_left, 0)
    };
}