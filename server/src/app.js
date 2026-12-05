const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { env } = require('./config/env');
const { getDatabaseStatus } = require('./config/db');
const { globalLimiter } = require('./middleware/rateLimits');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.trustProxy) app.set('trust proxy', env.trustProxy);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // No Origin header = same-origin or a server-to-server call (curl, health checks).
        if (!origin || env.clientOrigins.includes(origin)) return cb(null, true);
        cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
      exposedHeaders: ['Content-Disposition'],
      maxAge: 600,
    })
  );
  if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));
  app.use(
    express.json({
      limit: '20kb',
      verify: (req, res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use('/api', globalLimiter);

  app.get('/api/health', (req, res) => {
    const database = getDatabaseStatus();
    const success = database === 'connected';
    res.status(success ? 200 : 503).json({
      ok: success,
      success,
      server: 'running',
      database,
    });
  });
  app.use('/api/public', require('./routes/public'));
  app.use('/api/webhooks', require('./routes/webhooks'));
  app.use('/api/admin/auth', require('./routes/adminAuth'));
  app.use('/api/admin', require('./routes/admin'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
