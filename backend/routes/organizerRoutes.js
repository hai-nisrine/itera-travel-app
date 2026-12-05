import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import {
  getDrafts, saveDraft, getMe, updateMe, getDashboard,
  getNotifications, markNotificationsRead
} from '../controllers/organizerController.js';
import {
  getDraftChat, postMessage, patchDraft, publishDraft, searchChats
} from '../controllers/draftChatController.js';

const router = express.Router();

// every route here: logged in + organizer only (travelers get 403)
router.use(authenticate, requireRole('organizer'));

router.get('/drafts', getDrafts);
router.post('/drafts', saveDraft);
router.get('/drafts/:id', getDraftChat);
router.patch('/drafts/:id', patchDraft);
router.post('/drafts/:id/messages', postMessage);
router.post('/drafts/:id/publish', publishDraft);
router.get('/search', searchChats);
router.get('/me', getMe);
router.put('/me', updateMe);
router.get('/dashboard', getDashboard);
router.get('/notifications', getNotifications);
router.post('/notifications/read', markNotificationsRead);

export default router;

