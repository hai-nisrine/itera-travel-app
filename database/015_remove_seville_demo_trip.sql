DO $$
DECLARE
    demo_trip_id integer;
BEGIN
    SELECT t.id INTO STRICT demo_trip_id
    FROM trips t
    JOIN organizer_profiles o ON o.id = t.organizer_id
    JOIN users u ON u.id = o.user_id
    WHERE u.email = 'sahara@itera.test'
      AND t.title = 'Malaga Coastal Holiday'
      AND t.departure_city = 'Seville'
      AND t.start_date = DATE '2026-12-12'
    FOR UPDATE OF t;

    IF EXISTS (SELECT 1 FROM reservations WHERE trip_id = demo_trip_id) THEN
        RAISE EXCEPTION 'The Seville demo trip has a reservation. Cleanup stopped.';
    END IF;

    DELETE FROM trips WHERE id = demo_trip_id;
EXCEPTION
    WHEN NO_DATA_FOUND THEN NULL;
END;
$$;
