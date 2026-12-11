-- More demo trips, so every accessibility need has trips that support it.
-- Before this file only wheelchair access was ever set; now each of the seven needs
-- is supported by at least four published, upcoming trips:
--
--   wheelchair access ............ 5    sensory-friendly ........ 4
--   visual assistance ............ 4    personal assistant ...... 4
--   sign language ................ 5    service animals ......... 5
--   medical equipment storage .... 5
--
-- Safe to run more than once: trips are matched on organizer + title + start date.

BEGIN;

CREATE TEMP TABLE new_trips ON COMMIT DROP AS
SELECT * FROM (
    VALUES
    -- email, title, description, from, to, start, days, price, spots, image,
    -- wheelchair, visual, sign, sensory, assistant, animal, medical, activities
    ('atlas@itera.test', 'Marrakech Gardens by Touch and Sound',
     'Three days in Marrakech built around touch, scent and sound: guided garden walks with tactile maps, audio-described monument visits, and a spice-market tasting. A trained assistant travels with the group, and guide dogs are welcome everywhere on the route.',
     'Casablanca', 'Marrakech', DATE '2027-01-15', 3, 2400, 10, '/trips/marrakech.jpg',
     FALSE, TRUE, FALSE, FALSE, TRUE, TRUE, FALSE, ARRAY['culture', 'nature', 'food']::text[]),

    ('coast@itera.test', 'Fes Medina in Sign Language',
     'A two-day walk through Fes el-Bali led by a guide who signs in Moroccan Sign Language, with written notes for every stop. The group stays small and the pace is calm, with quiet breaks away from the busiest souks.',
     'Casablanca', 'Fes', DATE '2027-01-22', 2, 1700, 8, '/trips/fes.jpg',
     FALSE, FALSE, TRUE, TRUE, FALSE, FALSE, FALSE, ARRAY['culture', 'history', 'food']::text[]),

    ('coast@itera.test', 'Quiet Essaouira Weekend',
     'A low-noise coastal weekend in Essaouira: a step-free riad with a quiet room, early visits before the crowds, and a fridge plus power for medical equipment in every room.',
     'Casablanca', 'Essaouira', DATE '2027-01-29', 3, 2200, 10, '/trips/essaouira-beach.jpg',
     TRUE, FALSE, FALSE, TRUE, FALSE, FALSE, TRUE, ARRAY['beach', 'relaxation', 'culture']::text[]),

    ('sahara@itera.test', 'Merzouga Dunes with Medical Support',
     'Four days to the Erg Chebbi dunes with a nurse-trained assistant in the group, powered storage for medical equipment at the camp, and an adapted 4x4 with a ramp for the dune transfer.',
     'Marrakech', 'Merzouga', DATE '2027-02-05', 4, 3600, 8, '/trips/merzouga.jpg',
     TRUE, FALSE, FALSE, FALSE, TRUE, FALSE, TRUE, ARRAY['desert', 'culture', 'stargazing']::text[]),

    ('coast@itera.test', 'Rabat Museums with Audio Description',
     'Two days of Rabat''s museums and monuments with audio description and a signing guide, on step-free routes between every stop.',
     'Casablanca', 'Rabat', DATE '2027-02-12', 2, 1500, 12, '/trips/rabat.jpg',
     TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, FALSE, ARRAY['culture', 'history', 'museums']::text[]),

    ('sahara@itera.test', 'Chefchaouen Calm Mountain Stay',
     'Three unhurried days in Chefchaouen with a quiet guesthouse, small groups, and visits planned outside the busy hours. Service animals are welcome in the rooms and on every walk.',
     'Fes', 'Chefchaouen', DATE '2027-02-19', 3, 2000, 8, '/trips/chefchaouen.jpg',
     FALSE, FALSE, FALSE, TRUE, FALSE, TRUE, FALSE, ARRAY['culture', 'nature', 'photography']::text[]),

    ('atlas@itera.test', 'Agadir Beach with Personal Assistants',
     'Four days on the Agadir coast with one trained assistant for every two travelers, a beach wheelchair, step-free rooms with medical equipment storage, and service animals welcome.',
     'Marrakech', 'Agadir', DATE '2027-02-26', 4, 3100, 10, '/trips/agadir-2.jpg',
     TRUE, FALSE, FALSE, FALSE, TRUE, TRUE, TRUE, ARRAY['beach', 'relaxation', 'food']::text[]),

    ('sahara@itera.test', 'Ifrane Cedar Forest Sensory Walk',
     'Two quiet days in the cedar forests around Ifrane: guided walks by sound and touch, rest stops away from traffic, and guide dogs welcome on every path.',
     'Fes', 'Ifrane', DATE '2027-03-05', 2, 1300, 10, '/trips/ifrane.jpg',
     FALSE, TRUE, FALSE, TRUE, FALSE, TRUE, FALSE, ARRAY['nature', 'relaxation', 'photography']::text[]),

    ('sahara@itera.test', 'Ouarzazate Kasbahs in Sign Language',
     'Three days among the kasbahs of Ouarzazate with a signing guide, written itineraries, and a powered fridge for medication in the vehicle and at the hotel.',
     'Marrakech', 'Ouarzazate', DATE '2027-03-12', 3, 2700, 10, '/trips/ouarzazate.jpg',
     FALSE, FALSE, TRUE, FALSE, FALSE, FALSE, TRUE, ARRAY['desert', 'history', 'photography']::text[]),

    ('coast@itera.test', 'Tangier Coast with Guide Dogs Welcome',
     'Two days on the Tangier coast where guide dogs are welcome everywhere, with audio-described viewpoints and a guide who signs.',
     'Rabat', 'Tangier', DATE '2027-03-19', 2, 1600, 10, '/trips/tangier.jpg',
     FALSE, TRUE, TRUE, FALSE, FALSE, TRUE, FALSE, ARRAY['culture', 'history', 'beach']::text[]),

    ('atlas@itera.test', 'Casablanca Weekend with Full Support',
     'A Casablanca weekend with step-free hotels and transport, a personal assistant on request, a signing guide, and medical equipment storage in every room.',
     'Rabat', 'Casablanca', DATE '2027-03-26', 2, 1550, 12, '/trips/casablanca.jpg',
     TRUE, FALSE, TRUE, FALSE, TRUE, FALSE, TRUE, ARRAY['city', 'culture', 'food']::text[])
) AS s(email, title, description, departure_city, destination, start_date, days, price_mad, spots, image_url,
       wheelchair, visual, sign, sensory, assistant, animal, medical, activities);

-- the trips
INSERT INTO trips (
    organizer_id, title, description, departure_city, destination,
    start_date, end_date, price_mad, total_spots, spots_left, image_url, status
)
SELECT o.id, n.title, n.description, n.departure_city, n.destination,
       n.start_date, n.start_date + (n.days - 1), n.price_mad, n.spots, n.spots, n.image_url, 'published'
FROM new_trips AS n
JOIN users AS u ON u.email = n.email
JOIN organizer_profiles AS o ON o.user_id = u.id
WHERE NOT EXISTS (
    SELECT 1 FROM trips AS t
    WHERE t.organizer_id = o.id AND t.title = n.title AND t.start_date = n.start_date
);

-- link each new trip to its row above
CREATE TEMP TABLE new_trip_ids ON COMMIT DROP AS
SELECT t.id AS trip_id, n.*
FROM new_trips AS n
JOIN users AS u ON u.email = n.email
JOIN organizer_profiles AS o ON o.user_id = u.id
JOIN trips AS t ON t.organizer_id = o.id AND t.title = n.title AND t.start_date = n.start_date;

-- what each trip supports
INSERT INTO trip_accessibility (
    trip_id, wheelchair_mobility_accessible, visual_assistance, deaf_sign_support,
    sensory_friendly, trained_personal_assistant, service_animal_support, medical_equipment_storage
)
SELECT trip_id, wheelchair, visual, sign, sensory, assistant, animal, medical
FROM new_trip_ids
ON CONFLICT (trip_id) DO UPDATE SET
    wheelchair_mobility_accessible = EXCLUDED.wheelchair_mobility_accessible,
    visual_assistance = EXCLUDED.visual_assistance,
    deaf_sign_support = EXCLUDED.deaf_sign_support,
    sensory_friendly = EXCLUDED.sensory_friendly,
    trained_personal_assistant = EXCLUDED.trained_personal_assistant,
    service_animal_support = EXCLUDED.service_animal_support,
    medical_equipment_storage = EXCLUDED.medical_equipment_storage;

-- activities
INSERT INTO activities (name)
SELECT DISTINCT item.name
FROM new_trip_ids AS n
CROSS JOIN LATERAL unnest(n.activities) AS item(name)
ON CONFLICT (name) DO NOTHING;

INSERT INTO trip_activities (trip_id, activity_id)
SELECT n.trip_id, a.id
FROM new_trip_ids AS n
CROSS JOIN LATERAL unnest(n.activities) AS item(name)
JOIN activities AS a ON a.name = item.name
ON CONFLICT (trip_id, activity_id) DO NOTHING;

-- day-by-day itinerary
WITH days(title, day_number, day_title, day_text) AS (
    VALUES
    ('Marrakech Gardens by Touch and Sound', 1, 'Arrival and Garden Walk', 'Arrive from Casablanca, meet your assistant, and take a guided walk through a garden with tactile maps and described plantings.'),
    ('Marrakech Gardens by Touch and Sound', 2, 'Monuments with Audio Description', 'Visit palaces and courtyards with full audio description, then a hands-on spice tasting in the medina.'),
    ('Marrakech Gardens by Touch and Sound', 3, 'Quiet Morning and Return', 'A slow breakfast in the riad courtyard before the drive back to Casablanca.'),

    ('Fes Medina in Sign Language', 1, 'Fes el-Bali with a Signing Guide', 'Walk the old medina, its madrasas and workshops with a guide who signs, with written notes at every stop and quiet breaks between them.'),
    ('Fes Medina in Sign Language', 2, 'Tanneries, Lunch and Return', 'See the tanneries from a calm terrace, share a Fassi lunch, and head back to Casablanca.'),

    ('Quiet Essaouira Weekend', 1, 'Arrival at a Step-Free Riad', 'Check into quiet, step-free rooms with medical equipment storage and walk the harbor promenade at sunset.'),
    ('Quiet Essaouira Weekend', 2, 'Early Medina and Calm Beach', 'Visit the medina before the crowds arrive, then spend the afternoon on a quiet stretch of beach.'),
    ('Quiet Essaouira Weekend', 3, 'Ramparts and Return', 'A short morning on the ramparts before returning to Casablanca.'),

    ('Merzouga Dunes with Medical Support', 1, 'Through the Atlas', 'Drive from Marrakech over the Tizi n''Tichka pass with regular rest stops and your assistant on board.'),
    ('Merzouga Dunes with Medical Support', 2, 'Dunes by Adapted 4x4', 'Reach Erg Chebbi in an adapted 4x4 with a ramp and settle into a camp with powered medical storage.'),
    ('Merzouga Dunes with Medical Support', 3, 'Desert Culture and Stars', 'Meet local musicians in the afternoon and watch the night sky from the camp.'),
    ('Merzouga Dunes with Medical Support', 4, 'Sunrise and Return', 'Watch sunrise over the dunes, then begin the drive back.'),

    ('Rabat Museums with Audio Description', 1, 'Museums and the Kasbah', 'Audio-described visits to the Mohammed VI Museum and the Kasbah of the Udayas, on step-free routes with a signing guide.'),
    ('Rabat Museums with Audio Description', 2, 'Hassan Tower and Return', 'A described visit to the Hassan Tower and the mausoleum, then back to Casablanca.'),

    ('Chefchaouen Calm Mountain Stay', 1, 'Arrival in a Quiet Guesthouse', 'Arrive from Fes and settle into a small guesthouse away from the main square, with your service animal welcome in the room.'),
    ('Chefchaouen Calm Mountain Stay', 2, 'Blue Streets Before the Crowds', 'An early walk through the blue lanes, then a quiet afternoon at a viewpoint above the town.'),
    ('Chefchaouen Calm Mountain Stay', 3, 'Morning Rest and Return', 'Free morning at the guesthouse before the drive back to Fes.'),

    ('Agadir Beach with Personal Assistants', 1, 'Arrival and Promenade', 'Arrive from Marrakech, meet your assistants, and roll along the wide beach promenade.'),
    ('Agadir Beach with Personal Assistants', 2, 'Beach Wheelchair Morning', 'Reach the water in the beach wheelchair, with shaded rest areas close by.'),
    ('Agadir Beach with Personal Assistants', 3, 'Marina and Seafood Lunch', 'A step-free afternoon at the marina and a seafood lunch by the water.'),
    ('Agadir Beach with Personal Assistants', 4, 'Slow Breakfast and Return', 'A late breakfast before the drive back to Marrakech.'),

    ('Ifrane Cedar Forest Sensory Walk', 1, 'Cedar Forest by Sound and Touch', 'Arrive from Fes and walk the cedar forest with a guide who describes the trail, stopping to listen and touch along the way.'),
    ('Ifrane Cedar Forest Sensory Walk', 2, 'Lake Walk and Return', 'A quiet morning at a nearby lake before returning to Fes.'),

    ('Ouarzazate Kasbahs in Sign Language', 1, 'Arrival in Ouarzazate', 'Drive from Marrakech with your signing guide and check into a hotel with a powered fridge for medication.'),
    ('Ouarzazate Kasbahs in Sign Language', 2, 'Ait Benhaddou and Taourirt', 'Visit the ksar of Ait Benhaddou and the Taourirt kasbah, with every stop signed and written down.'),
    ('Ouarzazate Kasbahs in Sign Language', 3, 'Oasis Morning and Return', 'A slow morning in the Fint oasis before heading back to Marrakech.'),

    ('Tangier Coast with Guide Dogs Welcome', 1, 'Kasbah and Strait Views', 'Arrive from Rabat and explore the kasbah and its viewpoints over the strait, described and signed, with guide dogs welcome everywhere.'),
    ('Tangier Coast with Guide Dogs Welcome', 2, 'Cape Spartel and Return', 'A morning at Cape Spartel and the Caves of Hercules before returning to Rabat.'),

    ('Casablanca Weekend with Full Support', 1, 'Hassan II Mosque and the Corniche', 'A step-free visit to the Hassan II Mosque with a signing guide, then an easy evening on the Corniche.'),
    ('Casablanca Weekend with Full Support', 2, 'Habous Quarter and Return', 'Browse the Habous quarter at a relaxed pace, with your assistant if you want one, then head back to Rabat.')
)
INSERT INTO trip_itinerary (trip_id, day_number, title, text)
SELECT n.trip_id, d.day_number, d.day_title, d.day_text
FROM days AS d
JOIN new_trip_ids AS n ON n.title = d.title
ON CONFLICT (trip_id, day_number) DO NOTHING;

COMMIT;
