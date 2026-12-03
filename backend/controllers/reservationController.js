import {
    createReservation,
    getUserReservations,
    ReservationError
} from '../models/reservationModel.js';

export async function postTripReservation(req, res) {
    const tripId = Number(req.params.id);
    const seats = Number(req.body?.seats);

    if (!Number.isInteger(tripId) || tripId <= 0) {
        return res.status(404).json({ error: 'Trip not found.' });
    }

    if (!Number.isInteger(seats) || seats <= 0) {
        return res.status(400).json({ error: 'Seats must be a positive integer.' });
    }

    try {
        const reservation = await createReservation({
            tripId,
            travelerId: req.userId,
            seats
        });
        return res.status(201).json(reservation);
    } catch (err) {
        if (err instanceof ReservationError) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        if (err.code === '23505') {
            return res.status(409).json({ error: 'You already have an active reservation for this trip.' });
        }
        console.error('Failed to create reservation:', err.message);
        return res.status(500).json({ error: 'Could not complete reservation.' });
    }
}

export async function listMyReservations(req, res) {
    try {
        const data = await getUserReservations(req.userId);
        return res.json(data);
    } catch (err) {
        console.error('Failed to fetch user reservations:', err.message);
        return res.status(500).json({ error: 'Could not load reservations.' });
    }
}
