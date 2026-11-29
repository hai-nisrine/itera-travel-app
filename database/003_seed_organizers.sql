-- Seed: 3 demo travel agencies, so trips (page 4) have organizers to belong to.
-- Runs right after 003_organizer_profiles.sql and before 004_trips.sql (files run in name order).
--
-- Demo logins, local development only. Password for all three: itera-demo-2026
--   atlas@itera.test   Atlas Horizons        (Marrakech)
--   sahara@itera.test  Sahara Access Tours   (Merzouga)
--   coast@itera.test   Blue Coast Travel     (Essaouira)
--
-- To use them in another seed, look them up by email instead of hard-coding ids:
--   (SELECT id FROM users WHERE email = 'atlas@itera.test')

INSERT INTO users (name, email, phone_number, password_hash, role) VALUES
    ('Manal Bennani',  'atlas@itera.test',  '+212 600 000 001', '$2b$10$uePtlfRiEjDiR/pWVmYDje0mNsKn2bZ4oAzx5pFkJSwDFxrmdTB7.', 'organizer'),
    ('Youssef Amrani', 'sahara@itera.test', '+212 600 000 002', '$2b$10$uePtlfRiEjDiR/pWVmYDje0mNsKn2bZ4oAzx5pFkJSwDFxrmdTB7.', 'organizer'),
    ('Salma Idrissi',  'coast@itera.test',  '+212 600 000 003', '$2b$10$uePtlfRiEjDiR/pWVmYDje0mNsKn2bZ4oAzx5pFkJSwDFxrmdTB7.', 'organizer')
ON CONFLICT (email) DO NOTHING;

INSERT INTO organizer_profiles (user_id, agency_name, contact_name, city, phone)
SELECT u.id, p.agency_name, u.name, p.city, u.phone_number
FROM (VALUES
    ('atlas@itera.test',  'Atlas Horizons',      'Marrakech'),
    ('sahara@itera.test', 'Sahara Access Tours', 'Merzouga'),
    ('coast@itera.test',  'Blue Coast Travel',   'Essaouira')
) AS p(email, agency_name, city)
JOIN users u ON u.email = p.email
ON CONFLICT (user_id) DO NOTHING;