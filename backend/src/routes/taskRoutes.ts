import { Router } from 'express';
import { getDriverTasks, getTaskById, updateTaskStatus, updateDriverLocation } from '../controllers/taskController';
import { authenticateJWT, authorizeRoles } from '../middleware/auth';

const router = Router();

// Retrieve tasks assigned to current driver
router.get('/tasks', authenticateJWT, authorizeRoles('DRIVER', 'ADMIN'), getDriverTasks);

// Get single task details
router.get('/tasks/:id', authenticateJWT, authorizeRoles('DRIVER', 'ADMIN'), getTaskById);

// Update status of a specific task
router.patch('/tasks/:id/status', authenticateJWT, authorizeRoles('DRIVER', 'ADMIN'), updateTaskStatus);

// Post driver live location telemetries
router.patch('/location', authenticateJWT, authorizeRoles('DRIVER'), updateDriverLocation);

export default router;
