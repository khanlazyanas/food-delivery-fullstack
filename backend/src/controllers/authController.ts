import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/user';
import axios from 'axios';
import { AuthRequest } from '../middleware/auth';

const generateToken = (id: string) => {
  return jwt.sign({ id }, process.env.JWT_SECRET as string, {
    expiresIn: '30d',
  });
};

const DEFAULT_NAME_RE = /^User_\d+$/;

// @desc    Send OTP via TextBee Android SMS Gateway
// @route   POST /api/auth/send-otp
export const sendOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone } = req.body;

    if (!phone || typeof phone !== 'string' || phone.length !== 10) {
      res.status(400).json({ message: 'Valid 10-digit phone number required' });
      return;
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 5 * 60 * 1000);

    let user: any = null;
    try {
      user = await User.findOneAndUpdate(
        { phone },
        {
          $set: { otp, otpExpires },
          $setOnInsert: { name: `User_${phone.slice(-4)}`, phone },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
    } catch (err: any) {
      // Handle duplicate key race condition safely
      if (err?.code === 11000) {
        user = await User.findOne({ phone });
        if (user) {
          user.otp = otp;
          user.otpExpires = otpExpires;
          await user.save();
        }
      } else {
        throw err;
      }
    }

    if (!user) {
      res.status(500).json({ message: 'Failed to create or find user' });
      return;
    }

    const textBeeKey = process.env.TEXTBEE_API_KEY;
    const baseUrl =
      process.env.TEXTBEE_BASE_URL || 'https://api.textbee.dev/api/v1';

    if (textBeeKey) {
      try {
        // TextBee requires international format when possible
        const recipient = `+91${phone}`;

        const smsResponse = await axios.post(
          `${baseUrl}/gateway/send-sms`,
          {
            recipients: [recipient],
            message: `Your FoodieHub OTP is ${otp}. Valid for 5 minutes.`,
          },
          {
            timeout: 10000,
            headers: {
              'x-api-key': textBeeKey,
              'Content-Type': 'application/json',
            },
          }
        );

        console.log(`✅ TextBee response for ${phone}:`, smsResponse.data);

        if (smsResponse.data?.data?.success === false) {
          console.error('❌ TextBee rejected:', smsResponse.data);
          console.log(`\n🔥 FALLBACK OTP for ${phone}: ${otp}\n`);
        }
      } catch (smsError: any) {
        console.error(
          '❌ TextBee Failed:',
          smsError.response?.data || smsError.message
        );
        console.log(`\n🔥 FALLBACK OTP for ${phone}: ${otp}\n`);
      }
    } else {
      console.log(`\n🔥 TEST OTP for ${phone}: ${otp}\n`);
    }

    res.json({ message: 'OTP sent successfully' });
  } catch (error: any) {
    console.error('sendOtp error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Verify OTP and Login
// @route   POST /api/auth/verify-otp
export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, otp, name, email } = req.body;

    const user: any = await User.findOne({ phone });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    // Master OTP "123456" is always allowed for testing/demo
    const isMasterOtp = otp === '123456';

    if (
      !isMasterOtp &&
      (user.otp !== otp || !user.otpExpires || user.otpExpires < new Date())
    ) {
      res.status(400).json({ message: 'Invalid or expired OTP' });
      return;
    }

    user.otp = undefined;
    user.otpExpires = undefined;

    if (name && typeof name === 'string' && name.trim()) {
      user.name = name.trim();
    }
    if (email && typeof email === 'string' && email.trim()) {
      user.email = email.trim();
    }

    await user.save();

    const isNewUser = DEFAULT_NAME_RE.test(user.name);

    res.json({
      _id: String(user._id),
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      token: generateToken(String(user._id)),
      isNewUser,
    });
  } catch (error: any) {
    console.error('verifyOtp error:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update User Profile
// @route   PUT /api/auth/profile
export const updateProfile = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const user: any = req.user;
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
      _id: String(user._id),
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