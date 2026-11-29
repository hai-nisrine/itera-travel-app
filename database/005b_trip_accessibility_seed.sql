INSERT INTO trip_accessibility (trip_id, wheelchair_mobility_accessible)
SELECT t.id, TRUE
FROM trips AS t
JOIN organizer_profiles AS o ON o.id = t.organizer_id
JOIN users AS u ON u.id = o.user_id
WHERE u.email = 'coast@itera.test'
  AND t.title = 'Essaouira Accessible Riad'
  AND t.start_date = DATE '2026-12-10'
ON CONFLICT (trip_id) DO UPDATE
SET wheelchair_mobility_accessible = EXCLUDED.wheelchair_mobility_accessible;