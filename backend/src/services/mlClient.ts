import { 
  MLPredictionInput, 
  MLPredictionResult, 
  RouteOptimizationInput, 
  RouteOptimizationResult 
} from '../types/types';

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

export const callMLPredictEndpoint = async (input: MLPredictionInput): Promise<MLPredictionResult> => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });

    if (response.ok) {
      const data = await response.json();
      return data as MLPredictionResult;
    }
  } catch (error) {
    // Silent fallback to local TypeScript prediction model
  }

  // Local fallback prediction
  const multiplier = (input.dayOfWeek === 5 || input.dayOfWeek === 6) ? 1.25 : 1.0;
  const predicted = Math.round(input.historicalWaste * multiplier * (1 + input.recentReports * 0.025));
  const prob = Math.min(0.95, Math.max(0.1, 0.25 + input.recentReports * 0.04));
  
  let risk: any = 'LOW';
  if (prob >= 0.75 || predicted > input.historicalWaste * 1.3) risk = 'CRITICAL';
  else if (prob >= 0.50) risk = 'HIGH';
  else if (prob >= 0.25) risk = 'MEDIUM';

  return {
    predictedWasteKg: predicted,
    hotspotProbability: Math.round(prob * 100) / 100,
    riskLevel: risk
  };
};

export const callRouteOptimizeEndpoint = async (input: RouteOptimizationInput): Promise<RouteOptimizationResult> => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/optimize-route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });

    if (response.ok) {
      const data = await response.json();
      return data as RouteOptimizationResult;
    }
  } catch (error) {
    // Silent fallback to local TypeScript VRP solver
  }

  return runFallbackRouteOptimizer(input);
};

/**
 * Local TypeScript VRP Nearest-Neighbor Optimizer with Haversine Distance Calculation
 * Labeled: "Prototype Optimization Mode"
 */
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371.0;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function runFallbackRouteOptimizer(input: RouteOptimizationInput): RouteOptimizationResult {
  const { depot, vehicles, collectionPoints } = input;
  const unvisited = [...collectionPoints].sort((a, b) => b.priority - a.priority);

  let unoptimizedDistance = 0;
  let currLat = depot.latitude;
  let currLng = depot.longitude;

  for (const pt of collectionPoints) {
    unoptimizedDistance += haversineKm(currLat, currLng, pt.latitude, pt.longitude);
    currLat = pt.latitude;
    currLng = pt.longitude;
  }
  unoptimizedDistance += haversineKm(currLat, currLng, depot.latitude, depot.longitude);
  unoptimizedDistance = Math.round(unoptimizedDistance * 10) / 10;

  const routes: any[] = [];
  let totalOptimizedDistance = 0;

  for (let vIdx = 0; vIdx < vehicles.length; vIdx++) {
    const vehicle = vehicles[vIdx];
    let vLoad = 0;
    let vLat = vehicle.currentLatitude;
    let vLng = vehicle.currentLongitude;
    const vStops: any[] = [];
    let seq = 1;
    let vDist = 0;

    while (unvisited.length > 0) {
      let bestIdx = -1;
      let minDist = Infinity;

      for (let i = 0; i < unvisited.length; i++) {
        const pt = unvisited[i];
        if (vLoad + pt.demandKg <= vehicle.capacityKg || vStops.length === 0) {
          const d = haversineKm(vLat, vLng, pt.latitude, pt.longitude);
          if (d < minDist) {
            minDist = d;
            bestIdx = i;
          }
        }
      }

      if (bestIdx === -1) break;

      const selected = unvisited.splice(bestIdx, 1)[0];
      vDist += minDist;
      vLat = selected.latitude;
      vLng = selected.longitude;
      vLoad += selected.demandKg;

      vStops.push({
        stopId: `STOP-${vIdx + 1}-${seq}`,
        reportId: selected.reportId,
        zoneId: selected.zoneId,
        latitude: selected.latitude,
        longitude: selected.longitude,
        address: selected.address || `Stop #${seq}`,
        estimatedWasteKg: selected.demandKg,
        sequence: seq,
        status: 'PENDING'
      });
      seq++;
    }

    if (vStops.length > 0) {
      vDist += haversineKm(vLat, vLng, depot.latitude, depot.longitude);
    }

    vDist = Math.round(vDist * 10) / 10;
    totalOptimizedDistance += vDist;
    const estDuration = Math.round((vDist / 25.0) * 60 + vStops.length * 7);

    routes.push({
      vehicleId: vehicle.vehicleId,
      stops: vStops,
      totalDistanceKm: vDist,
      estimatedDurationMins: estDuration,
      totalWasteCollectedKg: vLoad
    });
  }

  totalOptimizedDistance = Math.round(totalOptimizedDistance * 10) / 10;
  const savedPct = unoptimizedDistance > 0 
    ? Math.round(Math.max(0, (unoptimizedDistance - totalOptimizedDistance) / unoptimizedDistance) * 1000) / 10 
    : 0;

  return {
    routes,
    unoptimizedDistanceKm: unoptimizedDistance,
    optimizedDistanceKm: totalOptimizedDistance,
    distanceSavedPercent: savedPct,
    isFallback: true
  };
}
