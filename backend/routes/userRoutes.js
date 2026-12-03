import { cancelReservation } from '../controllers/cancelReservation.js';
import { updateTravelerProfile } from '../controllers/updateTravelerProfile.js';
import { getTravelerProfile } from '../controllers/travelerProfileController.js';
import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { listMyReservations } from '../controllers/reservationController.js';

const router = express.Router();

router.get('/me/reservations', authenticate, requireRole('traveler'), listMyReservations);

router.get('/me/profile', authenticate, requireRole('traveler'), getTravelerProfile);

router.put('/me/profile', authenticate, requireRole('traveler'), updateTravelerProfile);

router.delete('/me/reservations/:id', authenticate, requireRole('traveler'), cancelReservation);

export default router;
