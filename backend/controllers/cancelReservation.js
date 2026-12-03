import pool from '../config/db.js';

export async function cancelReservation(req, res) {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
        return res.status(400).json({ error: 'Invalid reservation ID.' });
    }

    try {
        const result = await pool.query(
            `WITH cancelled AS (
                UPDATE reservations r
                SET status = 'cancelled'
                FROM trips t
                WHERE r.id = $1
                  AND r.traveler_id = $2
                  AND r.trip_id = t.id
                  AND r.status = 'reserved'
                  AND t.end_date >= CURRENT_DATE
                RETURNING r.trip_id, r.seats
             )
             UPDATE trips t
             SET spots_left = t.spots_left + c.seats
             FROM cancelled c
             WHERE t.id = c.trip_id
             RETURNING t.id`,
            [id, req.userId]
        );

        if (result.rowCount === 0) {
            const existing = await pool.query(
                'SELECT status FROM reservations WHERE id = $1 AND traveler_id = $2',
                [id, req.userId]
            );
            if (!existing.rowCount) {
                return res.status(404).json({ error: 'Reservation not found.' });
            }
            if (existing.rows[0].status !== 'cancelled') {
                return res.status(409).json({ error: 'This trip has already ended.' });
            }
        }

        return res.json({ id, status: 'cancelled' });
    } catch (error) {
        console.error('Failed to cancel reservation:', error.message);
        return res.status(500).json({ error: 'Could not cancel the reservation. Please try again.' });
    }
}
