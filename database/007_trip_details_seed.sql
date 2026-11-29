BEGIN;

CREATE TEMP TABLE demo_trip_details ON COMMIT DROP AS
WITH source(email, title, start_date, wheelchair, activities) AS (
    VALUES
    ('coast@itera.test', 'Essaouira Accessible Riad', DATE '2026-12-10', TRUE, ARRAY['beach', 'culture', 'relaxation']::text[]),
    ('sahara@itera.test', 'Agadir Accessible Beach Stay', DATE '2026-12-12', TRUE, ARRAY['beach', 'relaxation', 'food']::text[]),
    ('coast@itera.test', 'Rabat Accessible City Tour', DATE '2026-12-15', TRUE, ARRAY['culture', 'history', 'museums']::text[]),
    ('atlas@itera.test', 'Toubkal Rough Terrain Hike', DATE '2026-12-12', FALSE, ARRAY['hiking', 'adventure', 'nature']::text[]),
    ('sahara@itera.test', 'Chefchaouen Unverified Access', DATE '2026-12-11', NULL, ARRAY['culture', 'photography', 'nature']::text[]),
    ('coast@itera.test', 'Fes Medina Walking Tour', DATE '2026-12-08', FALSE, ARRAY['culture', 'history', 'food']::text[]),
    ('atlas@itera.test', 'Merzouga Desert with Assistance', DATE '2026-12-20', FALSE, ARRAY['desert', 'culture', 'stargazing']::text[]),
    ('sahara@itera.test', 'Ouarzazate Accessible Desert Tour', DATE '2026-12-18', TRUE, ARRAY['desert', 'history', 'photography']::text[]),
    ('coast@itera.test', 'Marrakech Luxury Getaway', DATE '2026-12-14', TRUE, ARRAY['culture', 'food', 'shopping']::text[]),
    ('atlas@itera.test', 'Casablanca Budget Weekend', DATE '2026-12-27', TRUE, ARRAY['city', 'shopping', 'food']::text[]),
    ('sahara@itera.test', 'Ifrane Nature Retreat', DATE '2026-12-05', TRUE, ARRAY['nature', 'relaxation', 'photography']::text[]),
    ('coast@itera.test', 'Essaouira January Beach Break', DATE '2027-01-10', TRUE, ARRAY['beach', 'relaxation']::text[]),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', TRUE, ARRAY['beach', 'relaxation', 'culture']::text[]),
    ('sahara@itera.test', 'Malaga Coastal Holiday', DATE '2026-12-12', TRUE, ARRAY['beach', 'culture', 'food']::text[]),
    ('coast@itera.test', 'Tangier History on a Budget', DATE '2026-12-16', TRUE, ARRAY['culture', 'history', 'photography']::text[])
)
SELECT t.id AS trip_id, s.wheelchair, s.activities
FROM source AS s
JOIN users AS u ON u.email = s.email
JOIN organizer_profiles AS o ON o.user_id = u.id
JOIN trips AS t ON t.organizer_id = o.id
               AND t.title = s.title
               AND t.start_date = s.start_date
               AND t.status = 'published';

INSERT INTO trip_accessibility (trip_id, wheelchair_mobility_accessible)
SELECT trip_id, wheelchair FROM demo_trip_details
ON CONFLICT (trip_id) DO UPDATE
SET wheelchair_mobility_accessible = EXCLUDED.wheelchair_mobility_accessible;

INSERT INTO activities (name)
SELECT DISTINCT item.name
FROM demo_trip_details AS d
CROSS JOIN LATERAL unnest(d.activities) AS item(name)
ON CONFLICT (name) DO NOTHING;

INSERT INTO trip_activities (trip_id, activity_id)
SELECT d.trip_id, a.id
FROM demo_trip_details AS d
CROSS JOIN LATERAL unnest(d.activities) AS item(name)
JOIN activities AS a ON a.name = item.name
ON CONFLICT (trip_id, activity_id) DO NOTHING;

COMMIT;