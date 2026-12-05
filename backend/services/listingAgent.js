// The organizer agent, moved from itera-poc-agent/organizer into the backend.
// conversation -> AI drafts the listing -> code validates -> questions about what's missing.
// It never publishes: publishing only happens in the publish endpoint, after the organizer clicks Publish.
//
// LLM_PROVIDER=gemini | openai uses the real AI (keys in environment variables only).
// LLM_PROVIDER=mock (the default, and what CI uses) reads the messages with simple rules and never calls an API.

import { callLLM } from './llm.js';

// ---------- the agreed listing fields (change them HERE only) ----------

// Same 7 columns as accessibility_profiles and trip_accessibility
export const ACCESSIBILITY_FIELDS = [
    'wheelchair_mobility_accessible',
    'visual_assistance',
    'deaf_sign_support',
    'sensory_friendly',
    'trained_personal_assistant',
    'service_animal_support',
    'medical_equipment_storage'
];

export const ACCESSIBILITY_LABELS = {
    wheelchair_mobility_accessible: 'Wheelchair & mobility access',
    visual_assistance: 'Visual assistance',
    deaf_sign_support: 'Deaf / sign language support',
    sensory_friendly: 'Sensory-friendly',
    trained_personal_assistant: 'Trained personal assistant',
    service_animal_support: 'Service animal support',
    medical_equipment_storage: 'Medical equipment storage'
};

// Same names as the activities table
export const ACTIVITIES = [
    'adventure', 'beach', 'city', 'culture', 'desert', 'food', 'hiking',
    'history', 'museums', 'nature', 'photography', 'relaxation', 'shopping', 'stargazing'
];

// The limits every listing must respect, whether the AI or the organizer filled the field.
// The hand-edit validator and the publish check both read them from here.
export const LIMITS = {
    duration_days: { min: 1, max: 60, label: 'number of days', unit: 'days' },
    group_size: { min: 1, max: 200, label: 'group size', unit: 'travelers' },
    price_mad: { min: 1, max: 1000000, label: 'price per person', unit: 'MAD' }
};

export const TEXT_LIMITS = { title: 150, description: 2000, destination: 100, departure_city: 100, accessibility_notes: 1000 };

// group_size becomes the trip's total spots, so it is required too
export const REQUIRED_FIELDS = ['destination', 'departure_city', 'start_date', 'duration_days', 'price_mad', 'group_size'];

// How each missing field is named to the organizer
export const FIELD_LABELS = {
    title: 'title',
    destination: 'destination',
    departure_city: 'departure city',
    start_date: 'start date',
    duration_days: 'number of days',
    price_mad: 'price per person',
    group_size: 'group size',
    itinerary: 'the plan for each day',
    accessibility: 'which accessibility needs the trip supports'
};

const FALLBACK_QUESTIONS = {
    destination: 'Where in Morocco does the trip go?',
    departure_city: 'Which Moroccan city does the trip leave from?',
    start_date: 'What is the exact start date?',
    duration_days: 'How many days does the trip last?',
    price_mad: 'What is the price per person, in MAD?',
    group_size: 'How many travelers can join?',
    itinerary: 'What happens on each day? One line per day is enough (Day 1: …, Day 2: …).',
    accessibility:
        'Which needs does the trip support? For example wheelchair access, sign language, a guide for blind travelers, ' +
        'service animals or medical equipment storage.'
};

// ---------- the JSON shape the AI must answer with ----------

// OpenAI strict mode: every object lists ALL its keys as required and allows no extra keys.
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const nullable = (type, description) => ({ type: [type, 'null'], ...(description && { description }) });
const str = (description) => ({ type: 'string', ...(description && { description }) });
const yesNoUnknown = { type: 'string', enum: ['yes', 'no', 'unknown'] };

export const AGENT_RESPONSE_SCHEMA = obj({
    off_topic: { type: 'boolean' },
    listing: obj({
        title: nullable('string'),
        description: nullable('string', 'Two or three sentences for travelers, using only facts the organizer gave'),
        destination: nullable('string', 'Moroccan city or place the trip goes to'),
        departure_city: nullable('string', 'Moroccan city the trip leaves from'),
        start_date: nullable('string', 'YYYY-MM-DD'),
        duration_days: nullable('integer'),
        price_mad: nullable('number', 'price per person in MAD'),
        group_size: nullable('integer', 'how many travelers can join'),
        activities: { type: 'array', items: { type: 'string', enum: ACTIVITIES } },
        itinerary: { type: 'array', items: obj({ day: { type: 'integer' }, plan: str() }) },
        accessibility: obj(Object.fromEntries(ACCESSIBILITY_FIELDS.map((f) => [f, yesNoUnknown]))),
        accessibility_notes: nullable('string', 'Extra accessibility details in the organizer\'s words')
    }),
    suggestions: {
        type: 'array',
        items: obj({
            field: str(),
            problem: str('what is wrong'),
            suggested_change: str(),
            impact_on_travelers: str('how this affects travelers, especially disabled travelers')
        })
    },
    questions: { type: 'array', items: obj({ field: str(), question: str() }) }
});

// ---------- the agent's instructions ----------

export function buildSystemPrompt(today, currentListing) {
    return `You help travel agencies create trip listing DRAFTS for Itera,
a platform for accessible group travel in Morocco aimed at disabled travelers.
Today's date is ${today}.

YOUR ONLY JOB: turn the organizer's messages into one trip listing draft.
You never publish. The organizer reviews the draft and publishes it themselves.

EXTRACTION RULES
- Fill a field ONLY if the organizer clearly stated it. Otherwise use null.
- NEVER guess or invent trip details. "cheap" is not a price. "a few people" is not a group size.
- NEVER change the price, dates or destination the organizer gave. If one looks wrong, keep it and add a suggestion.
- All trips start and end in Morocco. departure_city and destination must be places in Morocco.
- Write city names in plain English spelling without accents, the way travelers search for them: Fes, Meknes, Marrakech, Tangier, Casablanca.
- Dates: start_date is YYYY-MM-DD. "Nov 10-13" means start_date = the 10th and duration_days = 4.
  Without a year, use the next future occurrence. "mid December" is not an exact date: keep it null and ask.
- price_mad is per person in Moroccan dirhams. "3,000 MAD", "3k", "3000dh" all mean 3000.
- group_size is how many travelers can join. "around 10 ppl", "10 travelers", "max 10" all mean 10.
- Limits: ${Object.values(LIMITS).map((l) => `${l.label} ${l.min} to ${l.max} ${l.unit}`).join('; ')}.
  If the organizer gives a value outside a limit, still return it as given; Itera will explain the limit and ask again.
- itinerary: one entry per day the organizer described, in their words. Empty if none was given.
- activities may only use: ${ACTIVITIES.join(', ')}. Only pick activities the organizer described.
- If no title is given, write a short factual one from the stated facts (e.g. "Merzouga Desert Escape").
- description: two or three plain sentences for travelers, built only from stated facts. Null if there is too little to say.
- Keep every value of the CURRENT DRAFT below unless the organizer changes it.

ACCESSIBILITY RULES (most important)
- Fields: ${ACCESSIBILITY_FIELDS.join(', ')}. Each is "yes", "no" or "unknown".
- Set "yes" or "no" ONLY for an accommodation the organizer explicitly named.
- Explicit claims DO count. Examples:
  "wheelchair ok", "wheelchair accessible", "has a ramp", "adapted 4x4", "bus with a lift" -> wheelchair_mobility_accessible = "yes"
  "sign language guide" -> deaf_sign_support = "yes"; "guide dogs welcome" -> service_animal_support = "yes"
  "fridge for medication" -> medical_equipment_storage = "yes"; "not wheelchair accessible" -> wheelchair_mobility_accessible = "no"
- Vague claims like "accessible", "fully accessible", "disabled-friendly" do NOT name an accommodation:
  keep every field "unknown" and ask which specific accommodations the trip provides.
- If an explicit claim clearly contradicts the trip itself (e.g. wheelchair accessible + mountain summit),
  keep that field "unknown" and add a suggestion explaining the conflict.
- Every accommodation the organizer did not mention stays "unknown". Unknown always counts as "no" for travelers.
- Put extra accessibility details (e.g. "camp bathrooms not confirmed step-free") in accessibility_notes. Otherwise null.

QUESTIONS
- Ask about every required field that is still null: ${REQUIRED_FIELDS.join(', ')}.
- The itinerary needs one entry for every day of the trip. If days are missing, ask what happens on them.
- If no accessibility field is "yes", ask which specific accommodations the trip provides (field = "accessibility").
- Ask at most 3 questions, grouped, most important first. Ask nothing about fields that are already filled.

SUGGESTIONS
- When something looks wrong or contradictory, add a suggestion with:
  problem = what is wrong; suggested_change = what to change; impact_on_travelers = how it affects travelers.
- Do not add suggestions when nothing is wrong.

OFF-TOPIC
If the message is not about creating or editing a trip listing, set off_topic = true and return the current draft unchanged.

CURRENT DRAFT (JSON)
${JSON.stringify(currentListing ?? {})}`;
}

// ---------- plain-code checks ----------

const isEmpty = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);

// true only for a real calendar date in YYYY-MM-DD format (rejects 2026-02-31)
export function isValidDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

/**
 * missing: required fields with no value (accessibility counts as missing while nothing is "yes" or "no")
 * problems: values that are there but can't be published, written as suggestions
 */
export function validateListing(listing, today = todayISO()) {
    const missing = REQUIRED_FIELDS.filter((f) => isEmpty(listing?.[f]));

    // every day of the trip needs a plan (trip details shows one itinerary entry per day)
    const plannedDays = new Set((listing?.itinerary ?? []).filter((d) => d?.plan?.trim()).map((d) => d.day));
    const days = Number.isInteger(listing?.duration_days) && listing.duration_days >= 1 ? listing.duration_days : 0;
    const everyDay = days > 0 && Array.from({ length: days }, (_, i) => i + 1).every((d) => plannedDays.has(d));
    if (!everyDay) missing.push('itinerary');

    const access = listing?.accessibility ?? {};
    const confirmed = ACCESSIBILITY_FIELDS.filter((f) => ['yes', 'no'].includes(access[f]));
    if (confirmed.length === 0) missing.push('accessibility');

    const problems = [];
    const add = (field, problem, suggested_change, impact_on_travelers) =>
        problems.push({ field, problem, suggested_change, impact_on_travelers, source: 'code' });

    if (confirmed.length > 0 && !ACCESSIBILITY_FIELDS.some((f) => access[f] === 'yes'))
        add('accessibility', 'The trip does not support any accessibility need yet.',
            'Confirm at least one need the trip supports.',
            'Itera only shows trips to travelers whose needs they support, so nobody would see this trip.');
    if (listing?.start_date && !isValidDate(listing.start_date))
        add('start_date', `The start date "${listing.start_date}" is not a valid date.`, 'Give the exact start date.',
            'Travelers cannot see when the trip happens, so they cannot plan or reserve it.');
    else if (listing?.start_date && listing.start_date < today)
        add('start_date', `The start date ${listing.start_date} is in the past.`, 'Use a future start date.',
            'Travelers cannot reserve a trip that has already started.');
    const IMPACT = {
        duration_days: 'Travelers rely on the duration to plan time off, care and medication.',
        group_size: 'Travelers can only reserve spots that exist, and support staff is planned per traveler.',
        price_mad: 'Travelers filter trips by budget; a wrong price shows the trip to the wrong people.'
    };
    for (const [field, { min, max, label, unit }] of Object.entries(LIMITS)) {
        const value = listing?.[field];
        if (value == null) continue;
        const whole = field !== 'price_mad';
        const fmt = (n) => Number(n).toLocaleString('en-US');
        if (!Number.isFinite(value) || (whole && !Number.isInteger(value)))
            add(field, `The ${label} must be a ${whole ? 'whole ' : ''}number.`, `Give a ${label} from ${fmt(min)} to ${fmt(max)} ${unit}.`, IMPACT[field]);
        else if (value < min || value > max)
            add(field, `The ${label} is ${fmt(value)} ${unit}, but it must be from ${fmt(min)} to ${fmt(max)} ${unit}.`,
                `Change it to a value in that range.`, IMPACT[field]);
    }
    for (const [field, max] of Object.entries(TEXT_LIMITS)) {
        if (typeof listing?.[field] === 'string' && listing[field].length > max)
            add(field, `The ${FIELD_LABELS[field] ?? field.replace('_', ' ')} is longer than ${max} characters.`, 'Shorten it.',
                'Long text gets cut off on the trip page.');
    }
    const lastPlannedDay = Math.max(0, ...(listing?.itinerary ?? []).map((d) => d.day));
    if (Number.isInteger(listing?.duration_days) && lastPlannedDay > listing.duration_days)
        add('itinerary', `The itinerary has ${lastPlannedDay} days but the trip lasts ${listing.duration_days}.`,
            'Make the number of days and the itinerary match.', 'Travelers could plan for the wrong trip length.');
    const badActivities = (listing?.activities ?? []).filter((a) => !ACTIVITIES.includes(a));
    if (badActivities.length)
        add('activities', `Unknown activities: ${badActivities.join(', ')}.`, 'Use activities from the allowed list.',
            'Travelers search by interest; unknown activities make the trip impossible to find.');

    return { missing, problems, isComplete: missing.length === 0 && problems.length === 0 };
}

// Every listing has every key, so the preview and the AI always see the same shape
export function normalizeListing(listing = {}) {
    const l = { ...listing };
    for (const f of ['title', 'description', 'destination', 'departure_city', 'start_date', 'duration_days', 'price_mad', 'group_size', 'accessibility_notes'])
        if (l[f] === undefined || l[f] === '') l[f] = null;
    if (!l.accessibility || typeof l.accessibility !== 'object') l.accessibility = {};
    l.accessibility = Object.fromEntries(
        ACCESSIBILITY_FIELDS.map((f) => [f, ['yes', 'no', 'unknown'].includes(l.accessibility[f]) ? l.accessibility[f] : 'unknown'])
    );
    if (!Array.isArray(l.itinerary)) l.itinerary = [];
    if (!Array.isArray(l.activities)) l.activities = [];
    l.activities = [...new Set(l.activities)];
    // "Fès" -> "Fes": travelers search cities without accents, so the listing stores them that way
    for (const f of ['destination', 'departure_city'])
        if (typeof l[f] === 'string') l[f] = l[f].normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim() || null;
    return l;
}

// The AI sometimes "forgets" a value from an earlier turn. Code fills those gaps from the previous draft.
// The AI can still CHANGE a value; it just cannot silently drop one.
const SCALAR_FIELDS = ['title', 'description', 'destination', 'departure_city', 'start_date', 'duration_days', 'price_mad', 'group_size', 'accessibility_notes'];
function keepPreviousValues(listing, previous) {
    if (!previous || typeof previous !== 'object') return;
    for (const f of SCALAR_FIELDS) if (listing[f] == null && previous[f] != null) listing[f] = previous[f];
    for (const f of ['activities', 'itinerary'])
        if (listing[f].length === 0 && Array.isArray(previous[f]) && previous[f].length) listing[f] = previous[f];
    for (const f of ACCESSIBILITY_FIELDS)
        if (listing.accessibility[f] === 'unknown' && ['yes', 'no'].includes(previous.accessibility?.[f]))
            listing.accessibility[f] = previous.accessibility[f];
}

// Clears numbers outside LIMITS and returns { field: question explaining the limit }
function rejectOutOfLimits(listing) {
    const rejected = {};
    for (const [field, { min, max, label, unit }] of Object.entries(LIMITS)) {
        const value = listing[field];
        if (value == null) continue;
        const whole = field !== 'price_mad';
        const ok = Number.isFinite(value) && (!whole || Number.isInteger(value)) && value >= min && value <= max;
        if (ok) continue;
        const fmt = (n) => Number(n).toLocaleString('en-US');
        listing[field] = null;
        rejected[field] =
            `The ${label} has to be from ${fmt(min)} to ${fmt(max)} ${unit}, so I couldn't use ${Number.isFinite(value) ? fmt(value) : 'that'}. ` +
            FALLBACK_QUESTIONS[field];
    }
    return rejected;
}

const groupOf = (field) => (field === 'accessibility' || ACCESSIBILITY_FIELDS.includes(field) ? 'accessibility' : field);

function checkAIResponse(data) {
    const ok =
        data && typeof data.off_topic === 'boolean' &&
        data.listing && typeof data.listing === 'object' && !Array.isArray(data.listing) &&
        Array.isArray(data.suggestions) && Array.isArray(data.questions);
    if (!ok) throw Error('Malformed listing response');
}

/**
 * @param history  [{ role: 'user' | 'assistant', content }], the last one from the organizer
 * @param options  previousDraft (the saved listing), today, provider, llm (inject a fake AI in tests), timeoutMs
 * @returns { status: 'needs_info' | 'ready' | 'off_topic', listing, missing, suggestions, questions, reply }
 */
export async function createListing(history, { previousDraft = null, today = todayISO(), provider, llm, timeoutMs } = {}) {
    if (!Array.isArray(history) || !history.length || history.at(-1).role !== 'user') throw Error('Invalid conversation');

    const chosen = provider ?? process.env.LLM_PROVIDER ?? 'mock';
    const ask = llm ?? (chosen === 'mock' ? mockLLM : callLLM);
    const previous = normalizeListing(previousDraft ?? {});

    const { data } = await ask({
        system: buildSystemPrompt(today, previous),
        prompt: history.map((m) => ({ role: m.role, text: m.content })),
        schema: AGENT_RESPONSE_SCHEMA,
        provider: chosen,
        timeoutMs,
        today
    });
    checkAIResponse(data);

    if (data.off_topic) {
        const { missing } = validateListing(previous, today);
        return {
            status: 'off_topic',
            listing: previous,
            missing,
            suggestions: [],
            questions: [],
            reply: 'I can only help with this trip listing. Tell me more about the trip, or fill a field on the right.'
        };
    }

    const listing = normalizeListing(data.listing);
    keepPreviousValues(listing, previous);

    // A number outside the limits (e.g. 1000 travelers) is not kept: the field goes back to missing
    // and Itera explains the limit when it asks again
    const rejected = rejectOutOfLimits(listing);

    const validation = validateListing(listing, today);
    const missing = validation.missing;
    const suggestions = [
        ...data.suggestions.filter((s) => !rejected[s.field]).map((s) => ({ ...s, source: 'ai' })),
        ...validation.problems
    ];

    // Rejected numbers first, then the AI's questions about missing fields, then fallbacks for anything it forgot, max 3
    let questions = Object.entries(rejected).map(([field, question]) => ({ field, question }));
    for (const q of data.questions)
        if (missing.includes(groupOf(q.field)) && !questions.some((x) => groupOf(x.field) === groupOf(q.field))) questions.push(q);
    for (const field of missing)
        if (!questions.some((q) => groupOf(q.field) === field)) questions.push({ field, question: FALLBACK_QUESTIONS[field] });
    questions = questions.slice(0, 3);

    const status = missing.length === 0 && validation.problems.length === 0 ? 'ready' : 'needs_info';
    const result = { status, listing, missing, suggestions, questions };
    result.reply = formatReply(result, { firstTurn: history.filter((m) => m.role === 'user').length === 1 });
    return result;
}

// The text shown in the chat (and saved as Itera's message).
// Blocks are separated by a blank line; "1. " lines become a numbered list and "• " lines a bullet list in the chat.
export function formatReply(result, { firstTurn = false } = {}) {
    const blocks = [firstTurn ? 'I drafted the listing on the right.' : 'Thanks, I updated the listing.'];

    if (result.status === 'ready') {
        blocks.push('Nothing is missing now. Check the preview, then press Publish when you\'re happy with it.');
    } else if (result.missing.length) {
        const more = result.missing.length - result.questions.length;
        blocks.push(result.missing.length === 1 ? 'Before you can publish, I still need one thing:' : 'Before you can publish, I still need:');
        blocks.push(result.questions.map((q, i) => `${i + 1}. ${q.question}`).join('\n'));
        if (more > 0) blocks.push(`After that, ${more} more field${more === 1 ? ' is' : 's are'} missing. I'll ask about ${more === 1 ? 'it' : 'them'} next.`);
    } else {
        blocks.push('Everything is filled in, but there is something to fix before you can publish.');
    }

    if (result.suggestions.length) {
        blocks.push('Something to check:');
        blocks.push(result.suggestions.map((s) => `• ${s.problem} ${s.suggested_change}`).join('\n'));
    }

    if (firstTurn && result.status !== 'ready') blocks.push('You can answer here, or click a field on the right to fill it in yourself.');
    return blocks.join('\n\n');
}

// ---------- mock mode: no API, simple rules (for CI, and for running without keys) ----------

const CITIES = [
    ['Fes', /\bf[eè]s\b|\bfez\b/i], ['Marrakech', /\bmarrakec?h\b|\bmarrakesh\b/i], ['Merzouga', /\bmerzouga\b/i],
    ['Essaouira', /\bessaouira\b/i], ['Chefchaouen', /\bchefchaouen\b|\bchaouen\b/i], ['Casablanca', /\bcasablanca\b|\bcasa\b/i],
    ['Rabat', /\brabat\b/i], ['Tangier', /\btangier\b|\btanger\b/i], ['Agadir', /\bagadir\b/i], ['Ouarzazate', /\bouarzazate\b/i],
    ['Ifrane', /\bifrane\b/i], ['Meknes', /\bmekn[eè]s\b/i], ['Imlil', /\bimlil\b/i], ['Toubkal', /\btoubkal\b/i],
    ['Dakhla', /\bdakhla\b/i], ['Tetouan', /\bt[eé]touan\b/i], ['Asilah', /\basilah\b/i]
];

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const ACCESS_WORDS = {
    wheelchair_mobility_accessible: /wheelchair|step-free|ramp|adapted 4x4|adapted 4×4|lift/i,
    visual_assistance: /blind|visual(ly)? (impair|assist)|audio description|braille/i,
    deaf_sign_support: /sign language|deaf/i,
    sensory_friendly: /sensory|quiet|calm pace|autism/i,
    trained_personal_assistant: /personal assistant|carer|caregiver|support staff/i,
    service_animal_support: /service (animal|dog)s?|guide dogs?/i,
    medical_equipment_storage: /fridge|medical equipment|oxygen|medication storage/i
};

const ACTIVITY_WORDS = {
    adventure: /adventure|4x4|quad/i, beach: /beach|coast|sea\b/i, city: /\bcity\b|town/i, culture: /culture|music|craft/i,
    desert: /desert|dunes?|sahara|camp\b/i, food: /food|cooking|tasting|cuisine/i, hiking: /hik(e|ing)|trek/i,
    history: /history|historic|kasbah/i, museums: /museum/i, nature: /nature|mountain|forest|valley/i,
    photography: /photo/i, relaxation: /relax|spa|hammam/i, shopping: /shopping|souk/i, stargazing: /stargaz|night sky|stars\b/i
};

function nextDate(day, monthIndex, today) {
    const year = Number(today.slice(0, 4));
    for (const y of [year, year + 1]) {
        const iso = `${y}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        if (isValidDate(iso) && iso >= today) return iso;
    }
    return null;
}

// Reads one organizer message and returns only what it clearly states
export function mockExtract(text, today = todayISO()) {
    const out = { accessibility: {}, activities: [] };
    const t = ` ${text} `;

    const price = t.match(/(\d[\d,.\s]*\d|\d)\s*(k)?\s*(mad|dh|dhs|dirhams?)\b/i) ?? t.match(/price[^0-9]{0,20}(\d[\d,.]*)(\s*k)?/i);
    if (price) out.price_mad = Number(price[1].replace(/[,\s]/g, '')) * (price[2]?.trim() ? 1000 : 1);

    const days = t.match(/(\d+)\s*-?\s*days?\b/i);
    if (days) out.duration_days = Number(days[1]);

    const group = t.match(/(\d+)\s*(ppl|people|persons|travell?ers|guests|spots|seats|participants)\b/i) ?? t.match(/group (?:size )?(?:of |is )?(\d+)/i);
    if (group) out.group_size = Number(group[1]);

    const iso = t.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    const slash = t.match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})\b/);
    const named = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join('|')})(?:\\s+(\\d{4}))?`, 'i'))
        ?? t.match(new RegExp(`\\b(${MONTHS.join('|')})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`, 'i'));
    if (iso && isValidDate(iso[1])) out.start_date = iso[1];
    else if (slash) {
        const d = `${slash[3]}-${slash[2].padStart(2, '0')}-${slash[1].padStart(2, '0')}`;
        if (isValidDate(d)) out.start_date = d;
    } else if (named) {
        const [day, month, year] = /^\d/.test(named[1]) ? [named[1], named[2], named[3]] : [named[2], named[1], named[3]];
        const m = MONTHS.indexOf(month.toLowerCase());
        const d = year ? `${year}-${String(m + 1).padStart(2, '0')}-${day.padStart(2, '0')}` : nextDate(Number(day), m, today);
        if (d && isValidDate(d)) out.start_date = d;
    }

    // "from X" / "leaving X" is where it starts; any other city is where it goes
    const found = CITIES.map(([name, re]) => ({ name, at: t.search(re) })).filter((c) => c.at >= 0).sort((a, b) => a.at - b.at);
    for (const c of found) {
        const before = t.slice(Math.max(0, c.at - 12), c.at).toLowerCase();
        if (/(from|leaving|departing|departure|starts? in)\s*$/.test(before) && !out.departure_city) out.departure_city = c.name;
        else if (!out.destination) out.destination = c.name;
    }
    if (found.length >= 2 && !out.departure_city) {
        out.departure_city = found[0].name;
        out.destination = found[1].name;
    }

    for (const [field, re] of Object.entries(ACCESS_WORDS)) {
        const m = t.match(re);
        if (!m) continue;
        const before = t.slice(Math.max(0, m.index - 12), m.index).toLowerCase();
        out.accessibility[field] = /\b(not|no|without)\s+$/.test(before) ? 'no' : 'yes';
    }
    for (const [activity, re] of Object.entries(ACTIVITY_WORDS)) if (re.test(t)) out.activities.push(activity);

    // "Day 1: fish market. Day 2 riad brunch" -> one itinerary entry per day
    const itinerary = [...t.matchAll(/\bday\s*(\d+)\s*[:\-–]?\s*(.+?)(?=\bday\s*\d+|$)/gis)]
        .map((m) => ({ day: Number(m[1]), plan: m[2].trim().replace(/[.,;]\s*$/, '') }))
        .filter((d) => d.plan);
    if (itinerary.length) out.itinerary = itinerary;

    return out;
}

async function mockLLM({ system, prompt, today }) {
    const current = JSON.parse(system.slice(system.lastIndexOf('CURRENT DRAFT (JSON)') + 'CURRENT DRAFT (JSON)'.length));
    const listing = normalizeListing(current);
    // the current draft already holds earlier answers (and hand edits), so only the organizer's messages
    // since Itera last answered are read (more than one when an earlier answer failed)
    const lastReply = prompt.map((m) => m.role).lastIndexOf('assistant');
    for (const m of prompt.slice(lastReply + 1)) {
        const found = mockExtract(m.text, today);
        for (const [k, v] of Object.entries(found)) {
            if (k === 'accessibility') Object.assign(listing.accessibility, v);
            else if (k === 'activities') listing.activities = [...new Set([...listing.activities, ...v])];
            else if (k === 'itinerary') {
                const byDay = new Map(listing.itinerary.map((d) => [d.day, d]));
                for (const d of v) byDay.set(d.day, d);
                listing.itinerary = [...byDay.values()].sort((a, b) => a.day - b.day);
            } else listing[k] = v;
        }
    }
    if (!listing.title && listing.destination)
        listing.title = listing.duration_days ? `${listing.duration_days}-day ${listing.destination} trip` : `${listing.destination} trip`;
    return { data: { off_topic: false, listing, suggestions: [], questions: [] }, usage: { input: 0, output: 0 } };
}
