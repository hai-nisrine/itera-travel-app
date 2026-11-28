import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { getDrafts, saveDraft } from '../controllers/organizerController.js';

const router = express.Router();

// every route here: logged in + organizer only (travelers get 403)
router.use(authenticate, requireRole('organizer'));

router.get('/drafts', getDrafts);
router.post('/drafts', saveDraft);
// GET /me comes after Auth PR #2 (organizer_profiles, migration 003)

export default router;