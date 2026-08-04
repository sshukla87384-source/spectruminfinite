'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const SqlSessionStore = require('./lib/session-store');

const D = require('./db');
const { seed } = require('./db/seed');
const M = require('./models');
const { uploadDir, uploadDirIsVolatile } = require('./lib/uploads');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

/* ---------------------------------------------------------------- platform */
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(express.urlencoded({ extended: false, limit: '512kb' }));
app.use(express.json({ limit: '512kb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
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

// Security headers are registered BEFORE express.static on purpose: a static
// response never reaches later middleware, so uploaded files would otherwise be
// served with no CSP and no nosniff.
app.use('/static', express.static(path.join(__dirname, 'public'), { maxAge: isProd ? '7d' : 0 }));
// Uploaded media. On Hostinger this points outside the rebuilt app directory
// so images survive a redeploy - see lib/uploads.js and DEPLOY-HOSTINGER.md.
app.use('/uploads', express.static(uploadDir(), {
  maxAge: isProd ? '30d' : 0,
  // Uploaded files are attacker-influenced content on our own origin. Even with
  // SVG removed from the allow-list, refuse to let the browser sniff a type or
  // execute anything from this path.
  setHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
  },
}));

/* Fallback chrome so views - including the error page - can always render, even
   if the database is unreachable and loadChrome() below never runs. */
const FALLBACK_BRAND = {
  name: 'Spectrum Infinite', tagline: '', positioning: '', years: '', projects: '',
  regions: '', phoneUS: '', phoneUSHref: '#', phoneIN: '', phoneINHref: '#',
  email: '', offices: [],
};
app.use((req, res, next) => {
  res.locals.brand = FALLBACK_BRAND;
  res.locals.settings = {};
  res.locals.serviceOptions = [];
  res.locals.headerMenu = [];
  res.locals.footerMenu = [];
  res.locals.footerIndustries = [];
  res.locals.path = req.path;
  res.locals.year = new Date().getFullYear();
  res.locals.jsonLd = (o) => JSON.stringify(o)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  res.locals.firstSentence = (v, f) => (v == null ? (f || '') : String(v));
  res.locals.multiline = (arr) => (arr || [])
    .map((l) => String(l).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
    .join('<br>');
  next();
});


const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (isProd && !process.env.SESSION_SECRET) {
  console.warn('[warn] SESSION_SECRET is not set. Everyone will be signed out on restart.');
}
app.use(session({
  name: 'si.sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  // Database-backed: survives restarts, reaps expired rows, and works if the
  // host ever runs more than one process. The default MemoryStore does none of
  // those things and grows without bound.
  store: new SqlSessionStore({ ttlSeconds: 8 * 60 * 60 }),
  cookie: { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 1000 * 60 * 60 * 8 },
}));

/* ------------------------------------------------------------------- CSRF */
/* CSRF: signed double-submit cookie, deliberately NOT stored in the session.
   Keeping it out of the session means an anonymous visitor who only reads pages
   never causes a session row to be written - a crawler used to cost one row per
   request. The token is HMAC-signed with SESSION_SECRET, so it cannot be forged,
   and SameSite=Lax stops a cross-site form from carrying the cookie at all.

   The getter is enumerable because EJS copies res.locals into template scope;
   it therefore fires on res.render but not on res.send, so robots.txt,
   sitemap.xml and /healthz issue no cookie. */
const CSRF_COOKIE = 'si.csrf';
function signCsrf(raw) {
  return raw + '.' + crypto.createHmac('sha256', SESSION_SECRET).update(raw).digest('base64url');
}
function csrfIsValid(token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const raw = token.slice(0, token.indexOf('.'));
  const expected = signCsrf(raw);
  if (expected.length !== token.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
}
app.use((req, res, next) => {
  let issued = null;
  Object.defineProperty(res.locals, 'csrfToken', {
    configurable: true,
    enumerable: true,
    get() {
      if (issued) return issued;
      const existing = req.cookies[CSRF_COOKIE];
      issued = csrfIsValid(existing) ? existing : signCsrf(crypto.randomBytes(18).toString('base64url'));
      if (issued !== existing) {
        res.cookie(CSRF_COOKIE, issued, {
          httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 1000 * 60 * 60 * 12,
        });
      }
      return issued;
    },
  });
  next();
});
function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sent = (req.body && req.body._csrf) || req.get('x-csrf-token');
  const cookie = req.cookies[CSRF_COOKIE];
  if (sent && cookie && csrfIsValid(sent) && sent.length === cookie.length
      && crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(cookie))) {
    return next();
  }
  return res.status(403).render('error', {
    title: 'Request rejected', code: 403,
    message: 'That form was submitted with a stale security token. Reload the page and try again.',
  });
}

/* ------------------------------------------------------------- rate limit */
const hits = new Map();
function rateLimit({ windowMs, max, key = (req) => req.ip }) {
  return (req, res, next) => {
    const k = `${req.path}:${key(req)}`;
    const nowMs = Date.now();
    const rec = hits.get(k);
    if (!rec || nowMs > rec.reset) { hits.set(k, { n: 1, reset: nowMs + windowMs }); return next(); }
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
    return next();
  };
}
setInterval(() => {
  const t = Date.now();
  for (const [k, v] of hits) if (t > v.reset) hits.delete(k);
}, 60_000).unref();

/* -------------------------------------------------- settings + menu cache */
/* Settings and menus are read on nearly every request. They change rarely and
   only through the admin panel, so they are cached and busted on write. */
let cache = { settings: null, header: null, footer: null, industries: null };
function bustCache() { cache = { settings: null, header: null, footer: null, industries: null }; }
app.set('bustCache', bustCache);

async function loadChrome() {
  if (!cache.settings) cache.settings = await M.settings.all();
  if (!cache.header) cache.header = await M.menus.tree('header');
  if (!cache.footer) cache.footer = await M.menus.byLocation('footer');
  if (!cache.industries) cache.industries = await M.pages.listPublished('industry');
  return cache;
}

app.use(async (req, res, next) => {
  try {
    const c = await loadChrome();
    const s = c.settings;
    // `brand` keeps the shape the templates already expect.
    res.locals.brand = {
      name: s.brand_name, tagline: s.tagline, positioning: s.positioning,
      years: s.years, projects: s.projects, regions: s.regions,
      phoneUS: s.phone_us, phoneUSHref: s.phone_us_href,
      phoneIN: s.phone_in, phoneINHref: s.phone_in_href,
      email: s.email, offices: s.offices || [],
    };
    res.locals.settings = s;
    res.locals.serviceOptions = s.service_options || [];
    // Content comes from the admin panel, where an optional field can legitimately
    // be left blank. Templates must never assume a string is present.
    // JSON.stringify does not escape "</script>", so content containing it would
    // break out of a JSON-LD block and execute. Escaping < > & as unicode escapes
    // keeps the JSON valid and makes breakout impossible.
    res.locals.jsonLd = (obj) => JSON.stringify(obj)
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
    res.locals.firstSentence = (v, fallback) => {
      const str = (v == null ? '' : String(v)).trim();
      if (!str) return fallback || '';
      const cut = str.split(/(?<=\.)\s/)[0];
      return cut.endsWith('.') ? cut : cut + '.';
    };
    res.locals.headerMenu = c.header;
    res.locals.footerMenu = c.footer;
    res.locals.footerIndustries = c.industries;
    res.locals.path = req.path;
    res.locals.user = req.session.user || null;
    res.locals.year = new Date().getFullYear();
    res.locals.flash = req.session.flash || null;
    delete req.session.flash;
    next();
  } catch (e) { next(e); }
});

/* ----------------------------------------------------------------- routes */
app.use('/', require('./routes/public')({ requireCsrf, rateLimit }));
app.use('/', require('./routes/auth')({ requireCsrf, rateLimit }));
app.use('/admin', require('./routes/admin')({ requireCsrf, bustCache }));
app.use('/crm', require('./routes/crm')({ requireCsrf }));

app.get('/healthz', async (req, res) => {
  try {
    await D.get().get('SELECT 1 AS ok');
    res.json({ ok: true, db: D.get().dialect, uptime: process.uptime() });
  } catch (e) {
    res.status(503).json({ ok: false, error: 'database unreachable' });
  }
});

app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page not found', code: 404,
    message: 'That page does not exist. The link may be old, or the address slightly off.',
  });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err && err.stack ? err.stack : err);
  if (res.headersSent) return;
  res.status(500).render('error', {
    title: 'Something broke', code: 500,
    message: 'An unexpected error occurred. It has been logged.',
  });
});

/* -------------------------------------------------------------------- boot */
async function start() {
  const result = await seed();
  const server = app.listen(PORT, () => {
    console.log(`\n  Website      ->  http://localhost:${PORT}`);
    console.log(`  Admin panel  ->  http://localhost:${PORT}/admin`);
    console.log(`  CRM          ->  http://localhost:${PORT}/crm`);
    console.log(`  Database     ->  ${D.get().label}`);
    console.log(`  Uploads      ->  ${uploadDir()}`);
    if (uploadDirIsVolatile()) {
      console.log('\n  [warn] UPLOAD_DIR sits inside the application directory.');
      console.log('         On Hostinger that folder is rebuilt on every deploy and');
      console.log('         uploaded images would be lost. See DEPLOY-HOSTINGER.md.');
    }
    if (result.seeded) {
      console.log('\n  Seeded content, settings and demo CRM data. Sign in with:');
      for (const a of result.accounts) {
        console.log(`    ${a.email.padEnd(34)} ${a.password.padEnd(20)} (${a.role})`);
      }
      console.log('\n  These are shown once. Create your own accounts and deactivate these.\n');
    } else {
      console.log('');
    }
  });
  const bye = () => server.close(() => process.exit(0));
  process.on('SIGTERM', bye);
  process.on('SIGINT', bye);
  return server;
}

if (require.main === module) {
  start().catch((e) => { console.error('Failed to start:', e); process.exit(1); });
}

module.exports = app;
module.exports.start = start;
module.exports.bustCache = bustCache;
