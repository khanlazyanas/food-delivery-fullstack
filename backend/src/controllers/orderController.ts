import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Order from '../models/Order';
import Driver from '../models/Driver';

// @desc    Create new order
// @route   POST /api/orders
export const addOrderItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      customer,
      items,
      orderType,
      paymentMethod,
      subtotal,
      deliveryFee,
      tax,
      total,
      user,
    } = req.body;

    if (items && items.length === 0) {
      res.status(400).json({ message: 'No order items' });
      return;
    }

    const order = new Order({
      user,
      customer,
      items,
      orderType,
      paymentMethod,
      subtotal,
      deliveryFee,
      tax,
      total,
      paymentStatus: paymentMethod === 'online' ? 'paid' : 'pending',
    });

    const createdOrder = await order.save();
    res.status(201).json(createdOrder);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all orders (For Admin)
// @route   GET /api/orders
export const getOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const orders = await Order.find({}).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update order status + driver assignment (Admin/Driver)
// @route   PUT /api/orders/:id/status
export const updateOrderStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, driverId, driverInfo } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    if (status) {
      order.status = status;

      if (status === 'cancelled' && order.paymentStatus === 'paid') {
        order.paymentStatus = 'refunded';
      }
    }

    // 👇 driverId ya driverInfo.id dono support
    const effectiveDriverId = driverId || driverInfo?.id;

    if (effectiveDriverId && mongoose.Types.ObjectId.isValid(effectiveDriverId)) {
      const driver = await Driver.findById(effectiveDriverId);
      if (driver) {
        order.driver = driver._id as any;
        order.driverInfo = {
          id: driver._id.toString(),
          name: driver.name,
          phone: driver.phone,
          vehicleNumber: driver.vehicleNumber,
          vehicleType: driver.vehicleType,
          rating: driver.rating,
        };
      } else {
        order.driver = new mongoose.Types.ObjectId(effectiveDriverId);
        if (driverInfo) order.driverInfo = driverInfo;
      }
    } else if (driverInfo) {
      order.driverInfo = driverInfo;
    }

    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Driver login (by phone)
// @route   POST /api/orders/driver/login
export const driverLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { phone } = req.body;
    if (!phone || phone.length !== 10) {
      res.status(400).json({ message: 'Valid 10-digit phone required' });
      return;
    }

    const driver = await Driver.findOne({ phone });
    if (!driver) {
      res.status(404).json({ message: 'Driver not found. Contact admin.' });
      return;
    }

    res.json({
      ...driver.toObject(),
      id: driver._id.toString(),
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get orders assigned to a driver
// @route   GET /api/orders/driver/:driverId
export const getDriverOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawId = req.params.driverId;
    const driverId = Array.isArray(rawId) ? rawId[0] : rawId;

    if (!driverId || !mongoose.Types.ObjectId.isValid(driverId)) {
      res.status(400).json({ message: 'Invalid driver ID' });
      return;
    }

    const orders = await Order.find({
      driver: new mongoose.Types.ObjectId(driverId),
    } as any).sort({ createdAt: -1 });

    res.json(orders);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};