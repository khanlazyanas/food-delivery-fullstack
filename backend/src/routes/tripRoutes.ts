import express from 'express';
import {
  getDrivers,
  createDriver,
  toggleDriverStatus,
  getTrips,
  createTrip,
  assignDriverToTrip,
  updateTripStatus,
  getDriverTrips,
} from '../controllers/tripController';

const router = express.Router();

// Driver routes (pehle rakho taaki /driver/... match ho)
router.get('/drivers', getDrivers);
router.post('/drivers', createDriver);
router.put('/drivers/:id/toggle', toggleDriverStatus);
router.get('/driver/:driverId', getDriverTrips);

// Trip routes
router.route('/').post(createTrip).get(getTrips);
router.put('/:id/status', updateTripStatus);
router.put('/:id/assign', assignDriverToTrip);

export default router;