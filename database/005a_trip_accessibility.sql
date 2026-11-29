CREATE TABLE trip_accessibility (
    trip_id INTEGER PRIMARY KEY REFERENCES trips(id) ON DELETE CASCADE,
    wheelchair_mobility_accessible BOOLEAN,
    visual_assistance BOOLEAN,
    deaf_sign_support BOOLEAN,
    sensory_friendly BOOLEAN,
    trained_personal_assistant BOOLEAN,
    service_animal_support BOOLEAN,
    medical_equipment_storage BOOLEAN
);