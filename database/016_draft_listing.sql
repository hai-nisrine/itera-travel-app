-- 016: drafts become chats. The AI fills `listing` as the organizer answers.
-- (The sprint plan calls this 010, but 010 was already taken by trip images.)

ALTER TABLE trip_drafts
    ADD COLUMN IF NOT EXISTS listing JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'needs_info',
    ADD COLUMN IF NOT EXISTS trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE trip_drafts DROP CONSTRAINT IF EXISTS chk_draft_status;
ALTER TABLE trip_drafts
    ADD CONSTRAINT chk_draft_status CHECK (status IN ('needs_info', 'ready', 'published'));
