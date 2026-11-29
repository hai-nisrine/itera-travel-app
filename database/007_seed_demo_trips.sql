WITH demo(email, title, description, departure_city, destination,
          start_date, duration_days, price_mad) AS (
    VALUES
    ('coast@itera.test', 'Essaouira Accessible Riad', '3-day trip to Essaouira.', 'Casablanca', 'Essaouira', DATE '2026-12-10', 3, 2500),
    ('sahara@itera.test', 'Agadir Accessible Beach Stay', '4-day trip to Agadir.', 'Rabat', 'Agadir', DATE '2026-12-12', 4, 3000),
    ('coast@itera.test', 'Rabat Accessible City Tour', '2-day trip to Rabat.', 'Casablanca', 'Rabat', DATE '2026-12-15', 2, 1800),
    ('atlas@itera.test', 'Toubkal Rough Terrain Hike', '3-day trip to Toubkal.', 'Marrakech', 'Toubkal', DATE '2026-12-12', 3, 1200),
    ('sahara@itera.test', 'Chefchaouen Unverified Access', '3-day trip to Chefchaouen.', 'Fes', 'Chefchaouen', DATE '2026-12-11', 3, 1900),
    ('coast@itera.test', 'Fes Medina Walking Tour', '2-day trip to Fes.', 'Casablanca', 'Fes', DATE '2026-12-08', 2, 1600),
    ('atlas@itera.test', 'Merzouga Desert with Assistance', '4-day trip to Merzouga.', 'Marrakech', 'Merzouga', DATE '2026-12-20', 4, 3400),
    ('sahara@itera.test', 'Ouarzazate Accessible Desert Tour', '3-day trip to Ouarzazate.', 'Casablanca', 'Ouarzazate', DATE '2026-12-18', 3, 4000),
    ('coast@itera.test', 'Marrakech Luxury Getaway', '4-day trip to Marrakech.', 'Rabat', 'Marrakech', DATE '2026-12-14', 4, 6000),
    ('atlas@itera.test', 'Casablanca Budget Weekend', '2-day trip to Casablanca.', 'Tangier', 'Casablanca', DATE '2026-12-27', 2, 1450),
    ('sahara@itera.test', 'Ifrane Nature Retreat', '2-day trip to Ifrane.', 'Fes', 'Ifrane', DATE '2026-12-05', 2, 1100),
    ('coast@itera.test', 'Essaouira January Beach Break', '3-day trip to Essaouira.', 'Casablanca', 'Essaouira', DATE '2027-01-10', 3, 2300),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', '8-day trip to Agadir.', 'Marrakech', 'Agadir', DATE '2026-12-09', 8, 3200),
    ('sahara@itera.test', 'Malaga Coastal Holiday', '3-day trip to Malaga.', 'Seville', 'Malaga', DATE '2026-12-12', 3, 2800),
    ('coast@itera.test', 'Tangier History on a Budget', '2-day trip to Tangier.', 'Rabat', 'Tangier', DATE '2026-12-16', 2, 1500)
)
INSERT INTO trips (
    organizer_id, title, description, departure_city, destination,
    start_date, end_date, price_mad, total_spots, spots_left, status
)
SELECT o.id, d.title, d.description, d.departure_city, d.destination,
       d.start_date, d.start_date + (d.duration_days - 1),
       d.price_mad, 10, 10, 'published'
FROM demo AS d
JOIN users AS u ON u.email = d.email
JOIN organizer_profiles AS o ON o.user_id = u.id
WHERE NOT EXISTS (
    SELECT 1 FROM trips AS t
    WHERE t.organizer_id = o.id
      AND t.title = d.title
      AND t.start_date = d.start_date
);