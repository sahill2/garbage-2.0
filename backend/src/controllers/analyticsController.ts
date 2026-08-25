import { Request, Response } from 'express';
import { WasteReportModel } from '../models/WasteReport';
import { VehicleModel } from '../models/Vehicle';
import { ZoneModel } from '../models/Zone';
import { CollectionRouteModel } from '../models/CollectionRoute';

export const getOverview = async (req: Request, res: Response) => {
  try {
    const [reports, vehicles, zones, routes] = await Promise.all([
      WasteReportModel.find().lean(),
      VehicleModel.find().lean(),
      ZoneModel.find().lean(),
      CollectionRouteModel.find().lean()
    ]);

    const totalReports = reports.length;
    const pendingReports = reports.filter(r => r.status === 'PENDING' || r.status === 'VERIFIED').length;
    const assignedReports = reports.filter(r => r.status === 'ASSIGNED').length;
    const inProgressReports = reports.filter(r => r.status === 'IN_PROGRESS').length;
    const activeVehicles = vehicles.filter(v => v.status === 'COLLECTING' || v.status === 'AVAILABLE').length;
    const completedCollections = reports.filter(r => r.status === 'RESOLVED').length;
    const highPriorityLocations = reports.filter(r => (r.severity === 'HIGH' || r.severity === 'CRITICAL') && r.status !== 'RESOLVED').length;
    const predictedHotspots = zones.filter(z => z.hotspotProbability >= 0.60 || z.currentRiskLevel === 'HIGH' || z.currentRiskLevel === 'CRITICAL').length;

    let totalOriginalKm = 0;
    let totalOptimizedKm = 0;
    for (const r of routes) {
      totalOriginalKm += (r.totalDistanceKm || 0);
      totalOptimizedKm += (r.optimizedDistanceKm || 0);
    }
    const distanceSavedKm = Math.round((totalOriginalKm - totalOptimizedKm) * 10) / 10;
    const routeEfficiencyPercent = totalOriginalKm > 0
      ? Math.round(((totalOriginalKm - totalOptimizedKm) / totalOriginalKm) * 100 * 10) / 10
      : 0;

    const collectionTimeSavedHours = Math.round((distanceSavedKm / 20.0) * 10) / 10;

    let totalWasteCollectedKg = 0;
    for (const r of reports) {
      if (r.status === 'RESOLVED') {
        totalWasteCollectedKg += (r.estimatedWasteAmount || 0);
      }
    }

    return res.json({
      success: true,
      overview: {
        totalReports,
        pendingReports,
        assignedReports,
        inProgressReports,
        activeVehicles,
        completedCollections,
        highPriorityLocations,
        predictedHotspots,
        routeEfficiencyPercent,
        distanceSavedKm,
        collectionTimeSavedHours,
        totalWasteCollectedKg
      }
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch analytics overview' });
  }
};

export const getWasteAnalytics = async (req: Request, res: Response) => {
  try {
    const [reports, zones] = await Promise.all([
      WasteReportModel.find().lean(),
      ZoneModel.find().lean()
    ]);

    // Category breakdown
    const categoryCounts: Record<string, number> = {};
    for (const r of reports) {
      categoryCounts[r.category] = (categoryCounts[r.category] || 0) + 1;
    }
    const categoryBreakdown = Object.entries(categoryCounts).map(([name, value]) => ({ name, value }));

    // Severity breakdown
    const severityCounts: Record<string, number> = {};
    for (const r of reports) {
      severityCounts[r.severity] = (severityCounts[r.severity] || 0) + 1;
    }
    const severityBreakdown = Object.entries(severityCounts).map(([name, value]) => ({ name, value }));

    // Status breakdown
    const statusCounts: Record<string, number> = {};
    for (const r of reports) {
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    }
    const statusBreakdown = Object.entries(statusCounts).map(([name, value]) => ({ name, value }));

    // Zone breakdown
    const zoneBreakdown = zones.slice(0, 10).map((z: any) => ({
      name: z.name,
      zoneId: z.zoneId,
      historical: z.historicalWasteAvg,
      predicted: Math.round(z.historicalWasteAvg * (1 + (z.hotspotProbability - 0.2))),
      reports: z.recentReportCount,
      riskLevel: z.currentRiskLevel,
      hotspotProbability: z.hotspotProbability
    }));

    // Weekly trend
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayCounts = new Array(7).fill(0);
    const dayWaste = new Array(7).fill(0);
    for (const r of reports) {
      const d = new Date(r.reportedAt);
      if (!isNaN(d.getTime())) {
        dayCounts[d.getDay()]++;
        dayWaste[d.getDay()] += (r.estimatedWasteAmount || 0);
      }
    }
    const weeklyTrend = dayNames.map((day, idx) => ({
      day,
      reports: dayCounts[idx],
      wasteKg: dayWaste[idx]
    }));

    return res.json({
      success: true,
      categoryBreakdown,
      severityBreakdown,
      statusBreakdown,
      zoneBreakdown,
      weeklyTrend
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch waste analytics' });
  }
};
