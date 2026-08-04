'use strict';
/** Shared sign-in for both back-office areas. */
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const M = require('../models');
const { homeFor } = require('../lib/auth');

// A real bcrypt hash of a random string. Compared against when the account does
// not exist, so a missing user costs the same time as a wrong password and the
// endpoint cannot be used to discover which addresses have accounts.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10);

module.exports = function ({ requireCsrf, rateLimit }) {
  const r = express.Router();
  const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

  const safeNext = (raw) => {
    // Only allow same-site paths, never a full URL, so ?next= cannot be used
    // for an open redirect.
    const v = String(raw || '');
    return /^\/(?!\/)[A-Za-z0-9/_\-?=&.#]*$/.test(v) ? v : null;
  };

  r.get(['/login', '/crm/login', '/admin/login'], (req, res) => {
    if (req.session.user) return res.redirect(homeFor(req.session.user.role));
    res.render('crm/login', {
      metaTitle: `Sign in | ${res.locals.brand.name}`,
      error: null, email: '', next: safeNext(req.query.next) || '',
    });
  });

  const loginLimit = rateLimit({
    windowMs: 15 * 60_000, max: 10,
    key: (req) => `${req.ip}|${String(req.body && req.body.email || '').toLowerCase().slice(0, 80)}`,
  });

  r.post(['/login', '/crm/login'], loginLimit, requireCsrf, wrap(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase().slice(0, 190);
    const password = String(req.body.password || '');
    const nextUrl = safeNext(req.body.next);

    const fail = () => res.status(401).render('crm/login', {
      metaTitle: `Sign in | ${res.locals.brand.name}`,
      error: 'Those details do not match an active account.',
      email, next: nextUrl || '',
    });

    const user = await M.users.byEmail(email);
    const ok = bcrypt.compareSync(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) {
      if (user) await M.activity.log('user', user.id, user.id, 'login_failed', email);
      return fail();
    }

    return req.session.regenerate((err) => {
      if (err) return fail();
      req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      req.session.csrf = crypto.randomBytes(24).toString('hex');
      M.activity.log('user', user.id, user.id, 'logged_in', null).catch(() => {});
      return res.redirect(nextUrl || homeFor(user.role));
    });
  }));

  r.post(['/logout', '/crm/logout', '/admin/logout'], requireCsrf, wrap(async (req, res) => {
    const id = req.session.user && req.session.user.id;
    if (id) await M.activity.log('user', id, id, 'logged_out', null);
    req.session.destroy(() => res.redirect('/login'));
  }));

  return r;
};
