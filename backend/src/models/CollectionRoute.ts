import mongoose, { Schema, Document } from 'mongoose';

export interface ICollectionRouteDocument extends Document {
  routeId: string;
  vehicleId: string;
  driverId?: string;
  stops: Array<{
    stopId: string;
    reportId?: string;
    zoneId?: string;
    latitude: number;
    longitude: number;
    address: string;
    estimatedWasteKg: number;
    sequence: number;
    status: 'PENDING' | 'COLLECTED' | 'SKIPPED';
    completedAt?: Date;
  }>;
  depotLat: number;
  depotLng: number;
  totalDistanceKm: number;
  optimizedDistanceKm: number;
  distanceSavedPercent: number;
  estimatedTimeMins: number;
  status: 'PLANNED' | 'ACTIVE' | 'COMPLETED';
  isFallbackOptimization?: boolean;
  geometryPoints: Array<[number, number]>;
  createdAt: Date;
}

const CollectionRouteSchema = new Schema<ICollectionRouteDocument>({
  routeId: { type: String, required: true, unique: true, index: true },
  vehicleId: { type: String, required: true, index: true },
  driverId: { type: String },
  stops: [{
    stopId: { type: String, required: true },
    reportId: { type: String },
    zoneId: { type: String },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    address: { type: String, required: true },
    estimatedWasteKg: { type: Number, required: true },
    sequence: { type: Number, required: true },
    status: { type: String, enum: ['PENDING', 'COLLECTED', 'SKIPPED'], default: 'PENDING' },
    completedAt: { type: Date }
  }],
  depotLat: { type: Number, required: true, default: 23.0225 },
  depotLng: { type: Number, required: true, default: 72.5714 },
  totalDistanceKm: { type: Number, required: true },
  optimizedDistanceKm: { type: Number, required: true },
  distanceSavedPercent: { type: Number, default: 0 },
  estimatedTimeMins: { type: Number, required: true },
  status: { type: String, enum: ['PLANNED', 'ACTIVE', 'COMPLETED'], default: 'PLANNED', index: true },
  isFallbackOptimization: { type: Boolean, default: false },
  geometryPoints: { type: [[Number]], default: [] }
}, { timestamps: true });

export const CollectionRouteModel = mongoose.model<ICollectionRouteDocument>('CollectionRoute', CollectionRouteSchema);
