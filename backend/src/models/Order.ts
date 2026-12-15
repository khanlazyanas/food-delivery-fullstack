import mongoose, { Document, Schema } from 'mongoose';

export interface IOrder extends Document {
  user: mongoose.Types.ObjectId | string;
  customer: {
    name: string;
    phone: string;
    address: string;
    city: string;
    pincode: string;
    instructions?: string;
  };
  items: {
    name: string;
    quantity: number;
    price: number;
    finalPrice?: number;
    image: string;
  }[];
  orderType: 'delivery' | 'pickup';
  paymentMethod: 'cod' | 'online';
  paymentStatus: 'pending' | 'paid' | 'refunded';
  status: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  driver?: mongoose.Types.ObjectId | string;
  driverInfo?: {
    id?: string;
    name: string;
    phone: string;
    vehicleNumber?: string;
    vehicleType?: string;
    rating?: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    user: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    customer: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      city: { type: String, required: true },
      pincode: { type: String, required: true },
      instructions: { type: String },
    },
    items: [
      {
        name: { type: String, required: true },
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
        finalPrice: { type: Number },
        image: { type: String, required: true },
      },
    ],
    orderType: { type: String, enum: ['delivery', 'pickup'], default: 'delivery' },
    paymentMethod: { type: String, enum: ['cod', 'online'], default: 'cod' },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'refunded'], default: 'pending' },
    status: { type: String, default: 'placed' },
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    driver: { type: Schema.Types.ObjectId, ref: 'Driver' },
    driverInfo: {
      id: { type: String },
      name: { type: String },
      phone: { type: String },
      vehicleNumber: { type: String },
      vehicleType: { type: String },
      rating: { type: Number },
    },
  },
  { timestamps: true }
);

const Order = mongoose.model<IOrder>('Order', orderSchema);
export default Order;