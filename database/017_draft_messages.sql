-- 017: the conversation of each draft chat, oldest first.
-- (The sprint plan calls this 011, but the numbers before 016 were already taken.)

CREATE TABLE IF NOT EXISTS draft_messages (
    id SERIAL PRIMARY KEY,
    draft_id INTEGER NOT NULL REFERENCES trip_drafts(id) ON DELETE CASCADE,
    author VARCHAR(10) NOT NULL CHECK (author IN ('organizer', 'itera')),
    text TEXT NOT NULL CHECK (trim(text) <> ''),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_draft_messages_draft
    ON draft_messages (draft_id, created_at, id);
