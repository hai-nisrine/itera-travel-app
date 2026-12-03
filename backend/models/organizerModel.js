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

// the profile plus the login email, for the dashboard's "Agency profile"
export async function getOrganizerAccount(userId) {
    const result = await pool.query(
        `SELECT o.agency_name, o.contact_name, o.city, o.phone, u.email
         FROM organizer_profiles o
         JOIN users u ON u.id = o.user_id
         WHERE o.user_id = $1`,
        [userId]
    );
    return result.rows[0];
}

// updates users (name, email, phone) and organizer_profiles together, so they never disagree.
// returns null when the email belongs to another account.
export async function updateOrganizerAccount(userId, { agency_name, contact_name, email, city, phone }) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const taken = await client.query(
            'SELECT 1 FROM users WHERE email = $1 AND id <> $2',
            [email, userId]
        );
        if (taken.rowCount > 0) {
            await client.query('ROLLBACK');
            return null;
        }

        await client.query(
            `UPDATE users
             SET name = $1, email = $2, phone_number = $3, updated_at = CURRENT_TIMESTAMP
             WHERE id = $4`,
            [contact_name, email, phone, userId]
        );
        await client.query(
            `UPDATE organizer_profiles
             SET agency_name = $1, contact_name = $2, city = $3, phone = $4
             WHERE user_id = $5`,
            [agency_name, contact_name, city, phone, userId]
        );

        await client.query('COMMIT');
        return { agency_name, contact_name, email, city, phone };
    } catch (err) {
        await client.query('ROLLBACK');
        // two people saving the same email at the same moment: the UNIQUE index catches it
        if (err.code === '23505') return null;
        throw err;
    } finally {
        client.release();
    }
}