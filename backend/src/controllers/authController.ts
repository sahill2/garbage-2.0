import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserModel } from '../models/User';
import { UserRole } from '../types/types';
import { AuthRequest } from '../middleware/auth';
import { getQueryId } from '../utils/db';
import { EmailVerificationOTPModel } from '../models/EmailVerificationOTP';
import { generateOTP } from '../utils/otp';
import { sendEmail, getOTPTemplate } from '../services/emailService';

const JWT_SECRET = process.env.JWT_SECRET || 'ecoroute_ai_super_secret_jwt_key_2026';
const JWT_EXPIRES_IN = '7d';

const generateToken = (id: string, email: string, role: UserRole): string => {
  return jwt.sign({ id, email, role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password, role = 'CITIZEN', phone, address, profilePhoto } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const validRoles: string[] = ['CITIZEN', 'ADMIN', 'DRIVER', 'citizen', 'admin', 'driver'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role. Must be CITIZEN, ADMIN, or DRIVER' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const existingUser = await UserModel.findOne({ email: normalizedEmail });
    if (existingUser && existingUser.emailVerified) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const targetRole = role.toUpperCase() as UserRole;

    if (targetRole === 'CITIZEN' || targetRole === 'DRIVER') {
      console.log(`[OTP] Registration request received for role: ${targetRole}`);
      
      // Generate OTP and hash it
      const otp = generateOTP();
      console.log('[OTP] OTP generated');
      
      const otpSalt = await bcrypt.genSalt(10);
      const otpHash = await bcrypt.hash(otp, otpSalt);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      // Store pending registration securely
      await EmailVerificationOTPModel.findOneAndUpdate(
        { email: normalizedEmail },
        {
          name,
          passwordHash,
          role: targetRole,
          phone: phone || '',
          address: address || '',
          profilePhoto: profilePhoto || '',
          otpHash,
          expiresAt,
          attempts: 0,
          lastResentAt: new Date()
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      console.log('[OTP] OTP stored successfully');

      // Send OTP to user's email
      try {
        await sendEmail({
          to: normalizedEmail,
          subject: 'EcoRoute AI - Verify Your Email',
          html: getOTPTemplate(otp)
        });
      } catch (err: any) {
        console.error('[Backend OTP Send Error]:', err.message || err);
        // Clean up the stored record since SMTP delivery failed
        await EmailVerificationOTPModel.deleteOne({ email: normalizedEmail });
        
        const errorMsg = err.message === 'Email service is not configured.'
          ? 'Email service is not configured.'
          : 'Unable to send verification email. Please try again.';
          
        return res.status(500).json({ success: false, message: errorMsg });
      }

      console.log('[OTP] Registration awaiting email verification');
      return res.status(200).json({
        success: true,
        message: 'Verification OTP sent to your email. Please verify to complete registration.',
        otpRequired: true,
        email: normalizedEmail
      });
    } else {
      // Normal creation for non-citizen/driver roles
      const newUser = await UserModel.create({
        name,
        email: normalizedEmail,
        passwordHash,
        role: targetRole,
        phone: phone || '',
        address: address || '',
        profilePhoto: profilePhoto || '',
        emailVerified: true
      });

      const token = generateToken(newUser._id.toString(), newUser.email, targetRole);

      return res.status(201).json({
        success: true,
        message: 'Registration successful',
        token,
        user: {
          _id: newUser._id.toString(),
          name: newUser.name,
          email: newUser.email,
          role: targetRole,
          phone: newUser.phone,
          address: newUser.address,
          profilePhoto: newUser.profilePhoto,
          assignedVehicleId: newUser.assignedVehicleId,
          createdAt: newUser.createdAt ? newUser.createdAt.toISOString() : new Date().toISOString()
        }
      });
    }
  } catch (error: any) {
    console.error('[Backend Register Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Registration failed' });
  }
};

export const verifyEmail = async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and OTP are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const record = await EmailVerificationOTPModel.findOne({ email: normalizedEmail });
    if (!record) {
      return res.status(400).json({ success: false, message: 'Invalid verification request or verification code has expired.' });
    }

    if (record.expiresAt.getTime() < Date.now()) {
      await EmailVerificationOTPModel.deleteOne({ email: normalizedEmail });
      return res.status(400).json({ success: false, message: 'Verification code has expired. Please request a new one.' });
    }

    if (record.attempts >= 5) {
      await EmailVerificationOTPModel.deleteOne({ email: normalizedEmail });
      return res.status(429).json({ success: false, message: 'Maximum verification attempts exceeded. Please register again.' });
    }

    record.attempts += 1;
    await record.save();

    const isMatch = await bcrypt.compare(otp, record.otpHash);
    if (!isMatch) {
      if (record.attempts >= 5) {
        await EmailVerificationOTPModel.deleteOne({ email: normalizedEmail });
        return res.status(429).json({ success: false, message: 'Maximum verification attempts exceeded. Please register again.' });
      }
      const remaining = 5 - record.attempts;
      return res.status(400).json({ 
        success: false, 
        message: `Invalid verification code. Attempts remaining: ${remaining}` 
      });
    }

    // Find and update or create the active user
    let user = await UserModel.findOne({ email: record.email });
    const userRole = (record.role || 'CITIZEN').toUpperCase() as UserRole;
    if (user) {
      user.name = record.name;
      user.passwordHash = record.passwordHash;
      user.role = userRole;
      user.phone = record.phone || '';
      user.address = record.address || '';
      user.profilePhoto = record.profilePhoto || '';
      user.emailVerified = true;
      await user.save();
    } else {
      user = await UserModel.create({
        name: record.name,
        email: record.email,
        passwordHash: record.passwordHash,
        role: userRole,
        phone: record.phone || '',
        address: record.address || '',
        profilePhoto: record.profilePhoto || '',
        emailVerified: true
      });
    }

    await EmailVerificationOTPModel.deleteOne({ email: normalizedEmail });

    const token = generateToken(user._id.toString(), user.email, userRole);

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully',
      token,
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: userRole,
        phone: user.phone,
        address: user.address,
        profilePhoto: user.profilePhoto,
        assignedVehicleId: user.assignedVehicleId,
        createdAt: user.createdAt ? user.createdAt.toISOString() : new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error('[Backend Verify Email Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Verification failed' });
  }
};

export const resendOTP = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const record = await EmailVerificationOTPModel.findOne({ email: normalizedEmail });
    if (!record) {
      return res.status(400).json({ success: false, message: 'No pending registration found for this email.' });
    }

    const timeDiffSec = Math.floor((Date.now() - record.lastResentAt.getTime()) / 1000);
    if (timeDiffSec < 30) {
      const waitTime = 30 - timeDiffSec;
      return res.status(429).json({ 
        success: false, 
        message: `OTP resend cooldown active. Please wait ${waitTime} seconds.` 
      });
    }

    console.log('[OTP] Resend OTP request received');
    const otp = generateOTP();
    console.log('[OTP] OTP generated');

    const otpSalt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(otp, otpSalt);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    record.otpHash = otpHash;
    record.expiresAt = expiresAt;
    record.attempts = 0;
    record.lastResentAt = new Date();
    await record.save();
    console.log('[OTP] OTP stored successfully');

    try {
      await sendEmail({
        to: normalizedEmail,
        subject: 'EcoRoute AI - Verify Your Email',
        html: getOTPTemplate(otp)
      });
    } catch (err: any) {
      console.error('[Backend OTP Resend Send Error]:', err.message || err);
      
      const errorMsg = err.message === 'Email service is not configured.'
        ? 'Email service is not configured.'
        : 'Unable to send verification email. Please try again.';
        
      return res.status(500).json({ success: false, message: errorMsg });
    }

    console.log('[OTP] Registration awaiting email verification');
    return res.status(200).json({
      success: true,
      message: 'A new verification code has been sent to your email.'
    });
  } catch (error: any) {
    console.error('[Backend Resend OTP Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Failed to resend verification code' });
  }
};


export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    // Development-only security-safe console logging
    console.log(`[Auth Login API] Received login request for email: "${email}"`);

    if (!email || !password) {
      console.warn('[Auth Login API] Warning: Missing email or password in request body.');
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await UserModel.findOne({ email: normalizedEmail });
    if (!user) {
      console.log(`[Auth Login API] Result: User NOT found in database for email: "${normalizedEmail}"`);
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const targetRole = user.role.toUpperCase() as UserRole;
    console.log(`[Auth Login API] Result: User found! ID: ${user._id}, DB Role: "${user.role}", Normalized Role: "${targetRole}"`);

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    console.log(`[Auth Login API] Result: Bcrypt password comparison result is: ${isMatch}`);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if ((targetRole === 'CITIZEN' || targetRole === 'DRIVER') && user.emailVerified === false) {
      console.log(`[Auth Login API] Blocked unverified login attempt for: ${normalizedEmail}`);
      return res.status(403).json({ success: false, message: 'Please verify your email before logging in.' });
    }

    const token = generateToken(user._id.toString(), user.email, targetRole);
    console.log('[Auth Login API] Result: Auth token successfully generated.');

    const createdAtString = user.createdAt ? user.createdAt.toISOString() : new Date().toISOString();

    return res.json({
      success: true,
      token,
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: targetRole,
        phone: user.phone,
        address: user.address,
        profilePhoto: user.profilePhoto,
        assignedVehicleId: user.assignedVehicleId,
        createdAt: createdAtString
      }
    });
  } catch (error: any) {
    console.error('[Backend Login Error]:', error);
    return res.status(500).json({ success: false, message: 'Internal server login validation error.' });
  }
};

export const getMe = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated' });
  }

  try {
    const user = await UserModel.findOne({ _id: getQueryId(req.user.id) });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User profile not found' });
    }

    const targetRole = user.role.toUpperCase() as UserRole;
    const createdAtString = user.createdAt ? user.createdAt.toISOString() : new Date().toISOString();

    return res.json({
      success: true,
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: targetRole,
        phone: user.phone,
        address: user.address,
        profilePhoto: user.profilePhoto,
        assignedVehicleId: user.assignedVehicleId,
        createdAt: createdAtString
      }
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch profile' });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }

    const { name, phone, address, profilePhoto, assignedVehicleId } = req.body;

    const updateData: any = {};
    if (name) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (address !== undefined) updateData.address = address;
    if (profilePhoto !== undefined) updateData.profilePhoto = profilePhoto;
    if (assignedVehicleId !== undefined) updateData.assignedVehicleId = assignedVehicleId;

    const user = await UserModel.findOneAndUpdate({ _id: getQueryId(req.user.id) }, updateData, { new: true });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const targetRole = user.role.toUpperCase() as UserRole;
    const createdAtString = user.createdAt ? user.createdAt.toISOString() : new Date().toISOString();

    return res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: targetRole,
        phone: user.phone,
        address: user.address,
        profilePhoto: user.profilePhoto,
        assignedVehicleId: user.assignedVehicleId,
        createdAt: createdAtString
      }
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Profile update failed' });
  }
};

export const logout = async (req: Request, res: Response) => {
  return res.json({ success: true, message: 'Logged out successfully' });
};

export const getDrivers = async (req: Request, res: Response) => {
  try {
    const drivers = await UserModel.find({ role: { $in: ['DRIVER', 'driver'] } }).sort({ name: 1 }).lean();
    return res.json({
      success: true,
      count: drivers.length,
      drivers: drivers.map((d: any) => ({
        _id: d._id.toString(),
        name: d.name,
        email: d.email,
        phone: d.phone,
        assignedVehicleId: d.assignedVehicleId
      }))
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to fetch drivers' });
  }
};
