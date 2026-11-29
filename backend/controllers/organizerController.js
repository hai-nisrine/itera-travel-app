import { listDrafts, createDraft } from '../models/draftModel.js';
import { validatePrompt, makeTitle } from '../utils/draftValidation.js';
import { getOrganizerProfile } from '../models/organizerModel.js';

// GET /api/organizer/drafts
export async function getDrafts(req, res) {
    try {
        const drafts = await listDrafts(req.userId);
        res.status(200).json({ drafts });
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

// GET /api/organizer/me
export async function getMe(req, res) {
    try {
        const profile = await getOrganizerProfile(req.userId);
        if (!profile) {
            return res.status(404).json({ error: 'No agency profile found for this account.' });
        }
        res.status(200).json({
            agencyName: profile.agency_name,
            contactName: profile.contact_name
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Something went wrong loading your agency.' });
    }
}