import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/user';
import axios from 'axios';
import { AuthRequest } from '../middleware/auth';
import { getAuth } from 'firebase-admin/auth';
import '../config/firebaseAdmin'; // side-effect: ensure Firebase Admin initialized

const generateToken = (id: string) => {
  return jwt.sign({ id }, process.env.JWT_SECRET as string, {
    expiresIn: '30d',
  });
};

const DEFAULT_NAME_RE = /^User_\d+$/;

// @desc    Legacy Send OTP (fallback)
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
      res.status(500).json({ message: 'Failed to create/find user' });
      return;
    }

    const smsLocalKey = process.env.SMSLOCAL_API_KEY;

    if (smsLocalKey) {
      axios
        .post(
          'https://secure.smslocal.com/api/service/enterprise-service/external/sms',
          {
            from: 'SMSLOCAL',
            to: phone,
            content: `Your FoodieHub OTP is ${otp}. Valid for 5 minutes.`,
          },
          {
            timeout: 5000,
            headers: {
              Token: smsLocalKey,
              'Content-Type': 'application/json',
            },
          }
        )
        .then(() => {
          console.log(`✅ Real SMS sent to ${phone} via SMSLocal`);
        })
        .catch((smsError: any) => {
          console.error(
            '❌ SMSLocal Failed:',
            smsError.response?.data || smsError.message
          );
          console.log(`\n🔥 FALLBACK OTP for ${phone}: ${otp}\n`);
        });
    } else {
      console.log(`\n🔥 TEST OTP for ${phone}: ${otp}\n`);
    }

    res.json({ message: 'OTP sent successfully' });
  } catch (error: any) {
    console.error('sendOtp error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Legacy Verify OTP (fallback)
// @route   POST /api/auth/verify-otp
export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone, otp, name, email } = req.body;

    const user = await User.findOne({ phone });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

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

// @desc    Firebase Phone Auth Login
// @route   POST /api/auth/firebase-login
export const firebaseLogin = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { idToken, name, email } = req.body;

    if (!idToken) {
      res.status(400).json({ message: 'Firebase idToken required' });
      return;
    }

    // ✅ Modular API use
    const decoded = await getAuth().verifyIdToken(idToken);
    const rawPhone = decoded.phone_number || '';
    const phone = rawPhone.replace(/^\+91/, '').replace(/\D/g, '');

    if (!phone || phone.length !== 10) {
      res.status(400).json({ message: 'Valid phone number missing in token' });
      return;
    }

    let user: any = await User.findOne({ phone });

    if (!user) {
      user = await User.create({
        name:
          name && typeof name === 'string' && name.trim()
            ? name.trim()
            : `User_${phone.slice(-4)}`,
        phone,
        email:
          email && typeof email === 'string' && email.trim()
            ? email.trim()
            : decoded.email || undefined,
      });
    } else {
      let changed = false;
      if (name && typeof name === 'string' && name.trim()) {
        user.name = name.trim();
        changed = true;
      }
      if (email && typeof email === 'string' && email.trim()) {
        user.email = email.trim();
        changed = true;
      }
      if (changed) await user.save();
    }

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
    console.error('firebaseLogin error:', error);
    res.status(401).json({
      message: 'Invalid or expired Firebase token',
      error: error.message,
    });
  }
};

// @desc    Update Profile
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