import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import connectDB from './config/db';
import authRoutes from './routes/authRoutes';
import menuRoutes from './routes/menuRoutes';
import orderRoutes from './routes/orderRoutes';
import bookingRoutes from './routes/bookingRoutes';
import eventRoutes from './routes/eventRoutes';
import tripRoutes from './routes/tripRoutes';
import celebrationRoutes from './routes/celebrationRoutes';

// Load env vars
dotenv.config();

// Connect to database
connectDB();

const app = express();

// ✅ Allowed Frontend Origins
const allowedOrigins = [
  "https://food-delivery-fullstack-beta.vercel.app",      
  "https://food-delivery-fullstack-m2om-omega.vercel.app", 
  "http://localhost:3000",                                 
];

// ✅ Fixed CORS Middleware
app.use(
  cors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void
    ) => {
      // Postman/curl/server-to-server requests (no origin) allow
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.error(`❌ CORS blocked for origin: ${origin}`);
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
  })
);

app.use(express.json());

// Basic Test Route
app.get('/', (req: Request, res: Response) => {
  res.send('FoodieHub Backend API is running... 🚀');
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/celebrations', celebrationRoutes);

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});