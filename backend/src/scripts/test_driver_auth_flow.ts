import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { Request, Response } from 'express';
import { UserModel } from '../models/User';
import { EmailVerificationOTPModel } from '../models/EmailVerificationOTP';
import { register, verifyEmail, resendOTP, login } from '../controllers/authController';

dotenv.config();

const createMockResponse = () => {
  const res: any = {};
  res.statusCode = 200;
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data: any) => {
    res.jsonData = data;
    return res;
  };
  return res;
};

const runTests = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not defined in environment');
    process.exit(1);
  }

  console.log('[Test Suite] Connecting to MongoDB...');
  await mongoose.connect(uri);
  console.log('[Test Suite] Connected to MongoDB.');

  const testDriverEmail = 'test_driver_otp@ecoroute.gov.in';
  const demoDriverEmail = 'driver_demo@ecoroute.gov.in';
  const demoAdminEmail = 'admin_demo@ecoroute.gov.in';
  const testCitizenEmail = 'test_citizen_otp@gmail.com';

  // Cleanup
  await UserModel.deleteMany({ email: { $in: [testDriverEmail, demoDriverEmail, demoAdminEmail, testCitizenEmail] } });
  await EmailVerificationOTPModel.deleteMany({ email: { $in: [testDriverEmail, testCitizenEmail] } });
  console.log('[Test Suite] Cleaned up existing test data.');

  // Create demo admin and demo driver
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('password123', salt);

  console.log('[Test Suite] Seeding demo admin & driver accounts...');
  await UserModel.create({
    name: 'Demo Admin',
    email: demoAdminEmail,
    passwordHash,
    role: 'ADMIN',
    emailVerified: true
  });

  await UserModel.create({
    name: 'Demo Driver',
    email: demoDriverEmail,
    passwordHash,
    role: 'DRIVER',
    emailVerified: true
  });

  // ==========================================
  // TEST 1: New driver registers
  // ==========================================
  console.log('\n--- TEST 1: New driver registers ---');
  const req1 = {
    body: {
      name: 'New Driver',
      email: testDriverEmail,
      password: 'password123',
      role: 'DRIVER',
      phone: '+91 9999999901'
    }
  } as Request;
  const res1 = createMockResponse();

  await register(req1, res1);
  console.log('Status code:', res1.statusCode);
  console.log('Response JSON:', res1.jsonData);

  const pendingDriver = await EmailVerificationOTPModel.findOne({ email: testDriverEmail });
  const driverExists = await UserModel.findOne({ email: testDriverEmail });

  console.log('OTP record created in DB?', !!pendingDriver);
  console.log('User created in DB?', !!driverExists);
  if (!pendingDriver || driverExists || !res1.jsonData.otpRequired) {
    throw new Error('Test 1 Failed: Driver registration did not await OTP verification!');
  }
  console.log('SUCCESS: Driver registration correctly requires OTP verification.');

  // ==========================================
  // TEST 2: New unverified driver attempts login
  // ==========================================
  console.log('\n--- TEST 2: Unverified driver attempts login ---');
  // First we temporarily create the user record with emailVerified: false to simulate unverified login
  // (Wait, the user registration does NOT create the user in UserModel yet, it only stores it in EmailVerificationOTP.
  // But if they somehow bypass or if we try to log in, the user record doesn't exist yet, so it returns "Invalid email or password."
  // What if we create an unverified user document directly to verify the blocked message?)
  await UserModel.create({
    name: 'Unverified Driver',
    email: testDriverEmail,
    passwordHash,
    role: 'DRIVER',
    emailVerified: false
  });

  const req2 = {
    body: {
      email: testDriverEmail,
      password: 'password123'
    }
  } as Request;
  const res2 = createMockResponse();

  await login(req2, res2);
  console.log('Status code:', res2.statusCode);
  console.log('Response JSON:', res2.jsonData);
  if (res2.statusCode !== 403 || res2.jsonData.message !== 'Please verify your email before logging in.') {
    throw new Error('Test 2 Failed: Unverified driver login was not rejected with status 403!');
  }
  console.log('SUCCESS: Unverified driver login blocked correctly.');

  // Delete the simulated unverified user to continue verification flow from OTP record
  await UserModel.deleteOne({ email: testDriverEmail });

  // ==========================================
  // TEST 3: Wrong OTP
  // ==========================================
  console.log('\n--- TEST 3: Wrong OTP ---');
  const req3 = {
    body: {
      email: testDriverEmail,
      otp: '000000'
    }
  } as Request;
  const res3 = createMockResponse();

  await verifyEmail(req3, res3);
  console.log('Status code:', res3.statusCode);
  console.log('Response JSON:', res3.jsonData);
  if (res3.statusCode !== 400) {
    throw new Error('Test 3 Failed: Wrong OTP did not return status 400!');
  }
  console.log('SUCCESS: Wrong OTP rejected.');

  // ==========================================
  // TEST 4: Expired OTP
  // ==========================================
  console.log('\n--- TEST 4: Expired OTP ---');
  const otpRecord = await EmailVerificationOTPModel.findOne({ email: testDriverEmail });
  if (otpRecord) {
    otpRecord.expiresAt = new Date(Date.now() - 1000); // Expired 1 second ago
    await otpRecord.save();
  }

  const req4 = {
    body: {
      email: testDriverEmail,
      otp: '123456' // Any code, it should fail due to expiry check first
    }
  } as Request;
  const res4 = createMockResponse();

  await verifyEmail(req4, res4);
  console.log('Status code:', res4.statusCode);
  console.log('Response JSON:', res4.jsonData);
  if (res4.statusCode !== 400 || !res4.jsonData.message.includes('expired')) {
    throw new Error('Test 4 Failed: Expired OTP did not return expired message!');
  }
  console.log('SUCCESS: Expired OTP rejected.');

  // ==========================================
  // TEST 5: Resend OTP
  // ==========================================
  console.log('\n--- TEST 5: Resending OTP ---');
  // Re-register to recreate valid pending record
  await EmailVerificationOTPModel.deleteMany({ email: testDriverEmail });
  await register(req1, createMockResponse());

  const newOtpRecord = await EmailVerificationOTPModel.findOne({ email: testDriverEmail });
  if (newOtpRecord) {
    newOtpRecord.lastResentAt = new Date(Date.now() - 70000); // Bypass 30s cooldown
    await newOtpRecord.save();
  }

  const req5 = {
    body: { email: testDriverEmail }
  } as Request;
  const res5 = createMockResponse();

  await resendOTP(req5, res5);
  console.log('Status code:', res5.statusCode);
  console.log('Response JSON:', res5.jsonData);
  if (res5.statusCode !== 200) {
    throw new Error('Test 5 Failed: OTP resend failed!');
  }
  console.log('SUCCESS: Resend OTP generated new code.');

  // Retrieve the new generated OTP code from DB (since email is mocked/logged)
  const finalOtpRecord = await EmailVerificationOTPModel.findOne({ email: testDriverEmail });
  if (!finalOtpRecord) throw new Error('Pending registration record not found!');
  
  // We need to bypass hashing to match, but verifyEmail compares using bcrypt.
  // Wait! In order to verify the OTP code, we need to know the raw OTP code.
  // But wait, the raw OTP was sent to Ethereal/logged. How can we verify?
  // Ah! In `verifyEmail`, we compare the input `otp` using `bcrypt.compare(otp, record.otpHash)`.
  // Since we don't have the plain text OTP here, we can set `finalOtpRecord.otpHash` to a known hashed value!
  const testOtp = '888888';
  const testOtpHash = await bcrypt.hash(testOtp, 10);
  finalOtpRecord.otpHash = testOtpHash;
  await finalOtpRecord.save();

  // Now verify with correct OTP code
  console.log('\n--- TEST 1 (completion): Entering Correct OTP ---');
  const reqVerify = {
    body: {
      email: testDriverEmail,
      otp: testOtp
    }
  } as Request;
  const resVerify = createMockResponse();

  await verifyEmail(reqVerify, resVerify);
  console.log('Status code:', resVerify.statusCode);
  console.log('Response JSON:', resVerify.jsonData);
  if (resVerify.statusCode !== 200 || !resVerify.jsonData.token) {
    throw new Error('Test 1 verification completion failed!');
  }

  const verifiedUser = await UserModel.findOne({ email: testDriverEmail });
  console.log('Verified user document in DB:', !!verifiedUser);
  console.log('Role:', verifiedUser?.role);
  console.log('emailVerified:', verifiedUser?.emailVerified);
  if (verifiedUser?.role !== 'DRIVER' || verifiedUser?.emailVerified !== true) {
    throw new Error('Test 1 Failed: User account not correctly verified with DRIVER role!');
  }
  console.log('SUCCESS: Driver account verified successfully!');

  // ==========================================
  // TEST 6: Existing demo driver login
  // ==========================================
  console.log('\n--- TEST 6: Existing demo driver login ---');
  const req6 = {
    body: {
      email: demoDriverEmail,
      password: 'password123'
    }
  } as Request;
  const res6 = createMockResponse();

  await login(req6, res6);
  console.log('Status code:', res6.statusCode);
  console.log('Response JSON:', res6.jsonData);
  if (res6.statusCode !== 200 || !res6.jsonData.token || res6.jsonData.user.role !== 'DRIVER') {
    throw new Error('Test 6 Failed: Demo driver login failed!');
  }
  console.log('SUCCESS: Demo driver login works normally.');

  // ==========================================
  // TEST 7: Citizen OTP continues working
  // ==========================================
  console.log('\n--- TEST 7: Citizen registration and verification ---');
  const req7_reg = {
    body: {
      name: 'New Citizen',
      email: testCitizenEmail,
      password: 'password123',
      role: 'CITIZEN'
    }
  } as Request;
  const res7_reg = createMockResponse();

  await register(req7_reg, res7_reg);
  console.log('Register Status:', res7_reg.statusCode);
  
  const citizenRecord = await EmailVerificationOTPModel.findOne({ email: testCitizenEmail });
  if (citizenRecord) {
    citizenRecord.otpHash = testOtpHash;
    await citizenRecord.save();
  }

  const req7_verify = {
    body: {
      email: testCitizenEmail,
      otp: testOtp
    }
  } as Request;
  const res7_verify = createMockResponse();

  await verifyEmail(req7_verify, res7_verify);
  console.log('Verify Status:', res7_verify.statusCode);
  if (res7_verify.statusCode !== 200 || res7_verify.jsonData.user.role !== 'CITIZEN') {
    throw new Error('Test 7 Failed: Citizen OTP verification failed!');
  }
  console.log('SUCCESS: Citizen registration OTP flow is unaffected.');

  // ==========================================
  // TEST 8: Admin login continues working
  // ==========================================
  console.log('\n--- TEST 8: Admin login ---');
  const req8 = {
    body: {
      email: demoAdminEmail,
      password: 'password123'
    }
  } as Request;
  const res8 = createMockResponse();

  await login(req8, res8);
  console.log('Status code:', res8.statusCode);
  console.log('Response JSON:', res8.jsonData);
  if (res8.statusCode !== 200 || res8.jsonData.user.role !== 'ADMIN') {
    throw new Error('Test 8 Failed: Admin login failed!');
  }
  console.log('SUCCESS: Admin login remains fully functional.');

  // Cleanup test users
  await UserModel.deleteMany({ email: { $in: [testDriverEmail, demoDriverEmail, demoAdminEmail, testCitizenEmail] } });
  await EmailVerificationOTPModel.deleteMany({ email: { $in: [testDriverEmail, testCitizenEmail] } });

  console.log('\n===================================================');
  console.log('🎉 SUCCESS: ALL DRIVER AUTH FLOW TESTS PASSED!');
  console.log('===================================================\n');

  mongoose.disconnect();
};

runTests().catch(err => {
  console.error('[Test Suite Error]:', err);
  process.exit(1);
});
