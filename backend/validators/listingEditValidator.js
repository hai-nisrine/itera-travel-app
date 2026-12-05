// Checks fields the organizer edits by hand in the listing preview (PATCH /api/organizer/drafts/:id).
// Returns { error } or { changes } with clean values. Empty text means "clear this field".

import { ACCESSIBILITY_FIELDS, ACTIVITIES, LIMITS, TEXT_LIMITS, isValidDate } from '../services/listingAgent.js';

// same limits as the AI's listings (services/listingAgent.js)
const TEXT = TEXT_LIMITS;
const WHOLE = {
    duration_days: [LIMITS.duration_days.min, LIMITS.duration_days.max, 'Number of days'],
    group_size: [LIMITS.group_size.min, LIMITS.group_size.max, 'Group size']
};
const LABELS = {
    title: 'Title', description: 'Description', destination: 'Destination', departure_city: 'Departure city',
    accessibility_notes: 'Accessibility notes'
};

export function validateListingEdit(body = {}) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Send the fields to save.' };
    const changes = {};

    for (const [key, value] of Object.entries(body)) {
        if (key in TEXT) {
            if (value === null) { changes[key] = null; continue; }
            if (typeof value !== 'string') return { error: `${LABELS[key]} must be text.` };
            const clean = value.trim();
            if (clean.length > TEXT[key]) return { error: `${LABELS[key]} is too long (max ${TEXT[key]} characters).` };
            changes[key] = clean || null;
        } else if (key in WHOLE) {
            const [min, max, label] = WHOLE[key];
            if (value === null || value === '') { changes[key] = null; continue; }
            const n = Number(value);
            if (!Number.isInteger(n) || n < min || n > max) return { error: `${label} must be a whole number from ${min} to ${max}.` };
            changes[key] = n;
        } else if (key === 'price_mad') {
            if (value === null || value === '') { changes[key] = null; continue; }
            const n = Number(value);
            const { min, max } = LIMITS.price_mad;
            if (!Number.isFinite(n) || n < min || n > max)
                return { error: `Price must be from ${min} to ${max.toLocaleString('en-US')} MAD.` };
            changes[key] = Math.round(n * 100) / 100;
        } else if (key === 'start_date') {
            if (value === null || value === '') { changes[key] = null; continue; }
            if (!isValidDate(value)) return { error: 'Start date must be a real date (YYYY-MM-DD).' };
            changes[key] = value;
        } else if (key === 'activities') {
            if (!Array.isArray(value) || value.some((a) => !ACTIVITIES.includes(a))) return { error: 'Pick activities from the list.' };
            changes[key] = [...new Set(value)];
        } else if (key === 'accessibility') {
            if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'Accessibility must list each need.' };
            const out = {};
            for (const [field, v] of Object.entries(value)) {
                if (!ACCESSIBILITY_FIELDS.includes(field)) return { error: `Unknown accessibility need: ${field}.` };
                if (!['yes', 'no', 'unknown'].includes(v)) return { error: 'Each need is yes, no or unknown.' };
                out[field] = v;
            }
            changes[key] = out;
        } else {
            return { error: `"${key}" can't be edited.` };
        }
    }

    if (Object.keys(changes).length === 0) return { error: 'Nothing to save.' };
    return { changes };
}
