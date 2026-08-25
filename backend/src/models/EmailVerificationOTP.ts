import mongoose, { Schema, Document } from 'mongoose';

export interface IEmailVerificationOTP extends Document {
  email: string;
  name: string;
  passwordHash: string;
  role?: string;
  phone?: string;
  address?: string;
  profilePhoto?: string;
  otpHash: string;
  expiresAt: Date;
  attempts: number;
  lastResentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EmailVerificationOTPSchema = new Schema<IEmailVerificationOTP>({
  email: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  passwordHash: { type: String, required: true },
  role: { type: String, default: 'CITIZEN' },
  phone: { type: String, default: '' },
  address: { type: String, default: '' },
  profilePhoto: { type: String, default: '' },
  otpHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  lastResentAt: { type: Date, default: Date.now }
}, {
  timestamps: true
});

// TTL index to automatically delete records from MongoDB after the expiresAt timestamp
EmailVerificationOTPSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const EmailVerificationOTPModel = mongoose.model<IEmailVerificationOTP>('EmailVerificationOTP', EmailVerificationOTPSchema);
