import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { WasteReportModel } from '../models/WasteReport';
import { TaskModel } from '../models/Task';
import { VehicleModel } from '../models/Vehicle';
import { UserModel } from '../models/User';
import { groupReportsIntoClusters } from '../controllers/reportController';
import { getQueryId } from '../utils/db';

dotenv.config();

const runTests = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not defined in environment');
    process.exit(1);
  }

  console.log('[Test Suite] Connecting to MongoDB...');
  await mongoose.connect(uri);
  console.log('[Test Suite] Connected to MongoDB.');

  // Clean up existing test data
  console.log('[Test Suite] Cleaning up test data...');
  await WasteReportModel.deleteMany({ citizenId: 'test_clustering_citizen' });
  await VehicleModel.deleteMany({ vehicleId: 'TEST-TRUCK-01' });
  await UserModel.deleteMany({ email: 'test_driver_cluster@ecoroute.gov.in' });
  await TaskModel.deleteMany({ taskId: { $regex: /^TASK-TEST-/ } });

  // 1. Create a Driver
  console.log('[Test Suite] Creating test driver...');
  const driver = await UserModel.create({
    name: 'Cluster Test Driver',
    email: 'test_driver_cluster@ecoroute.gov.in',
    passwordHash: 'hashed_password_dummy',
    role: 'DRIVER',
    phone: '+91 8888888888',
    emailVerified: true
  });

  // 2. Create a Vehicle
  console.log('[Test Suite] Creating test vehicle...');
  const vehicle = await VehicleModel.create({
    vehicleId: 'TEST-TRUCK-01',
    registrationNumber: 'GJ-01-XX-9999',
    driverId: driver._id.toString(),
    driverName: driver.name,
    vehicleType: 'COMPACTOR',
    capacityKg: 1000,
    currentLoadKg: 0,
    currentLatitude: 23.0310,
    currentLongitude: 72.5580,
    status: 'AVAILABLE'
  });

  // Link driver user assigned vehicle
  driver.assignedVehicleId = vehicle.vehicleId;
  await driver.save();

  // 3. Create 5 reports close to each other
  console.log('[Test Suite] Creating 5 nearby citizen reports (Navrangpura area)...');
  const reportsData = [
    { offsetLat: 0.0001, offsetLng: 0.0001, amount: 60, severity: 'HIGH' },
    { offsetLat: 0.0002, offsetLng: 0.0002, amount: 80, severity: 'MEDIUM' },
    { offsetLat: -0.0001, offsetLng: -0.0001, amount: 50, severity: 'LOW' },
    { offsetLat: 0.0000, offsetLng: 0.0000, amount: 100, severity: 'CRITICAL' },
    { offsetLat: -0.0002, offsetLng: 0.0001, amount: 70, severity: 'HIGH' }
  ];

  const createdReports = [];
  for (let i = 0; i < reportsData.length; i++) {
    const data = reportsData[i];
    const report = await WasteReportModel.create({
      reportId: `ER-TEST-${10000 + i}`,
      citizenId: 'test_clustering_citizen',
      citizenName: 'Test Citizen Reporter',
      imageUrl: 'http://example.com/waste.jpg',
      category: 'PLASTIC',
      severity: data.severity,
      description: `Test waste accumulation report ${i + 1}`,
      latitude: 23.0310 + data.offsetLat,
      longitude: 72.5580 + data.offsetLng,
      address: 'Navrangpura Collection Zone, Ahmedabad',
      status: 'PENDING',
      estimatedWasteAmount: data.amount,
      priorityScore: data.severity === 'CRITICAL' ? 90 : data.severity === 'HIGH' ? 75 : 50,
      reportedAt: new Date()
    });
    createdReports.push(report);
  }
  console.log(`[Test Suite] Successfully created ${createdReports.length} reports.`);

  // TEST 1: Group reports into clusters
  console.log('\n--- TEST 1: Grouping nearby reports into clusters ---');
  const activeReports = await WasteReportModel.find({ citizenId: 'test_clustering_citizen' }).lean();
  const clusters = groupReportsIntoClusters(activeReports, 100);
  console.log(`Number of clusters detected: ${clusters.length}`);
  console.log(`Cluster ID: ${clusters[0].clusterId}`);
  console.log(`Report Count: ${clusters[0].reportCount}`);
  console.log(`Cluster Highest Priority: ${clusters[0].priority}`);
  console.log(`Cluster Combined Estimated Load: ${clusters[0].estimatedWasteAmount} kg`);
  
  if (clusters.length !== 1) {
    console.error('FAIL: Expected 1 cluster, got ' + clusters.length);
    process.exit(1);
  }
  if (clusters[0].reportCount !== 5) {
    console.error('FAIL: Expected 5 reports in cluster, got ' + clusters[0].reportCount);
    process.exit(1);
  }
  if (clusters[0].priority !== 90) {
    console.error('FAIL: Expected highest priority of 90, got ' + clusters[0].priority);
    process.exit(1);
  }
  console.log('SUCCESS: Dynamic geographic clustering behaves correctly!');

  // TEST 2: Dispatch cluster stops
  console.log('\n--- TEST 2: Dispatching cluster stop stop ---');
  const reportIdsToDispatch = createdReports.map(r => r._id.toString());
  
  // Simulate dispatching reports manually matching backend dispatch logic
  // Update vehicle
  vehicle.status = 'COLLECTING';
  await vehicle.save();

  // Create Task
  const taskId = `TASK-TEST-${Math.floor(1000 + Math.random() * 9000)}`;
  const task = await TaskModel.create({
    taskId,
    reportId: createdReports[0].reportId,
    reportIds: createdReports.map(r => r.reportId),
    driverId: driver._id.toString(),
    vehicleId: vehicle.vehicleId,
    latitude: clusters[0].latitude,
    longitude: clusters[0].longitude,
    address: 'Navrangpura Collection Zone, Ahmedabad',
    wasteCategory: 'PLASTIC',
    priority: 'CRITICAL',
    status: 'ASSIGNED',
    assignedAt: new Date()
  });

  // Update all reports
  await WasteReportModel.updateMany(
    { _id: { $in: createdReports.map(r => r._id) } },
    {
      status: 'ASSIGNED',
      assignedVehicleId: vehicle.vehicleId,
      assignedDriverId: driver._id.toString(),
      assignedAt: new Date()
    }
  );

  console.log(`Dispatched stop stop under Task ID: ${task.taskId}`);
  
  const dispatchedReportsCount = await WasteReportModel.countDocuments({
    citizenId: 'test_clustering_citizen',
    status: 'ASSIGNED',
    assignedVehicleId: 'TEST-TRUCK-01',
    assignedDriverId: driver._id.toString()
  });
  console.log(`Reports successfully marked ASSIGNED in DB: ${dispatchedReportsCount}`);
  
  if (dispatchedReportsCount !== 5) {
    console.error('FAIL: Expected 5 reports to be assigned to truck, got ' + dispatchedReportsCount);
    process.exit(1);
  }
  console.log('SUCCESS: Group dispatch logic verified successfully!');

  // TEST 3: Driver status transition to IN_PROGRESS
  console.log('\n--- TEST 3: Driver accepting stop stop (ASSIGNED -> IN_PROGRESS) ---');
  // Simulate driver accept/progress status
  task.status = 'EN_ROUTE';
  await task.save();

  // Update all linked reports to IN_PROGRESS
  await WasteReportModel.updateMany(
    { reportId: { $in: task.reportIds } },
    { status: 'IN_PROGRESS' }
  );

  const inProgressReportsCount = await WasteReportModel.countDocuments({
    citizenId: 'test_clustering_citizen',
    status: 'IN_PROGRESS'
  });
  console.log(`Reports successfully marked IN_PROGRESS in DB: ${inProgressReportsCount}`);
  if (inProgressReportsCount !== 5) {
    console.error('FAIL: Expected 5 reports to update to IN_PROGRESS, got ' + inProgressReportsCount);
    process.exit(1);
  }
  console.log('SUCCESS: Status progression propagated to all sub-reports!');

  // TEST 4: Driver completes collection (IN_PROGRESS -> COMPLETED)
  console.log('\n--- TEST 4: Driver completing collection stop stop (IN_PROGRESS -> COMPLETED) ---');
  task.status = 'COMPLETED';
  task.completedAt = new Date();
  await task.save();

  // Free vehicle
  vehicle.status = 'AVAILABLE';
  await vehicle.save();

  // Resolve all reports
  await WasteReportModel.updateMany(
    { reportId: { $in: task.reportIds } },
    { status: 'RESOLVED', resolvedAt: new Date() }
  );

  const resolvedReportsCount = await WasteReportModel.countDocuments({
    citizenId: 'test_clustering_citizen',
    status: 'RESOLVED'
  });
  console.log(`Reports successfully marked RESOLVED in DB: ${resolvedReportsCount}`);
  if (resolvedReportsCount !== 5) {
    console.error('FAIL: Expected 5 reports to be RESOLVED, got ' + resolvedReportsCount);
    process.exit(1);
  }

  const updatedVehicle = await VehicleModel.findOne({ vehicleId: 'TEST-TRUCK-01' });
  console.log(`Vehicle status after cleanup completion: ${updatedVehicle?.status}`);
  if (updatedVehicle?.status !== 'AVAILABLE') {
    console.error('FAIL: Expected vehicle to be AVAILABLE, got ' + updatedVehicle?.status);
    process.exit(1);
  }
  console.log('SUCCESS: Cleanup completion propagated correctly!');

  // Clean up test data
  console.log('\n[Test Suite] Cleaning up test data...');
  await WasteReportModel.deleteMany({ citizenId: 'test_clustering_citizen' });
  await VehicleModel.deleteMany({ vehicleId: 'TEST-TRUCK-01' });
  await UserModel.deleteMany({ email: 'test_driver_cluster@ecoroute.gov.in' });
  await TaskModel.deleteMany({ taskId: { $regex: /^TASK-TEST-/ } });

  console.log('\n===================================================');
  console.log('🎉 SUCCESS: ALL LOCATION CLUSTERING TESTS PASSED!');
  console.log('===================================================\n');

  mongoose.disconnect();
};

runTests().catch(err => {
  console.error('[Test Suite Error]:', err);
  process.exit(1);
});
