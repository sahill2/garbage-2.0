import mongoose, { Schema, Document } from 'mongoose';
import { SeverityLevel } from '../types/types';

export interface IZoneDocument extends Document {
  zoneId: string;
  name: string;
  centerLat: number;
  centerLng: number;
  populationDensity: number;
  historicalWasteAvg: number;
  currentRiskLevel: SeverityLevel;
  hotspotProbability: number;
  recentReportCount: number;
}

const ZoneSchema = new Schema<IZoneDocument>({
  _id: { type: Schema.Types.Mixed, default: () => new mongoose.Types.ObjectId().toString() } as any,
  zoneId: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  centerLat: { type: Number, required: true },
  centerLng: { type: Number, required: true },
  populationDensity: { type: Number, default: 10000 },
  historicalWasteAvg: { type: Number, default: 300 },
  currentRiskLevel: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'LOW' },
  hotspotProbability: { type: Number, default: 0.1 },
  recentReportCount: { type: Number, default: 0 }
}, { timestamps: true });

export const ZoneModel = mongoose.model<IZoneDocument>('Zone', ZoneSchema);
