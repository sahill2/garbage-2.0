import { Router } from 'express';
import { createReport, getReports, getReportById, updateReportStatus, deleteReport } from '../controllers/reportController';
import { authenticateJWT, authorizeRoles } from '../middleware/auth';

const router = Router();

router.get('/', getReports);
router.get('/:id', getReportById);
router.post('/', authenticateJWT, createReport);
router.put('/:id', authenticateJWT, authorizeRoles('ADMIN', 'DRIVER'), updateReportStatus);
router.delete('/:id', authenticateJWT, authorizeRoles('ADMIN'), deleteReport);

export default router;
