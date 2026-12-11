import express from 'express';
import { signup, login, me } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { deleteAccount } from '../controllers/deleteAccount.js';

const router = express.Router();

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', authenticate, me);
router.delete('/me', authenticate, requireRole('traveler'), deleteAccount);

export default router;
