import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { UserModel } from '../models/User';
import { WasteReportModel } from '../models/WasteReport';
import { VehicleModel } from '../models/Vehicle';
import { ZoneModel } from '../models/Zone';
import { WasteRecordModel } from '../models/WasteRecord';
import { TaskModel } from '../models/Task';
import { WasteCategory, SeverityLevel, ReportStatus, VehicleType, VehicleStatus } from '../types/types';

dotenv.config();

export const seedDatabase = async () => {
  // 1. Generate/verify the Municipal Admin user
  const passwordHash = await bcrypt.hash('password123', 10);
  const adminEmail = 'admin@ecoroute.gov.in';

  await UserModel.findOneAndUpdate(
    { email: adminEmail },
    {
      name: 'Municipal Admin (Command Center)',
      passwordHash,
      role: 'ADMIN',
      phone: '+91 98765 43210',
      emailVerified: true
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log('[Seed Engine] Municipal Admin user (admin@ecoroute.gov.in) verified/updated successfully.');

  // Always run demo data seeding to ensure clean, pre-assigned data
  console.log('[Seed Engine] Bypassing empty check to force rebuild synthetic demo dataset.');

  console.log('[Seed Engine] Generating realistic synthetic dataset for EcoRoute AI...');

  // 1. ZONES (25 Municipal Zones in Ahmedabad area)
  const zoneNames = [
    { id: 'ZONE-01', name: 'Ashram Road Financial Corridor', lat: 23.0250, lng: 72.5700, pop: 18500, hist: 420 },
    { id: 'ZONE-02', name: 'Ellisbridge Educational Hub', lat: 23.0210, lng: 72.5650, pop: 14200, hist: 310 },
    { id: 'ZONE-03', name: 'Paldi Residential Ward', lat: 23.0110, lng: 72.5610, pop: 22000, hist: 490 },
    { id: 'ZONE-04', name: 'Navrangpura Commercial District', lat: 23.0365, lng: 72.5610, pop: 19800, hist: 450 },
    { id: 'ZONE-05', name: 'CG Road Shopping Belt', lat: 23.0300, lng: 72.5580, pop: 16500, hist: 380 },
    { id: 'ZONE-06', name: 'Vastrapur Lake Circle', lat: 23.0370, lng: 72.5290, pop: 21000, hist: 460 },
    { id: 'ZONE-07', name: 'Bodakdev High-Density Avenue', lat: 23.0410, lng: 72.5120, pop: 25000, hist: 580 },
    { id: 'ZONE-08', name: 'Satellite IT Park Corridor', lat: 23.0270, lng: 72.5170, pop: 28000, hist: 620 },
    { id: 'ZONE-09', name: 'SG Highway Business Axis', lat: 23.0550, lng: 72.5050, pop: 31000, hist: 710 },
    { id: 'ZONE-10', name: 'Prahlad Nagar Corporate Hub', lat: 23.0120, lng: 72.5080, pop: 26500, hist: 590 },
    { id: 'ZONE-11', name: 'Thaltej Square', lat: 23.0500, lng: 72.5180, pop: 24000, hist: 510 },
    { id: 'ZONE-12', name: 'Science City Green Zone', lat: 23.0760, lng: 72.5000, pop: 15000, hist: 320 },
    { id: 'ZONE-13', name: 'Gota Housing Colony', lat: 23.0900, lng: 72.5300, pop: 34000, hist: 780 },
    { id: 'ZONE-14', name: 'Chandkheda Metro North', lat: 23.1100, lng: 72.5800, pop: 38000, hist: 850 },
    { id: 'ZONE-15', name: 'Sabarmati Riverfront Promenade', lat: 23.0600, lng: 72.5800, pop: 12000, hist: 280 },
    { id: 'ZONE-16', name: 'Shahibaug Cantonment Ward', lat: 23.0550, lng: 72.5950, pop: 19000, hist: 410 },
    { id: 'ZONE-17', name: 'Asarwa Civil Hospital Zone', lat: 23.0450, lng: 72.6050, pop: 29000, hist: 680 },
    { id: 'ZONE-18', name: 'Bapu Nagar Industrial Estate', lat: 23.0300, lng: 72.6300, pop: 42000, hist: 940 },
    { id: 'ZONE-19', name: 'Nikol Growth Belt', lat: 23.0400, lng: 72.6550, pop: 45000, hist: 1020 },
    { id: 'ZONE-20', name: 'Naroda GIDC Manufacturing Area', lat: 23.0700, lng: 72.6600, pop: 48000, hist: 1150 },
    { id: 'ZONE-21', name: 'Maninagar South Central', lat: 22.9950, lng: 72.6000, pop: 32000, hist: 720 },
    { id: 'ZONE-22', name: 'Danilimda Recycling Cluster', lat: 22.9850, lng: 72.5800, pop: 36000, hist: 810 },
    { id: 'ZONE-23', name: 'Jamalpur Heritage Market', lat: 23.0100, lng: 72.5850, pop: 29000, hist: 640 },
    { id: 'ZONE-24', name: 'Behrampura Waste Processing Area', lat: 22.9800, lng: 72.5700, pop: 27000, hist: 600 },
    { id: 'ZONE-25', name: 'Sarkhej Highway Terminal', lat: 22.9800, lng: 72.5000, pop: 23000, hist: 520 }
  ];

  const zones = zoneNames.map(z => {
    const prob = Math.round((0.1 + Math.random() * 0.8) * 100) / 100;
    let risk: SeverityLevel = 'LOW';
    if (prob >= 0.75) risk = 'CRITICAL';
    else if (prob >= 0.5) risk = 'HIGH';
    else if (prob >= 0.25) risk = 'MEDIUM';

    return {
      _id: `z-${z.id}`,
      zoneId: z.id,
      name: z.name,
      centerLat: z.lat,
      centerLng: z.lng,
      populationDensity: z.pop,
      historicalWasteAvg: z.hist,
      currentRiskLevel: risk,
      hotspotProbability: prob,
      recentReportCount: Math.floor(Math.random() * 15)
    };
  });

  // Create additional users (excluding admin who was already inserted)
  const additionalUsers: any[] = [];
  const driverNames = ['Rajesh Kumar', 'Vikram Singh', 'Amit Patel', 'Suresh Sharma', 'Dinesh Varma'];
  for (let i = 1; i <= 5; i++) {
    additionalUsers.push({
      _id: `usr-driver-${i}`,
      name: driverNames[i - 1],
      email: `driver${i}@ecoroute.gov.in`,
      passwordHash,
      role: 'DRIVER',
      phone: `+91 98989 ${10000 + i}`,
      emailVerified: true,
      assignedVehicleId: `TRUCK-0${i}`,
      createdAt: new Date().toISOString()
    });
  }

  // Create 10 Citizens
  const citizenNames = ['Aarav Shah', 'Priya Desai', 'Karan Mehta', 'Neha Parikh', 'Rohan Gupta',
    'Ananya Bhatt', 'Siddharth Trivedi', 'Diya Patel', 'Arjun Reddy', 'Meera Joshi'];
  for (let i = 1; i <= 10; i++) {
    additionalUsers.push({
      _id: `usr-citizen-${i}`,
      name: citizenNames[i - 1],
      email: `citizen${i}@gmail.com`,
      passwordHash,
      role: 'CITIZEN',
      phone: `+91 98123 ${20000 + i}`,
      emailVerified: true,
      createdAt: new Date().toISOString()
    });
  }

  // 3. VEHICLES (5 Municipal Fleet Trucks)
  const vehicleTypes: VehicleType[] = ['COMPACTOR', 'MINI_TRUCK', 'TIPPER', 'COMPACTOR', 'MINI_TRUCK'];
  const vehicles = Array.from({ length: 5 }).map((_, idx) => {
    const vNum = idx + 1;
    const vId = `TRUCK-0${vNum}`;
    const randZone = zones[idx % zones.length];

    return {
      _id: `v-${vId}`,
      vehicleId: vId,
      registrationNumber: `GJ-01-WM-${2000 + vNum}`,
      vehicleType: vehicleTypes[idx],
      capacityKg: idx % 2 === 0 ? 3500 : 2000,
      currentLoadKg: Math.floor(Math.random() * 400),
      currentLatitude: randZone.centerLat + (Math.random() - 0.5) * 0.01,
      currentLongitude: randZone.centerLng + (Math.random() - 0.5) * 0.01,
      status: 'AVAILABLE' as VehicleStatus,
      fuelLevel: Math.floor(60 + Math.random() * 38),
      driverId: `usr-driver-${vNum}`,
      driverName: driverNames[idx],
      lastUpdated: new Date().toISOString()
    };
  });

  // 4. WASTE REPORTS (50 Synthetic Reports)
  const categories: WasteCategory[] = ['HOUSEHOLD', 'PLASTIC', 'CONSTRUCTION', 'ORGANIC', 'E_WASTE', 'MEDICAL', 'MIXED', 'OTHER'];
  const severities: SeverityLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
  const reportStatuses: ReportStatus[] = ['PENDING', 'PENDING', 'PENDING', 'ASSIGNED', 'RESOLVED'];

  const sampleDescriptions: Record<WasteCategory, string[]> = {
    HOUSEHOLD: ['Overfilled garbage bins near market', 'Uncollected household bag pile on pavement', 'Residential waste accumulation near gate'],
    PLASTIC: ['Discarded plastic bottles and food packaging', 'Commercial plastic wrap pile near store', 'Polythene bags scattered across storm drain'],
    CONSTRUCTION: ['Concrete rubble and brick debris dumped', 'Demolition plaster and gravel blocking sidewalk', 'Cement bags and stone dust near road construction'],
    ORGANIC: ['Decomposing vegetable and fruit market waste', 'Fallen tree branches and garden yard waste', 'Rancid food waste dumping site near eatery'],
    E_WASTE: ['Broken monitors and circuit boards thrown in alley', 'Discarded lithium batteries and wiring', 'Old television casing and plastic appliance shell'],
    MEDICAL: ['Used syringes and bandages near clinic back alley', 'Discarded medicine bottles and IV tubes', 'Expired pharmaceutical packaging dumping'],
    MIXED: ['Mixed trash heap near intersection', 'General garbage overflow near community park', 'Compacted mixed refuse dumping ground'],
    OTHER: ['Scrap metal and wooden pallets abandoned', 'Old mattress and upholstery dumped on corner', 'Tires and rubber scraps left on roadside']
  };

  const reports: any[] = [];
  const tasks: any[] = [];

  for (let i = 1; i <= 50; i++) {
    const randZone = zones[i % zones.length];
    const cat = categories[i % categories.length];
    const sev = severities[i % severities.length];
    const st = reportStatuses[i % reportStatuses.length];
    const citizen = additionalUsers[5 + (i % 10)]; // citizen users start at index 5 of additionalUsers
    const descArr = sampleDescriptions[cat];
    const desc = descArr[i % descArr.length];

    let pScore = 40;
    if (sev === 'CRITICAL') pScore = 85 + Math.floor(Math.random() * 15);
    else if (sev === 'HIGH') pScore = 65 + Math.floor(Math.random() * 15);
    else if (sev === 'MEDIUM') pScore = 40 + Math.floor(Math.random() * 20);
    else pScore = 15 + Math.floor(Math.random() * 20);

    const reportId = `ER-2026-${String(i).padStart(5, '0')}`;
    const reportedAtStr = new Date(Date.now() - Math.random() * 7 * 24 * 3600 * 1000).toISOString();

    const reportObj: any = {
      _id: `rep-${i}`,
      reportId,
      citizenId: citizen._id,
      citizenName: citizen.name,
      imageUrl: `https://picsum.photos/seed/waste${i}/600/400`,
      category: cat,
      severity: sev,
      description: desc,
      latitude: randZone.centerLat + (Math.random() - 0.5) * 0.015,
      longitude: randZone.centerLng + (Math.random() - 0.5) * 0.015,
      address: `${desc.split(' ')[0]} near ${randZone.name}`,
      status: st,
      estimatedWasteAmount: Math.floor(40 + Math.random() * 260),
      priorityScore: pScore,
      AIClassification: {
        suggestedCategory: cat,
        confidence: Math.round((0.75 + Math.random() * 0.2) * 100) / 100,
        detectedObjects: [cat.toLowerCase(), sev.toLowerCase() + '_severity']
      },
      reportedAt: reportedAtStr
    };

    // If report is assigned or resolved, create driver task
    if (st === 'ASSIGNED' || st === 'RESOLVED') {
      const driverIndex = (i % 5) + 1; // 1 to 5
      const taskId = `TASK-${1000 + i}`;

      reportObj.assignedVehicleId = `TRUCK-0${driverIndex}`;
      reportObj.assignedDriverId = `usr-driver-${driverIndex}`;
      reportObj.assignedAt = new Date(new Date(reportedAtStr).getTime() + 1800000).toISOString();

      if (st === 'RESOLVED') {
        reportObj.resolvedAt = new Date(new Date(reportedAtStr).getTime() + 7200000).toISOString();
      }

      tasks.push({
        _id: `t-${taskId}`,
        taskId,
        reportId,
        driverId: `usr-driver-${driverIndex}`,
        vehicleId: `TRUCK-0${driverIndex}`,
        latitude: reportObj.latitude,
        longitude: reportObj.longitude,
        address: reportObj.address,
        wasteCategory: reportObj.category,
        priority: reportObj.severity,
        status: st === 'RESOLVED' ? 'COMPLETED' : 'ASSIGNED',
        assignedAt: new Date(new Date(reportedAtStr).getTime() + 1800000),
        completedAt: st === 'RESOLVED' ? new Date(new Date(reportedAtStr).getTime() + 7200000) : undefined
      });
    }

    reports.push(reportObj);
  }

  // 5. HISTORICAL RECORDS (200 logs for ML Training)
  const historicalRecords: any[] = [];
  for (let i = 0; i < 200; i++) {
    const z = zones[i % zones.length];
    const day = Math.floor(Math.random() * 7);
    const hour = Math.floor(Math.random() * 24);
    const boost = (day === 5 || day === 6) ? 1.25 : 1.0;
    const waste = Math.round(z.historicalWasteAvg * boost * (0.8 + Math.random() * 0.5));

    historicalRecords.push({
      _id: `rec-${i}`,
      zoneId: z.zoneId,
      wasteAmountKg: waste,
      reportCount: Math.floor(waste / 30),
      dayOfWeek: day,
      hourOfDay: hour,
      populationEstimate: z.populationDensity,
      weatherCondition: ['CLEAR', 'CLEAR', 'CLEAR', 'RAIN', 'HUMID'][i % 5],
      isFestival: day === 0 && i % 4 === 0,
      timestamp: new Date(Date.now() - (i * 3600 * 1000)).toISOString()
    });
  }

  try {
    // Delete existing demo records before clean insert (avoiding touch of other custom data)
    await ZoneModel.deleteMany({});
    await VehicleModel.deleteMany({});
    await WasteReportModel.deleteMany({});
    await WasteRecordModel.deleteMany({});
    await TaskModel.deleteMany({});

    // Keep custom users, only clean non-admin seed users
    await UserModel.deleteMany({ email: { $ne: adminEmail } });

    await ZoneModel.insertMany(zones);
    await UserModel.insertMany(additionalUsers);
    await VehicleModel.insertMany(vehicles);
    await WasteReportModel.insertMany(reports);
    await WasteRecordModel.insertMany(historicalRecords);
    await TaskModel.insertMany(tasks);
    console.log('[Seed Engine] Populated MongoDB Atlas with synthetic demo dataset and Tasks successfully.');
  } catch (e: any) {
    console.error('[Seed Engine] MongoDB Atlas seed failed:', e.message);
  }

  console.log(`[Seed Engine] Done! Created ${zones.length} Zones, ${vehicles.length} Vehicles, ${additionalUsers.length} Users, ${reports.length} Reports, ${tasks.length} Driver Tasks, ${historicalRecords.length} ML Records.`);
};

// Check if run directly
if (require.main === module) {
  const runDirectly = async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      console.error('[Seed Engine] Error: MONGODB_URI is not defined in environment.');
      process.exit(1);
    }
    try {
      console.log('[Seed Engine] Connecting to MongoDB Atlas for seeding...');
      await mongoose.connect(uri);
      await seedDatabase();
      await mongoose.connection.close();
      console.log('[Seed Engine] Disconnected from MongoDB Atlas.');
      process.exit(0);
    } catch (e: any) {
      console.error('[Seed Engine] Seeding execution failed:', e.message);
      process.exit(1);
    }
  };
  runDirectly();
}
