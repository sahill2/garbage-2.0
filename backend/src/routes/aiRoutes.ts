import { Router } from 'express';
import { analyzeReport, getHotspotInsight, getCollectionDecision } from '../controllers/aiController';

const router = Router();

router.post('/analyze-report', analyzeReport);
router.post('/hotspot-insight', getHotspotInsight);
router.post('/collection-decision', getCollectionDecision);

export default router;
