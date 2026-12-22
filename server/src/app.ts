import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Db } from 'mongodb';
import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { summaryQuerySchema } from '../../shared/schemas';
import type { Config } from './config';
import { getCollections } from './db';
import { notFound } from './errors';
import type { Logger } from './logger';
import { requireAppHeader } from './middleware/csrf';
import { errorHandler } from './middleware/errorHandler';
import { limitRequests } from './middleware/rateLimit';
import { createSessionCookie, requireSession, type AuthedResponse } from './middleware/session';
import { parse } from './middleware/validate';
import { authRoutes } from './routes/auth';
import { budgetRoutes } from './routes/budgets';
import { transactionRoutes } from './routes/transactions';
import { createAttemptLimiter } from './services/attempts';
import { createBudgetService } from './services/budgets';
import { createSessionService } from './services/sessions';
import { createTransactionService } from './services/transactions';
import { createUserService } from './services/users';

/** Builds the HTTP app around an open database. It neither connects nor listens, so tests can use it. */
export function createApp({ db, config, log }: { db: Db; config: Config; log: Logger }): Express {
  const collections = getCollections(db);
  const sessions = createSessionService(collections, config.sessionTtlMs);
  const transactions = createTransactionService(collections);
  const cookie = createSessionCookie(config);
  const auth = requireSession(cookie, sessions);
  const attempts = createAttemptLimiter(collections);

  const app = express();
  app.set('trust proxy', config.trustProxy);

  app.use(helmet());
  app.use(
    pinoHttp({
      logger: log,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        return res.statusCode >= 400 ? 'warn' : 'info';
      },
      // Query strings hold search text, so only the path is logged.
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, path: String(req.url).split('?')[0] }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
      autoLogging: { ignore: (req) => req.url === '/api/health' },
    }),
  );
  app.use((_req, res, next) => {
    // Financial data must never sit in a shared or browser cache.
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  /** Liveness: the process answers. */
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  /** Readiness: the database answers too. */
  app.get('/api/ready', async (req, res) => {
    try {
      await db.command({ ping: 1 }, { timeoutMS: 2000 });
      res.json({ status: 'ok' });
    } catch (err) {
      req.log.error({ err }, 'readiness check failed');
      res.status(503).json({ status: 'unavailable' });
    }
  });

  const api = express.Router();
  api.use(requireAppHeader);
  api.use(express.json({ limit: '16kb' }));
  api.use(
    '/auth',
    authRoutes({ users: createUserService(collections), sessions, cookie, auth, attempts }),
  );
  api.use(auth, limitRequests());
  api.use('/transactions', transactionRoutes(transactions));
  api.use('/budgets', budgetRoutes(createBudgetService(collections)));
  api.get('/summary', async (req, res: AuthedResponse) => {
    const { month } = parse(summaryQuerySchema, req.query);
    res.json(await transactions.summarize(res.locals.userId, month));
  });

  app.use('/api/v1', api);
  app.use(() => {
    throw notFound('Endpoint');
  });
  app.use(errorHandler);
  return app;
}
