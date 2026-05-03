import express from 'express';
import 'express-async-errors';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { errorMiddleware } from './shared/middleware/error.middleware';
import authRoutes from './modules/auth/auth.routes';
import jobRoutes from './modules/jobs/job.routes';
import clearingRoutes from './modules/clearing/clearing.routes';
import transportRoutes from './modules/transport/transport.routes';
import returnRoutes from './modules/returns/return.routes';
import financeRoutes from './modules/finance/finance.routes';

const app = express();

// Global Middlewares
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Routes
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/jobs', jobRoutes);
app.use('/api/v1/clearing', clearingRoutes);
app.use('/api/v1/transport', transportRoutes);
app.use('/api/v1/returns', returnRoutes);
app.use('/api/v1/finance', financeRoutes);

// Error Handling (Must be last)
app.use(errorMiddleware);

export default app;
