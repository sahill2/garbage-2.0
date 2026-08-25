import { Request, Response } from 'express';
import { runWasteAnalysisAgent, runHotspotIntelligenceAgent, runCollectionDecisionAgent } from '../services/agentEngine';

export const analyzeReport = async (req: Request, res: Response) => {
  try {
    const { category, severity, description, address, imageUrl } = req.body;
    const result = await runWasteAnalysisAgent({ category, severity, description, address, hasImage: !!imageUrl });
    return res.json({ success: true, agent: 'Waste Analysis Agent', result });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getHotspotInsight = async (req: Request, res: Response) => {
  try {
    const { zoneId = 'ZONE-04', historicalWaste = 350, recentReports = 12, predictedWasteKg = 520, hotspotProbability = 0.88 } = req.body;
    const result = await runHotspotIntelligenceAgent({
      zoneId,
      historicalWaste: Number(historicalWaste),
      recentReports: Number(recentReports),
      predictedWasteKg: Number(predictedWasteKg),
      hotspotProbability: Number(hotspotProbability)
    });
    return res.json({ success: true, agent: 'Hotspot Intelligence Agent', result });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getCollectionDecision = async (req: Request, res: Response) => {
  try {
    const { priorityZone = 'ZONE-04', unassignedReportsCount = 4, availableVehicles = [] } = req.body;
    const result = await runCollectionDecisionAgent({
      priorityZone,
      unassignedReportsCount: Number(unassignedReportsCount),
      availableVehicles
    });
    return res.json({ success: true, agent: 'Collection Decision Agent', result });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
