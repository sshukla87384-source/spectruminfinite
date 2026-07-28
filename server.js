'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');

const dbmod = require('./db');
const site = require('./content/site');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

/* ---------------------------------------------------------------- platform */
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(express.urlencoded({ extended: false, limit: '256kb' }));
app.use(express.json({ limit: '256kb' }));
app.use(cookieParser());
app.use('/static', express.static(path.join(__dirname, 'public'), {
  maxAge: isProd ? '7d' : 0,
}));

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (isProd && !process.env.SESSION_SECRET) {
  console.warn('[warn] SESSION_SECRET is not set. Sessions will not survive a restart.');
}
app.use(session({
  name: 'si.sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 1000 * 60 * 60 * 8,
  },
}));

/* Baseline security headers. Kept explicit rather than pulling in helmet so
   there is one obvious place to adjust the CSP when fonts or CDNs change. */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "script-src 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
  ].join('; '));
  next();
});

/* ------------------------------------------------------------------- CSRF */
/* Double-submit token. Generated per session, required on every non-GET. */
app.use((req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrf;
  next();
});
function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sent = req.body?._csrf || req.get('x-csrf-token');
  if (sent && req.session.csrf && sent === req.session.csrf) return next();
  return res.status(403).render('error', {
    title: 'Request rejected', code: 403,
    message: 'That form was submitted with a stale security token. Reload the page and try again.',
  });
}

/* ---------------------------------------------------------- view defaults */
app.use((req, res, next) => {
  res.locals.brand = site.brand;
  res.locals.nav = site.nav;
  // Global so the shared intake partial always has it, on every page that
  // includes it, without each route having to remember to pass it through.
  res.locals.serviceOptions = site.serviceOptions;
  res.locals.path = req.path;
  res.locals.user = req.session.user || null;
  res.locals.year = new Date().getFullYear();
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

/* ------------------------------------------------------------- rate limit */
/* Small in-memory limiter for the public form and the login endpoint. Fine for
   a single process; put a real limiter in front if you run multiple. */
const hits = new Map();
function rateLimit({ windowMs, max, key = (req) => req.ip }) {
  return (req, res, next) => {
    const k = `${req.path}:${key(req)}`;
    const now = Date.now();
    const rec = hits.get(k);
    if (!rec || now > rec.reset) {
      hits.set(k, { n: 1, reset: now + windowMs });
      return next();
    }
    rec.n += 1;
    if (rec.n > max) {
      res.status(429);
      return res.format({
        json: () => res.json({ ok: false, error: 'Too many requests. Try again shortly.' }),
        default: () => res.render('error', {
          title: 'Slow down', code: 429,
          message: 'Too many submissions from this address. Wait a minute and try again.',
        }),
      });
    }
    next();
  };
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
}, 60_000).unref();

/* ------------------------------------------------------------------ routes */
app.use('/', require('./routes/public')({ requireCsrf, rateLimit }));
app.use('/', require('./routes/auth')({ requireCsrf, rateLimit }));
app.use('/crm', require('./routes/crm')({ requireCsrf }));

app.get('/healthz', (req, res) => res.json({ ok: true, uptime: process.uptime() }));

app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page not found', code: 404,
    message: 'That page does not exist. The link may be old, or the address slightly off.',
  });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(500).render('error', {
    title: 'Something broke', code: 500,
    message: 'An unexpected error occurred. It has been logged.',
  });
});

/* -------------------------------------------------------------------- boot */
if (require.main === module) {
  const seeded = dbmod.seed();
  const server = app.listen(PORT, () => {
    console.log(`\n  Spectrum Infinite  ->  http://localhost:${PORT}`);
    console.log(`  CRM                ->  http://localhost:${PORT}/crm`);
    console.log(`  Database           ->  ${dbmod.DB_PATH}`);
    if (seeded) {
      console.log('\n  Seeded demo data. Sign in with:');
      console.log('    admin@spectruminfinite.com   / ChangeMe!admin1   (admin)');
      console.log('    sales@spectruminfinite.com   / ChangeMe!sales1   (sales)');
      console.log('    design@spectruminfinite.com  / ChangeMe!design1  (designer)');
      console.log('\n  Change these before putting this anywhere public.\n');
    } else {
      console.log('');
    }
  });
  const bye = () => server.close(() => process.exit(0));
  process.on('SIGTERM', bye);
  process.on('SIGINT', bye);
}

module.exports = app;
