// Checks a signup body and returns { error } or { data } with clean values.
// Kept free of the database so it can be unit tested in CI.

export const NEEDS = [
    'wheelchair_mobility_accessible',
    'visual_assistance',
    'deaf_sign_support',
    'sensory_friendly',
    'trained_personal_assistant',
    'service_animal_support',
    'medical_equipment_storage'
];

const text = (v) => (typeof v === 'string' ? v.trim() : '');

// same limits as the database columns, so long input gets a clear 400 instead of a 500
const MAX = { name: 100, email: 255, phone: 30, agency_name: 150, city: 100, additional_info: 2000 };
const LABELS = { name: 'Name', email: 'Email', phone: 'Phone', agency_name: 'Agency name', city: 'City', additional_info: 'Additional info' };
const tooLong = (fields) => Object.entries(fields).find(([key, value]) => value && value.length > MAX[key]);

// name@domain.tld, with a real ending like .com or .ma
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

// digits with an optional leading +; spaces, dashes, dots and brackets are allowed between them.
// 8 to 15 digits covers Moroccan numbers (0612345678, +212612345678) and international ones.
export function isValidPhone(value) {
    if (!/^\+?[0-9\s\-.()]+$/.test(value)) return false;
    const digits = value.replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 15;
}

export function validateSignup(body = {}) {
    const role = body.role ?? 'traveler';
    if (role !== 'traveler' && role !== 'organizer') {
        return { error: 'Role must be traveler or organizer.' };
    }

    const email = text(body.email).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) return { error: 'Email and password are required.' };
    if (password.length < 8) return { error: 'Password must be at least 8 characters.' };
    if (email.length > MAX.email) return { error: 'Email is too long.' };
    if (!EMAIL_PATTERN.test(email)) return { error: 'Enter a valid email address, like name@example.com.' };

    if (role === 'traveler') {
        const name = text(body.name);
        if (!name) return { error: 'Name is required.' };
        const phone_number = text(body.phone_number);
        if (!phone_number) return { error: 'Phone number is required.' };
        if (!isValidPhone(phone_number)) return { error: 'Enter a valid phone number, like +212 6 12 34 56 78.' };
        const additional_info = text(body.additional_info);
        const long = tooLong({ name, phone: phone_number, additional_info });
        if (long) return { error: `${LABELS[long[0]]} is too long.` };

        const needs = {};
        for (const key of NEEDS) needs[key] = body.needs?.[key] === true;

        return {
            data: {
                role,
                email,
                password,
                name,
                phone_number,
                needs,
                additional_info: additional_info || null
            }
        };
    }

    const agency_name = text(body.agency_name);
    const contact_name = text(body.contact_name);
    const city = text(body.city);
    const phone = text(body.phone);
    if (!agency_name || !contact_name || !city || !phone) {
        return { error: 'Agency name, your name, city and phone are required.' };
    }
    if (!isValidPhone(phone)) return { error: 'Enter a valid phone number, like +212 6 12 34 56 78.' };
    const long = tooLong({ agency_name, name: contact_name, city, phone });
    if (long) return { error: `${LABELS[long[0]]} is too long.` };

    return { data: { role, email, password, agency_name, contact_name, city, phone } };
}
