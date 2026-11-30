-- Cover photos for the seeded trips.
-- Images live in frontend/public/trips/, so the browser loads them from /trips/<name>.jpg.

-- One photo per city. Matching on destination means any later trip to the same city gets it too.
UPDATE trips SET image_url = '/trips/agadir-beach.jpg'    WHERE destination = 'Agadir';
UPDATE trips SET image_url = '/trips/casablanca.jpg'      WHERE destination = 'Casablanca';
UPDATE trips SET image_url = '/trips/chefchaouen.jpg'     WHERE destination = 'Chefchaouen';
UPDATE trips SET image_url = '/trips/essaouira-riad.jpg'  WHERE destination = 'Essaouira';
UPDATE trips SET image_url = '/trips/fes.jpg'             WHERE destination = 'Fes';
UPDATE trips SET image_url = '/trips/ifrane.jpg'          WHERE destination = 'Ifrane';
UPDATE trips SET image_url = '/trips/malaga.jpg'          WHERE destination = 'Malaga';
UPDATE trips SET image_url = '/trips/marrakech.jpg'       WHERE destination = 'Marrakech';
UPDATE trips SET image_url = '/trips/merzouga.jpg'        WHERE destination = 'Merzouga';
UPDATE trips SET image_url = '/trips/ouarzazate.jpg'      WHERE destination = 'Ouarzazate';
UPDATE trips SET image_url = '/trips/rabat.jpg'           WHERE destination = 'Rabat';
UPDATE trips SET image_url = '/trips/tangier.jpg'         WHERE destination = 'Tangier';
UPDATE trips SET image_url = '/trips/toubkal.jpg'         WHERE destination = 'Toubkal';

-- Essaouira and Agadir have two trips each, so the second trip gets its own photo.
UPDATE trips SET image_url = '/trips/essaouira-beach.jpg' WHERE title = 'Essaouira January Beach Break';
UPDATE trips SET image_url = '/trips/agadir-2.jpg'        WHERE title = 'Agadir Extended Beach Stay';