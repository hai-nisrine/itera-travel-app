import pool from '../config/db.js';

// The organizer's drafts, newest first (uses idx_trip_drafts_organizer)
export async function listDrafts(organizerId) {
    const result = await pool.query(
        `SELECT id, title, prompt, created_at
         FROM trip_drafts
         WHERE organizer_id = $1
         ORDER BY created_at DESC, id DESC`,
        [organizerId]
    );
    return result.rows;
}

export async function createDraft({ organizerId, prompt, title }) {
    const result = await pool.query(
        `INSERT INTO trip_drafts (organizer_id, prompt, title)
         VALUES ($1, $2, $3)
         RETURNING id, title, prompt, created_at`,
        [organizerId, prompt, title]
    );
    return result.rows[0];
}