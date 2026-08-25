import { Request, Response } from 'express';
import { CollectionRouteModel } from '../models/CollectionRoute';
import { WasteReportModel } from '../models/WasteReport';
import { VehicleModel } from '../models/Vehicle';
import { TaskModel } from '../models/Task';
import { callRouteOptimizeEndpoint } from '../services/mlClient';
import { getQueryId } from '../utils/db';

export const optimizeRoutes = async (req: Request, res: Response) => {
  try {
    const { depotLat = 23.0225, depotLng = 72.5714, selectedReportIds, selectedVehicleIds } = req.body;

    // Fetch pending/verified reports
    let reportFilter: any = { status: { $in: ['PENDING', 'VERIFIED'] } };
    let pendingReports = await WasteReportModel.find(reportFilter).lean();

    if (selectedReportIds && selectedReportIds.length > 0) {
      pendingReports = pendingReports.filter((r: any) => selectedReportIds.includes(r.reportId) || selectedReportIds.includes(r._id.toString()));
    }

    // Fetch available vehicles
    let availableVehicles = await VehicleModel.find({ status: { $in: ['AVAILABLE', 'COLLECTING'] } }).lean();

    if (selectedVehicleIds && selectedVehicleIds.length > 0) {
      availableVehicles = availableVehicles.filter((v: any) => selectedVehicleIds.includes(v.vehicleId) || selectedVehicleIds.includes(v._id.toString()));
    }

    if (pendingReports.length === 0) {
      return res.status(400).json({ success: false, message: 'No pending waste reports found to optimize.' });
    }

    if (availableVehicles.length === 0) {
      return res.status(400).json({ success: false, message: 'No collection vehicles available for dispatch.' });
    }

    const optResult = await callRouteOptimizeEndpoint({
      depot: { latitude: Number(depotLat), longitude: Number(depotLng) },
      vehicles: availableVehicles.map((v: any) => ({
        vehicleId: v.vehicleId,
        capacityKg: v.capacityKg,
        currentLatitude: v.currentLatitude || depotLat,
        currentLongitude: v.currentLongitude || depotLng
      })),
      collectionPoints: pendingReports.map((r: any) => ({
        reportId: r.reportId,
        latitude: r.latitude,
        longitude: r.longitude,
        demandKg: r.estimatedWasteAmount || 80,
        priority: r.priorityScore || 50,
        address: r.address
      }))
    });

    const createdRoutes: any[] = [];

    for (const rData of optResult.routes) {
      if (rData.stops.length === 0) continue;

      const routeId = `RT-${Math.floor(1000 + Math.random() * 9000)}`;
      const assignedVehicle = availableVehicles.find((v: any) => v.vehicleId === rData.vehicleId);

      // Fetch actual road geometry points from OSRM API
      let geometryPoints: number[][] = [];
      const coordinates = [
        { lat: Number(depotLat), lng: Number(depotLng) },
        ...rData.stops.map((s: any) => ({ lat: Number(s.latitude), lng: Number(s.longitude) })),
        { lat: Number(depotLat), lng: Number(depotLng) }
      ];
      const coordString = coordinates.map(c => `${c.lng},${c.lat}`).join(';');
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;
      try {
        const response = await fetch(osrmUrl);
        const data = await response.json();
        if (data.routes && data.routes[0]?.geometry?.coordinates) {
          geometryPoints = data.routes[0].geometry.coordinates.map((c: any) => [c[1], c[0]]);
        }
      } catch (e) {
        console.warn('[VRP Dispatcher] OSRM routing fetch failed, falling back to straight lines:', e);
        geometryPoints = coordinates.map(c => [c.lat, c.lng]);
      }

      const newRoute = await CollectionRouteModel.create({
        routeId,
        vehicleId: rData.vehicleId,
        driverId: (assignedVehicle as any)?.driverId || 'usr-driver-1',
        stops: rData.stops,
        depotLat: Number(depotLat),
        depotLng: Number(depotLng),
        totalDistanceKm: optResult.unoptimizedDistanceKm,
        optimizedDistanceKm: rData.totalDistanceKm,
        distanceSavedPercent: optResult.distanceSavedPercent,
        estimatedTimeMins: rData.estimatedDurationMins,
        status: 'ACTIVE',
        isFallbackOptimization: optResult.isFallback,
        geometryPoints
      });

      // Update vehicle status
      await VehicleModel.findOneAndUpdate(
        { vehicleId: rData.vehicleId },
        { status: 'COLLECTING', currentRouteId: routeId, lastUpdated: new Date() }
      );

      // Update report statuses and create driver tasks
      for (const stop of rData.stops) {
        if (stop.reportId) {
          const matchedReport = pendingReports.find((r: any) => r.reportId === stop.reportId);

          await WasteReportModel.findOneAndUpdate(
            { reportId: stop.reportId },
            {
              status: 'ASSIGNED',
              assignedVehicleId: rData.vehicleId,
              assignedDriverId: (assignedVehicle as any)?.driverId || 'usr-driver-1',
              assignedAt: new Date()
            }
          );

          const taskId = `TASK-${Math.floor(1000 + Math.random() * 9000)}`;
          await TaskModel.create({
            taskId,
            reportId: stop.reportId,
            driverId: (assignedVehicle as any)?.driverId || 'usr-driver-1',
            vehicleId: rData.vehicleId,
            latitude: Number(stop.latitude),
            longitude: Number(stop.longitude),
            address: stop.address || 'Collection Stop',
            wasteCategory: (matchedReport as any)?.category || 'MIXED',
            priority: (matchedReport as any)?.severity || 'HIGH',
            status: 'ASSIGNED',
            assignedAt: new Date()
          });
          console.log(`[VRP Dispatcher] Created task ${taskId} for report ${stop.reportId}`);
        }
      }

      createdRoutes.push({ ...newRoute.toObject(), _id: newRoute._id.toString() });
    }

    return res.json({
      success: true,
      message: optResult.isFallback ? 'Route optimized using Prototype Optimization Mode.' : 'Route optimized using Google OR-Tools engine.',
      optimizationMetrics: {
        unoptimizedDistanceKm: optResult.unoptimizedDistanceKm,
        optimizedDistanceKm: optResult.optimizedDistanceKm,
        distanceSavedPercent: optResult.distanceSavedPercent,
        isFallback: optResult.isFallback
      },
      routes: createdRoutes
    });
  } catch (error: any) {
    console.error('[Optimize Routes Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Route optimization failed' });
  }
};

export const getRoutes = async (req: Request, res: Response) => {
  try {
    const { vehicleId, driverId } = req.query;
    const filter: any = {};
    if (vehicleId) filter.vehicleId = vehicleId;
    if (driverId) filter.driverId = driverId;

    const routes = await CollectionRouteModel.find(filter).sort({ createdAt: -1 }).lean();
    const mapped = routes.map((r: any) => ({ ...r, _id: r._id.toString() }));

    return res.json({ success: true, count: mapped.length, routes: mapped });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch routes' });
  }
};

export const getRouteById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    let route = await CollectionRouteModel.findOne({ _id: getQueryId(id) }).lean();
    if (!route) {
      route = await CollectionRouteModel.findOne({ routeId: id }).lean();
    }
    if (!route) {
      return res.status(404).json({ success: false, message: 'Route not found' });
    }
    return res.json({ success: true, route: { ...route, _id: (route as any)._id.toString() } });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch route' });
  }
};

export const updateStopStatus = async (req: Request, res: Response) => {
  try {
    const { id, stopId } = req.params;
    const { status } = req.body;

    let route = await CollectionRouteModel.findOne({ _id: getQueryId(id) });
    if (!route) {
      route = await CollectionRouteModel.findOne({ routeId: id });
    }
    if (!route) {
      return res.status(404).json({ success: false, message: 'Route not found' });
    }

    const stop = route.stops.find((s: any) => s.stopId === stopId);
    if (stop) {
      stop.status = status;
      stop.completedAt = new Date();
      await route.save();
    } else {
      return res.status(404).json({ success: false, message: 'Stop not found in route' });
    }

    return res.json({ success: true, message: 'Stop status updated', route: { ...route.toObject(), _id: route._id.toString() } });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to update stop status' });
  }
};
