CREATE UNIQUE INDEX IF NOT EXISTS users_traveler_username_key
    ON users (LOWER(name))
    WHERE role = 'traveler';
