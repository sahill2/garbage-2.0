import mongoose, { Schema, Document } from 'mongoose';
import { VehicleType, VehicleStatus } from '../types/types';

export interface IVehicleDocument extends Document {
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
  fuelLevel: number;
  currentRouteId?: string;
  lastUpdated: Date;
}

const VehicleSchema = new Schema<IVehicleDocument>({
  _id: { type: Schema.Types.Mixed, default: () => new mongoose.Types.ObjectId().toString() } as any,
  vehicleId: { type: String, required: true, unique: true, index: true },
  registrationNumber: { type: String, required: true },
  driverId: { type: String },
  driverName: { type: String },
  vehicleType: { 
    type: String, 
    enum: ['MINI_TRUCK', 'COMPACTOR', 'TIPPER', 'OTHER'],
    default: 'COMPACTOR'
  },
  capacityKg: { type: Number, required: true, default: 2000 },
  currentLoadKg: { type: Number, default: 0 },
  currentLatitude: { type: Number, required: true },
  currentLongitude: { type: Number, required: true },
  status: { 
    type: String, 
    enum: ['AVAILABLE', 'COLLECTING', 'RETURNING', 'MAINTENANCE', 'OFFLINE'],
    default: 'AVAILABLE',
    index: true 
  },
  fuelLevel: { type: Number, default: 85 },
  currentRouteId: { type: String },
  lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

export const VehicleModel = mongoose.model<IVehicleDocument>('Vehicle', VehicleSchema);
