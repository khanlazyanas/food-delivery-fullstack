import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/user'; 
import axios from "axios";

// Token generate karne ka function
const generateToken = (id: string) => {
  return jwt.sign({ id }, process.env.JWT_SECRET as string, {
    expiresIn: '30d',
  });
};

// @desc    Send OTP
// @route   POST /api/auth/send-otp
export const sendOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone } = req.body;

    if (!phone || phone.length !== 10) {
      res.status(400).json({ message: 'Valid 10-digit phone number required' });
      return;
    }

    // User dhundo ya naya banao
    let user = await User.findOne({ phone });
    if (!user) {
      user = await User.create({
        name: `User_${phone.slice(-4)}`,
        phone,
      });
    }

    // 6-digit OTP generate karo
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Database me save karo (5 min ke liye)
    user.otp = otp;
    user.otpExpires = new Date(Date.now() + 5 * 60 * 1000); 
    await user.save();

    // 👇 REAL SMS SENDING LOGIC (Fast2SMS Quick Route)
    const apiKey = process.env.FAST2SMS_API_KEY;
    
    if (apiKey) {
      try {
        await axios.get(`https://www.fast2sms.com/dev/bulkV2`, {
          params: {
            authorization: apiKey,
            route: 'q', // 👈 Quick SMS Route (DLT Not Required)
            message: `Your FoodieHub OTP is ${otp}. Valid for 5 minutes.`, // 👈 Message body
            numbers: phone,
          }
        });
        console.log(`✅ Real SMS sent to ${phone}`);
      } catch (smsError) {
        console.error("❌ SMS Sending Failed:", smsError);
        // Agar SMS fail ho jaye toh console me OTP print kardo testing ke liye
        console.log(`\n🔥 FALLBACK OTP for ${phone}: ${otp}\n`);
      }
    } else {
      // Agar API key nahi hai, toh console me print karo
      console.log(`\n🔥 TEST OTP for ${phone}: ${otp}\n`);
    }

    res.json({ message: 'OTP sent successfully' });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Verify OTP & Login
// @route   POST /api/auth/verify-otp
export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, otp, name, email } = req.body;

    const user = await User.findOne({ phone });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    // OTP validity check
    if (user.otp !== otp || !user.otpExpires || user.otpExpires < new Date()) {
      res.status(400).json({ message: 'Invalid or expired OTP' });
      return;
    }

    // OTP clear karo
    user.otp = undefined;
    user.otpExpires = undefined;

    // Signup details save karo
    if (name) user.name = name;
    if (email) user.email = email;
    
    await user.save();

    res.json({
      _id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      token: generateToken(user.id),
    });

  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};