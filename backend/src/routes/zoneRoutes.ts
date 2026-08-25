import { Router } from 'express';
import { getHotspots, getHotspotPredictions, predictZoneHotspot } from '../controllers/zoneController';

const router = Router();

router.get('/', getHotspots);
router.get('/predictions', getHotspotPredictions);
router.post('/predict', predictZoneHotspot);

export default router;
