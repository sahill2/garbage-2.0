import { Server } from 'socket.io';
import { VehicleModel } from '../models/Vehicle';
import { CollectionRouteModel } from '../models/CollectionRoute';
import { WasteReportModel } from '../models/WasteReport';
import { TaskModel } from '../models/Task';
import { ZoneModel } from '../models/Zone';
import { runWasteAnalysisAgent, runHotspotIntelligenceAgent, runCollectionDecisionAgent } from './agentEngine';
import { callRouteOptimizeEndpoint } from './mlClient';

let ioInstance: Server | null = null;
let simulationInterval: NodeJS.Timeout | null = null;
export let isSimulationActive = false;

export const initSimulationEngine = (io: Server) => {
  ioInstance = io;
};

export const startCitySimulation = () => {
  if (isSimulationActive) return;
  isSimulationActive = true;
  console.log('[Simulation Engine] City Simulation Started.');

  if (ioInstance) {
    ioInstance.emit('simulationStateChanged', { isSimulationActive: true, message: 'City Simulation Active' });
  }

  simulationInterval = setInterval(async () => {
    try {
      await tickSimulation();
    } catch (e) {
      console.error('[Simulation Engine Error]:', e);
    }
  }, 2500);
};

export const stopCitySimulation = () => {
  if (!isSimulationActive) return;
  isSimulationActive = false;
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
  }
  console.log('[Simulation Engine] City Simulation Paused.');

  if (ioInstance) {
    ioInstance.emit('simulationStateChanged', { isSimulationActive: false, message: 'City Simulation Paused' });
  }
};

async function tickSimulation() {
  // 1. Auto-assign PENDING waste reports to AVAILABLE vehicles
  try {
    const pendingReports = await WasteReportModel.find({ status: 'PENDING' }).sort({ reportedAt: 1 }).limit(3);
    if (pendingReports.length > 0) {
      const availableVehicles = await VehicleModel.find({ status: 'AVAILABLE', currentRouteId: null });
      if (availableVehicles.length > 0) {
        for (const report of pendingReports) {
          const freeVehicles = await VehicleModel.find({ status: 'AVAILABLE', currentRouteId: null });
          if (freeVehicles.length === 0) break;

          // Find closest available vehicle
          let bestVehicle = freeVehicles[0];
          let minDistance = Infinity;
          for (const veh of freeVehicles) {
            const dLat = veh.currentLatitude - report.latitude;
            const dLng = veh.currentLongitude - report.longitude;
            const dist = Math.sqrt(dLat * dLat + dLng * dLng);
            if (dist < minDistance) {
              minDistance = dist;
              bestVehicle = veh;
            }
          }

          // Auto-assign!
          const routeId = `RT-${Math.floor(1000 + Math.random() * 9000)}`;
          const stopId = `ST-${Math.floor(1000 + Math.random() * 9000)}`;

          const routeStops = [
            {
              stopId,
              reportId: report.reportId,
              zoneId: 'ZONE-04',
              latitude: report.latitude,
              longitude: report.longitude,
              address: report.address,
              estimatedWasteKg: report.estimatedWasteAmount || 150,
              sequence: 1,
              status: 'PENDING' as const
            }
          ];

          // Route geometry from vehicle current location to report and then to depot
          const coordinates = [
            { lat: bestVehicle.currentLatitude, lng: bestVehicle.currentLongitude },
            { lat: report.latitude, lng: report.longitude },
            { lat: 23.0225, lng: 72.5714 } // depot
          ];
          const coordString = coordinates.map(c => `${c.lng},${c.lat}`).join(';');
          const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;
          
          let geometryPoints: number[][] = [];
          try {
            const response = await fetch(osrmUrl);
            const data = await response.json();
            if (data.routes && data.routes[0]?.geometry?.coordinates) {
              geometryPoints = data.routes[0].geometry.coordinates.map((c: any) => [c[1], c[0]]);
            }
          } catch (e) {
            geometryPoints = coordinates.map(c => [c.lat, c.lng]);
          }

          await CollectionRouteModel.create({
            routeId,
            vehicleId: bestVehicle.vehicleId,
            driverId: bestVehicle.driverId || 'usr-driver-1',
            stops: routeStops,
            depotLat: 23.0225,
            depotLng: 72.5714,
            totalDistanceKm: 6.2,
            optimizedDistanceKm: 5.1,
            distanceSavedPercent: 17,
            estimatedTimeMins: 18,
            status: 'ACTIVE',
            geometryPoints
          });

          // Update vehicle
          await VehicleModel.findOneAndUpdate(
            { vehicleId: bestVehicle.vehicleId },
            {
              status: 'COLLECTING',
              currentRouteId: routeId,
              lastUpdated: new Date()
            }
          );

          // Update report status to ASSIGNED
          await WasteReportModel.findOneAndUpdate(
            { reportId: report.reportId },
            {
              status: 'ASSIGNED',
              assignedVehicleId: bestVehicle.vehicleId,
              assignedDriverId: bestVehicle.driverId || 'usr-driver-1',
              assignedAt: new Date()
            }
          );

          // Create driver task
          const taskId = `TASK-${Math.floor(1000 + Math.random() * 9000)}`;
          await TaskModel.create({
            taskId,
            reportId: report.reportId,
            driverId: bestVehicle.driverId || 'usr-driver-1',
            vehicleId: bestVehicle.vehicleId,
            latitude: report.latitude,
            longitude: report.longitude,
            address: report.address,
            wasteCategory: report.category,
            priority: report.severity,
            status: 'ASSIGNED',
            assignedAt: new Date()
          });

          if (ioInstance) {
            ioInstance.emit('reportStatusChanged', { reportId: report.reportId, status: 'ASSIGNED' });
            ioInstance.emit('newNotification', {
              title: '🤖 AI Auto-Assignment',
              message: `Report ${report.reportId} auto-assigned to ${bestVehicle.vehicleId} (${bestVehicle.driverName || 'Driver'}).`,
              type: 'INFO'
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('[Simulation Engine] Auto assignment error:', err);
  }

  // Move active vehicles toward their active route stops
  const vehicles = await VehicleModel.find({
    status: { $in: ['COLLECTING', 'AVAILABLE'] }
  }).lean();

  for (const vehicle of vehicles) {
    let route: any = null;
    if (vehicle.currentRouteId) {
      route = await CollectionRouteModel.findOne({ routeId: vehicle.currentRouteId });
    }

    if (route && route.stops && route.stops.length > 0) {
      const nextPendingStop = route.stops.find((s: any) => s.status === 'PENDING');
      if (nextPendingStop) {
        const currentLat = vehicle.currentLatitude || 23.0225;
        const currentLng = vehicle.currentLongitude || 72.5714;

        let nextLat = nextPendingStop.latitude;
        let nextLng = nextPendingStop.longitude;

        // If road geometry exists, trace along the route points
        if (route.geometryPoints && route.geometryPoints.length > 0) {
          let closestIdx = 0;
          let minDistance = Infinity;
          for (let i = 0; i < route.geometryPoints.length; i++) {
            const pt = route.geometryPoints[i];
            const dist = Math.sqrt(Math.pow(pt[0] - currentLat, 2) + Math.pow(pt[1] - currentLng, 2));
            if (dist < minDistance) {
              minDistance = dist;
              closestIdx = i;
            }
          }
          // Move 1 index forward along the road
          const nextIdx = Math.min(route.geometryPoints.length - 1, closestIdx + 1);
          const nextGeoPoint = route.geometryPoints[nextIdx];
          nextLat = nextGeoPoint[0];
          nextLng = nextGeoPoint[1];
        }

        // Distance to actual target stop to trigger arrival
        const dLatStop = nextPendingStop.latitude - currentLat;
        const dLngStop = nextPendingStop.longitude - currentLng;
        const distanceToStop = Math.sqrt(dLatStop * dLatStop + dLngStop * dLngStop);

        if (distanceToStop < 0.0008) {
          // Arrived at stop!
          nextPendingStop.status = 'COLLECTED';
          nextPendingStop.completedAt = new Date();
          const nextLoad = Math.min(vehicle.capacityKg, vehicle.currentLoadKg + (nextPendingStop.estimatedWasteKg || 120));

          // Resolve report if present
          if (nextPendingStop.reportId) {
            await resolveReport(nextPendingStop.reportId);
          }

          // Save route doc back
          await route.save();

          // Update vehicle load
          await VehicleModel.findOneAndUpdate(
            { vehicleId: vehicle.vehicleId },
            { currentLoadKg: nextLoad, lastUpdated: new Date() }
          );

          if (ioInstance) {
            ioInstance.emit('routeStopCompleted', {
              vehicleId: vehicle.vehicleId,
              stopId: nextPendingStop.stopId,
              reportId: nextPendingStop.reportId,
              loadKg: nextLoad
            });
          }
        } else {
          // If no geometry points, do straight line step ratio
          if (!route.geometryPoints || route.geometryPoints.length === 0) {
            const dLat = nextPendingStop.latitude - currentLat;
            const dLng = nextPendingStop.longitude - currentLng;
            const distance = Math.sqrt(dLat * dLat + dLng * dLng);
            const stepRatio = 0.0012 / distance;
            nextLat = currentLat + dLat * stepRatio;
            nextLng = currentLng + dLng * stepRatio;
          }

          await VehicleModel.findOneAndUpdate(
            { vehicleId: vehicle.vehicleId },
            {
              currentLatitude: Number(nextLat),
              currentLongitude: Number(nextLng),
              lastUpdated: new Date()
            }
          );

          if (ioInstance) {
            ioInstance.emit('vehicleLocationUpdated', {
              vehicleId: vehicle.vehicleId,
              registrationNumber: vehicle.registrationNumber,
              currentLatitude: Number(nextLat),
              currentLongitude: Number(nextLng),
              status: vehicle.status,
              currentLoadKg: vehicle.currentLoadKg,
              lastUpdated: new Date().toISOString()
            });
          }
        }
      } else {
        // All stops collected! Finish route, return to depot (unloaded)
        route.status = 'COMPLETED';
        await route.save();

        await VehicleModel.findOneAndUpdate(
          { vehicleId: vehicle.vehicleId },
          {
            status: 'AVAILABLE',
            currentRouteId: undefined,
            currentLoadKg: 0,
            lastUpdated: new Date()
          }
        );

        if (ioInstance) {
          ioInstance.emit('routeCompleted', {
            vehicleId: vehicle.vehicleId,
            routeId: route.routeId
          });
          ioInstance.emit('newNotification', {
            title: '🏁 Route Completed',
            message: `Vehicle ${vehicle.vehicleId} completed waste collection route!`,
            type: 'SUCCESS'
          });
        }
      }
    }
  }
}

async function resolveReport(reportId: string) {
  const report = await WasteReportModel.findOneAndUpdate(
    { reportId: reportId },
    { status: 'RESOLVED', resolvedAt: new Date() },
    { new: true }
  );

  if (report) {
    // Also update any corresponding Driver Tasks to COMPLETED
    await TaskModel.updateMany(
      { reportId: reportId },
      { status: 'COMPLETED', completedAt: new Date() }
    );

    if (ioInstance) {
      ioInstance.emit('reportStatusChanged', { reportId, status: 'RESOLVED' });
      ioInstance.emit('newNotification', {
        title: 'Waste Complaint Resolved',
        message: `Report ${reportId} has been successfully collected and resolved!`,
        type: 'SUCCESS'
      });
    }
  }
}

export const triggerZone04Scenario = async () => {
  console.log('[Scenario] Triggering Zone 04 Critical Waste Surge Demo...');

  // 1. Create 3 urgent waste reports in Zone 04 (Navrangpura, Ahmedabad)
  const newReportsData = [
    {
      reportId: `WR-${Math.floor(1000 + Math.random() * 9000)}`,
      citizenId: 'usr-citizen-1',
      citizenName: 'Aarav Patel',
      category: 'PLASTIC' as const,
      severity: 'CRITICAL' as const,
      description: 'Severe plastic packaging overflow blocking main commercial road.',
      latitude: 23.0365,
      longitude: 72.5610,
      address: 'Navrangpura Commercial Complex, Zone 04',
      status: 'PENDING' as const,
      estimatedWasteAmount: 280,
      priorityScore: 92,
      reportedAt: new Date()
    },
    {
      reportId: `WR-${Math.floor(1000 + Math.random() * 9000)}`,
      citizenId: 'usr-citizen-1',
      citizenName: 'Priya Shah',
      category: 'ORGANIC' as const,
      severity: 'HIGH' as const,
      description: 'Decomposing organic market waste dumped near bus terminal.',
      latitude: 23.0380,
      longitude: 72.5628,
      address: 'CG Road Bus Station, Zone 04',
      status: 'PENDING' as const,
      estimatedWasteAmount: 210,
      priorityScore: 84,
      reportedAt: new Date()
    },
    {
      reportId: `WR-${Math.floor(1000 + Math.random() * 9000)}`,
      citizenId: 'usr-citizen-1',
      citizenName: 'Karan Desai',
      category: 'CONSTRUCTION' as const,
      severity: 'HIGH' as const,
      description: 'Concrete rubble debris spilled onto pedestrian walkway.',
      latitude: 23.0350,
      longitude: 72.5645,
      address: 'St. Xavier Corner, Zone 04',
      status: 'PENDING' as const,
      estimatedWasteAmount: 350,
      priorityScore: 78,
      reportedAt: new Date()
    }
  ];

  const createdReports = [];
  for (const rep of newReportsData) {
    const report = await WasteReportModel.create(rep);
    createdReports.push(report.toObject());
  }

  // 2. Elevate Zone 04 Hotspot Status in Mongoose
  const zone = await ZoneModel.findOne({ zoneId: 'ZONE-04' });
  if (zone) {
    zone.currentRiskLevel = 'CRITICAL';
    zone.hotspotProbability = 0.94;
    zone.recentReportCount += 3;
    await zone.save();
  }

  // 3. AI Agent Analysis & Optimization
  const agentInsight = await runHotspotIntelligenceAgent({
    zoneId: 'ZONE-04',
    historicalWaste: 420,
    recentReports: 14,
    predictedWasteKg: 650,
    hotspotProbability: 0.94
  });

  const decision = await runCollectionDecisionAgent({
    priorityZone: 'ZONE-04',
    unassignedReportsCount: 3,
    availableVehicles: [
      { vehicleId: 'TRUCK-03', capacityKg: 3500, currentLoadKg: 400, distKm: 1.8 }
    ]
  });

  // 4. Generate OR-Tools Optimized Route for TRUCK-03
  const optResult = await callRouteOptimizeEndpoint({
    depot: { latitude: 23.0225, longitude: 72.5714 },
    vehicles: [
      { vehicleId: 'TRUCK-03', capacityKg: 3500, currentLatitude: 23.0310, currentLongitude: 72.5580 }
    ],
    collectionPoints: createdReports.map(r => ({
      reportId: r.reportId,
      zoneId: 'ZONE-04',
      latitude: r.latitude,
      longitude: r.longitude,
      demandKg: r.estimatedWasteAmount,
      priority: r.priorityScore,
      address: r.address
    }))
  });

  const routeData = optResult.routes[0];
  const routeId = `RT-${Math.floor(1000 + Math.random() * 9000)}`;
  const newRouteObj = {
    routeId,
    vehicleId: 'TRUCK-03',
    driverId: 'usr-driver-3',
    stops: routeData ? routeData.stops : [],
    depotLat: 23.0225,
    depotLng: 72.5714,
    totalDistanceKm: optResult.unoptimizedDistanceKm,
    optimizedDistanceKm: optResult.optimizedDistanceKm,
    distanceSavedPercent: optResult.distanceSavedPercent,
    estimatedTimeMins: routeData ? routeData.estimatedDurationMins : 25,
    status: 'ACTIVE' as const
  };

  // Fetch actual road geometry points for Zone 04 Scenario Route
  let geometryPoints: number[][] = [];
  if (routeData && routeData.stops && routeData.stops.length > 0) {
    const coordinates = [
      { lat: 23.0225, lng: 72.5714 },
      ...routeData.stops.map((s: any) => ({ lat: s.latitude, lng: s.longitude })),
      { lat: 23.0225, lng: 72.5714 }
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
      console.warn('[Simulation Scenario] OSRM scenario fetch failed, falling back to straight lines:', e);
      geometryPoints = coordinates.map(c => [c.lat, c.lng]);
    }
  }

  const newRoute = await CollectionRouteModel.create({
    ...newRouteObj,
    geometryPoints
  });

  // Update TRUCK-03 status
  await VehicleModel.findOneAndUpdate(
    { vehicleId: 'TRUCK-03' },
    {
      status: 'COLLECTING',
      currentRouteId: routeId,
      currentLatitude: 23.0310,
      currentLongitude: 72.5580,
      lastUpdated: new Date()
    }
  );

  // Update new report assignments and tasks
  for (const rep of createdReports) {
    await WasteReportModel.findOneAndUpdate(
      { reportId: rep.reportId },
      {
        status: 'ASSIGNED',
        assignedVehicleId: 'TRUCK-03',
        assignedDriverId: 'usr-driver-3',
        assignedAt: new Date()
      }
    );

    // Create tasks
    const taskId = `TASK-${Math.floor(1000 + Math.random() * 9000)}`;
    await TaskModel.create({
      taskId,
      reportId: rep.reportId,
      driverId: 'usr-driver-3',
      vehicleId: 'TRUCK-03',
      latitude: rep.latitude,
      longitude: rep.longitude,
      address: rep.address,
      wasteCategory: rep.category,
      priority: rep.priorityScore,
      status: 'ASSIGNED',
      assignedAt: new Date()
    });
  }

  // 5. Broadcast to Sockets
  if (ioInstance) {
    ioInstance.emit('scenarioTriggered', {
      scenario: 'ZONE_04_SURGE',
      message: 'CRITICAL HOTSPOT ALERT: Zone 04 waste surge detected!',
      reports: createdReports,
      hotspotInsight: agentInsight,
      decision,
      route: { ...newRoute.toObject(), _id: newRoute._id.toString() }
    });
    ioInstance.emit('newNotification', {
      title: '🚨 CRITICAL HOTSPOT ALERT',
      message: 'Zone 04 has surged to 94% hotspot probability. Truck TRUCK-03 dispatched with optimized route.',
      type: 'ALERT'
    });
  }

  // Start continuous simulation tick automatically
  startCitySimulation();

  return {
    success: true,
    message: 'Zone 04 Critical Scenario initialized.',
    agentInsight,
    decision,
    route: { ...newRoute.toObject(), _id: newRoute._id.toString() }
  };
};
