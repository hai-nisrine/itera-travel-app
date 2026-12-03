CREATE TABLE IF NOT EXISTS reservations (
    id SERIAL PRIMARY KEY,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    traveler_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    seats INTEGER NOT NULL CHECK (seats > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'reserved'
        CHECK (status IN ('reserved', 'cancelled')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_reservations_active_trip_traveler
    ON reservations (trip_id, traveler_id)
    WHERE status = 'reserved';

CREATE INDEX IF NOT EXISTS idx_reservations_trip_id
    ON reservations (trip_id);

CREATE INDEX IF NOT EXISTS idx_reservations_traveler_id
    ON reservations (traveler_id);
