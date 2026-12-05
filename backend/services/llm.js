// One way to call the AI, whichever provider is set in LLM_PROVIDER (gemini | openai).
// Moved from itera-poc-agent/llm. "mock" is handled in listingAgent.js and never calls this.

import { callGemini } from './providers/gemini.js';
import { callOpenAI } from './providers/openai.js';

const providers = new Map([
    ['gemini', { call: callGemini, model: 'GEMINI_MODEL' }],
    ['openai', { call: callOpenAI, model: 'OPENAI_MODEL' }]
]);

// Temporary provider errors worth one retry: rate limit and server overloaded/unavailable
const RETRYABLE = [429, 500, 502, 503, 504];
const RETRY_DELAY_MS = 2000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function callLLM({ system, prompt, schema, provider, timeoutMs = 25000 }) {
    const p = providers.get(provider);
    if (!p) throw Error('Unknown LLM provider');
    const model = process.env[p.model];
    if (!model) throw Error('Missing ' + p.model);

    let response;
    for (let attempt = 0; ; attempt++) {
        try {
            response = await p.call({ system, messages: prompt, schema, model, timeoutMs });
            break;
        } catch (e) {
            if (/^Missing (GEMINI|OPENAI)_API_KEY$/.test(e.message)) throw e;
            if (RETRYABLE.includes(e.status) && attempt === 0) {
                await sleep(RETRY_DELAY_MS);
                continue;
            }
            throw Error(provider + ' request failed' + (Number.isInteger(e.status) ? ' (HTTP ' + e.status + ')' : ''));
        }
    }

    let data;
    try {
        data = JSON.parse(response.text);
    } catch {
        throw Error(provider + ' did not return valid JSON');
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid LLM response object');
    return { data, usage: response.usage };
}
