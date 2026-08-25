export type UserRole = 'CITIZEN' | 'ADMIN' | 'DRIVER';

export type WasteCategory = 
  | 'HOUSEHOLD' 
  | 'PLASTIC' 
  | 'CONSTRUCTION' 
  | 'ORGANIC' 
  | 'E_WASTE' 
  | 'MEDICAL' 
  | 'MIXED' 
  | 'OTHER';

export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type ReportStatus = 
  | 'PENDING' 
  | 'VERIFIED' 
  | 'ASSIGNED' 
  | 'IN_PROGRESS' 
  | 'RESOLVED' 
  | 'REJECTED';

export type VehicleType = 'MINI_TRUCK' | 'COMPACTOR' | 'TIPPER' | 'OTHER';

export type VehicleStatus = 'AVAILABLE' | 'COLLECTING' | 'RETURNING' | 'MAINTENANCE' | 'OFFLINE';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  assignedVehicleId?: string;
  createdAt: string;
}

export interface WasteReport {
  _id: string;
  reportId: string;
  citizenId?: string;
  citizenName?: string;
  imageUrl?: string;
  category: WasteCategory;
  severity: SeverityLevel;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  status: ReportStatus;
  estimatedWasteAmount: number; // in kg
  priorityScore: number; // 0 to 100
  AIClassification?: {
    suggestedCategory: WasteCategory;
    confidence: number;
    detectedObjects?: string[];
  };
  assignedVehicleId?: string;
  assignedDriverId?: string;
  reportedAt: string;
  verifiedAt?: string;
  assignedAt?: string;
  resolvedAt?: string;
}

export interface Vehicle {
  _id: string;
  vehicleId: string;
  registrationNumber: string;
  driverId?: string;
  driverName?: string;
  vehicleType: VehicleType;
  capacityKg: number;
  currentLoadKg: number;
  currentLatitude: number;
  currentLongitude: number;
  status: VehicleStatus;
  fuelLevel: number; // 0 - 100%
  currentRouteId?: string;
  lastUpdated: string;
}

export interface Zone {
  _id: string;
  zoneId: string;
  name: string;
  centerLat: number;
  centerLng: number;
  polygonCoordinates?: [number, number][];
  populationDensity: number;
  historicalWasteAvg: number; // kg/day
  currentRiskLevel: SeverityLevel;
  hotspotProbability: number; // 0.0 to 1.0
  recentReportCount: number;
}

export interface RouteStop {
  stopId: string;
  reportId?: string;
  zoneId?: string;
  latitude: number;
  longitude: number;
  address: string;
  estimatedWasteKg: number;
  sequence: number;
  status: 'PENDING' | 'COLLECTED' | 'SKIPPED';
  completedAt?: string;
}

export interface CollectionRoute {
  _id: string;
  routeId: string;
  vehicleId: string;
  driverId?: string;
  stops: RouteStop[];
  depotLat: number;
  depotLng: number;
  totalDistanceKm: number;
  optimizedDistanceKm: number;
  distanceSavedPercent: number;
  estimatedTimeMins: number;
  status: 'PLANNED' | 'ACTIVE' | 'COMPLETED';
  isFallbackOptimization?: boolean;
  createdAt: string;
}

export interface AppNotification {
  _id: string;
  userId?: string;
  targetRole?: UserRole;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT';
  isRead: boolean;
  createdAt: string;
}

export interface AIAnalysisResult {
  wasteType: WasteCategory;
  severity: SeverityLevel;
  priorityScore: number;
  recommendedAction: string;
  reasoning: string;
}

export interface HotspotInsightResult {
  zone: string;
  risk: SeverityLevel;
  reasons: string[];
  recommendedCollectionWindow: string;
}

export interface CollectionDecisionResult {
  priorityZone: string;
  recommendedVehicle: string;
  reason: string;
  action: 'DISPATCH' | 'STANDBY' | 'REROUTE';
}

export interface MLPredictionInput {
  zoneId: string;
  dayOfWeek: number;
  population: number;
  historicalWaste: number;
  recentReports: number;
  collectionFrequency?: number;
}

export interface MLPredictionResult {
  predictedWasteKg: number;
  hotspotProbability: number;
  riskLevel: SeverityLevel;
}

export interface RouteOptimizationInput {
  depot: { latitude: number; longitude: number };
  vehicles: Array<{
    vehicleId: string;
    capacityKg: number;
    currentLatitude: number;
    currentLongitude: number;
  }>;
  collectionPoints: Array<{
    reportId?: string;
    zoneId?: string;
    latitude: number;
    longitude: number;
    demandKg: number;
    priority: number;
    address: string;
  }>;
}

export interface RouteOptimizationResult {
  routes: Array<{
    vehicleId: string;
    stops: RouteStop[];
    totalDistanceKm: number;
    estimatedDurationMins: number;
    totalWasteCollectedKg: number;
  }>;
  unoptimizedDistanceKm: number;
  optimizedDistanceKm: number;
  distanceSavedPercent: number;
  isFallback: boolean;
}

export interface AnalyticsOverview {
  totalReports: number;
  pendingReports: number;
  activeVehicles: number;
  completedCollections: number;
  highPriorityLocations: number;
  predictedHotspots: number;
  routeEfficiencyPercent: number;
  distanceSavedKm: number;
  collectionTimeSavedHours: number;
  totalWasteCollectedKg: number;
}
