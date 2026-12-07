import pool from '../config/db.js';

// db defaults to the pool; pass a client to run it inside a transaction
export async function saveAccessibilityProfile({
    user_id,
    wheelchair_mobility_accessible,
    visual_assistance,
    deaf_sign_support,
    sensory_friendly,
    trained_personal_assistant,
    service_animal_support,
    medical_equipment_storage,
    additional_info,
    consent_given_at = null
}, db = pool) {
    const result = await db.query(
        `INSERT INTO accessibility_profiles (
            user_id,
            wheelchair_mobility_accessible,
            visual_assistance,
            deaf_sign_support,
            sensory_friendly,
            trained_personal_assistant,
            service_animal_support,
            medical_equipment_storage,
            additional_info,
            consent_given_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (user_id)
        DO UPDATE SET
            wheelchair_mobility_accessible = EXCLUDED.wheelchair_mobility_accessible,
            visual_assistance = EXCLUDED.visual_assistance,
            deaf_sign_support = EXCLUDED.deaf_sign_support,
            sensory_friendly = EXCLUDED.sensory_friendly,
            trained_personal_assistant = EXCLUDED.trained_personal_assistant,
            service_animal_support = EXCLUDED.service_animal_support,
            medical_equipment_storage = EXCLUDED.medical_equipment_storage,
            additional_info = EXCLUDED.additional_info,
            -- keep the first consent date; later edits don't erase it
            consent_given_at = COALESCE(EXCLUDED.consent_given_at, accessibility_profiles.consent_given_at)
        RETURNING *`,
        [
            user_id,
            wheelchair_mobility_accessible,
            visual_assistance,
            deaf_sign_support,
            sensory_friendly,
            trained_personal_assistant,
            service_animal_support,
            medical_equipment_storage,
            additional_info,
            consent_given_at
        ]
    );

    return result.rows[0];
}

export async function getAccessibilityProfile(userId) {
    const result = await pool.query(
        'SELECT * FROM accessibility_profiles WHERE user_id = $1',
        [userId]
    );
    return result.rows[0];
}
