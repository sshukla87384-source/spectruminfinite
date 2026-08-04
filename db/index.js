'use strict';
/**
 * Data layer.
 *
 * Two drivers behind one async interface:
 *   - mysql   → production (Hostinger MySQL). Survives redeploys, backed up by hPanel.
 *   - sqlite  → local development and the test suite. Zero setup.
 *
 * Set DB_DRIVER=mysql|sqlite. Defaults to sqlite so `npm start` works with no
 * configuration, and to mysql automatically if DB_HOST is present.
 *
 * IMPORTANT: every statement in db/queries.js must run unchanged on both
 * engines. That means:
 *   - `?` placeholders only (both engines use them)
 *   - no NOW() / datetime('now') — timestamps come from Node (see `now()`)
 *   - no ON DUPLICATE KEY / ON CONFLICT — read-then-write inside a transaction
 *   - backtick identifier quoting (accepted by MySQL and SQLite)
 *   - no engine-specific functions
 * tests/db-portability.js enforces this and fails the build if it drifts.
 */
const path = require('path');
const fs = require('fs');

const DRIVER = (process.env.DB_DRIVER || (process.env.DB_HOST ? 'mysql' : 'sqlite')).toLowerCase();

/** UTC timestamp in a format both engines sort and compare correctly. */
function now(offsetMs = 0) {
  return new Date(Date.now() + offsetMs).toISOString().slice(0, 19).replace('T', ' ');
}

/** YYYY-MM-DD, for date-only columns. */
function today(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ sqlite */
function makeSqlite() {
  const { DatabaseSync } = require('node:sqlite');
  const dir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const file = process.env.DB_PATH || path.join(dir, 'spectrum.db');
  const raw = new DatabaseSync(file);
  // Serialises transactions on the single SQLite connection - see tx() below.
  let txChain = Promise.resolve();
  let inTx = false;
  raw.exec('PRAGMA journal_mode = WAL');
  raw.exec('PRAGMA foreign_keys = ON');

  // node:sqlite rejects undefined and booleans; normalise to null / 0|1.
  const clean = (params) => (params || []).map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (p instanceof Date) return now(p.getTime() - Date.now());
    return p;
  });

  return {
    dialect: 'sqlite',
    label: `SQLite ${file}`,
    async all(sql, params) { return raw.prepare(sql).all(...clean(params)).map((r) => ({ ...r })); },
    async get(sql, params) {
      const r = raw.prepare(sql).get(...clean(params));
      return r ? { ...r } : undefined;
    },
    async run(sql, params) {
      const r = raw.prepare(sql).run(...clean(params));
      return { lastId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    async exec(sql) { raw.exec(sql); },
    /**
     * Transaction. The callback receives a scoped handle and MUST use it:
     *   await db.tx(async (t) => { await t.run(...); });
     * SQLite here has a single connection, so overlapping transactions would
     * interleave. Requests are serialised with a promise chain to make that
     * impossible rather than merely unlikely.
     */
    async tx(fn) {
      // A nested tx() would wait on a chain link that cannot complete until the
      // outer one returns: a permanent deadlock. Fail loudly instead.
      if (inTx) throw new Error('db.tx() cannot be nested; pass the scoped handle down instead');
      const run = async () => {
        inTx = true;
        raw.exec('BEGIN');
        const scoped = {
          all: async (s, p) => raw.prepare(s).all(...clean(p)).map((r) => ({ ...r })),
          get: async (s, p) => { const r = raw.prepare(s).get(...clean(p)); return r ? { ...r } : undefined; },
          run: async (s, p) => {
            const r = raw.prepare(s).run(...clean(p));
            return { lastId: Number(r.lastInsertRowid), changes: Number(r.changes) };
          },
        };
        try { const out = await fn(scoped); raw.exec('COMMIT'); return out; }
        catch (e) { try { raw.exec('ROLLBACK'); } catch (_) {} throw e; }
        finally { inTx = false; }
      };
      txChain = txChain.then(run, run);
      return txChain;
    },
    async close() { raw.close(); },
  };
}

/* ------------------------------------------------------------------- mysql */
function makeMysql() {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_POOL || 5),
    charset: 'utf8mb4',
    // Return DATETIME as a plain string so both drivers hand the app the same
    // shape. Otherwise MySQL yields Date objects and SQLite yields strings.
    dateStrings: true,
    // Hostinger's MySQL is reached over localhost, so TLS is not required.
    // Set DB_SSL=true if you ever point this at a remote database.
    ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}),
  });

  const clean = (params) => (params || []).map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });

  return {
    dialect: 'mysql',
    label: `MySQL ${process.env.DB_NAME}@${process.env.DB_HOST}`,
    async all(sql, params) { const [rows] = await pool.query(sql, clean(params)); return rows; },
    async get(sql, params) {
      const [rows] = await pool.query(sql, clean(params));
      return rows[0];
    },
    async run(sql, params) {
      const [res] = await pool.query(sql, clean(params));
      return { lastId: res.insertId, changes: res.affectedRows };
    },
    async exec(sql) {
      // Split on semicolons at end of line: mysql2 disallows multi-statement
      // queries by default and we would rather not enable that flag.
      const parts = sql.split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean);
      for (const p of parts) await pool.query(p);
    },
    /**
     * Transaction. The callback receives a scoped handle bound to one pooled
     * connection and MUST use it:
     *   await db.tx(async (t) => { await t.run(...); });
     *
     * An earlier version swapped this.all/get/run for the duration, which was
     * unsafe: two concurrent requests would route each other's queries onto the
     * wrong connection, commit one transaction's writes inside another, and
     * leave a released connection installed on the shared handle - breaking
     * every subsequent query in the process. Never reintroduce that pattern.
     */
    async tx(fn) {
      const conn = await pool.getConnection();
      const scoped = {
        all: async (s, p) => { const [r] = await conn.query(s, clean(p)); return r; },
        get: async (s, p) => { const [r] = await conn.query(s, clean(p)); return r[0]; },
        run: async (s, p) => {
          const [r] = await conn.query(s, clean(p));
          return { lastId: r.insertId, changes: r.affectedRows };
        },
      };
      try {
        await conn.beginTransaction();
        try {
          const out = await fn(scoped);
          await conn.commit();
          return out;
        } catch (e) {
          await conn.rollback();
          throw e;
        }
      } finally { conn.release(); }
    },
    async close() { await pool.end(); },
  };
}

let db = null;
function get() {
  if (!db) db = DRIVER === 'mysql' ? makeMysql() : makeSqlite();
  return db;
}

/** Reset the cached handle. Used by the test suite between runs. */
async function reset() {
  if (db) { try { await db.close(); } catch (_) {} }
  db = null;
}

module.exports = { get, reset, now, today, DRIVER };
