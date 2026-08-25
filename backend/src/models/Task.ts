import mongoose, { Schema, Document } from 'mongoose';

export interface ITaskDocument extends Document {
  taskId: string;
  reportId: string;
  reportIds?: string[];
  clusterId?: string;
  driverId: string;
  vehicleId: string;
  latitude: number;
  longitude: number;
  address: string;
  wasteCategory: string;
  priority: string;
  status: 'ASSIGNED' | 'ACCEPTED' | 'EN_ROUTE' | 'ARRIVED' | 'COLLECTED' | 'COMPLETED';
  assignedAt: Date;
  startedAt?: Date;
  arrivedAt?: Date;
  completedAt?: Date;
}

const TaskSchema = new Schema<ITaskDocument>({
  _id: { type: Schema.Types.Mixed, default: () => new mongoose.Types.ObjectId().toString() } as any,
  taskId: { type: String, required: true, unique: true, index: true },
  reportId: { type: String, required: true, index: true },
  reportIds: { type: [String], default: [] },
  clusterId: { type: String, index: true },
  driverId: { type: String, required: true, index: true },
  vehicleId: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  address: { type: String, default: 'Collection Stop' },
  wasteCategory: { type: String, default: 'MIXED' },
  priority: { type: String, default: 'MEDIUM' },
  status: {
    type: String,
    enum: ['ASSIGNED', 'ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'COLLECTED', 'COMPLETED'],
    default: 'ASSIGNED',
    index: true
  },
  assignedAt: { type: Date, default: Date.now },
  startedAt: { type: Date },
  arrivedAt: { type: Date },
  completedAt: { type: Date }
}, { timestamps: true });

TaskSchema.index({ driverId: 1, status: 1 });

export const TaskModel = mongoose.model<ITaskDocument>('Task', TaskSchema);
