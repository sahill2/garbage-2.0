import { Router } from 'express';
import { getOverview, getWasteAnalytics } from '../controllers/analyticsController';
import { authenticateJWT, authorizeRoles } from '../middleware/auth';

const router = Router();

// Municipal operations overview and waste analytics reserved for ADMIN
router.get('/overview', authenticateJWT, authorizeRoles('ADMIN'), getOverview);
router.get('/dashboard', authenticateJWT, authorizeRoles('ADMIN'), getOverview);
router.get('/waste', authenticateJWT, authorizeRoles('ADMIN'), getWasteAnalytics);

export default router;
