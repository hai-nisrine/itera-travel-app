import pool from '../config/db.js';

export async function getOrganizerNotifications(userId) {
    const { rows } = await pool.query(
        `SELECT n.id, n.created_at, n.read_at,
                r.id AS reservation_id, r.seats,
                t.id AS trip_id, t.title AS trip_title, t.spots_left,
                COALESCE(NULLIF(u.display_name, ''), u.name) AS traveler_name,
                ARRAY_REMOVE(ARRAY[
                    CASE WHEN a.wheelchair_mobility_accessible THEN 'Wheelchair or mobility access' END,
                    CASE WHEN a.visual_assistance THEN 'Visual assistance' END,
                    CASE WHEN a.deaf_sign_support THEN 'Deaf or sign-language support' END,
                    CASE WHEN a.sensory_friendly THEN 'Sensory-friendly' END,
                    CASE WHEN a.trained_personal_assistant THEN 'Trained personal assistant' END,
                    CASE WHEN a.service_animal_support THEN 'Service animal support' END,
                    CASE WHEN a.medical_equipment_storage THEN 'Medical equipment storage' END
                ], NULL) AS needs,
                (COUNT(*) FILTER (WHERE n.read_at IS NULL) OVER ())::int AS unread_count
         FROM notifications n
         JOIN organizer_profiles o ON o.id = n.organizer_id
         JOIN reservations r ON r.id = n.reservation_id
         JOIN trips t ON t.id = r.trip_id AND t.organizer_id = o.id
         JOIN users u ON u.id = r.traveler_id
         LEFT JOIN accessibility_profiles a ON a.user_id = u.id
         WHERE o.user_id = $1
         ORDER BY n.created_at DESC, n.id DESC
         LIMIT 20`,
        [userId]
    );

    return {
        unread_count: rows[0]?.unread_count ?? 0,
        notifications: rows.map(({ unread_count, ...notification }) => notification)
    };
}

export async function markOrganizerNotificationsRead(userId) {
    await pool.query(
        `UPDATE notifications AS n
         SET read_at = CURRENT_TIMESTAMP
         FROM organizer_profiles AS o
         WHERE n.organizer_id = o.id
           AND o.user_id = $1
           AND n.read_at IS NULL`,
        [userId]
    );
}
