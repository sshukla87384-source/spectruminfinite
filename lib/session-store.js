'use strict';
/**
 * Session store backed by the application's own database.
 *
 * express-session's default MemoryStore is not usable in production: it never
 * reaps expired entries, so the heap grows with every visitor and crawler, and
 * every deployment signs the whole team out. Using the database we already have
 * fixes both, needs no extra service, and works through the same portable
 * driver as everything else, so it is exercised by the test suite.
 */
const session = require('express-session');
const D = require('../db');

const Store = session.Store;

class SqlSessionStore extends Store {
  constructor(options = {}) {
    super(options);
    this.ttlMs = (options.ttlSeconds || 8 * 60 * 60) * 1000;
    // Reap expired rows periodically rather than on every request.
    this.timer = setInterval(() => { this.reap().catch(() => {}); }, 10 * 60_000);
    if (this.timer.unref) this.timer.unref();
  }

  /* A store error must not become a request error. If the database is briefly
     unavailable the visitor should get an anonymous, branded page rather than a
     bare Express error - which is what happens if we call cb(err). Failures are
     logged and reported as "no session". */
  get(sid, cb) {
    (async () => {
      const row = await D.get().get(
        'SELECT `data`, `expires_at` FROM `sessions` WHERE `sid` = ?', [sid]);
      if (!row) return cb(null, null);
      if (row.expires_at && row.expires_at < D.now()) {
        await this.destroyAsync(sid);
        return cb(null, null);
      }
      try { return cb(null, JSON.parse(row.data)); }
      catch (e) { return cb(null, null); }
    })().catch((e) => { this.onError('get', e); cb(null, null); });
  }

  set(sid, sess, cb) {
    (async () => {
      const data = JSON.stringify(sess);
      const expires = D.now(
        sess.cookie && sess.cookie.maxAge ? Number(sess.cookie.maxAge) : this.ttlMs);
      // Read-then-write: portable across MySQL and SQLite, no upsert syntax.
      const existing = await D.get().get('SELECT `sid` FROM `sessions` WHERE `sid` = ?', [sid]);
      if (existing) {
        await D.get().run(
          'UPDATE `sessions` SET `data` = ?, `expires_at` = ? WHERE `sid` = ?',
          [data, expires, sid]);
      } else {
        try {
          await D.get().run(
            'INSERT INTO `sessions` (`sid`, `data`, `expires_at`) VALUES (?, ?, ?)',
            [sid, data, expires]);
        } catch (e) {
          // Two concurrent requests for a brand-new sid can both miss the SELECT
          // above. The loser gets a duplicate-key error; fall back to UPDATE.
          if (!/duplicate|unique/i.test(String(e && e.message))) throw e;
          await D.get().run(
            'UPDATE `sessions` SET `data` = ?, `expires_at` = ? WHERE `sid` = ?',
            [data, expires, sid]);
        }
      }
      cb(null);
    })().catch((e) => { this.onError('set', e); cb(null); });
  }

  touch(sid, sess, cb) {
    (async () => {
      const expires = D.now(
        sess.cookie && sess.cookie.maxAge ? Number(sess.cookie.maxAge) : this.ttlMs);
      await D.get().run('UPDATE `sessions` SET `expires_at` = ? WHERE `sid` = ?', [expires, sid]);
      cb(null);
    })().catch((e) => { this.onError('touch', e); cb(null); });
  }

  async destroyAsync(sid) {
    await D.get().run('DELETE FROM `sessions` WHERE `sid` = ?', [sid]);
  }

  destroy(sid, cb) {
    this.destroyAsync(sid).then(() => cb(null)).catch((e) => { this.onError('destroy', e); cb(null); });
  }

  length(cb) {
    D.get().get('SELECT COUNT(*) AS n FROM `sessions`')
      .then((r) => cb(null, Number(r.n))).catch((e) => cb(e));
  }

  clear(cb) {
    D.get().run('DELETE FROM `sessions`').then(() => cb(null)).catch((e) => cb(e));
  }

  /* Logged, rate-limited so a sustained outage does not flood the log. */
  onError(op, err) {
    const nowMs = Date.now();
    if (!this._lastLog || nowMs - this._lastLog > 30_000) {
      this._lastLog = nowMs;
      console.error(`[session-store] ${op} failed, continuing without a session:`,
        String((err && err.message) || err));
    }
  }

  async reap() {
    await D.get().run('DELETE FROM `sessions` WHERE `expires_at` < ?', [D.now()]);
  }
}

module.exports = SqlSessionStore;
