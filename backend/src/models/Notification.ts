import mongoose, { Schema, Document } from 'mongoose';
import { UserRole } from '../types/types';

export interface INotificationDocument extends Document {
  userId?: string;
  targetRole?: UserRole;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT';
  isRead: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotificationDocument>({
  userId: { type: String, index: true },
  targetRole: { type: String, enum: ['CITIZEN', 'ADMIN', 'DRIVER'] },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['INFO', 'SUCCESS', 'WARNING', 'ALERT'], default: 'INFO' },
  isRead: { type: Boolean, default: false }
}, { timestamps: true });

export const NotificationModel = mongoose.model<INotificationDocument>('Notification', NotificationSchema);
