export const MAX_PROMPT_LENGTH = 2000;
const TITLE_LENGTH = 60;

// returns an error message, or null if the prompt is fine
export function validatePrompt(prompt) {
    if (typeof prompt !== 'string' || !prompt.trim()) {
        return 'Write a trip prompt first.';
    }
    if (prompt.trim().length > MAX_PROMPT_LENGTH) {
        return `Prompt is too long (max ${MAX_PROMPT_LENGTH} characters).`;
    }
    return null;
}

// short title for the Chats sidebar: start of the prompt, cut at a word
export function makeTitle(prompt) {
    const clean = prompt.trim().replace(/\s+/g, ' ');
    if (clean.length <= TITLE_LENGTH) return clean;

    const cut = clean.slice(0, TITLE_LENGTH);
    const lastSpace = cut.lastIndexOf(' ');
    return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut) + '…';
}