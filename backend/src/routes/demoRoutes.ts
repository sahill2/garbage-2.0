import { Router } from 'express';
import { startSimulationHandler, stopSimulationHandler, getSimulationStatusHandler, triggerZone04Handler } from '../controllers/demoController';
import { authenticateJWT, authorizeRoles } from '../middleware/auth';

const router = Router();

router.get('/status', getSimulationStatusHandler);
router.post('/start', authenticateJWT, authorizeRoles('ADMIN'), startSimulationHandler);
router.post('/stop', authenticateJWT, authorizeRoles('ADMIN'), stopSimulationHandler);
router.post('/trigger-zone04', authenticateJWT, authorizeRoles('ADMIN'), triggerZone04Handler);
router.post('/scenario/zone04', authenticateJWT, authorizeRoles('ADMIN'), triggerZone04Handler);

export default router;
