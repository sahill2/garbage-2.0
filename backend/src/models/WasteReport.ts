import mongoose, { Schema, Document } from 'mongoose';
import { WasteCategory, SeverityLevel, ReportStatus } from '../types/types';

export interface IWasteReportDocument extends Document {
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
  estimatedWasteAmount: number;
  priorityScore: number;
  AIClassification?: {
    suggestedCategory: WasteCategory;
    confidence: number;
    detectedObjects?: string[];
  };
  assignedVehicleId?: string;
  assignedDriverId?: string;
  reportedAt: Date;
  verifiedAt?: Date;
  assignedAt?: Date;
  resolvedAt?: Date;
}

const WasteReportSchema = new Schema<IWasteReportDocument>({
  _id: { type: Schema.Types.Mixed, default: () => new mongoose.Types.ObjectId().toString() } as any,
  reportId: { type: String, required: true, unique: true, index: true },
  citizenId: { type: String },
  citizenName: { type: String },
  imageUrl: { type: String },
  category: { 
    type: String, 
    enum: ['HOUSEHOLD', 'PLASTIC', 'CONSTRUCTION', 'ORGANIC', 'E_WASTE', 'MEDICAL', 'MIXED', 'OTHER'],
    required: true,
    index: true 
  },
  severity: { 
    type: String, 
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    required: true,
    index: true 
  },
  description: { type: String, required: true },
  latitude: { type: Number, required: true, index: true },
  longitude: { type: Number, required: true, index: true },
  address: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['PENDING', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
    default: 'PENDING',
    index: true 
  },
  estimatedWasteAmount: { type: Number, default: 50 },
  priorityScore: { type: Number, default: 50 },
  AIClassification: {
    suggestedCategory: { type: String },
    confidence: { type: Number },
    detectedObjects: [{ type: String }]
  },
  assignedVehicleId: { type: String },
  assignedDriverId: { type: String },
  reportedAt: { type: Date, default: Date.now, index: true },
  verifiedAt: { type: Date },
  assignedAt: { type: Date },
  resolvedAt: { type: Date }
}, { timestamps: true });

// Composite indexes for fast geo & status queries
WasteReportSchema.index({ latitude: 1, longitude: 1, status: 1 });
WasteReportSchema.index({ severity: 1, status: 1 });
WasteReportSchema.index({ category: 1, reportedAt: -1 });

export const WasteReportModel = mongoose.model<IWasteReportDocument>('WasteReport', WasteReportSchema);
