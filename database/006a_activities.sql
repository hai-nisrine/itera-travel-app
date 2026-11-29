CREATE TABLE activities (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    CHECK (name <> '' AND name = lower(trim(name)))
);

CREATE TABLE trip_activities (
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    activity_id INTEGER NOT NULL REFERENCES activities(id),
    PRIMARY KEY (trip_id, activity_id)
);