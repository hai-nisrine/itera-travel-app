CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    organizer_id INTEGER NOT NULL REFERENCES organizer_profiles(id) ON DELETE CASCADE,
    reservation_id INTEGER NOT NULL UNIQUE REFERENCES reservations(id) ON DELETE CASCADE,
    read_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_organizer_unread
    ON notifications (organizer_id, created_at DESC)
    WHERE read_at IS NULL;
