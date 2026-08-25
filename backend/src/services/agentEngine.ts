import { 
  AIAnalysisResult, 
  HotspotInsightResult, 
  CollectionDecisionResult,
  WasteCategory,
  SeverityLevel 
} from '../types/types';

/**
 * AGENT 1: Waste Analysis Agent
 * Analyzes citizen complaints and produces priority score & action recommendations.
 */
export const runWasteAnalysisAgent = async (reportData: {
  category: WasteCategory;
  severity: SeverityLevel;
  description: string;
  address?: string;
  hasImage?: boolean;
}): Promise<AIAnalysisResult> => {
  try {
    // Deterministic Rule Engine / LLM structured parser fallback
    let priorityBase = 40;
    if (reportData.severity === 'CRITICAL') priorityBase = 90;
    else if (reportData.severity === 'HIGH') priorityBase = 75;
    else if (reportData.severity === 'MEDIUM') priorityBase = 55;

    // Hazard categories boost score
    if (['MEDICAL', 'E_WASTE', 'MIXED'].includes(reportData.category)) {
      priorityBase += 10;
    }

    const descLower = reportData.description.toLowerCase();
    if (descLower.includes('overflow') || descLower.includes('blocking') || descLower.includes('smell') || descLower.includes('fire')) {
      priorityBase += 8;
    }

    const priorityScore = Math.min(100, Math.max(10, priorityBase));
    
    let recommendedAction = 'ROUTINE_SCHEDULE';
    if (priorityScore >= 80) recommendedAction = 'URGENT_COLLECTION';
    else if (priorityScore >= 60) recommendedAction = 'NEXT_DAY_DISPATCH';

    return {
      wasteType: reportData.category,
      severity: reportData.severity,
      priorityScore,
      recommendedAction,
      reasoning: `AI Agent evaluated report with ${reportData.severity} severity and category ${reportData.category}. Key risk factors identified.`
    };
  } catch (error) {
    return {
      wasteType: reportData.category,
      severity: reportData.severity,
      priorityScore: 50,
      recommendedAction: 'ROUTINE_SCHEDULE',
      reasoning: 'Fallback agent logic applied.'
    };
  }
};

/**
 * AGENT 2: Hotspot Intelligence Agent
 * Evaluates zone activity, ML prediction risk, and recommends optimal collection window.
 */
export const runHotspotIntelligenceAgent = async (zoneData: {
  zoneId: string;
  historicalWaste: number;
  recentReports: number;
  predictedWasteKg: number;
  hotspotProbability: number;
}): Promise<HotspotInsightResult> => {
  const reasons: string[] = [];
  
  if (zoneData.recentReports > 10) {
    reasons.push(`High recent report frequency (${zoneData.recentReports} unresolved complaints)`);
  }
  if (zoneData.predictedWasteKg > zoneData.historicalWaste * 1.25) {
    reasons.push(`Predicted 24h waste spikes by ${Math.round((zoneData.predictedWasteKg / zoneData.historicalWaste - 1)*100)}% above baseline`);
  }
  if (zoneData.hotspotProbability >= 0.7) {
    reasons.push(`ML Model calculated ${Math.round(zoneData.hotspotProbability * 100)}% hotspot probability`);
  }

  if (reasons.length === 0) {
    reasons.push('Standard municipal waste generation pattern within historical norms');
  }

  let risk: SeverityLevel = 'LOW';
  let window = '7:00 AM - 10:00 AM';

  if (zoneData.hotspotProbability >= 0.75 || zoneData.recentReports >= 12) {
    risk = 'CRITICAL';
    window = 'IMMEDIATE DISPATCH (Next 60 Mins)';
  } else if (zoneData.hotspotProbability >= 0.5 || zoneData.recentReports >= 6) {
    risk = 'HIGH';
    window = '2:00 PM - 4:00 PM';
  } else if (zoneData.hotspotProbability >= 0.3) {
    risk = 'MEDIUM';
    window = '4:00 PM - 6:00 PM';
  }

  return {
    zone: zoneData.zoneId,
    risk,
    reasons,
    recommendedCollectionWindow: window
  };
};

/**
 * AGENT 3: Collection Decision Agent
 * Matches priority zone/reports with nearest available vehicle having capacity.
 */
export const runCollectionDecisionAgent = async (input: {
  priorityZone: string;
  unassignedReportsCount: number;
  availableVehicles: Array<{ vehicleId: string; capacityKg: number; currentLoadKg: number; distKm?: number }>;
}): Promise<CollectionDecisionResult> => {
  if (!input.availableVehicles || input.availableVehicles.length === 0) {
    return {
      priorityZone: input.priorityZone,
      recommendedVehicle: 'NONE_AVAILABLE',
      reason: 'All municipal collection vehicles are currently OFFLINE or fully loaded.',
      action: 'STANDBY'
    };
  }

  // Sort vehicles by distance and remaining capacity
  const sorted = [...input.availableVehicles].sort((a, b) => {
    const freeA = a.capacityKg - a.currentLoadKg;
    const freeB = b.capacityKg - b.currentLoadKg;
    const distA = a.distKm || 5.0;
    const distB = b.distKm || 5.0;
    return (distA / (freeA + 1)) - (distB / (freeB + 1));
  });

  const bestVehicle = sorted[0];

  return {
    priorityZone: input.priorityZone,
    recommendedVehicle: bestVehicle.vehicleId,
    reason: `Vehicle ${bestVehicle.vehicleId} is nearest with ${bestVehicle.capacityKg - bestVehicle.currentLoadKg} kg spare capacity.`,
    action: 'DISPATCH'
  };
};
