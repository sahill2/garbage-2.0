import { Response } from 'express';
import { TaskModel } from '../models/Task';
import { WasteReportModel } from '../models/WasteReport';
import { VehicleModel } from '../models/Vehicle';
import { UserModel } from '../models/User';
import { AuthRequest } from '../middleware/auth';
import { getIO } from '../sockets/socketHandler';
import { getQueryId } from '../utils/db';

export const getDriverTasks = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }

    const tasks = await TaskModel.find({
      driverId: req.user.id,
      status: { $ne: 'COMPLETED' }
    }).sort({ assignedAt: -1 }).lean();

    const mapped = tasks.map((t: any) => ({
      ...t,
      _id: t._id.toString()
    }));

    return res.json({ success: true, count: mapped.length, tasks: mapped });
  } catch (error: any) {
    console.error('[Get Driver Tasks Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch tasks' });
  }
};

export const getTaskById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    let task = await TaskModel.findOne({ _id: getQueryId(id) }).lean();
    if (!task) {
      task = await TaskModel.findOne({ taskId: id }).lean();
    }

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    return res.json({ success: true, task: { ...task, _id: (task as any)._id.toString() } });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch task' });
  }
};

export const updateTaskStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'ACCEPTED' | 'EN_ROUTE' | 'ARRIVED' | 'COLLECTED' | 'COMPLETED'

    if (!status) {
      return res.status(400).json({ success: false, message: 'Status is required' });
    }

    let task = await TaskModel.findOne({ _id: getQueryId(id) });
    if (!task) {
      task = await TaskModel.findOne({ taskId: id });
    }

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    // Verify task belongs to this driver
    if (req.user && task.driverId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Forbidden: You cannot update this task.' });
    }

    task.status = status;
    if (status === 'ACCEPTED' || status === 'EN_ROUTE') {
      task.startedAt = new Date();
    } else if (status === 'ARRIVED') {
      task.arrivedAt = new Date();
    } else if (status === 'COMPLETED') {
      task.completedAt = new Date();
    }

    await task.save();

    // Map task status to corresponding report status
    let reportStatus: string | null = null;
    if (status === 'COMPLETED') {
      reportStatus = 'RESOLVED';
    } else if (['ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'COLLECTED'].includes(status)) {
      reportStatus = 'IN_PROGRESS';
    }

    const reportIdsToUpdate = task.reportIds && task.reportIds.length > 0
      ? task.reportIds
      : [task.reportId];

    if (reportStatus) {
      const updateFields: any = { status: reportStatus };
      if (reportStatus === 'RESOLVED') {
        updateFields.resolvedAt = new Date();
      }

      await WasteReportModel.updateMany(
        { reportId: { $in: reportIdsToUpdate } },
        updateFields
      );
    }

    // If driver completed task, free up vehicle capacity or update load
    if (status === 'COMPLETED' && task.vehicleId) {
      await VehicleModel.findOneAndUpdate(
        { vehicleId: task.vehicleId },
        { status: 'AVAILABLE', currentRouteId: undefined, lastUpdated: new Date() }
      );
    }

    // Broadcast Socket.IO real-time update
    const io = getIO();
    if (io) {
      io.emit('TASK_STATUS_UPDATED', {
        taskId: task.taskId,
        reportId: task.reportId,
        reportIds: task.reportIds,
        driverId: task.driverId,
        vehicleId: task.vehicleId,
        status: task.status,
        completedAt: task.completedAt
      });

      if (reportStatus) {
        for (const rid of reportIdsToUpdate) {
          io.emit('REPORT_STATUS_UPDATED', {
            reportId: rid,
            status: reportStatus
          });
        }
      }
    }

    return res.json({
      success: true,
      message: `Task status updated to ${status}`,
      task: { ...task.toObject(), _id: task._id.toString() }
    });
  } catch (error: any) {
    console.error('[Update Task Status Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to update task status' });
  }
};

export const updateDriverLocation = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }

    const { latitude, longitude, vehicleId } = req.body;
    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: 'latitude and longitude are required' });
    }

    // Update vehicle location if vehicleId is provided
    if (vehicleId) {
      await VehicleModel.findOneAndUpdate(
        { vehicleId },
        { currentLatitude: Number(latitude), currentLongitude: Number(longitude), lastUpdated: new Date() }
      );
    }

    // Update driver user record with current location if needed (we can also save it on driver user document)
    await UserModel.findOneAndUpdate({ _id: getQueryId(req.user.id) }, {
      address: `GPS: ${latitude}, ${longitude}` // optional: update profile address as location reference
    });

    // Broadcast GPS location via Socket.IO
    const io = getIO();
    if (io) {
      io.emit('DRIVER_LOCATION_UPDATED', {
        driverId: req.user.id,
        vehicleId,
        latitude: Number(latitude),
        longitude: Number(longitude),
        lastUpdated: new Date().toISOString()
      });
    }

    return res.json({ success: true, message: 'Driver location updated' });
  } catch (error: any) {
    console.error('[Update Driver Location Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to update location' });
  }
};
