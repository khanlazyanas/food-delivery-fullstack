import express from 'express';
import {
  addOrderItems,
  getOrders,
  updateOrderStatus,
  driverLogin,
  getDriverOrders,
} from '../controllers/orderController';

const router = express.Router();

// Driver routes (before /:id)
router.post('/driver/login', driverLogin);
router.get('/driver/:driverId', getDriverOrders);

router.route('/').post(addOrderItems).get(getOrders);
router.route('/:id/status').put(updateOrderStatus);

export default router;