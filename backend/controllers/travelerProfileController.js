
import pool from '../config/db.js';
import { NEEDS } from '../validators/signupValidator.js';

export async function getTravelerProfile(req, res) {
    try {
        const result = await pool.query(
            `SELECT u.name AS username, u.display_name, u.email, u.phone_number,
                    a.additional_info, ${NEEDS.map(key => `a.${key}`).join(', ')}
             FROM users u
             LEFT JOIN accessibility_profiles a ON a.user_id = u.id
             WHERE u.id = $1 AND u.role = 'traveler'`,
            [req.userId]
        );

        const row = result.rows[0];
        if (!row) {
            return res.status(404).json({ error: 'Traveler profile not found.' });
        }

        const needs = {};
        for (const key of NEEDS) {
            needs[key] = row[key] === true;
        }

        return res.json({
            profile: {
                username: row.username,
                display_name: row.display_name,
                email: row.email,
                phone_number: row.phone_number,
                needs,
                additional_info: row.additional_info
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'Could not load your profile.' });
    }
}
