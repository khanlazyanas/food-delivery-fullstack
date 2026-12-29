import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  avatar?: string;
  firebaseUid?: string;
  role: 'customer' | 'admin' | 'driver';
  address?: string;
  otp?: string;
  otpExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema: Schema = new Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, default: '' },
    email: { type: String, lowercase: true, trim: true },
    avatar: { type: String },
    firebaseUid: { type: String },
    role: {
      type: String,
      lowercase: true,
      trim: true,
      enum: ['customer', 'admin', 'driver'],
      default: 'customer',
    },
    address: { type: String },
    otp: { type: String },
    otpExpires: { type: Date },
  },
  { timestamps: true }
);

// Purane database records me 'Admin' jaise capital role ko auto-lowercase karega
userSchema.pre('validate', async function (this: any) {
  if (typeof this.role === 'string') {
    this.role = this.role.toLowerCase().trim();
  }
});

// Sirf valid non-empty phone par uniqueness enforce karega
userSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phone: { $type: 'string', $gt: '' } },
    name: 'phone_unique_non_empty',
  }
);

userSchema.index({ email: 1 });

const User = mongoose.model<IUser>('User', userSchema);

// Purana galat phone_1 unique index drop karo (non-destructive)
export const dropOldPhoneIndex = async () => {
  try {
    const indexes = await User.collection.indexes();
    const oldPhoneIndex = indexes.find(
      (idx) => idx.name === 'phone_1' && idx.unique
    );

    if (oldPhoneIndex) {
      await User.collection.dropIndex('phone_1');
      console.log('✅ Purana unique phone_1 index drop ho gaya');
    }
  } catch (err: any) {
    if (err?.code !== 26 && err?.codeName !== 'NamespaceNotFound') {
      console.warn('Index check warning:', err?.message || err);
    }
  }
};

mongoose.connection.once('open', () => {
  dropOldPhoneIndex();
});

export default User;