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

// 👇 Apne Admin Google account(s) ke emails yahan daalo (comma se multiple bhi daal sakte ho)
const ADMIN_EMAILS = [
  "anaskhan995620@gmail.com", // <-- Yahan apna Google email daalo
];

// @desc    Verify Firebase Google ID Token and Login / Register User
// @route   POST /api/auth/google
export const googleAuth = async (req: Request, res: Response): Promise<void> => {
  try {
    const { idToken } = req.body;

    if (!idToken || typeof idToken !== 'string') {
      res.status(400).json({ message: 'Firebase ID token is required' });
      return;
    }

    // 1. Firebase Admin se Google token verify karo
    const decodedToken = await firebaseAuth.verifyIdToken(idToken);
    const email = decodedToken.email?.toLowerCase().trim();
    const name = decodedToken.name?.trim();
    const picture = decodedToken.picture;
    const uid = decodedToken.uid;

    if (!email) {
      res.status(400).json({ message: 'Email not found in Google account' });
      return;
    }

    const isAdminEmail = ADMIN_EMAILS.map((e) => e.toLowerCase().trim()).includes(email);

    // 2. MongoDB me user find ya create karo
    let user: any = await User.findOne({
      $or: [{ email }, { firebaseUid: uid }],
    });

    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      user = await User.create({
        name: name || email.split('@')[0],
        email,
        avatar: picture || undefined,
        firebaseUid: uid,
        phone: '',
        role: isAdminEmail ? 'admin' : 'customer', // 👈 Auto-admin if email matches
      });
    } else {
      let updated = false;
      if (!user.firebaseUid) {
        user.firebaseUid = uid;
        updated = true;
      }
      if (!user.avatar && picture) {
        user.avatar = picture;
        updated = true;
      }
      if (name && (!user.name || DEFAULT_NAME_RE.test(user.name))) {
        user.name = name;
        updated = true;
      }
      // 👇 Agar pehle se bana hua user whitelisted admin email se login kare to role update kar do
      if (isAdminEmail && user.role !== 'admin') {
        user.role = 'admin';
        updated = true;
      }
      if (updated) await user.save();
    }

    res.json({
      _id: String(user._id),
      name: user.name,
      phone: user.phone || '',
      email: user.email || '',
      avatar: user.avatar || '',
      role: user.role,
      token: generateToken(String(user._id)),
      isNewUser,
    });
  } catch (error: any) {
    console.error('googleAuth error:', error?.code || error?.message);
    res.status(401).json({ message: 'Invalid or expired Google token' });
  }
};

// @desc    Verify Firebase Phone ID Token and Login / Register User
// @route   POST /api/auth/verify-otp
export const verifyOtp = async (req: Request, res: Response): Promise<void> => {
  try {
    const { idToken, name, email } = req.body;

    if (!idToken || typeof idToken !== 'string') {
      res.status(400).json({ message: 'Firebase ID token is required' });
      return;
    }

    const decodedToken = await firebaseAuth.verifyIdToken(idToken);
    const rawPhone = decodedToken.phone_number;

    if (!rawPhone) {
      res.status(400).json({ message: 'Phone number not found in token' });
      return;
    }

    const phone = rawPhone.replace(/^\+91/, '').slice(-10);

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
            ? email.trim().toLowerCase()
            : undefined,
      });
    } else {
      let updated = false;
      if (name && typeof name === 'string' && name.trim()) {
        user.name = name.trim();
        updated = true;
      }
      if (email && typeof email === 'string' && email.trim()) {
        user.email = email.trim().toLowerCase();
        updated = true;
      }
      if (updated) await user.save();
    }

    const isNewUser = DEFAULT_NAME_RE.test(user.name);

    res.json({
      _id: String(user._id),
      name: user.name,
      phone: user.phone || '',
      email: user.email || '',
      avatar: user.avatar || '',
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

    const { name, email, phone, address } = req.body;

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ message: 'Name cannot be empty' });
        return;
      }
      user.name = name.trim();
    }

    if (email !== undefined) {
      user.email = typeof email === 'string' ? email.trim().toLowerCase() : email;
    }

    if (phone !== undefined && typeof phone === 'string') {
      const cleanedPhone = phone.replace(/\D/g, '').slice(-10);
      if (cleanedPhone && cleanedPhone.length !== 10) {
        res.status(400).json({ message: 'Enter valid 10-digit phone number' });
        return;
      }
      if (cleanedPhone) {
        const existing = await User.findOne({
          phone: cleanedPhone,
          _id: { $ne: user._id },
        });
        if (existing) {
          res.status(400).json({ message: 'Phone number already in use' });
          return;
        }
      }
      user.phone = cleanedPhone;
    }

    if (address !== undefined) user.address = address;

    await user.save();

    res.json({
      _id: String(user._id),
      name: user.name,
      phone: user.phone || '',
      email: user.email || '',
      avatar: user.avatar || '',
      role: user.role,
      address: user.address,
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};