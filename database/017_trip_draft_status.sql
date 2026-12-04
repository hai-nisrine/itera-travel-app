-- 017: what My drafts needs to know about each draft.
-- The draft chat fills these in as the AI pulls details out of the conversation:
--   status          'needs_info' until every required field is known, then 'ready'
--   missing_fields  the required fields still missing (shown as "2 fields missing")
--   destination, duration_days  shown on each row once known
-- A brand new draft has nothing filled in yet, so every required field starts as missing.

ALTER TABLE trip_drafts
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'needs_info'
        CHECK (status IN ('needs_info', 'ready')),
    ADD COLUMN IF NOT EXISTS missing_fields TEXT[] NOT NULL
        DEFAULT ARRAY['destination', 'dates', 'price', 'group size', 'accessibility'],
    ADD COLUMN IF NOT EXISTS destination VARCHAR(100),
    ADD COLUMN IF NOT EXISTS duration_days INTEGER CHECK (duration_days > 0),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_trip_drafts_status
    ON trip_drafts (organizer_id, status, updated_at DESC);

-- three demo drafts for Atlas Horizons, so My drafts isn't empty in the demo
INSERT INTO trip_drafts (organizer_id, prompt, title, status, missing_fields, destination, duration_days, created_at, updated_at)
SELECT u.id, d.prompt, d.title, d.status, d.missing, d.destination, d.days,
       CURRENT_TIMESTAMP - d.age, CURRENT_TIMESTAMP - d.age
FROM users u
CROSS JOIN (VALUES
    ('A 4-day wheelchair-friendly trip to Chefchaouen in March for 8 people, step-free riad, adapted van from Fes.',
     'Chefchaouen in spring, step-free riad', 'ready', ARRAY[]::text[], 'Chefchaouen', 4, INTERVAL '2 hours'),
    ('Weekend in Marrakech for deaf travelers with a sign language guide, around 3,000 MAD.',
     'Marrakech weekend with a sign language guide', 'needs_info', ARRAY['dates', 'group size'], 'Marrakech', 3, INTERVAL '1 day'),
    ('Something sensory-friendly near the coast, quiet beaches, small group.',
     'Quiet coastal escape, sensory-friendly', 'needs_info', ARRAY['destination', 'dates', 'price'], NULL, NULL, INTERVAL '3 days')
) AS d(prompt, title, status, missing, destination, days, age)
WHERE u.email = 'atlas@itera.test'
  AND NOT EXISTS (SELECT 1 FROM trip_drafts td WHERE td.organizer_id = u.id AND td.title = d.title);