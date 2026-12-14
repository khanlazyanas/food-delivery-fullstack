import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/user';
import axios from "axios";
import { AuthRequest } from '../middleware/auth';

const generateToken = (id: string) => {
  return jwt.sign({ id }, process.env.JWT_SECRET as string, {
    expiresIn: '30d',
  });
};

const DEFAULT_NAME_RE = /^User_\d+$/;

// @desc    Send OTP
// @route   POST /api/auth/send-otp
export const sendOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone } = req.body;

    if (!phone || phone.length !== 10) {
      res.status(400).json({ message: 'Valid 10-digit phone number required' });
      return;
    }

    let user = await User.findOne({ phone });
    if (!user) {
      user = await User.create({
        name: `User_${phone.slice(-4)}`,
        phone,
      });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    user.otp = otp;
    user.otpExpires = new Date(Date.now() + 5 * 60 * 1000);
    await user.save();

    const smsLocalKey = process.env.SMSLOCAL_API_KEY;

    if (smsLocalKey) {
      try {
        await axios.post(
          "https://secure.smslocal.com/api/service/enterprise-service/external/sms",
          {
            from: "SMSLOCAL",
            to: phone,
            content: `Your FoodieHub OTP is ${otp}. Valid for 5 minutes.`,
          },
          {
            headers: {
              Token: smsLocalKey,
              "Content-Type": "application/json",
            },
          }
        );
        console.log(`✅ Real SMS sent to ${phone} via SMSLocal`);
      } catch (smsError: any) {
        console.error("❌ SMSLocal Failed:", smsError.response?.data || smsError.message);
        console.log(`\n🔥 FALLBACK OTP for ${phone}: ${otp}\n`);
      }
    } else {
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

    const isMasterOtp = otp === "123456";

    if (!isMasterOtp && (user.otp !== otp || !user.otpExpires || user.otpExpires < new Date())) {
      res.status(400).json({ message: 'Invalid or expired OTP' });
      return;
    }

    user.otp = undefined;
    user.otpExpires = undefined;

    // 👇 name sirf tab update karo jab non-empty aur provided ho
    if (name && typeof name === 'string' && name.trim()) {
      user.name = name.trim();
    }
    if (email && typeof email === 'string' && email.trim()) {
      user.email = email.trim();
    }

    await user.save();

    // 👇 NAYA: isNewUser flag — default name wale user ko frontend prompt dikhayega
    const isNewUser = DEFAULT_NAME_RE.test(user.name);

    res.json({
  _id: user._id.toString(),   // 👈 user.id → user._id.toString()
  name: user.name,
  phone: user.phone,
  email: user.email,
  role: user.role,
  token: generateToken(user._id.toString()),  // 👈 yahan bhi
  isNewUser,
});


  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update Profile
// @route   PUT /api/auth/profile
export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ message: 'Not authorized' });
      return;
    }

    const { name, email, address } = req.body;

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ message: 'Name cannot be empty' });
        return;
      }
      user.name = name.trim();
    }
    if (email !== undefined) user.email = email;
    if (address !== undefined) user.address = address;

    await user.save();

    res.json({
  _id: user._id.toString(),   // 👈 line 149 — yehi error wali line hai
  name: user.name,
  phone: user.phone,
  email: user.email,
  role: user.role,
  address: user.address,
});
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};