import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { listMyReservations } from '../controllers/reservationController.js';

const router = express.Router();

router.get('/me/reservations', authenticate, requireRole('traveler'), listMyReservations);

export default router;
