// Draft chat: the organizer and Itera write the listing together, then the organizer publishes it.

import pool from '../config/db.js';
import { getDraft, getMessages, addMessage, saveListing, searchDrafts } from '../models/draftModel.js';
import { createListing, validateListing, normalizeListing, ACCESSIBILITY_FIELDS, todayISO } from '../services/listingAgent.js';
import { validatePrompt } from '../utils/draftValidation.js';
import { validateListingEdit } from '../validators/listingEditValidator.js';
import { destinationPhoto } from '../utils/destinationPhoto.js';

const AI_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 45000;

// ---------- limit on AI calls: 10 a minute per organizer ----------

const AI_CALLS_PER_MINUTE = 10;
const aiCalls = new Map();

export function takeAiCall(organizerId, now = Date.now()) {
    const recent = (aiCalls.get(organizerId) ?? []).filter((t) => now - t < 60000);
    if (recent.length >= AI_CALLS_PER_MINUTE) {
        aiCalls.set(organizerId, recent);
        return false;
    }
    recent.push(now);
    aiCalls.set(organizerId, recent);
    return true;
}

export const resetAiCalls = () => aiCalls.clear();

const TOO_FAST = 'You are sending messages too quickly. Wait a minute, then try again.';

// ---------- shapes sent to the frontend ----------

const draftJson = (d) => ({
    id: d.id,
    title: d.title,
    status: d.status,
    tripId: d.trip_id,
    createdAt: d.created_at,
    updatedAt: d.updated_at
});

function listingView(listingRaw) {
    const listing = normalizeListing(listingRaw ?? {});
    const { missing, problems } = validateListing(listing);
    return { listing, missing, problems, photo: destinationPhoto(listing.destination) };
}

const draftId = (req) => {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : null;
};

// ---------- one AI turn ----------

function withTimeout(promise, ms) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(Error('timeout'), { timeout: true })), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Sends the whole conversation to the AI, saves its reply and the updated listing
export async function runTurn(draft) {
    const messages = await getMessages(draft.id);
    const history = messages.map((m) => ({ role: m.author === 'organizer' ? 'user' : 'assistant', content: m.text }));

    const result = await withTimeout(
        createListing(history, { previousDraft: draft.listing, timeoutMs: AI_TIMEOUT_MS - 5000 }),
        AI_TIMEOUT_MS
    );

    const status = result.status === 'ready' ? 'ready' : 'needs_info';
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const reply = await addMessage(draft.id, 'itera', result.reply, client);
        const saved = await saveListing(draft.id, { listing: result.listing, status, title: result.listing.title }, client);
        await client.query('COMMIT');
        return { reply, draft: saved };
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
    } finally {
        client.release();
    }
}

export function aiErrorMessage(err) {
    if (err?.timeout) return 'Itera took too long to answer. Your message is saved, so press "Try again".';
    return 'Itera couldn\'t answer right now. Your message is saved, so press "Try again".';
}

// ---------- endpoints ----------

// GET /api/organizer/drafts/:id
export async function getDraftChat(req, res) {
    try {
        const id = draftId(req);
        const draft = id && (await getDraft(id, req.userId));
        if (!draft) return res.status(404).json({ error: 'Draft not found.' });

        const messages = await getMessages(draft.id);
        res.status(200).json({ draft: draftJson(draft), messages, ...listingView(draft.listing) });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong loading this draft.' });
    }
}

// POST /api/organizer/drafts/:id/messages   body: { text } or { retry: true } to ask again after an error
export async function postMessage(req, res) {
    try {
        const id = draftId(req);
        const draft = id && (await getDraft(id, req.userId));
        if (!draft) return res.status(404).json({ error: 'Draft not found.' });
        if (draft.status === 'published') return res.status(409).json({ error: 'This trip is published. Published trips are read-only.' });

        const retry = req.body?.retry === true;
        let message = null;

        if (retry) {
            const messages = await getMessages(draft.id);
            if (messages.at(-1)?.author !== 'organizer') return res.status(400).json({ error: 'There is nothing to try again.' });
        } else {
            const error = validatePrompt(req.body?.text);
            if (error) return res.status(400).json({ error: error.replace('trip prompt', 'message') });
        }

        if (!takeAiCall(req.userId)) return res.status(429).json({ error: TOO_FAST });

        // the message is saved first, so it is kept even if the AI fails
        if (!retry) message = await addMessage(draft.id, 'organizer', req.body.text.trim());

        try {
            const { reply, draft: saved } = await runTurn(draft);
            res.status(201).json({ message, reply, draft: draftJson(saved), ...listingView(saved.listing) });
        } catch (err) {
            console.error('AI turn failed:', err.message);
            res.status(err.timeout ? 504 : 502).json({ error: aiErrorMessage(err), message });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong sending your message.' });
    }
}

// PATCH /api/organizer/drafts/:id   body: the listing fields edited by hand
export async function patchDraft(req, res) {
    const { error, changes } = validateListingEdit(req.body);
    if (error) return res.status(400).json({ error });

    try {
        const id = draftId(req);
        const draft = id && (await getDraft(id, req.userId));
        if (!draft) return res.status(404).json({ error: 'Draft not found.' });
        if (draft.status === 'published') return res.status(409).json({ error: 'This trip is published. Published trips are read-only.' });

        const current = normalizeListing(draft.listing ?? {});
        const listing = normalizeListing({
            ...current,
            ...changes,
            accessibility: { ...current.accessibility, ...(changes.accessibility ?? {}) }
        });
        const { isComplete } = validateListing(listing);

        const saved = await saveListing(draft.id, {
            listing,
            status: isComplete ? 'ready' : 'needs_info',
            title: listing.title
        });
        res.status(200).json({ draft: draftJson(saved), ...listingView(saved.listing) });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong saving this draft.' });
    }
}

// POST /api/organizer/drafts/:id/publish
// Creates the trip, its accessibility, activities and itinerary in one transaction, then locks the draft.
export async function publishDraft(req, res) {
    const id = draftId(req);
    if (!id) return res.status(404).json({ error: 'Draft not found.' });

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const draft = await getDraft(id, req.userId, client, { lock: true });
        if (!draft) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Draft not found.' });
        }
        if (draft.status === 'published') {
            await client.query('ROLLBACK');
            return res.status(409).json({ error: 'This trip is already published.' });
        }

        const listing = normalizeListing(draft.listing ?? {});
        const { missing, problems } = validateListing(listing, todayISO());
        if (missing.length || problems.length) {
            await client.query('ROLLBACK');
            const reason = missing.length
                ? `${missing.length} field${missing.length === 1 ? ' is' : 's are'} still missing.`
                : problems[0].problem;
            return res.status(422).json({ error: `This draft can't be published yet. ${reason}`, missing, problems });
        }

        const org = await client.query('SELECT id FROM organizer_profiles WHERE user_id = $1', [req.userId]);
        if (!org.rows[0]) {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Your account has no agency profile.' });
        }

        const title = (listing.title || `${listing.destination} trip`).slice(0, 150);
        const description = (listing.description || draft.prompt).trim();
        const trip = await client.query(
            `INSERT INTO trips (organizer_id, title, description, departure_city, destination,
                                start_date, end_date, price_mad, total_spots, spots_left, image_url, status)
             VALUES ($1, $2, $3, $4, $5, $6::date, $6::date + ($7::int - 1), $8, $9, $9, $10, 'published')
             RETURNING id`,
            [
                org.rows[0].id, title, description,
                listing.departure_city.slice(0, 100), listing.destination.slice(0, 100),
                listing.start_date, listing.duration_days, listing.price_mad, listing.group_size,
                destinationPhoto(listing.destination)
            ]
        );
        const tripId = trip.rows[0].id;

        // "yes" is supported, "no" is not, and anything the agency didn't confirm stays unknown (NULL),
        // which matching treats as not supported
        const toBool = (v) => (v === 'yes' ? true : v === 'no' ? false : null);
        await client.query(
            `INSERT INTO trip_accessibility (trip_id, ${ACCESSIBILITY_FIELDS.join(', ')})
             VALUES ($1, ${ACCESSIBILITY_FIELDS.map((_, i) => `$${i + 2}`).join(', ')})`,
            [tripId, ...ACCESSIBILITY_FIELDS.map((f) => toBool(listing.accessibility[f]))]
        );

        if (listing.activities.length) {
            await client.query(
                `INSERT INTO trip_activities (trip_id, activity_id)
                 SELECT $1, id FROM activities WHERE name = ANY($2::text[])
                 ON CONFLICT DO NOTHING`,
                [tripId, listing.activities]
            );
        }

        const days = new Map();
        for (const d of listing.itinerary) {
            if (Number.isInteger(d?.day) && d.day >= 1 && d.day <= listing.duration_days && d.plan?.trim() && !days.has(d.day))
                days.set(d.day, d.plan.trim());
        }
        for (const [day, plan] of days) {
            await client.query(
                'INSERT INTO trip_itinerary (trip_id, day_number, title, text) VALUES ($1, $2, $3, $4)',
                [tripId, day, `Day ${day}`, plan]
            );
        }

        const saved = await client.query(
            `UPDATE trip_drafts
             SET status = 'published', trip_id = $2, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING id, title, prompt, status, listing, trip_id, created_at, updated_at`,
            [draft.id, tripId]
        );

        await client.query('COMMIT');
        res.status(201).json({ tripId, draft: draftJson(saved.rows[0]), ...listingView(saved.rows[0].listing) });
    } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error(err);
        res.status(500).json({ error: 'Something went wrong publishing this trip.' });
    } finally {
        client.release();
    }
}

// The matching part of a text with some words around it
export function makeSnippet(text, q, before = 40, after = 70) {
    const clean = String(text).replace(/\s+/g, ' ').trim();
    const at = clean.toLowerCase().indexOf(q.toLowerCase());
    if (at < 0) return clean.slice(0, before + after);
    const start = Math.max(0, at - before);
    const end = Math.min(clean.length, at + q.length + after);
    return (start > 0 ? '…' : '') + clean.slice(start, end).trim() + (end < clean.length ? '…' : '');
}

// GET /api/organizer/search?q=
export async function searchChats(req, res) {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) return res.status(400).json({ error: 'Type at least 2 characters.' });
    if (q.length > 100) return res.status(400).json({ error: 'Search is too long.' });

    try {
        const rows = await searchDrafts(req.userId, q);
        res.status(200).json({
            results: rows.map((r) => ({
                draftId: r.id,
                title: r.title,
                status: r.status,
                source: r.source,
                snippet: (r.source === 'itera' ? 'Itera: ' : '') + makeSnippet(r.text, q)
            }))
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong searching your chats.' });
    }
}
