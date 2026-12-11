-- which trips the matching agent showed each traveler (for the monitoring KPI)

CREATE TABLE IF NOT EXISTS match_logs (
    id SERIAL PRIMARY KEY,
    traveler_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    trip_ids INTEGER[] NOT NULL,
    ranked_by VARCHAR(10) NOT NULL CHECK (ranked_by IN ('ai', 'rules')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_match_logs_traveler
    ON match_logs (traveler_id, created_at);