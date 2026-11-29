BEGIN;

CREATE TABLE IF NOT EXISTS trip_itinerary (
    id SERIAL PRIMARY KEY,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    day_number INTEGER NOT NULL CHECK (day_number >= 1),
    title VARCHAR(150) NOT NULL CHECK (trim(title) <> ''),
    text TEXT NOT NULL CHECK (trim(text) <> ''),
    UNIQUE (trip_id, day_number)
);

CREATE INDEX IF NOT EXISTS idx_trip_itinerary_trip_day
    ON trip_itinerary (trip_id, day_number);

WITH trip_days(email, title, start_date, day_number, day_title, day_text) AS (
    VALUES
    ('coast@itera.test', 'Essaouira Accessible Riad', DATE '2026-12-10', 1, 'Arrival & Step-Free Riad Check-In', 'Arrive in Essaouira, settle into ground-floor accessible rooms, and take an easy evening stroll along the harbor promenade.'),
    ('coast@itera.test', 'Essaouira Accessible Riad', DATE '2026-12-10', 2, 'Coastal Breeze & Local Crafts', 'Enjoy relaxed morning time by the sea, visit accessible artisan cooperatives, and sample fresh coastal seafood.'),
    ('coast@itera.test', 'Essaouira Accessible Riad', DATE '2026-12-10', 3, 'Medina Markets & Return', 'Take a paced morning walk through flat-route medina lanes before heading back to Casablanca.'),

    ('sahara@itera.test', 'Agadir Accessible Beach Stay', DATE '2026-12-12', 1, 'Arrival & Promenade Walk', 'Check into accessible beachfront accommodation in Agadir and unwind along the wide coastal walkway.'),
    ('sahara@itera.test', 'Agadir Accessible Beach Stay', DATE '2026-12-12', 2, 'Accessible Beach Morning', 'Spend a calm morning near the shoreline with shaded rest areas and nearby accessible dining.'),
    ('sahara@itera.test', 'Agadir Accessible Beach Stay', DATE '2026-12-12', 3, 'Marina & Relaxation Afternoon', 'Explore the marina boardwalk at a comfortable pace followed by afternoon rest at the hotel.'),
    ('sahara@itera.test', 'Agadir Accessible Beach Stay', DATE '2026-12-12', 4, 'Farewell Breakfast & Departure', 'Enjoy a leisurely morning by the coast before departing back to Rabat.'),

    ('coast@itera.test', 'Rabat Accessible City Tour', DATE '2026-12-15', 1, 'Historic Landmarks & Bouregreg', 'Visit major cultural landmarks and riverside paths in Rabat with built-in rest breaks.'),
    ('coast@itera.test', 'Rabat Accessible City Tour', DATE '2026-12-15', 2, 'Gardens, Culture & Return', 'Explore lush city gardens and cultural stops before returning to Casablanca.'),

    ('atlas@itera.test', 'Toubkal Rough Terrain Hike', DATE '2026-12-12', 1, 'Transfer to Mountain Base', 'Travel from Marrakech into the High Atlas foothills, review route gear, and settle into mountain lodging.'),
    ('atlas@itera.test', 'Toubkal Rough Terrain Hike', DATE '2026-12-12', 2, 'High-Altitude Trail Ascent', 'Follow rocky mountain paths and steep switchbacks through High Atlas valleys.'),
    ('atlas@itera.test', 'Toubkal Rough Terrain Hike', DATE '2026-12-12', 3, 'Descent & Return to Marrakech', 'Descend along the mountain trail and transfer back to Marrakech in the afternoon.'),

    ('sahara@itera.test', 'Chefchaouen Unverified Access', DATE '2026-12-11', 1, 'Arrival in the Blue Pearl', 'Arrive in Chefchaouen from Fes, check in, and take an introductory walk around the main square.'),
    ('sahara@itera.test', 'Chefchaouen Unverified Access', DATE '2026-12-11', 2, 'Blue Streets & Mountain Views', 'Explore blue-washed alleys and nearby viewpoints with flexible free time.'),
    ('sahara@itera.test', 'Chefchaouen Unverified Access', DATE '2026-12-11', 3, 'Morning Stroll & Return', 'Enjoy a relaxed morning in town before traveling back to Fes.'),

    ('coast@itera.test', 'Fes Medina Walking Tour', DATE '2026-12-08', 1, 'Fes el-Bali Historic Walk', 'Walk through traditional quarters, historic madrasas, and artisan workshops with a local guide.'),
    ('coast@itera.test', 'Fes Medina Walking Tour', DATE '2026-12-08', 2, 'Culinary Stops & Departure', 'Sample traditional Fassi dishes and visit local souks before returning to Casablanca.'),

    ('atlas@itera.test', 'Merzouga Desert with Assistance', DATE '2026-12-20', 1, 'Journey Toward Erg Chebbi', 'Travel from Marrakech through scenic southern landscapes toward the Merzouga desert gateway.'),
    ('atlas@itera.test', 'Merzouga Desert with Assistance', DATE '2026-12-20', 2, 'Dunes & Assisted Camp Arrival', 'Head to the dunes with dedicated staff support and settle into desert camp accommodations.'),
    ('atlas@itera.test', 'Merzouga Desert with Assistance', DATE '2026-12-20', 3, 'Desert Culture & Night Sky', 'Experience local desert music, cultural storytelling, and clear-sky stargazing.'),
    ('atlas@itera.test', 'Merzouga Desert with Assistance', DATE '2026-12-20', 4, 'Desert Sunrise & Return', 'Watch sunrise over the dunes before beginning the return journey.'),

    ('sahara@itera.test', 'Ouarzazate Accessible Desert Tour', DATE '2026-12-18', 1, 'Arrival in Ouarzazate', 'Arrive from Casablanca and check into an accessible property with desert-edge views.'),
    ('sahara@itera.test', 'Ouarzazate Accessible Desert Tour', DATE '2026-12-18', 2, 'Kasbahs & Desert Panorama', 'Tour historic sites and desert viewpoints along accessible routes with photo stops.'),
    ('sahara@itera.test', 'Ouarzazate Accessible Desert Tour', DATE '2026-12-18', 3, 'Morning Oasis & Return', 'Enjoy a calm morning stop before heading back.'),

    ('coast@itera.test', 'Marrakech Luxury Getaway', DATE '2026-12-14', 1, 'Arrival & Garden Sanctuary', 'Arrive from Rabat, check into accessible luxury lodging, and unwind in landscaped courtyards.'),
    ('coast@itera.test', 'Marrakech Luxury Getaway', DATE '2026-12-14', 2, 'Cultural Highlights & Tasting', 'Enjoy a curated cultural visit and refined dining experience in Marrakech.'),
    ('coast@itera.test', 'Marrakech Luxury Getaway', DATE '2026-12-14', 3, 'Courtyard Leisure & Shopping', 'Spend the day between relaxed spa/courtyard time and curated local shopping.'),
    ('coast@itera.test', 'Marrakech Luxury Getaway', DATE '2026-12-14', 4, 'Brunch & Return to Rabat', 'Enjoy a slow morning before returning to Rabat.'),

    ('atlas@itera.test', 'Casablanca Budget Weekend', DATE '2026-12-27', 1, 'Corniche & City Center', 'Arrive from Tangier, check in, and take a casual walk along the Casablanca waterfront.'),
    ('atlas@itera.test', 'Casablanca Budget Weekend', DATE '2026-12-27', 2, 'Local Eats & Departure', 'Grab affordable local specialties and explore neighborhood spots before heading back.'),

    ('sahara@itera.test', 'Ifrane Nature Retreat', DATE '2026-12-05', 1, 'Cedar Air & Park Walk', 'Arrive in Ifrane from Fes and enjoy crisp mountain air and peaceful park trails.'),
    ('sahara@itera.test', 'Ifrane Nature Retreat', DATE '2026-12-05', 2, 'Scenic Overlook & Return to Fes', 'Take a relaxed morning walk and photograph autumn/winter scenery before returning to Fes.'),

    ('coast@itera.test', 'Essaouira January Beach Break', DATE '2027-01-10', 1, 'Winter Coast Arrival', 'Arrive in Essaouira from Casablanca and settle in with sea-breeze views.'),
    ('coast@itera.test', 'Essaouira January Beach Break', DATE '2027-01-10', 2, 'Quiet Beach & Slow Pace', 'Enjoy uncrowded shoreline walks and restorative downtime by the water.'),
    ('coast@itera.test', 'Essaouira January Beach Break', DATE '2027-01-10', 3, 'Morning Coffee & Return', 'Take a final coastal walk before returning to Casablanca.'),

    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', 1, 'Arrival & Beachfront Check-In', 'Arrive from Marrakech and settle in for an extended coastal stay in Agadir.'),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', 2, 'Morning Shoreline & Rest', 'Start the day along the beach promenade with easy afternoon rest.'),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', 3, 'Local Culture & Markets', 'Explore neighborhood culture and local shops at a relaxed tempo.'),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', 4, 'Mid-Trip Coastal Leisure', 'Enjoy an unhurried beach day with optional oceanfront dining.'),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', 5, 'Scenic Waterfront Stroll', 'Take an easy morning walk and spend the afternoon relaxing.'),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', 6, 'Cultural Afternoon & Dining', 'Visit local cultural spots and enjoy a relaxed evening meal.'),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', 7, 'Final Full Day by the Sea', 'Spend your last full day soaking up coastal views and packing up.'),
    ('atlas@itera.test', 'Agadir Extended Beach Stay', DATE '2026-12-09', 8, 'Departure to Marrakech', 'Check out after breakfast and return to Marrakech.'),

    ('sahara@itera.test', 'Malaga Coastal Holiday', DATE '2026-12-12', 1, 'Arrival & Harbor Walk', 'Arrive in Malaga and take an easy walk along the waterfront promenade.'),
    ('sahara@itera.test', 'Malaga Coastal Holiday', DATE '2026-12-12', 2, 'Old Town Culture & Tapas', 'Explore pedestrian streets, local culture, and traditional tapas stops.'),
    ('sahara@itera.test', 'Malaga Coastal Holiday', DATE '2026-12-12', 3, 'Morning Coast & Departure', 'Enjoy a calm morning by the sea before wrapping up the trip.'),

    ('coast@itera.test', 'Tangier History on a Budget', DATE '2026-12-16', 1, 'Strait Views & Historic Quarter', 'Arrive from Rabat and explore Tangier viewpoints and historic corners.'),
    ('coast@itera.test', 'Tangier History on a Budget', DATE '2026-12-16', 2, 'Morning Walk & Return to Rabat', 'Take a relaxed morning walk and head back to Rabat.')
)
INSERT INTO trip_itinerary (trip_id, day_number, title, text)
SELECT
    t.id,
    d.day_number,
    d.day_title,
    d.day_text
FROM trip_days AS d
JOIN users AS u ON u.email = d.email
JOIN organizer_profiles AS o ON o.user_id = u.id
JOIN trips AS t ON t.organizer_id = o.id
               AND t.title = d.title
               AND t.start_date = d.start_date
WHERE NOT EXISTS (
    SELECT 1
    FROM trip_itinerary AS ti
    WHERE ti.trip_id = t.id
      AND ti.day_number = d.day_number
);

COMMIT;
