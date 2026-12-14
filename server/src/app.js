import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pool } from './db.js';
import authRoutes from './routes/auth.js';
import patientRoutes from './routes/patients.js';
import scheduleRoutes from './routes/schedule.js';
import visitRoutes from './routes/visits.js';
import billingRoutes from './routes/billing.js';
import ownerAdminRoutes from './routes/ownerAdmin.js';
import { requireAuth } from './middleware/auth.js';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/api/health', async (_req, res) => {
  try {
    await pool.execute('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'db_error', message: err.message });
  }
});

app.get('/api/catalog', requireAuth, async (_req, res, next) => {
  try {
    const [items] = await pool.execute(
      'SELECT id, catalog_code, name, category, default_fee FROM treatment_catalog WHERE is_active = 1 ORDER BY id ASC'
    );
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api', scheduleRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/owner', ownerAdminRoutes);

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error('[API ERROR]', err);
  res.status(status).json({
    error: status >= 500 ? 'Internal server error. Please try again.' : err.message
  });
});

export default app;
