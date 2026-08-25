import { Router } from 'express';
import { 
  getVehicles, 
  getVehicleById, 
  createVehicle, 
  updateVehicle, 
  getVehicleLocation, 
  updateVehicleLocation, 
  recommendVehicle,
  assignDriverToVehicle
} from '../controllers/vehicleController';
import { authenticateJWT, authorizeRoles } from '../middleware/auth';

const router = Router();

router.get('/', getVehicles);
router.get('/:id', getVehicleById);
router.post('/', authenticateJWT, authorizeRoles('ADMIN'), createVehicle);
router.put('/:id', authenticateJWT, authorizeRoles('ADMIN', 'DRIVER'), updateVehicle);
router.put('/:id/driver', authenticateJWT, authorizeRoles('ADMIN'), assignDriverToVehicle);
router.get('/:id/location', getVehicleLocation);
router.post('/:id/location', updateVehicleLocation);
router.post('/recommend', authenticateJWT, authorizeRoles('ADMIN'), recommendVehicle);

export default router;
