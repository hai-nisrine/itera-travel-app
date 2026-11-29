CREATE TABLE user_preferences (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    budget_mad NUMERIC(10, 2) CHECK (budget_mad >= 0),
    destination VARCHAR(100) CHECK (trim(destination) <> ''),
    start_date DATE,
    end_date DATE,
    CHECK (end_date >= start_date)
);

CREATE TABLE user_activities (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_id INTEGER NOT NULL REFERENCES activities(id),
    PRIMARY KEY (user_id, activity_id)
);