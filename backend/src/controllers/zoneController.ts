import { Request, Response } from 'express';
import { ZoneModel } from '../models/Zone';
import { callMLPredictEndpoint } from '../services/mlClient';

export const getHotspots = async (req: Request, res: Response) => {
  try {
    const zones = await ZoneModel.find().sort({ hotspotProbability: -1 }).lean();
    const mapped = zones.map((z: any) => ({ ...z, _id: z._id.toString() }));
    return res.json({ success: true, count: mapped.length, zones: mapped });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch zones' });
  }
};

export const getHotspotPredictions = async (req: Request, res: Response) => {
  try {
    const zones = await ZoneModel.find().sort({ hotspotProbability: -1 }).lean();

    const predictions = zones.map((z: any) => ({
      _id: z._id.toString(),
      zoneId: z.zoneId,
      name: z.name,
      centerLat: z.centerLat,
      centerLng: z.centerLng,
      currentRiskLevel: z.currentRiskLevel,
      hotspotProbability: z.hotspotProbability,
      populationDensity: z.populationDensity,
      historicalWasteAvg: z.historicalWasteAvg,
      recentReportCount: z.recentReportCount,
      predictedWasteKg: Math.round(z.historicalWasteAvg * (1 + (z.hotspotProbability - 0.2))),
      recommendedCollectionWindow: z.hotspotProbability >= 0.6 ? 'Morning (6:00–10:00)' : 'Afternoon (14:00–17:00)'
    }));

    return res.json({ success: true, count: predictions.length, predictions });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch hotspot predictions' });
  }
};

export const predictZoneHotspot = async (req: Request, res: Response) => {
  try {
    const { zoneId, dayOfWeek = 1, population = 15000, historicalWaste = 300, recentReports = 5 } = req.body;
    if (!zoneId) {
      return res.status(400).json({ success: false, message: 'zoneId is required' });
    }

    const prediction = await callMLPredictEndpoint({
      zoneId,
      dayOfWeek: Number(dayOfWeek),
      population: Number(population),
      historicalWaste: Number(historicalWaste),
      recentReports: Number(recentReports)
    });

    return res.json({
      success: true,
      prediction: {
        zoneId,
        predictedWasteKg: prediction.predictedWasteKg,
        hotspotProbability: prediction.hotspotProbability,
        riskLevel: prediction.riskLevel
      }
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Hotspot prediction failed' });
  }
};
