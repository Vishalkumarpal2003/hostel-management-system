require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { connectDB, getDBState } = require('./config/db');
const { ensureSeeded } = require('./utils/autoSeed');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const studentRoutes = require('./routes/studentRoutes');
const roomRoutes = require('./routes/roomRoutes');
const feeRoutes = require('./routes/feeRoutes');

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:') ||
        origin.endsWith('.vercel.app') ||
        allowedOrigins.includes(origin)
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', async (req, res, next) => {
  try {
    await connectDB();
    await ensureSeeded();
    const dbState = getDBState();
    return res.status(200).json({
      success: true,
      message: 'Hostel Management System API is running.',
      database: dbState,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

// Ensure database connection & initial seed on every API request (serverless-safe)
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    await ensureSeeded();
    return next();
  } catch (error) {
    return next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/fees', feeRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
