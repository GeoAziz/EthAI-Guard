const logger = require('../logger');
const { withRequest } = require('../logger');
const { traceMiddleware } = require('../utils/tracing');
const responseWrapper = require('./responseWrapper');

function optRequire(moduleName) {
  try {
    return require(moduleName);
  } catch {
    logger.warn({ module: moduleName }, 'optional_dependency_missing');
    return null;
  }
}

function configureServerMiddleware(app, express, config) {
  const rateLimit = require('express-rate-limit');
  const promClient = require('prom-client');
  const { v4: uuidv4 } = require('uuid');

  configureSecurityMiddleware(app, express, config);
  configureRequestMiddleware(app, config, rateLimit, uuidv4);
  return configureMetricsMiddleware(app, promClient);
}

function configureSecurityMiddleware(app, express, config) {
  const helmet = optRequire('helmet');
  const cors = optRequire('cors');
  const mongoSanitize = optRequire('express-mongo-sanitize');
  const hpp = optRequire('hpp');
  const compression = optRequire('compression');
  const xss = optRequire('xss');

  app.disable('x-powered-by');
  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  if (helmet) {
    app.use(
      helmet({
        contentSecurityPolicy: process.env.DISABLE_CSP === '1' ? false : {
          useDefaults: true,
          directives: {
            defaultSrc: ["'none'"],
            baseUri: ["'none'"],
            formAction: ["'none'"],
            frameAncestors: ["'none'"],
            connectSrc: ["'self'"],
            imgSrc: ["'self'", 'data:'],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
          },
        },
        crossOriginEmbedderPolicy: false,
        crossOriginResourcePolicy: { policy: 'same-site' },
      }),
    );
  }

  if (cors) {
    app.use(
      cors({
        origin: (origin, callback) => {
          if (!origin) {
            return callback(null, true);
          }
          if (config.allowedOrigins.length > 0 && config.allowedOrigins.includes(origin)) {
            return callback(null, true);
          }
          if (process.env.NODE_ENV === 'production') {
            logger.warn({ origin }, 'CORS_blocked_origin');
            return callback(new Error('Not allowed by CORS'));
          }
          return callback(null, true);
        },
        credentials: true,
        methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      }),
    );
  }

  app.use(express.json({ limit: config.jsonLimit }));
  app.use(express.urlencoded({ extended: true, limit: config.jsonLimit }));
  if (hpp) {
    app.use(hpp());
  }
  if (mongoSanitize) {
    app.use(mongoSanitize());
  }
  if (xss) {
    app.use((req, res, next) => {
      if (req.body && typeof req.body === 'object') {
        sanitizeObject(req.body, xss);
      }
      if (req.query && typeof req.query === 'object') {
        sanitizeObject(req.query, xss);
      }
      if (req.params && typeof req.params === 'object') {
        sanitizeObject(req.params, xss);
      }
      next();
    });
  }
  if (compression) {
    app.use(compression());
  }
}

function configureRequestMiddleware(app, config, rateLimit, uuidv4) {
  app.use(
    rateLimit({
      windowMs: config.rateWindowMs,
      max: config.rateMax,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests, slow down' },
      skip: () => (process.env.NODE_ENV === 'test' && process.env.DISABLE_RATE_LIMIT === '1'),
    }),
  );

  app.use((req, res, next) => {
    const requestId = req.headers['x-request-id'] || uuidv4();
    req.headers['x-request-id'] = requestId;
    res.setHeader('X-Request-Id', requestId);
    req.request_id = requestId;
    next();
  });
  app.use(traceMiddleware);
}

function configureMetricsMiddleware(app, promClient) {
  promClient.collectDefaultMetrics({ timeout: 5000 });
  const httpRequestDuration = new promClient.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'route', 'status'],
  });
  const httpRequestCounter = new promClient.Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status'],
  });
  const aiCoreDuration = new promClient.Histogram({
    name: 'ai_core_analysis_seconds',
    help: 'Time spent in ai_core analyze',
    labelNames: ['route'],
  });

  app.get('/metrics', async (req, res) => {
    try {
      res.set('Content-Type', promClient.register.contentType);
      res.end(await promClient.register.metrics());
    } catch {
      res.status(500).end('Failed to collect metrics');
    }
  });

  app.use((req, res, next) => {
    const end = httpRequestDuration.startTimer();
    const route = req.path || 'unknown';
    const start = Date.now();
    res.on('finish', () => {
      const status = String(res.statusCode || 200);
      end({ method: req.method, route, status });
      httpRequestCounter.inc({ method: req.method, route, status });
      const duration = (Date.now() - start) / 1000;
      const log = withRequest(req);
      const levelMeta = { route, status, duration };
      if (duration > (Number(process.env.SLOW_THRESHOLD_MS || 1000) / 1000)) {
        log.warn({ ...levelMeta, status: 'SLOW' }, 'request_finished_slow');
      } else {
        log.info(levelMeta, 'request_finished');
      }
    });
    next();
  });

  app.use(responseWrapper);
  return aiCoreDuration;
}

function sanitizeObject(object, xss) {
  for (const key of Object.keys(object)) {
    if (typeof object[key] === 'string') {
      object[key] = xss(object[key]);
    } else if (typeof object[key] === 'object' && object[key] !== null) {
      sanitizeObject(object[key], xss);
    }
  }
}

module.exports = { configureServerMiddleware };
