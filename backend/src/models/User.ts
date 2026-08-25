import mongoose, { Schema, Document } from 'mongoose';
import { UserRole } from '../types/types';

export interface IUserDocument extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone?: string;
  address?: string;
  profilePhoto?: string;
  assignedVehicleId?: string;
  emailVerified?: boolean;
  createdAt: Date;
}

const UserSchema = new Schema<IUserDocument>({
  _id: { type: Schema.Types.Mixed, default: () => new mongoose.Types.ObjectId().toString() } as any,
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['CITIZEN', 'ADMIN', 'DRIVER', 'citizen', 'admin', 'driver'], 
    default: 'CITIZEN',
    get: (v: string) => (v ? v.toUpperCase() : 'CITIZEN') as UserRole,
    set: (v: string) => (v ? v.toUpperCase() : 'CITIZEN') as UserRole
  },
  phone: { type: String },
  address: { type: String },
  profilePhoto: { type: String },
  assignedVehicleId: { type: String },
  emailVerified: { type: Boolean, default: false }
}, { 
  timestamps: true,
  toJSON: { getters: true },
  toObject: { getters: true }
});

export const UserModel = mongoose.model<IUserDocument>('User', UserSchema);
