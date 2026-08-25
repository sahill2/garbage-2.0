import { Router } from 'express';
import { register, login, getMe, updateProfile, getDrivers, verifyEmail, resendOTP } from '../controllers/authController';
import { authenticateJWT } from '../middleware/auth';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/verify-email', verifyEmail);
router.post('/resend-otp', resendOTP);
router.get('/me', authenticateJWT, getMe);
router.put('/profile', authenticateJWT, updateProfile);
router.get('/drivers', authenticateJWT, getDrivers);

export default router;
