import { getOrganizerNotifications, markOrganizerNotificationsRead } from '../models/notificationModel.js';
import { listDrafts, countDrafts, createDraft, addMessage } from '../models/draftModel.js';
import { normalizeListing, validateListing } from '../services/listingAgent.js';
import { destinationPhoto } from '../utils/destinationPhoto.js';
import { runTurn, takeAiCall, aiErrorMessage } from './draftChatController.js';
import { validatePrompt, makeTitle } from '../utils/draftValidation.js';
import { getOrganizerAccount, updateOrganizerAccount } from '../models/organizerModel.js';
import { getOrganizerTrips, countTotals } from '../models/dashboardModel.js';
import { validateOrganizerProfile } from '../validators/organizerProfileValidator.js';

const DRAFT_STATUSES = ['needs_info', 'ready', 'published'];

// Short names for "Missing: dates, price" on My drafts
const MISSING_LABELS = {
    destination: 'destination',
    departure_city: 'departure city',
    start_date: 'start date',
    duration_days: 'number of days',
    price_mad: 'price',
    group_size: 'group size',
    itinerary: 'daily plan',
    accessibility: 'accessibility'
};

// One draft as the sidebar and My drafts need it (the full listing stays on the draft chat page)
function draftSummary(d) {
    const listing = normalizeListing(d.listing ?? {});
    const missing = d.status === 'published' ? [] : validateListing(listing).missing;
    return {
        id: d.id,
        title: d.title,
        prompt: d.prompt,
        status: d.status,
        created_at: d.created_at,
        updated_at: d.updated_at,
        destination: listing.destination,
        duration_days: listing.duration_days,
        missing: missing.map((f) => MISSING_LABELS[f] ?? f),
        photo: destinationPhoto(listing.destination)
    };
}

// GET /api/organizer/drafts                every draft (the sidebar's Chats list uses this too)
// GET /api/organizer/drafts?status=ready   one tab of My drafts
export async function getDrafts(req, res) {
    const { status } = req.query;
    if (status !== undefined && !DRAFT_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Status must be needs_info, ready or published.' });
    }

    try {
        const [drafts, counts] = await Promise.all([listDrafts(req.userId, status), countDrafts(req.userId)]);
        res.status(200).json({ drafts: drafts.map(draftSummary), counts });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong loading your drafts.' });
    }
}

// POST /api/organizer/drafts   body: { prompt }
// Saves the draft and its first message, then runs the first AI turn
export async function saveDraft(req, res) {
    try {
        const { prompt } = req.body ?? {};

        const error = validatePrompt(prompt);
        if (error) {
            return res.status(400).json({ error });
        }

        const clean = prompt.trim();
        const draft = await createDraft({
            organizerId: req.userId,
            prompt: clean,
            title: makeTitle(clean)
        });
        // the prompt is the first message of the chat
        await addMessage(draft.id, 'organizer', clean);

        // first AI turn, so New draft opens straight into the chat. If the AI fails, the draft is
        // still saved and the chat page offers "Try again".
        if (!takeAiCall(req.userId)) {
            return res.status(201).json({ draft, aiError: 'You are sending messages too quickly. Wait a minute, then press "Try again".' });
        }
        try {
            const { draft: saved } = await runTurn(draft);
            res.status(201).json({ draft: { id: saved.id, title: saved.title, prompt: saved.prompt, status: saved.status, created_at: saved.created_at } });
        } catch (err) {
            console.error('AI turn failed:', err.message);
            res.status(201).json({ draft, aiError: aiErrorMessage(err) });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong saving your draft.' });
    }
}

// shape shared by GET and PUT /me
const agencyJson = (a) => ({
    agencyName: a.agency_name,
    contactName: a.contact_name,
    email: a.email,
    city: a.city,
    phone: a.phone
});

// GET /api/organizer/me
export async function getMe(req, res) {
    try {
        const account = await getOrganizerAccount(req.userId);
        if (!account) {
            return res.status(404).json({ error: 'No agency profile found for this account.' });
        }
        res.status(200).json(agencyJson(account));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong loading your agency.' });
    }
}

// PUT /api/organizer/me   body: { agency_name, contact_name, email, city, phone }
export async function updateMe(req, res) {
    const { error, data } = validateOrganizerProfile(req.body);
    if (error) return res.status(400).json({ error });

    try {
        const saved = await updateOrganizerAccount(req.userId, data);
        if (!saved) {
            return res.status(409).json({ error: 'That email is already used by another account.' });
        }
        res.status(200).json(agencyJson(saved));
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong saving your agency.' });
    }
}

// GET /api/organizer/dashboard
export async function getDashboard(req, res) {
    try {
        const trips = await getOrganizerTrips(req.userId);
        res.status(200).json({ totals: countTotals(trips), trips });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong loading your dashboard.' });
    }
}

export async function getNotifications(req, res) {
    try {
        const result = await getOrganizerNotifications(req.userId);
        return res.status(200).json(result);
    } catch (err) {
        console.error('Failed to load organizer notifications:', err);
        return res.status(500).json({ error: 'Could not load your notifications.' });
    }
}

export async function markNotificationsRead(req, res) {
    try {
        await markOrganizerNotificationsRead(req.userId);
        return res.sendStatus(204);
    } catch (err) {
        console.error('Failed to mark notifications as read:', err);
        return res.status(500).json({ error: 'Could not mark notifications as read.' });
    }
}