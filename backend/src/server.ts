import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import mongoose from 'mongoose';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB } from './config/db';
import { setupSocketHandlers } from './sockets/socketHandler';
import { setReportIO } from './controllers/reportController';

// Routes
import authRoutes from './routes/authRoutes';
import reportRoutes from './routes/reportRoutes';
import vehicleRoutes from './routes/vehicleRoutes';
import zoneRoutes from './routes/zoneRoutes';
import routeRoutes from './routes/routeRoutes';
import analyticsRoutes from './routes/analyticsRoutes';
import aiRoutes from './routes/aiRoutes';
import demoRoutes from './routes/demoRoutes';
import uploadRoutes from './routes/uploadRoutes';
import driverRoutes from './routes/taskRoutes';

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static uploads serving
const uploadsPath = path.join(process.cwd(), 'uploads');
app.use('/uploads', express.static(uploadsPath));

// Attach Socket.IO handlers
setupSocketHandlers(io);

// Share IO with report controller
setReportIO(io);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/hotspots', zoneRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', analyticsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/demo', demoRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/driver', driverRoutes);

// Health Endpoint - returns dynamic status matching actual database state
app.get('/api/health', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  if (isDbConnected) {
    return res.json({
      success: true,
      database: 'connected'
    });
  } else {
    return res.status(500).json({
      success: false,
      database: 'disconnected'
    });
  }
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  // connectDB will exit process if connection fails
  await connectDB();

  server.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🚀 EcoRoute AI Backend running on http://localhost:${PORT}`);
    console.log(`📁 Static files served from ${uploadsPath}`);
    console.log(`📡 WebSockets listening via Socket.IO`);
    console.log(`=======================================================`);
  });
};

startServer();
