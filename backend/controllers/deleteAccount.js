import bcrypt from 'bcrypt';
import pool from '../config/db.js';

// A traveler deletes their own account. They confirm with their password.
// Seats on upcoming trips go back to the trip first, then the user row is deleted:
// the accessibility profile, preferences, reservations and the agency's notifications
// about them are removed with it (ON DELETE CASCADE).
export async function deleteAccount(req, res) {
    const password = req.body?.password;
    if (typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'Enter your password to delete your account.' });
    }

    const client = await pool.connect();
    try {
        const { rows } = await client.query(
            'SELECT id, password_hash FROM users WHERE id = $1',
            [req.userId]
        );
        if (!rows.length) {
            return res.status(404).json({ error: 'Account not found.' });
        }
        // 400, not 401: a 401 would log the traveler out before they can retry
        if (!(await bcrypt.compare(password, rows[0].password_hash))) {
            return res.status(400).json({ error: 'That password is not correct.' });
        }

        await client.query('BEGIN');
        await client.query(
            `UPDATE trips t
             SET spots_left = t.spots_left + r.seats
             FROM reservations r
             WHERE r.trip_id = t.id
               AND r.traveler_id = $1
               AND r.status = 'reserved'
               AND t.end_date >= CURRENT_DATE`,
            [req.userId]
        );
        await client.query('DELETE FROM users WHERE id = $1', [req.userId]);
        await client.query('COMMIT');

        return res.json({ deleted: true });
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('Failed to delete account:', error.message);
        return res.status(500).json({ error: 'Could not delete your account. Please try again.' });
    } finally {
        client.release();
    }
}
