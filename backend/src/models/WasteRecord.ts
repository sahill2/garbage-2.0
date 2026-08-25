import mongoose, { Schema, Document } from 'mongoose';

export interface IWasteRecordDocument extends Document {
  zoneId: string;
  wasteAmountKg: number;
  reportCount: number;
  dayOfWeek: number;
  hourOfDay: number;
  populationEstimate: number;
  weatherCondition: string;
  isFestival: boolean;
  timestamp: Date;
}

const WasteRecordSchema = new Schema<IWasteRecordDocument>({
  _id: { type: Schema.Types.Mixed, default: () => new mongoose.Types.ObjectId().toString() } as any,
  zoneId: { type: String, required: true, index: true },
  wasteAmountKg: { type: Number, required: true },
  reportCount: { type: Number, required: true },
  dayOfWeek: { type: Number, required: true },
  hourOfDay: { type: Number, required: true },
  populationEstimate: { type: Number, default: 10000 },
  weatherCondition: { type: String, default: 'CLEAR' },
  isFestival: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now, index: true }
}, { timestamps: true });

export const WasteRecordModel = mongoose.model<IWasteRecordDocument>('WasteRecord', WasteRecordSchema);
