import { Router } from 'express';
import { optimizeRoutes, getRoutes, getRouteById, updateStopStatus } from '../controllers/routeController';
import { authenticateJWT, authorizeRoles } from '../middleware/auth';

const router = Router();

router.get('/', getRoutes);
router.get('/:id', getRouteById);
router.post('/optimize', authenticateJWT, authorizeRoles('ADMIN'), optimizeRoutes);
router.put('/:id/stop/:stopId', authenticateJWT, authorizeRoles('ADMIN', 'DRIVER'), updateStopStatus);

export default router;
