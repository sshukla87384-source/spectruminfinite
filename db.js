'use strict';
/**
 * Database layer. Uses node:sqlite, built into Node 22 - no native compilation,
 * so `npm install` never has to build anything.
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'spectrum.db');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

/* ------------------------------------------------------------------ schema */
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','sales','designer')),
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS leads (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT,
  company     TEXT,
  service     TEXT,
  message     TEXT,
  source_page TEXT,
  status      TEXT NOT NULL DEFAULT 'new'
                CHECK (status IN ('new','contacted','quoted','won','lost')),
  value       REAL NOT NULL DEFAULT 0,
  owner_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at);

CREATE TABLE IF NOT EXISTS tickets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ref         TEXT UNIQUE,
  lead_id     INTEGER REFERENCES leads(id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  job_type    TEXT NOT NULL,
  description TEXT,
  status      TEXT NOT NULL DEFAULT 'intake'
                CHECK (status IN ('intake','in_progress','review','revision','delivered')),
  priority    TEXT NOT NULL DEFAULT 'normal'
                CHECK (priority IN ('low','normal','rush')),
  owner_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  due_at      TEXT,
  attachment  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_owner ON tickets(owner_id);

CREATE TABLE IF NOT EXISTS notes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('lead','ticket')),
  entity_id   INTEGER NOT NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notes_entity ON notes(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS activity (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id   INTEGER,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  detail      TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity(created_at);
`);

/* ------------------------------------------------------------------ helpers */
const q = {
  countUsers: db.prepare('SELECT COUNT(*) AS n FROM users'),
  userByEmail: db.prepare('SELECT * FROM users WHERE email = ? AND active = 1'),
  userById: db.prepare('SELECT * FROM users WHERE id = ?'),
  allUsers: db.prepare('SELECT * FROM users ORDER BY role, name'),
  staff: db.prepare("SELECT id, name, role FROM users WHERE active = 1 ORDER BY name"),
  insertUser: db.prepare(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'),
  setUserActive: db.prepare('UPDATE users SET active = ? WHERE id = ?'),
  setUserRole: db.prepare('UPDATE users SET role = ? WHERE id = ?'),

  insertLead: db.prepare(`INSERT INTO leads
    (name, email, phone, company, service, message, source_page)
    VALUES (?, ?, ?, ?, ?, ?, ?)`),
  leadById: db.prepare('SELECT * FROM leads WHERE id = ?'),
  updateLead: db.prepare(`UPDATE leads
    SET status = ?, owner_id = ?, value = ?, updated_at = datetime('now')
    WHERE id = ?`),
  deleteLead: db.prepare('DELETE FROM leads WHERE id = ?'),

  insertTicket: db.prepare(`INSERT INTO tickets
    (ref, lead_id, title, job_type, description, status, priority, owner_id, due_at, attachment)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
  setTicketRef: db.prepare('UPDATE tickets SET ref = ? WHERE id = ?'),
  ticketById: db.prepare('SELECT * FROM tickets WHERE id = ?'),
  updateTicket: db.prepare(`UPDATE tickets
    SET status = ?, priority = ?, owner_id = ?, due_at = ?, updated_at = datetime('now')
    WHERE id = ?`),

  insertNote: db.prepare(
    'INSERT INTO notes (entity_type, entity_id, user_id, body) VALUES (?, ?, ?, ?)'),
  notesFor: db.prepare(`SELECT n.*, u.name AS user_name FROM notes n
    LEFT JOIN users u ON u.id = n.user_id
    WHERE n.entity_type = ? AND n.entity_id = ? ORDER BY n.created_at DESC`),

  insertActivity: db.prepare(
    'INSERT INTO activity (entity_type, entity_id, user_id, action, detail) VALUES (?, ?, ?, ?, ?)'),
  recentActivity: db.prepare(`SELECT a.*, u.name AS user_name FROM activity a
    LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT ?`),
};

function log(entityType, entityId, userId, action, detail) {
  q.insertActivity.run(entityType, entityId ?? null, userId ?? null, action, detail ?? null);
}

/** Leads list with optional filters. Built with bound params only. */
function listLeads({ status, owner, search, limit = 200 } = {}) {
  const where = [];
  const params = [];
  if (status) { where.push('l.status = ?'); params.push(status); }
  if (owner) { where.push('l.owner_id = ?'); params.push(Number(owner)); }
  if (search) {
    where.push('(l.name LIKE ? OR l.email LIKE ? OR l.company LIKE ? OR l.message LIKE ?)');
    const s = `%${search}%`;
    params.push(s, s, s, s);
  }
  const sql = `SELECT l.*, u.name AS owner_name FROM leads l
    LEFT JOIN users u ON u.id = l.owner_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY l.id DESC LIMIT ?`;
  return db.prepare(sql).all(...params, Number(limit));
}

function listTickets({ status, owner, search, limit = 200 } = {}) {
  const where = [];
  const params = [];
  if (status) { where.push('t.status = ?'); params.push(status); }
  if (owner) { where.push('t.owner_id = ?'); params.push(Number(owner)); }
  if (search) {
    where.push('(t.title LIKE ? OR t.ref LIKE ? OR t.description LIKE ?)');
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  const sql = `SELECT t.*, u.name AS owner_name, l.name AS lead_name
    FROM tickets t
    LEFT JOIN users u ON u.id = t.owner_id
    LEFT JOIN leads l ON l.id = t.lead_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY CASE t.priority WHEN 'rush' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END,
             t.due_at IS NULL, t.due_at, t.id DESC
    LIMIT ?`;
  return db.prepare(sql).all(...params, Number(limit));
}

function createTicket(data, userId) {
  const info = q.insertTicket.run(
    null, data.lead_id ?? null, data.title, data.job_type, data.description ?? null,
    data.status || 'intake', data.priority || 'normal',
    data.owner_id ?? null, data.due_at ?? null, data.attachment ?? null);
  const id = Number(info.lastInsertRowid);
  q.setTicketRef.run('SI-' + String(1000 + id), id);
  log('ticket', id, userId, 'created', data.title);
  return id;
}

function metrics() {
  const one = (sql, ...p) => db.prepare(sql).get(...p);
  const byStatus = {};
  for (const r of db.prepare('SELECT status, COUNT(*) n FROM leads GROUP BY status').all()) {
    byStatus[r.status] = r.n;
  }
  const ticketsByStatus = {};
  for (const r of db.prepare('SELECT status, COUNT(*) n FROM tickets GROUP BY status').all()) {
    ticketsByStatus[r.status] = r.n;
  }
  const won = byStatus.won || 0;
  const closed = won + (byStatus.lost || 0);
  return {
    leadsTotal: one('SELECT COUNT(*) n FROM leads').n,
    leadsNew: byStatus.new || 0,
    leadsByStatus: byStatus,
    ticketsByStatus,
    ticketsOpen: one("SELECT COUNT(*) n FROM tickets WHERE status != 'delivered'").n,
    ticketsOverdue: one(
      "SELECT COUNT(*) n FROM tickets WHERE status != 'delivered' AND due_at IS NOT NULL AND due_at < datetime('now')").n,
    pipelineValue: one(
      "SELECT COALESCE(SUM(value),0) v FROM leads WHERE status IN ('contacted','quoted')").v,
    wonValue: one("SELECT COALESCE(SUM(value),0) v FROM leads WHERE status = 'won'").v,
    winRate: closed ? Math.round((won / closed) * 100) : 0,
    last7: one("SELECT COUNT(*) n FROM leads WHERE created_at >= datetime('now','-7 days')").n,
  };
}

/* -------------------------------------------------------------------- seed */
function seed() {
  if (q.countUsers.get().n > 0) return false;
  const hash = (p) => bcrypt.hashSync(p, 10);
  const people = [
    ['Yogesh Shinde', 'admin@spectruminfinite.com', 'ChangeMe!admin1', 'admin'],
    ['Priya Raghavan', 'sales@spectruminfinite.com', 'ChangeMe!sales1', 'sales'],
    ['Sandeep Pathak', 'design@spectruminfinite.com', 'ChangeMe!design1', 'designer'],
  ];
  const ids = people.map(([n, e, p, r]) => Number(q.insertUser.run(n, e, hash(p), r).lastInsertRowid));

  const demoLeads = [
    ['Marcus Webb', 'marcus@northgatepromo.com', '+1 908 555 0142', 'Northgate Promotional',
      'Production Ready Artwork', 'Need 40 logos vectorised for a Q3 catalogue. Supplier keeps rejecting our EPS files.',
      '/services/production-ready-artwork', 'quoted', 3200, ids[1]],
    ['Dana Iyer', 'dana@threadhousetees.com', '+1 732 555 0198', 'Threadhouse Tees',
      'Website Development', 'Shopify theme looks like everyone else. Want a custom build that shows our process.',
      '/services/website-development', 'contacted', 8500, ids[1]],
    ['Ravi Menon', 'ravi@coastalnutra.in', '+91 98200 41122', 'Coastal Nutraceuticals',
      'Facebook & Instagram Ads', 'Spending 4k a month with 1.6x ROAS. Need someone who can fix the creative.',
      '/services/meta-ads', 'new', 0, null],
    ['Ellen Brooks', 'ebrooks@brightpathdental.com', '+1 609 555 0177', 'Brightpath Dental',
      'Google Business Profile', 'We do not show up in the map pack for our own town.',
      '/services/google-business-profile', 'new', 0, null],
    ['Tom Alvarez', 'tom@pressworksprint.com', '+1 215 555 0163', 'Pressworks Print',
      'SEO', 'Organic traffic flat for two years. Want industry-specific keywords, not generic ones.',
      '/services/seo', 'won', 7644, ids[1]],
    ['Sofia Lindqvist', 'sofia@atlasgifting.com', null, 'Atlas Corporate Gifting',
      'Creative Design', 'Need a rebrand plus catalogue templates before our trade show.',
      '/services/creative-design', 'lost', 0, ids[1]],
  ];
  const leadIds = demoLeads.map((l) => {
    const id = Number(q.insertLead.run(l[0], l[1], l[2], l[3], l[4], l[5], l[6]).lastInsertRowid);
    q.updateLead.run(l[7], l[9], l[8], id);
    return id;
  });

  const day = (n) => {
    const d = new Date(Date.now() + n * 86400000);
    return d.toISOString().slice(0, 19).replace('T', ' ');
  };
  createTicket({ lead_id: leadIds[0], title: 'Vector redraw batch - 40 logos', job_type: 'Vector redraw',
    description: 'Client supplied JPGs at 72dpi. Rebuild as clean vector, supply AI + EPS + PDF.',
    status: 'in_progress', priority: 'rush', owner_id: ids[2], due_at: day(2) }, ids[0]);
  createTicket({ lead_id: leadIds[1], title: 'Threadhouse - homepage wireframe', job_type: 'Web design',
    description: 'Process-led homepage. Show design approval to delivery flow.',
    status: 'review', priority: 'normal', owner_id: ids[2], due_at: day(5) }, ids[0]);
  createTicket({ lead_id: leadIds[4], title: 'Pressworks - technical SEO audit', job_type: 'SEO audit',
    description: 'Crawl, Core Web Vitals, schema gaps, keyword map for prepress services.',
    status: 'delivered', priority: 'normal', owner_id: ids[1], due_at: day(-3) }, ids[0]);
  createTicket({ title: 'Trade show booth panels - Atlas', job_type: 'Print artwork',
    description: 'Three 900x2000mm roll-up panels, press-ready with bleed.',
    status: 'intake', priority: 'normal', owner_id: null, due_at: day(-1) }, ids[0]);

  q.insertNote.run('lead', leadIds[0], ids[1], 'Called - they want a per-logo rate, not hourly. Quoted at $10 simple / $25 complex.');
  q.insertNote.run('ticket', 1, ids[2], 'First 12 redraws done and uploaded. Two logos need the client to confirm Pantone.');
  log('system', null, ids[0], 'seeded', 'Demo dataset created');
  return true;
}

module.exports = { db, q, log, listLeads, listTickets, createTicket, metrics, seed, DB_PATH };
