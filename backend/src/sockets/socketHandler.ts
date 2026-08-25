import { Server, Socket } from 'socket.io';
import { initSimulationEngine } from '../services/simulationEngine';

let ioInstance: Server | null = null;

export const getIO = (): Server | null => {
  return ioInstance;
};

export const setupSocketHandlers = (io: Server) => {
  ioInstance = io;
  initSimulationEngine(io);

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    // Join specific role channels
    socket.on('joinRole', (role: string) => {
      socket.join(`role_${role.toLowerCase()}`);
      console.log(`[Socket.IO] Socket ${socket.id} joined room role_${role.toLowerCase()}`);
    });

    // Real GPS telemetry ping from physical or simulated devices
    socket.on('telemetryLocationUpdate', (data: { vehicleId: string; latitude: number; longitude: number }) => {
      io.emit('vehicleLocationUpdated', {
        vehicleId: data.vehicleId,
        currentLatitude: data.latitude,
        currentLongitude: data.longitude,
        lastUpdated: new Date().toISOString()
      });
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });
};
