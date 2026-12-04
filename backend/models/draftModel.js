import pool from '../config/db.js';

const COLUMNS = `id, title, prompt, status, missing_fields, destination, duration_days, created_at, updated_at`;

// The organizer's drafts, last edited first. status: 'needs_info', 'ready', or undefined for all.
export async function listDrafts(organizerId, status) {
    const result = await pool.query(
        `SELECT ${COLUMNS}
         FROM trip_drafts
         WHERE organizer_id = $1 AND ($2::text IS NULL OR status = $2)
         ORDER BY updated_at DESC, id DESC`,
        [organizerId, status ?? null]
    );
    return result.rows;
}

// how many drafts in each tab of My drafts
export async function countDrafts(organizerId) {
    const result = await pool.query(
        `SELECT COUNT(*)::int AS all,
                COUNT(*) FILTER (WHERE status = 'needs_info')::int AS needs_info,
                COUNT(*) FILTER (WHERE status = 'ready')::int AS ready
         FROM trip_drafts
         WHERE organizer_id = $1`,
        [organizerId]
    );
    return result.rows[0];
}

export async function createDraft({ organizerId, prompt, title }) {
    const result = await pool.query(
        `INSERT INTO trip_drafts (organizer_id, prompt, title)
         VALUES ($1, $2, $3)
         RETURNING ${COLUMNS}`,
        [organizerId, prompt, title]
    );
    return result.rows[0];
}