import express from 'express';
import { sendOtp, verifyOtp, updateProfile, firebaseLogin } from '../controllers/authController';
import { protect } from '../middleware/auth';

const router = express.Router();

router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/firebase-login', firebaseLogin); 
router.put('/profile', protect, updateProfile); 

export default router;