import express from 'express';
import { verifyOtp, updateProfile } from '../controllers/authController';
import { protect } from '../middleware/auth';

const router = express.Router();

router.post('/verify-otp', verifyOtp);
router.put('/profile', protect, updateProfile);

export default router;