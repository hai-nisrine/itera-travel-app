import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import { validatePrompt, makeTitle, MAX_PROMPT_LENGTH } from '../utils/draftValidation.js';
import organizerRoutes from '../routes/organizerRoutes.js';

process.env.JWT_SECRET = 'test-secret';

// ---------- validatePrompt ----------

test('validatePrompt rejects an empty prompt', () => {
    assert.ok(validatePrompt(''));
});

test('validatePrompt rejects a prompt that is only spaces and new lines', () => {
    assert.ok(validatePrompt('   \n\t  '));
});

test('validatePrompt rejects anything that is not text', () => {
    assert.ok(validatePrompt(undefined));
    assert.ok(validatePrompt(42));
    assert.ok(validatePrompt({ prompt: 'hi' }));
});

test('validatePrompt accepts exactly the max length', () => {
    assert.equal(validatePrompt('a'.repeat(MAX_PROMPT_LENGTH)), null);
});

test('validatePrompt rejects one character over the max', () => {
    assert.match(validatePrompt('a'.repeat(MAX_PROMPT_LENGTH + 1)), /too long/);
});

test('validatePrompt accepts a normal prompt', () => {
    assert.equal(validatePrompt('3-day trip to Chefchaouen in April'), null);
});

// ---------- makeTitle ----------

test('makeTitle keeps a short prompt as it is', () => {
    assert.equal(makeTitle('Weekend in Essaouira'), 'Weekend in Essaouira');
});

test('makeTitle collapses new lines and extra spaces', () => {
    assert.equal(makeTitle('  Weekend\n\n in   Essaouira '), 'Weekend in Essaouira');
});

test('makeTitle cuts a long prompt at a word and adds …', () => {
    const title = makeTitle('4-day wheelchair accessible trip from Casablanca to Marrakech in March for 3500 MAD');
    assert.equal(title, '4-day wheelchair accessible trip from Casablanca to…');
});

test('makeTitle always fits the 80-character database column', () => {
    assert.ok(makeTitle('x'.repeat(500)).length <= 80);
});

// ---------- route protection (rejected before reaching the database) ----------

let server;
let base;

before(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/organizer', organizerRoutes);
    server = app.listen(0);
    await once(server, 'listening');
    base = `http://127.0.0.1:${server.address().port}/api/organizer`;
});

after(() => server.close());

const tokenFor = (role) => jwt.sign({ userId: 1, role }, process.env.JWT_SECRET);

test('drafts need a login (401 without a token)', async () => {
    const res = await fetch(`${base}/drafts`);
    assert.equal(res.status, 401);
});

test('travelers cannot use organizer routes (403)', async () => {
    const res = await fetch(`${base}/drafts`, {
        headers: { Authorization: `Bearer ${tokenFor('traveler')}` }
    });
    assert.equal(res.status, 403);
});

test('an organizer saving an empty prompt gets 400', async () => {
    const res = await fetch(`${base}/drafts`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${tokenFor('organizer')}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prompt: '   ' })
    });
    assert.equal(res.status, 400);
    assert.ok((await res.json()).error);
});

test('travelers cannot read an organizer profile (403)', async () => {
    const res = await fetch(`${base}/me`, {
        headers: { Authorization: `Bearer ${tokenFor('traveler')}` }
    });
    assert.equal(res.status, 403);
});