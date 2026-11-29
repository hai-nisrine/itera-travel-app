INSERT INTO activities (name)
VALUES ('beach'), ('culture'), ('relaxation')
ON CONFLICT (name) DO NOTHING;

INSERT INTO trip_activities (trip_id, activity_id)
SELECT t.id, a.id
FROM trips AS t
JOIN organizer_profiles AS o ON o.id = t.organizer_id
JOIN users AS u ON u.id = o.user_id
CROSS JOIN activities AS a
WHERE u.email = 'coast@itera.test'
  AND t.title = 'Essaouira Accessible Riad'
  AND t.start_date = DATE '2026-12-10'
  AND a.name IN ('beach', 'culture', 'relaxation')
ON CONFLICT (trip_id, activity_id) DO NOTHING;