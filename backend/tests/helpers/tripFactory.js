// Creates a test agency and its own published trips, with dates counted from today,
// so tests never depend on the seeded demo trips (whose dates pass with time).

import { randomUUID } from 'node:crypto';
import pool from '../../config/db.js';

// 'YYYY-MM-DD' for today + n days
export const daysFromToday = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

export async function createTestAgency() {
    const { rows: [user] } = await pool.query(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ('Trip Factory', $1, 'test-only', 'organizer')
        RETURNING id
    `, [`agency-${randomUUID()}@itera.test`]);

    const { rows: [agency] } = await pool.query(`
        INSERT INTO organizer_profiles (user_id, agency_name, contact_name, city, phone)
        VALUES ($1, 'Test Agency', 'Trip Factory', 'Rabat', '+212600000000')
        RETURNING id
    `, [user.id]);

    return {
        id: agency.id,
        // trips first: they don't cascade from the agency
        cleanup: async () => {
            await pool.query('DELETE FROM trips WHERE organizer_id = $1', [agency.id]);
            await pool.query('DELETE FROM users WHERE id = $1', [user.id]);
        }
    };
}

// startIn / days: the trip starts `startIn` days from today and lasts `days` days
export async function createTestTrip(agencyId, {
    title = 'Test trip',
    from = 'Rabat',
    to = 'Ifrane',
    startIn = 10,
    days = 2,
    price = 1000,
    needs = {},
    activities = []
} = {}) {
    const { rows: [trip] } = await pool.query(`
        INSERT INTO trips (organizer_id, title, description, departure_city, destination,
                           start_date, end_date, price_mad, total_spots, spots_left, status)
        VALUES ($1, $2, 'A trip made by a test.', $3, $4, $5, $6, $7, 10, 10, 'published')
        RETURNING id
    `, [agencyId, title, from, to, daysFromToday(startIn), daysFromToday(startIn + days - 1), price]);

    const needKeys = Object.keys(needs);
    await pool.query(
        `INSERT INTO trip_accessibility (trip_id${needKeys.map((k) => ', ' + k).join('')})
         VALUES ($1${needKeys.map((_, i) => `, $${i + 2}`).join('')})`,
        [trip.id, ...needKeys.map((k) => needs[k])]
    );

    if (activities.length) {
        await pool.query(`
            INSERT INTO trip_activities (trip_id, activity_id)
            SELECT $1, id FROM activities WHERE name = ANY($2::text[])
        `, [trip.id, activities]);
    }

    return trip.id;
}