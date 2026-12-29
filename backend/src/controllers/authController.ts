import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/user';
import { firebaseAuth } from '../config/firebaseAdmin';
import { AuthRequest } from '../middleware/auth';

const generateToken = (id: string) => {
  return jwt.sign({ id }, process.env.JWT_SECRET as string, {
    expiresIn: '30d',
  });
};

const DEFAULT_NAME_RE = /^User_\d+$/;

// @desc    Verify Firebase ID Token and Login / Register User
// @route   POST /api/auth/verify-otp
export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { idToken, name, email } = req.body;

    if (!idToken || typeof idToken !== 'string') {
      res.status(400).json({ message: 'Firebase ID token is required' });
      return;
    }

    // 1. Firebase se token verify karo
    const decodedToken = await firebaseAuth.verifyIdToken(idToken);
    const rawPhone = decodedToken.phone_number; // e.g., "+919876543210"

    if (!rawPhone) {
      res.status(400).json({ message: 'Phone number not found in token' });
      return;
    }

    // "+91" hata kar 10-digit number nikalo (MongoDB format match karne ke liye)
    const phone = rawPhone.replace(/^\+91/, '').slice(-10);

    // 2. MongoDB me user find ya create karo
    let user: any = await User.findOne({ phone });

    if (!user) {
      user = await User.create({
        phone,
        name:
          name && typeof name === 'string' && name.trim()
            ? name.trim()
            : `User_${phone.slice(-4)}`,
        email:
          email && typeof email === 'string' && email.trim()
            ? email.trim()
            : undefined,
      });
    } else {
      let updated = false;
      if (name && typeof name === 'string' && name.trim()) {
        user.name = name.trim();
        updated = true;
      }
      if (email && typeof email === 'string' && email.trim()) {
        user.email = email.trim();
        updated = true;
      }
      if (updated) await user.save();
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
    console.error('verifyOtp error:', error?.code || error?.message);
    res.status(401).json({ message: 'Invalid or expired Firebase token' });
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