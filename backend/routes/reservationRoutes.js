import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { postTripReservation } from '../controllers/reservationController.js';

const router = express.Router();

router.post('/:id/reservations', authenticate, requireRole('traveler'), postTripReservation);

export default router;
