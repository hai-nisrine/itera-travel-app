INSERT INTO trips (
    organizer_id, title, description, departure_city, destination,
    start_date, end_date, price_mad, total_spots, spots_left, status
)
SELECT
    o.id,
    'Essaouira Accessible Riad',
    'Three days in Essaouira with beach, culture, and relaxation activities.',
    'Casablanca', 'Essaouira',
    DATE '2026-12-10', DATE '2026-12-12',
    2500, 10, 10, 'published'
FROM organizer_profiles AS o
JOIN users AS u ON u.id = o.user_id
WHERE u.email = 'coast@itera.test'
  AND NOT EXISTS (
      SELECT 1
      FROM trips AS t
      WHERE t.organizer_id = o.id
        AND t.title = 'Essaouira Accessible Riad'
        AND t.start_date = DATE '2026-12-10'
  );