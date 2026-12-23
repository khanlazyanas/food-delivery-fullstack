import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  id: string;
  name: string;
  phone: string;
  email?: string;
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
    phone: { type: String, required: true, unique: true },
    email: { type: String, sparse: true },
    role: {
      type: String,
      enum: ['customer', 'admin', 'driver'],
      default: 'customer',
    },
    address: { type: String },
    otp: { type: String },
    otpExpires: { type: Date },
  },
  { timestamps: true }
);

// Sirf non-empty email par unique index (null/empty duplicate allowed)
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: 'string', $gt: '' } },
    name: 'email_unique_non_empty',
  }
);

const User = mongoose.model<IUser>('User', userSchema);

// Purane DB se unique email_1 index hatao (E11000 fix)
export const cleanupUserIndexes = async () => {
  try {
    const indexes = await User.collection.indexes();
    const oldUniqueEmail = indexes.find(
      (idx) => idx.name === 'email_1' && idx.unique
    );
    if (oldUniqueEmail) {
      await User.collection.dropIndex('email_1');
      console.log('✅ Dropped old unique email_1 index');
    }
    await User.syncIndexes();
  } catch (err: any) {
    if (err?.code !== 26 && err?.codeName !== 'NamespaceNotFound') {
      console.warn('Index cleanup warning:', err?.message || err);
    }
  }
};

// DB connect hote hi cleanup ek baar chalao
mongoose.connection.once('open', () => {
  cleanupUserIndexes();
});

export default User;