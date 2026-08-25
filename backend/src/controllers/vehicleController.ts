import { Request, Response } from 'express';
import { VehicleModel } from '../models/Vehicle';
import { WasteReportModel } from '../models/WasteReport';
import { UserModel } from '../models/User';
import { AuthRequest } from '../middleware/auth';
import { getQueryId } from '../utils/db';

export const getVehicles = async (req: Request, res: Response) => {
  try {
    const vehicles = await VehicleModel.find().sort({ vehicleId: 1 }).lean();
    const mapped = vehicles.map((v: any) => ({ ...v, _id: v._id.toString() }));
    return res.json({ success: true, count: mapped.length, vehicles: mapped });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch vehicles' });
  }
};

export const getVehicleById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    let vehicle = await VehicleModel.findOne({ _id: getQueryId(id) }).lean();
    if (!vehicle) {
      vehicle = await VehicleModel.findOne({ vehicleId: id }).lean();
    }
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }
    return res.json({ success: true, vehicle: { ...vehicle, _id: (vehicle as any)._id.toString() } });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch vehicle' });
  }
};

export const createVehicle = async (req: Request, res: Response) => {
  try {
    const data = req.body;
    if (!data.vehicleId || !data.registrationNumber) {
      return res.status(400).json({ success: false, message: 'vehicleId and registrationNumber are required' });
    }

    const existing = await VehicleModel.findOne({ vehicleId: data.vehicleId });
    if (existing) {
      return res.status(409).json({ success: false, message: `Vehicle ${data.vehicleId} already exists.` });
    }

    const vehicle = await VehicleModel.create({
      ...data,
      currentLatitude: data.currentLatitude || 23.0225,
      currentLongitude: data.currentLongitude || 72.5714,
      lastUpdated: new Date()
    });

    return res.status(201).json({ success: true, message: 'Vehicle created', vehicle: { ...vehicle.toObject(), _id: vehicle._id.toString() } });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to create vehicle' });
  }
};

export const updateVehicle = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    updateData.lastUpdated = new Date();

    let vehicle = await VehicleModel.findOneAndUpdate({ _id: getQueryId(id) }, updateData, { new: true });
    if (!vehicle) {
      vehicle = await VehicleModel.findOneAndUpdate({ vehicleId: id }, updateData, { new: true });
    }
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }

    return res.json({ success: true, message: 'Vehicle updated', vehicle: { ...vehicle.toObject(), _id: vehicle._id.toString() } });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to update vehicle' });
  }
};

export const getVehicleLocation = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    let vehicle = await VehicleModel.findOne({ _id: getQueryId(id) }).select('vehicleId currentLatitude currentLongitude lastUpdated').lean();
    if (!vehicle) {
      vehicle = await VehicleModel.findOne({ vehicleId: id }).select('vehicleId currentLatitude currentLongitude lastUpdated').lean();
    }
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }
    return res.json({ success: true, location: vehicle });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch vehicle location' });
  }
};

export const updateVehicleLocation = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { latitude, longitude } = req.body;

    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: 'latitude and longitude are required' });
    }

    let vehicle = await VehicleModel.findOneAndUpdate(
      { $or: [{ _id: id }, { vehicleId: id }] },
      { currentLatitude: Number(latitude), currentLongitude: Number(longitude), lastUpdated: new Date() },
      { new: true }
    );

    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }

    return res.json({ success: true, message: 'Vehicle location updated', vehicle: { ...vehicle.toObject(), _id: vehicle._id.toString() } });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to update vehicle location' });
  }
};

export const recommendVehicle = async (req: Request, res: Response) => {
  try {
    const { reportId } = req.body;
    if (!reportId) {
      return res.status(400).json({ success: false, message: 'reportId is required' });
    }

    let report = await WasteReportModel.findOne({ _id: getQueryId(reportId) }).lean();
    if (!report) {
      report = await WasteReportModel.findOne({ reportId }).lean();
    }
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    // Fetch available/collecting vehicles
    const vehicles = await VehicleModel.find({
      status: { $in: ['AVAILABLE', 'COLLECTING'] }
    }).lean();

    if (vehicles.length === 0) {
      return res.json({
        success: true,
        recommendation: null,
        message: 'No vehicles currently available for dispatch.',
        candidates: []
      });
    }

    // Map to frontend expected candidate properties
    const candidates = vehicles.map((v: any) => {
      const dLat = v.currentLatitude - (report as any).latitude;
      const dLng = v.currentLongitude - (report as any).longitude;
      const dist = Math.sqrt(dLat * dLat + dLng * dLng);
      // Roughly 111km per degree
      const distKm = Math.round(dist * 111 * 10) / 10;
      const remainingCapacity = v.capacityKg - v.currentLoadKg;
      const isFeasible = remainingCapacity >= ((report as any).estimatedWasteAmount || 80);

      return {
        vehicleId: v.vehicleId,
        driverId: v.driverId || undefined,
        driverName: v.driverName || 'No Driver Assigned',
        registrationNumber: v.registrationNumber,
        vehicleType: v.vehicleType,
        distanceKm: distKm,
        remainingCapacityKg: remainingCapacity,
        isFeasible
      };
    });

    // Find best (feasible and closest and HAS A DRIVER)
    const feasibleWithDriver = candidates.filter(c => c.isFeasible && c.driverId);
    const fallbackWithDriver = candidates.filter(c => c.driverId);
    const sorted = (feasibleWithDriver.length > 0 ? feasibleWithDriver : fallbackWithDriver.length > 0 ? fallbackWithDriver : candidates)
      .sort((a, b) => a.distanceKm - b.distanceKm);
    
    const bestCandidate = sorted[0];
    const etaMins = Math.max(5, Math.round(bestCandidate.distanceKm * 3));

    return res.json({
      success: true,
      recommendation: bestCandidate.driverId ? {
        vehicleId: bestCandidate.vehicleId,
        driverId: bestCandidate.driverId,
        driverName: bestCandidate.driverName,
        registrationNumber: bestCandidate.registrationNumber,
        vehicleType: bestCandidate.vehicleType,
        distanceKm: bestCandidate.distanceKm,
        estimatedArrivalMins: etaMins,
        remainingCapacityKg: bestCandidate.remainingCapacityKg,
        reason: `Nearest available ${bestCandidate.vehicleType} at ${bestCandidate.distanceKm} km with ${bestCandidate.remainingCapacityKg} kg remaining capacity.`
      } : null,
      candidates
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Vehicle recommendation failed' });
  }
};

export const assignDriverToVehicle = async (req: Request, res: Response) => {
  try {
    const { id } = req.params; // vehicleId or _id
    const { driverId } = req.body; // string (driverId) or null (to unassign)

    let vehicle = await VehicleModel.findOne({ _id: getQueryId(id) });
    if (!vehicle) {
      vehicle = await VehicleModel.findOne({ vehicleId: id });
    }
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }

    const previousDriverId = vehicle.driverId;

    if (!driverId) {
      // Unassign current driver
      vehicle.driverId = undefined;
      vehicle.driverName = undefined;
      await vehicle.save();

      // Clear the driver user's assignedVehicleId
      if (previousDriverId) {
        await UserModel.findOneAndUpdate({ _id: getQueryId(previousDriverId) }, { $unset: { assignedVehicleId: "" } });
      }

      return res.json({ success: true, message: 'Driver unassigned from vehicle successfully', vehicle });
    }

    // Assigning a new driver
    const driver = await UserModel.findOne({ _id: getQueryId(driverId), role: { $in: ['DRIVER', 'driver'] } });
    if (!driver) {
      return res.status(404).json({ success: false, message: 'Driver not found' });
    }

    // Check if the driver is already assigned to a DIFFERENT vehicle
    const alreadyAssignedVehicle = await VehicleModel.findOne({
      driverId,
      vehicleId: { $ne: vehicle.vehicleId }
    });

    if (alreadyAssignedVehicle) {
      // Clear that vehicle's driver info
      alreadyAssignedVehicle.driverId = undefined;
      alreadyAssignedVehicle.driverName = undefined;
      await alreadyAssignedVehicle.save();
    }

    // Check if another driver is currently assigned to this vehicle
    if (previousDriverId && previousDriverId !== driverId) {
      // Unassign the previous driver
      await UserModel.findOneAndUpdate({ _id: getQueryId(previousDriverId) }, { $unset: { assignedVehicleId: "" } });
    }

    // Clear previous vehicle assignment for the new driver if they had one in User document
    if (driver.assignedVehicleId && driver.assignedVehicleId !== vehicle.vehicleId) {
      const otherVeh = await VehicleModel.findOne({ vehicleId: driver.assignedVehicleId });
      if (otherVeh) {
        otherVeh.driverId = undefined;
        otherVeh.driverName = undefined;
        await otherVeh.save();
      }
    }

    // Perform the assignment
    vehicle.driverId = driver._id.toString();
    vehicle.driverName = driver.name;
    await vehicle.save();

    driver.assignedVehicleId = vehicle.vehicleId;
    await driver.save();

    console.log(`[Fleet Management] Assigned driver ${driver.name} to vehicle ${vehicle.vehicleId}`);

    return res.json({
      success: true,
      message: `Successfully assigned ${driver.name} to vehicle ${vehicle.vehicleId}`,
      vehicle
    });
  } catch (error: any) {
    console.error('[Assign Driver Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to assign driver' });
  }
};

