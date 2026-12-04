import pool from '../config/db.js';

const ACCESSIBILITY_COLUMNS = [
    'wheelchair_mobility_accessible',
    'visual_assistance',
    'deaf_sign_support',
    'sensory_friendly',
    'trained_personal_assistant',
    'service_animal_support',
    'medical_equipment_storage'
];

export class ReservationError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

export async function createReservation({ tripId, travelerId, seats }) {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const tripRes = await client.query(
            `SELECT
                t.id,
                t.organizer_id,
                t.title,
                t.price_mad,
                t.spots_left,
                t.status,
                t.start_date,
                a.wheelchair_mobility_accessible,
                a.visual_assistance,
                a.deaf_sign_support,
                a.sensory_friendly,
                a.trained_personal_assistant,
                a.service_animal_support,
                a.medical_equipment_storage
             FROM trips AS t
             LEFT JOIN trip_accessibility AS a ON a.trip_id = t.id
             WHERE t.id = $1
             FOR UPDATE OF t`,
            [tripId]
        );

        if (tripRes.rows.length === 0 || tripRes.rows[0].status !== 'published') {
            throw new ReservationError(404, 'Trip not found.');
        }

        const trip = tripRes.rows[0];

        const upcomingRes = await client.query(
            `SELECT ($1::date >= CURRENT_DATE) AS is_upcoming`,
            [trip.start_date]
        );
        if (!upcomingRes.rows[0]?.is_upcoming) {
            throw new ReservationError(409, 'This trip is no longer open for reservations.');
        }

        const profileRes = await client.query(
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
            [travelerId]
        );

        const travelerProfile = profileRes.rows[0] || {};
        const unsupportedNeeds = ACCESSIBILITY_COLUMNS.filter(
            (col) => travelerProfile[col] === true && trip[col] !== true
        );

        if (unsupportedNeeds.length > 0) {
            throw new ReservationError(
                422,
                'This trip does not support all of your accessibility needs.'
            );
        }

        const existingRes = await client.query(
            `SELECT id
             FROM reservations
             WHERE trip_id = $1
               AND traveler_id = $2
               AND status = 'reserved'`,
            [tripId, travelerId]
        );

        if (existingRes.rows.length > 0) {
            throw new ReservationError(409, 'You already have an active reservation for this trip.');
        }

        if (trip.spots_left < seats) {
            throw new ReservationError(409, 'Not enough spots left on this trip.');
        }

        const insertRes = await client.query(
            `INSERT INTO reservations (trip_id, traveler_id, seats, status)
             VALUES ($1, $2, $3, 'reserved')
             RETURNING id, trip_id, traveler_id, seats, status, created_at`,
            [tripId, travelerId, seats]
        );

        const updatedTripRes = await client.query(
            `UPDATE trips
             SET spots_left = spots_left - $1
             WHERE id = $2
             RETURNING spots_left`,
            [seats, tripId]
        );

        const notifTableRes = await client.query(
            `SELECT to_regclass('public.notifications') AS table_name`
        );
        if (notifTableRes.rows[0]?.table_name) {
            await client.query(
                `INSERT INTO notifications (organizer_id, reservation_id)
                 VALUES ($1, $2)`,
                [trip.organizer_id, insertRes.rows[0].id]
            );
        }

        await client.query('COMMIT');

        const reservation = insertRes.rows[0];
        return {
            id: reservation.id,
            trip_id: reservation.trip_id,
            traveler_id: reservation.traveler_id,
            seats: reservation.seats,
            status: reservation.status,
            created_at: reservation.created_at,
            spots_left: updatedTripRes.rows[0].spots_left,
            total_mad: Number(trip.price_mad) * reservation.seats
        };
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

export async function getUserReservations(travelerId) {
    const { rows } = await pool.query(
        `SELECT
            r.id,
            r.trip_id,
            r.seats,
            r.status,
            r.created_at,
            (r.seats * t.price_mad)::numeric(10, 2) AS total_mad,
            t.title,
            t.destination,
            t.departure_city,
            to_char(t.start_date, 'YYYY-MM-DD') AS start_date,
            to_char(t.end_date, 'YYYY-MM-DD') AS end_date,
            t.price_mad,
            t.image_url,
            o.agency_name,
            ARRAY(
                SELECT entry.key
                FROM jsonb_each(to_jsonb(a) - 'trip_id') AS entry
                WHERE entry.value = 'true'::jsonb
                ORDER BY entry.key
            ) AS supported_needs,
            (t.end_date >= CURRENT_DATE) AS is_upcoming
         FROM reservations AS r
         JOIN trips AS t ON t.id = r.trip_id
         JOIN organizer_profiles AS o ON o.id = t.organizer_id
         LEFT JOIN trip_accessibility a ON a.trip_id = t.id
         WHERE r.traveler_id = $1
         ORDER BY t.start_date ASC, r.created_at DESC`,
        [travelerId]
    );

    const upcoming = [];
    const past = [];

    for (const row of rows) {
        const formatted = {
            id: row.id,
            trip_id: row.trip_id,
            seats: row.seats,
            status: row.status,
            created_at: row.created_at,
            total_mad: Number(row.total_mad),
            price_mad: Number(row.price_mad),
            title: row.title,
            destination: row.destination,
            departure_city: row.departure_city,
            start_date: row.start_date,
            end_date: row.end_date,
            image_url: row.image_url,
            agency_name: row.agency_name,
            supported_needs: row.supported_needs
        };

        if (row.is_upcoming && row.status === 'reserved') {
            upcoming.push(formatted);
        } else {
            past.push(formatted);
        }
    }

    return { upcoming, past };
}
