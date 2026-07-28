'use strict';
const express = require('express');
const bcrypt = require('bcryptjs');
const { q, log } = require('../db');

module.exports = function ({ requireCsrf, rateLimit }) {
  const r = express.Router();

  r.get('/crm/login', (req, res) => {
    if (req.session.user) return res.redirect('/crm');
    res.render('crm/login', { metaTitle: 'Sign in | Spectrum Infinite CRM', error: null, email: '' });
  });

  /* Limited per IP *and* per submitted email, so one attacker cannot lock out
     a real user by hammering their address from elsewhere. */
  const loginLimit = rateLimit({
    windowMs: 15 * 60_000, max: 10,
    key: (req) => `${req.ip}|${String(req.body?.email || '').toLowerCase().slice(0, 80)}`,
  });

  r.post('/crm/login', loginLimit, requireCsrf, (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase().slice(0, 160);
    const password = String(req.body.password || '');
    const fail = () => res.status(401).render('crm/login', {
      metaTitle: 'Sign in | Spectrum Infinite CRM',
      error: 'Those details do not match an active account.', email,
    });

    const user = q.userByEmail.get(email);
    // Compare regardless of whether the user exists, so timing does not leak it.
    const hash = user ? user.password_hash : '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidiu';
    const ok = bcrypt.compareSync(password, hash);
    if (!user || !ok) {
      if (user) log('user', user.id, user.id, 'login_failed', email);
      return fail();
    }

    req.session.regenerate((err) => {
      if (err) return fail();
      req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
      req.session.csrf = require('crypto').randomBytes(24).toString('hex');
      log('user', user.id, user.id, 'logged_in', null);
      res.redirect('/crm');
    });
  });

  r.post('/crm/logout', requireCsrf, (req, res) => {
    const id = req.session.user?.id;
    if (id) log('user', id, id, 'logged_out', null);
    req.session.destroy(() => res.redirect('/crm/login'));
  });

  return r;
};
