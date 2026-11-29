import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { getDrafts, saveDraft, getMe } from '../controllers/organizerController.js';

const router = express.Router();

// every route here: logged in + organizer only (travelers get 403)
router.use(authenticate, requireRole('organizer'));

router.get('/drafts', getDrafts);
router.post('/drafts', saveDraft);
router.get('/me', getMe);

export default router;