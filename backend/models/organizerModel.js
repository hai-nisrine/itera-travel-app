import pool from '../config/db.js';

// db defaults to the pool; pass a client to run it inside a transaction
export async function createOrganizerProfile({ user_id, agency_name, contact_name, city, phone }, db = pool) {
    const result = await db.query(
        `INSERT INTO organizer_profiles (user_id, agency_name, contact_name, city, phone)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [user_id, agency_name, contact_name, city, phone]
    );
    return result.rows[0];
}

export async function getOrganizerProfile(userId) {
    const result = await pool.query(
        'SELECT * FROM organizer_profiles WHERE user_id = $1',
        [userId]
    );
    return result.rows[0];
}
