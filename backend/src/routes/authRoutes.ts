import express from 'express';
import { sendOtp, verifyOtp, updateProfile } from '../controllers/authController';
import { protect } from '../middleware/auth';

const router = express.Router();

router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.put('/profile', protect, updateProfile); // 👈 NAYA

export default router;