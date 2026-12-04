import { listDrafts, countDrafts, createDraft } from '../models/draftModel.js';
import { validatePrompt, makeTitle } from '../utils/draftValidation.js';
import { getOrganizerAccount, updateOrganizerAccount } from '../models/organizerModel.js';
import { getOrganizerTrips, countTotals } from '../models/dashboardModel.js';
import { validateOrganizerProfile } from '../validators/organizerProfileValidator.js';

const DRAFT_STATUSES = ['needs_info', 'ready'];

// GET /api/organizer/drafts            all drafts (also used for the Chats list in the sidebar)
// GET /api/organizer/drafts?status=ready   only one tab of My drafts
export async function getDrafts(req, res) {
    const { status } = req.query;
    if (status !== undefined && !DRAFT_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Status must be needs_info or ready.' });
    }

    try {
        const [drafts, counts] = await Promise.all([
            listDrafts(req.userId, status),
            countDrafts(req.userId)
        ]);
        res.status(200).json({ drafts, counts });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong loading your drafts.' });
    }
}

// POST /api/organizer/drafts   body: { prompt }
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

        res.status(201).json({ draft });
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