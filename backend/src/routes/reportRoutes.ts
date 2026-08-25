import { Router } from 'express';
import { 
  createReport, 
  getReports, 
  getReportById, 
  updateReportStatus, 
  deleteReport,
  getReportClusters,
  dispatchCluster
} from '../controllers/reportController';
import { authenticateJWT, authorizeRoles } from '../middleware/auth';

const router = Router();

router.get('/clusters', getReportClusters);
router.post('/dispatch-cluster', authenticateJWT, authorizeRoles('ADMIN'), dispatchCluster);
router.get('/', getReports);
router.get('/:id', getReportById);
router.post('/', authenticateJWT, createReport);
router.put('/:id', authenticateJWT, authorizeRoles('ADMIN', 'DRIVER'), updateReportStatus);
router.delete('/:id', authenticateJWT, authorizeRoles('ADMIN'), deleteReport);

export default router;
