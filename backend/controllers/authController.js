import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { findUserByEmail, findUserById, createUser } from '../models/userModel.js';
import { getAccessibilityProfile, saveAccessibilityProfile } from '../models/accessibilityModel.js';
import { createOrganizerProfile, getOrganizerProfile } from '../models/organizerModel.js';
import { validateSignup } from '../validators/signupValidator.js';

const SALT_ROUNDS = 10;

const normalizeEmail = (email) => String(email).trim().toLowerCase();

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

function signToken(user) {
    return jwt.sign(
        { userId: user.id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
}

// traveler -> accessibility profile, organizer -> organizer profile
async function loadProfile(user) {
    if (user.role === 'traveler') return (await getAccessibilityProfile(user.id)) ?? null;
    if (user.role === 'organizer') return (await getOrganizerProfile(user.id)) ?? null;
    return null;
}

export async function signup(req, res) {
    const { error, data } = validateSignup(req.body);
    if (error) return res.status(400).json({ error });

    const client = await pool.connect();
    try {
        const existing = await findUserByEmail(data.email);
        if (existing) {
            return res.status(409).json({ error: 'Email already registered.' });
        }

        const password_hash = await bcrypt.hash(data.password, SALT_ROUNDS);

        // user + profile are saved together: if the profile fails, the user is rolled back
        await client.query('BEGIN');

        let user;
        let profile;
        if (data.role === 'traveler') {
            user = await createUser(
                { name: data.name, email: data.email, phone_number: data.phone_number, password_hash, role: 'traveler' },
                client
            );
            profile = await saveAccessibilityProfile(
                { user_id: user.id, ...data.needs, additional_info: data.additional_info },
                client
            );
        } else {
            user = await createUser(
                { name: data.contact_name, email: data.email, phone_number: data.phone, password_hash, role: 'organizer' },
                client
            );
            profile = await createOrganizerProfile(
                { user_id: user.id, agency_name: data.agency_name, contact_name: data.contact_name, city: data.city, phone: data.phone },
                client
            );
        }

        await client.query('COMMIT');
        res.status(201).json({ token: signToken(user), user: publicUser(user), profile });
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        if (err.code === '23505') {
            return res.status(409).json({ error: 'Email already registered.' });
        }
        console.error(err);
        res.status(500).json({ error: 'Something went wrong during signup.' });
    } finally {
        client.release();
    }
}

export async function login(req, res) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        const user = await findUserByEmail(normalizeEmail(email));
        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const profile = await loadProfile(user);
        res.status(200).json({ token: signToken(user), user: publicUser(user), profile });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong during login.' });
    }
}

export async function me(req, res) {
    try {
        const user = await findUserById(req.userId);
        if (!user) return res.status(401).json({ error: 'User no longer exists.' });

        const profile = await loadProfile(user);
        res.status(200).json({ user: publicUser(user), profile });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong loading your account.' });
    }
}
