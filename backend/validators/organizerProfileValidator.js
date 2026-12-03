// Checks the body of PUT /api/organizer/me and returns { error } or { data } with clean values.
// Same limits as agency sign-up. No database here, so it can be unit tested in CI.

const MAX = { agency_name: 150, contact_name: 100, email: 255, city: 100, phone: 30 };
const LABELS = { agency_name: 'Agency name', contact_name: 'Your name', email: 'Email', city: 'City', phone: 'Phone' };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (v) => (typeof v === 'string' ? v.trim() : '');

export function validateOrganizerProfile(body = {}) {
    const data = {
        agency_name: text(body.agency_name),
        contact_name: text(body.contact_name),
        email: text(body.email).toLowerCase(),
        city: text(body.city),
        phone: text(body.phone)
    };

    const empty = Object.keys(MAX).find((key) => !data[key]);
    if (empty) return { error: `${LABELS[empty]} is required.` };

    const long = Object.keys(MAX).find((key) => data[key].length > MAX[key]);
    if (long) return { error: `${LABELS[long]} is too long.` };

    if (!EMAIL_PATTERN.test(data.email)) return { error: 'Enter a valid email address.' };

    return { data };
}