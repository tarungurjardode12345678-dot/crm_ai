const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const connectDB = require('./config/db');

// Route files
const authRoutes = require('./routes/authRoutes');
const customerRoutes = require('./routes/customerRoutes');
const crmRoutes = require('./routes/crmRoutes');
const salesRoutes = require('./routes/salesRoutes');
const salesManagerRoutes = require('./routes/salesManagerRoutes');
const businessAdminRoutes = require('./routes/businessAdminRoutes');
const businessOwnerRoutes = require('./routes/businessOwnerRoutes');
const platformAdminRoutes = require('./routes/platformAdminRoutes');
const publicRoutes = require('./routes/publicRoutes');

const app = express();

// Trust Vercel / reverse proxy X-Forwarded-For headers for accurate rate-limiting
app.set('trust proxy', 1);
app.disable('x-powered-by');

// High-concurrency security & performance middlewares
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(compression());

// CORS configuration driven by environment variable
const allowedOrigins = (process.env.CLIENT_URL || '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (
      !origin ||
      allowedOrigins.includes('*') ||
      allowedOrigins.includes(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error('CORS policy: Origin not allowed'), false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Prevent NoSQL operator injection ($gt, $ne, etc.)
app.use(mongoSanitize());

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests from this IP, please try again after 15 minutes' }
});

// Stricter rate limiter on authentication endpoints to prevent brute-force attacks
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts, please try again later.' }
});

app.use('/api', apiLimiter);
app.use('/api/v1/auth', authLimiter);
app.use('/api/v1/platform-admin/login', authLimiter);
app.use('/api/v1/platform-admin/setup-status', authLimiter);
app.use('/api/v1/platform-admin/register', authLimiter);

// Ensure MongoDB connection is ready before executing any API route (serverless cold-start safe)
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('[DB Middleware Error]', err.message);
    res.status(503).json({
      success: false,
      message: 'Database connection temporarily unavailable. Please try again.'
    });
  }
});

// Root & Health endpoints
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'online',
    service: 'Enterprise CRM High-Concurrency Core API',
    environment: process.env.NODE_ENV || 'production'
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'online',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'Enterprise CRM High-Concurrency Core API'
  });
});

// Mount API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/platform-admin', platformAdminRoutes);
app.use('/api/v1/public', publicRoutes);
app.use('/api/v1/customers', customerRoutes);
app.use('/api/v1/crm', crmRoutes);
app.use('/api/v1/sales', salesRoutes);
app.use('/api/v1/sales-manager', salesManagerRoutes);
app.use('/api/v1/business-admin', businessAdminRoutes);
app.use('/api/v1/business-owner', businessOwnerRoutes);

// 404 Handler for unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Central Error Handler (never expose stack traces in production)
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  if (process.env.NODE_ENV !== 'production') {
    console.error(err.stack);
  }
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Start local HTTP server only when executed directly (not inside Vercel serverless runtime)
if (!process.env.VERCEL && require.main === module) {
  connectDB().catch((err) => {
    console.error('[Startup DB Error]', err.message);
    process.exit(1);
  });

  const PORT = process.env.PORT || 5000;
  const server = app.listen(PORT, () => {
    console.log(`[Server] Enterprise CRM Backend running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });

  process.on('unhandledRejection', (err) => {
    console.error(`[Unhandled Rejection] ${err.message}`);
    server.close(() => process.exit(1));
  });
}

module.exports = app;
