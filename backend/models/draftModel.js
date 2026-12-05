import pool from '../config/db.js';

// The organizer's drafts, newest first (uses idx_trip_drafts_organizer).
// status: 'needs_info', 'ready' or 'published' for one tab of My drafts; nothing for every draft.
// listing is included so My drafts can show the destination, the days and what's still missing.
export async function listDrafts(organizerId, status) {
    const result = await pool.query(
        `SELECT id, title, prompt, status, listing, created_at, updated_at
         FROM trip_drafts
         WHERE organizer_id = $1 AND ($2::text IS NULL OR status = $2)
         ORDER BY created_at DESC, id DESC`,
        [organizerId, status ?? null]
    );
    return result.rows;
}

// How many drafts are in each tab of My drafts
export async function countDrafts(organizerId) {
    const result = await pool.query(
        `SELECT COUNT(*)::int AS all,
                COUNT(*) FILTER (WHERE status = 'needs_info')::int AS needs_info,
                COUNT(*) FILTER (WHERE status = 'ready')::int AS ready,
                COUNT(*) FILTER (WHERE status = 'published')::int AS published
         FROM trip_drafts
         WHERE organizer_id = $1`,
        [organizerId]
    );
    return result.rows[0];
}

export async function createDraft({ organizerId, prompt, title }, db = pool) {
    const result = await db.query(
        `INSERT INTO trip_drafts (organizer_id, prompt, title)
         VALUES ($1, $2, $3)
         RETURNING id, title, prompt, status, listing, trip_id, created_at, updated_at`,
        [organizerId, prompt, title]
    );
    return result.rows[0];
}

// Only the owner's draft: anyone else gets nothing (the controller turns that into a 404)
export async function getDraft(draftId, organizerId, db = pool, { lock = false } = {}) {
    const result = await db.query(
        `SELECT id, organizer_id, title, prompt, status, listing, trip_id, created_at, updated_at
         FROM trip_drafts
         WHERE id = $1 AND organizer_id = $2
         ${lock ? 'FOR UPDATE' : ''}`,
        [draftId, organizerId]
    );
    return result.rows[0];
}

export async function getMessages(draftId) {
    const result = await pool.query(
        `SELECT id, author, text, created_at
         FROM draft_messages
         WHERE draft_id = $1
         ORDER BY created_at, id`,
        [draftId]
    );
    return result.rows;
}

export async function addMessage(draftId, author, text, db = pool) {
    const result = await db.query(
        `INSERT INTO draft_messages (draft_id, author, text)
         VALUES ($1, $2, $3)
         RETURNING id, author, text, created_at`,
        [draftId, author, text]
    );
    return result.rows[0];
}

// Saves the listing and its status; the chat title follows the listing title once there is one
export async function saveListing(draftId, { listing, status, title }, db = pool) {
    const result = await db.query(
        `UPDATE trip_drafts
         SET listing = $2,
             status = $3,
             title = COALESCE(NULLIF($4, ''), title),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, title, prompt, status, listing, trip_id, created_at, updated_at`,
        [draftId, JSON.stringify(listing), status, title ? String(title).slice(0, 80) : null]
    );
    return result.rows[0];
}

// Searches this organizer's prompts, messages and titles. One row per draft: the prompt or a message
// is preferred as the snippet (it shows more context than the title). Recently edited drafts first.
export async function searchDrafts(organizerId, q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
    const result = await pool.query(
        `SELECT DISTINCT ON (d.id)
                d.id, d.title, d.status, d.updated_at,
                hit.source, hit.text
         FROM trip_drafts AS d
         JOIN LATERAL (
             SELECT 'prompt' AS source, d.prompt AS text, 0 AS rank, d.created_at AS at WHERE d.prompt ILIKE $2
             UNION ALL
             SELECT m.author, m.text, 1, m.created_at
             FROM draft_messages AS m
             WHERE m.draft_id = d.id AND m.text ILIKE $2
             UNION ALL
             SELECT 'title', d.title, 2, d.updated_at WHERE d.title ILIKE $2
         ) AS hit ON true
         WHERE d.organizer_id = $1
         ORDER BY d.id, hit.rank, hit.at DESC`,
        [organizerId, like]
    );
    return result.rows.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 20);
}