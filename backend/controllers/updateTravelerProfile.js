import pool from '../config/db.js';
import { NEEDS } from '../validators/signupValidator.js';
import { saveAccessibilityProfile } from '../models/accessibilityModel.js';

const limits = {
    username: 100,
    display_name: 100,
    email: 255,
    phone_number: 30,
    additional_info: 2000
};

export async function updateTravelerProfile(req, res) {
    const body = req.body ?? {};
    const profile = {};

    for (const [field, limit] of Object.entries(limits)) {
        const value = body[field];

        if (value !== null && typeof value !== 'string') {
            return res.status(400).json({ error: `Invalid or missing ${field}.` });
        }

        profile[field] = value?.trim() || null;

        if (profile[field]?.length > limit) {
            return res.status(400).json({ error: `${field} is too long.` });
        }
    }

    if (!profile.username) {
        return res.status(400).json({ error: 'Username is required.' });
    }

    if (!profile.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
        return res.status(400).json({ error: 'Enter a valid email address.' });
    }

    profile.email = profile.email.toLowerCase();
    profile.needs = {};

    for (const key of NEEDS) {
        if (typeof body.needs?.[key] !== 'boolean') {
            return res.status(400).json({ error: 'Include all seven accessibility choices.' });
        }
        profile.needs[key] = body.needs[key];
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const result = await client.query(
            `UPDATE users
             SET name = $2, display_name = $3, email = $4,
                 phone_number = $5, updated_at = NOW()
             WHERE id = $1 AND role = 'traveler'`,
            [req.userId, profile.username, profile.display_name,
             profile.email, profile.phone_number]
        );

        if (result.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Traveler profile not found.' });
        }

        await saveAccessibilityProfile({
            user_id: req.userId,
            ...profile.needs,
            additional_info: profile.additional_info
        }, client);

        await client.query('COMMIT');
        return res.json({ profile });
    } catch (error) {
        await client.query('ROLLBACK');

        if (error.code === '23505') {
            return res.status(409).json({ error: 'Username or email is already taken.' });
        }

        console.error(error);
        return res.status(500).json({ error: 'Could not save your profile.' });
    } finally {
        client.release();
    }
}
