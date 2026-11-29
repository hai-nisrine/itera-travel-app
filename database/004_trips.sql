CREATE TABLE trips (
    id SERIAL PRIMARY KEY,
    organizer_id INTEGER NOT NULL REFERENCES organizer_profiles(id),

    title VARCHAR(150) NOT NULL CHECK (trim(title) <> ''),
    description TEXT NOT NULL CHECK (trim(description) <> ''),
    departure_city VARCHAR(100) NOT NULL CHECK (trim(departure_city) <> ''),
    destination VARCHAR(100) NOT NULL CHECK (trim(destination) <> ''),

    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    price_mad NUMERIC(10, 2) NOT NULL CHECK (price_mad >= 0),

    total_spots INTEGER NOT NULL CHECK (total_spots > 0),
    spots_left INTEGER NOT NULL,

    image_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'published')),

    CHECK (end_date >= start_date),
    CHECK (spots_left BETWEEN 0 AND total_spots)
);