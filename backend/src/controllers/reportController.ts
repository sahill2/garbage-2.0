import { Request, Response } from 'express';
import { WasteReportModel } from '../models/WasteReport';
import { TaskModel } from '../models/Task';
import { UserModel } from '../models/User';
import { VehicleModel } from '../models/Vehicle';
import { runWasteAnalysisAgent } from '../services/agentEngine';
import { AuthRequest } from '../middleware/auth';
import { getQueryId } from '../utils/db';

// Access the global Socket.IO instance set by server.ts
let ioInstance: any = null;
export const setReportIO = (io: any) => { ioInstance = io; };

export const createReport = async (req: AuthRequest, res: Response) => {
  try {
    const {
      category,
      severity,
      description,
      latitude,
      longitude,
      address,
      imageUrl,
      reportId: bodyReportId,
      estimatedWasteAmount = 60
    } = req.body;

    if (!category || !severity || !description || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: 'Category, severity, description, latitude, and longitude are required.' });
    }

    if (!imageUrl) {
      return res.status(400).json({ success: false, message: 'Please capture or upload a photo of the waste before submitting.' });
    }

    // Duplicate detection (nearby < 150m, same category, not resolved)
    let isDuplicate = false;
    const nearbyReports = await WasteReportModel.find({
      category,
      status: { $ne: 'RESOLVED' }
    });

    for (const r of nearbyReports) {
      const dLat = Math.abs(r.latitude - Number(latitude));
      const dLng = Math.abs(r.longitude - Number(longitude));
      if (dLat < 0.0015 && dLng < 0.0015) {
        isDuplicate = true;
        break;
      }
    }

    // Run Waste Analysis Agent
    const aiAnalysis = await runWasteAnalysisAgent({
      category,
      severity,
      description,
      address,
      hasImage: !!imageUrl
    });

    const reportId = bodyReportId || `ER-2026-${String(Math.floor(10000 + Math.random() * 90000))}`;

    const newReport = await WasteReportModel.create({
      reportId,
      citizenId: req.user?.id || 'anonymous',
      citizenName: req.user?.name || 'Citizen Reporter',
      imageUrl,
      category,
      severity,
      description,
      latitude: Number(latitude),
      longitude: Number(longitude),
      address: address || 'Captured GPS Location',
      status: 'PENDING',
      estimatedWasteAmount: Number(estimatedWasteAmount) || 60,
      priorityScore: aiAnalysis.priorityScore || 50,
      AIClassification: {
        suggestedCategory: aiAnalysis.wasteType || category,
        confidence: 0.92,
        detectedObjects: [category.toLowerCase(), 'litter', severity.toLowerCase() + '_risk']
      },
      reportedAt: new Date()
    });

    // Emit real-time event
    if (ioInstance) {
      ioInstance.emit('NEW_REPORT', {
        _id: newReport._id.toString(),
        reportId: newReport.reportId,
        category: newReport.category,
        severity: newReport.severity,
        status: newReport.status,
        address: newReport.address,
        latitude: newReport.latitude,
        longitude: newReport.longitude
      });
    }

    return res.status(201).json({
      success: true,
      message: isDuplicate ? 'Report created (Note: Similar report already flagged in this area).' : 'Waste report created successfully.',
      isPossibleDuplicate: isDuplicate,
      aiAnalysis,
      report: {
        ...newReport.toObject(),
        _id: newReport._id.toString()
      }
    });
  } catch (error: any) {
    console.error('[Create Report Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to create waste report' });
  }
};

export const getReports = async (req: Request, res: Response) => {
  try {
    const { category, severity, status, citizenId } = req.query;

    const filter: any = {};
    if (category) filter.category = category;
    if (severity) filter.severity = severity;
    if (status) filter.status = status;
    if (citizenId) filter.citizenId = citizenId;

    const reports = await WasteReportModel.find(filter).sort({ reportedAt: -1 }).lean();

    const mapped = reports.map((r: any) => ({
      ...r,
      _id: r._id.toString()
    }));

    return res.json({ success: true, count: mapped.length, reports: mapped });
  } catch (error: any) {
    console.error('[Get Reports Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch reports' });
  }
};

export const getReportById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    let report = await WasteReportModel.findOne({ _id: getQueryId(id) }).lean();
    if (!report) {
      report = await WasteReportModel.findOne({ reportId: id }).lean();
    }
    if (!report) {
      return res.status(404).json({ success: false, message: 'Waste report not found' });
    }

    return res.json({ success: true, report: { ...report, _id: (report as any)._id.toString() } });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch report' });
  }
};

export const updateReportStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, assignedVehicleId, assignedDriverId } = req.body;

    let report = await WasteReportModel.findOne({ _id: getQueryId(id) });
    if (!report) {
      report = await WasteReportModel.findOne({ reportId: id });
    }
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    let resolvedDriverId = assignedDriverId;
    if (status === 'ASSIGNED') {
      if (!assignedVehicleId) {
        return res.status(400).json({ success: false, message: 'Vehicle ID is required for assignment.' });
      }

      const vehicle = await VehicleModel.findOne({ vehicleId: assignedVehicleId });
      if (!vehicle) {
        return res.status(404).json({ success: false, message: 'Assigned vehicle not found.' });
      }

      if (!vehicle.driverId) {
        return res.status(400).json({
          success: false,
          message: 'Vehicle cannot be dispatched. Please assign a driver to this vehicle first.'
        });
      }

      resolvedDriverId = vehicle.driverId;

      // Update vehicle status to COLLECTING
      vehicle.status = 'COLLECTING';
      await vehicle.save();
    }

    if (status) report.status = status;
    if (assignedVehicleId) report.assignedVehicleId = assignedVehicleId;
    if (resolvedDriverId) report.assignedDriverId = resolvedDriverId;
    if (status === 'VERIFIED') report.verifiedAt = new Date();
    if (status === 'ASSIGNED') report.assignedAt = new Date();
    if (status === 'RESOLVED') report.resolvedAt = new Date();

    await report.save();

    // Automatically create driver task if status === ASSIGNED
    if (status === 'ASSIGNED' && assignedVehicleId && resolvedDriverId) {
      const taskId = `TASK-${Math.floor(1000 + Math.random() * 9000)}`;
      const task = await TaskModel.create({
        taskId,
        reportId: report.reportId,
        driverId: resolvedDriverId,
        vehicleId: assignedVehicleId,
        latitude: report.latitude,
        longitude: report.longitude,
        address: report.address || 'Assigned Stop Location',
        wasteCategory: report.category || 'MIXED',
        priority: report.severity || 'HIGH',
        status: 'ASSIGNED',
        assignedAt: new Date()
      });

      console.log(`[Task Engine] Created driver task ${taskId} for report ${report.reportId}`);

      // Emit real-time task event to driver
      if (ioInstance) {
        ioInstance.emit('NEW_TASK', {
          _id: task._id.toString(),
          taskId: task.taskId,
          reportId: task.reportId,
          driverId: task.driverId,
          vehicleId: task.vehicleId,
          latitude: task.latitude,
          longitude: task.longitude,
          address: task.address,
          wasteCategory: task.wasteCategory,
          priority: task.priority,
          status: task.status
        });
      }
    }

    // Resolve linked tasks if report is marked RESOLVED
    if (status === 'RESOLVED') {
      await TaskModel.updateMany(
        { reportId: report.reportId, status: { $ne: 'COMPLETED' } },
        { status: 'COMPLETED', completedAt: new Date() }
      );
    }

    // Emit report status update
    if (ioInstance) {
      ioInstance.emit('REPORT_STATUS_UPDATED', {
        _id: report._id.toString(),
        reportId: report.reportId,
        status: report.status,
        assignedVehicleId: report.assignedVehicleId,
        assignedDriverId: report.assignedDriverId
      });
    }

    return res.json({ success: true, message: 'Report status updated', report: { ...report.toObject(), _id: report._id.toString() } });
  } catch (error: any) {
    console.error('[Update Report Status Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to update report' });
  }
};

export const deleteReport = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await WasteReportModel.findOneAndDelete({ _id: getQueryId(id) });
    if (!result) {
      await WasteReportModel.findOneAndDelete({ reportId: id });
    }
    return res.json({ success: true, message: 'Report deleted' });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to delete report' });
  }
};
