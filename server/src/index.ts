import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { resolveCorsOrigin } from './lib/cors';
import { serverTimingMiddleware } from './lib/httpCache';
import { authRouter } from './routes/auth.routes';
import { userRouter } from './routes/user.routes';
import { groupRouter } from './routes/group.routes';
import { expenseRouter } from './routes/expense.routes';
import { settlementRouter } from './routes/settlement.routes';
import { budgetRouter } from './routes/budget.routes';
import { activityRouter } from './routes/activity.routes';
import { dashboardRouter } from './routes/dashboard.routes';
import { friendRouter } from './routes/friend.routes';
import { notificationRouter } from './routes/notification.routes';
import { healthRouter } from './routes/health.routes';
import { adminRouter } from './routes/admin.routes';
import { recurringRouter } from './routes/recurring.routes';
import { fxRouter } from './routes/fx.routes';
import { exportRouter } from './routes/export.routes';
import { financeRouter } from './routes/finance.routes';
import { importRouter } from './routes/import.routes';
import { receiptRouter } from './routes/receipt.routes';

dotenv.config();

// =============================================================================
// REQUIRED ENV VALIDATION — fail fast if critical secrets are missing
// =============================================================================
const REQUIRED_ENV = ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`❌ FATAL: Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// =============================================================================
// SECURITY MIDDLEWARE
// =============================================================================

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

app.use(cors({
  origin: resolveCorsOrigin(),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'idempotency-key',
    'Idempotency-Key',
    'x-client-version',
    'x-requested-with',
    'Accept',
  ],
}));

// Unthrottled health check
app.use('/api/health', healthRouter);

// Rate limiting - Relaxed in dev to prevent 429 during active development/HMR, 2500 in prod
const isDev = process.env.NODE_ENV !== 'production';
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 10000 : 2500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS',
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// =============================================================================
// GENERAL MIDDLEWARE
// =============================================================================

app.use(compression());
app.use(serverTimingMiddleware);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// =============================================================================
// ROUTES
// =============================================================================
app.use('/api/auth', authRouter);
app.use('/api/users', userRouter);
app.use('/api/groups', groupRouter);
app.use('/api/expenses', expenseRouter);
app.use('/api/settlements', settlementRouter);
app.use('/api/budgets', budgetRouter);
app.use('/api/activities', activityRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/friends', friendRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/admin', adminRouter);
app.use('/api/recurring', recurringRouter);
app.use('/api/fx', fxRouter);
app.use('/api/export', exportRouter);
app.use('/api/finance', financeRouter);
app.use('/api/import', importRouter);
app.use('/api/receipts', receiptRouter);

// =============================================================================
// ERROR HANDLING
// =============================================================================

app.use(notFoundHandler);
app.use(errorHandler);

// =============================================================================
// SERVER START & REAL-TIME SOCKET.IO
// =============================================================================
import http from 'http';
import { initSocket } from './lib/socket';
import { startDailyPulseScheduler } from './lib/scheduler';

const httpServer = http.createServer(app);
initSocket(httpServer);

import prisma, { warmPrismaConnection } from './lib/prisma';

httpServer.listen(PORT, () => {
  warmPrismaConnection();
  startDailyPulseScheduler();
  console.log(`
  ╔═══════════════════════════════════════════════╗
  ║                                               ║
  ║   🚀 FairShare API Server & Socket.io         ║
  ║   Running on port ${PORT}                        ║
  ║   Environment: ${process.env.NODE_ENV || 'development'}               ║
  ║                                               ║
  ╚═══════════════════════════════════════════════╝
  `);
});

// =============================================================================
// GRACEFUL SHUTDOWN — drain Prisma connections on Docker/K8s stop signals
// =============================================================================

const gracefulShutdown = async (signal: string) => {
  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);
  await prisma.$disconnect();
  process.exit(0);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export default app;
