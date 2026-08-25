import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { UserModel } from '../models/User';
import { EmailVerificationOTPModel } from '../models/EmailVerificationOTP';
import { register, verifyEmail, resendOTP } from '../controllers/authController';
import { Request, Response } from 'express';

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

  const testEmail = 'test_otp_user@gmail.com';

  // Cleanup
  await UserModel.deleteMany({ email: testEmail });
  await EmailVerificationOTPModel.deleteMany({ email: testEmail });
  console.log('[Test Suite] Cleaned up existing test data.');

  // TEST 1: Register new citizen
  console.log('\n--- TEST 1: Register new citizen ---');
  const req1 = {
    body: {
      name: 'Test Citizen',
      email: testEmail,
      password: 'password123',
      role: 'CITIZEN',
      phone: '+91 9999999999'
    }
  } as Request;
  const res1 = createMockResponse();

  await register(req1, res1);
  console.log('Status code:', res1.statusCode);
  console.log('Response JSON:', res1.jsonData);

  // Check db
  const pending = await EmailVerificationOTPModel.findOne({ email: testEmail });
  const userExists = await UserModel.findOne({ email: testEmail });
  console.log('OTP record created in DB?', !!pending);
  console.log('User created in DB?', !!userExists);

  if (!pending || userExists || !res1.jsonData.otpRequired) {
    throw new Error('Test 1 failed!');
  }

  // TEST 2: Wrong OTP
  console.log('\n--- TEST 2: Wrong OTP ---');
  const req2 = {
    body: {
      email: testEmail,
      otp: '000000'
    }
  } as Request;
  const res2 = createMockResponse();

  await verifyEmail(req2, res2);
  console.log('Status code:', res2.statusCode);
  console.log('Response JSON:', res2.jsonData);

  const pendingAfterWrong = await EmailVerificationOTPModel.findOne({ email: testEmail });
  console.log('Attempts count:', pendingAfterWrong?.attempts);
  if (pendingAfterWrong?.attempts !== 1 || res2.statusCode !== 400) {
    throw new Error('Test 2 failed!');
  }

  // TEST 3: Resend Cooldown
  console.log('\n--- TEST 3: Resend Cooldown ---');
  const req3 = {
    body: { email: testEmail }
  } as Request;
  const res3 = createMockResponse();

  await resendOTP(req3, res3);
  console.log('Status code:', res3.statusCode);
  console.log('Response JSON:', res3.jsonData);
  if (res3.statusCode !== 429) {
    throw new Error('Test 3 failed!');
  }

  // TEST 4: Max attempts block
  console.log('\n--- TEST 4: Max attempts block ---');
  if (pendingAfterWrong) {
    pendingAfterWrong.attempts = 4;
    await pendingAfterWrong.save();
  }

  const req4 = {
    body: {
      email: testEmail,
      otp: '000000'
    }
  } as Request;
  const res4 = createMockResponse();

  await verifyEmail(req4, res4);
  console.log('Status code:', res4.statusCode);
  console.log('Response JSON:', res4.jsonData);

  const pendingAfterMax = await EmailVerificationOTPModel.findOne({ email: testEmail });
  console.log('OTP record deleted after max attempts?', !pendingAfterMax);
  if (pendingAfterMax || res4.statusCode !== 429) {
    throw new Error('Test 4 failed!');
  }

  // TEST 5: Resend OTP (Re-registering first)
  console.log('\n--- TEST 5: Resend OTP and verify cooldown bypass ---');
  const res5_reg = createMockResponse();
  await register(req1, res5_reg);
  
  const pendingNew = await EmailVerificationOTPModel.findOne({ email: testEmail });
  if (pendingNew) {
    pendingNew.lastResentAt = new Date(Date.now() - 70000); // Backdate to bypass cooldown
    await pendingNew.save();
  }

  const res5_resend = createMockResponse();
  await resendOTP(req3, res5_resend);
  console.log('Resend status code:', res5_resend.statusCode);
  console.log('Resend response:', res5_resend.jsonData);
  if (res5_resend.statusCode !== 200) {
    throw new Error('Test 5 failed!');
  }

  // TEST 6: Correct OTP verification
  console.log('\n--- TEST 6: Correct OTP verification ---');
  const recordToVerify = await EmailVerificationOTPModel.findOne({ email: testEmail });
  if (recordToVerify) {
    const salt = await bcrypt.genSalt(10);
    recordToVerify.otpHash = await bcrypt.hash('123456', salt);
    await recordToVerify.save();
  }

  const req6 = {
    body: {
      email: testEmail,
      otp: '123456'
    }
  } as Request;
  const res6 = createMockResponse();

  await verifyEmail(req6, res6);
  console.log('Status code:', res6.statusCode);
  console.log('Response JSON:', res6.jsonData);

  const verifiedUser = await UserModel.findOne({ email: testEmail });
  const pendingAfterSuccess = await EmailVerificationOTPModel.findOne({ email: testEmail });
  console.log('User created in DB?', !!verifiedUser);
  console.log('User emailVerified?', verifiedUser?.emailVerified);
  console.log('OTP record deleted?', !pendingAfterSuccess);

  if (!verifiedUser || !verifiedUser.emailVerified || pendingAfterSuccess || res6.statusCode !== 200) {
    throw new Error('Test 6 failed!');
  }

  // TEST 7: Duplicate Email Registration
  console.log('\n--- TEST 7: Duplicate Email Registration ---');
  const res7 = createMockResponse();
  await register(req1, res7);
  console.log('Status code:', res7.statusCode);
  console.log('Response JSON:', res7.jsonData);
  if (res7.statusCode !== 409) {
    throw new Error('Test 7 failed!');
  }

  console.log('\n===================================================');
  console.log('🎉 SUCCESS: ALL BACKEND OTP INTEGRATION TESTS PASSED!');
  console.log('===================================================');

  await mongoose.connection.close();
};

runTests().catch(async (err) => {
  console.error('❌ Test failed with error:', err);
  await mongoose.connection.close();
  process.exit(1);
});
