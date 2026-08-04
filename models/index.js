'use strict';
/**
 * Every SQL statement in the application lives here, so the whole data surface
 * can be audited in one file and checked for cross-engine portability by
 * tests/db-portability.js.
 *
 * Rules (enforced by that test):
 *   - `?` placeholders only, never string interpolation of values
 *   - no NOW() or datetime('now') - timestamps come from db.now()
 *   - no ON DUPLICATE KEY / ON CONFLICT / RETURNING
 *   - no engine-specific functions
 */
const D = require('../db');

const db = () => D.get();
const now = D.now;

/* ============================================================ activity log */
const activity = {
  async log(entityType, entityId, userId, action, detail) {
    await db().run(
      'INSERT INTO `activity` (`entity_type`,`entity_id`,`user_id`,`action`,`detail`,`created_at`) VALUES (?,?,?,?,?,?)',
      [entityType, entityId ?? null, userId ?? null, action, detail ?? null, now()]);
  },
  async recent(limit = 20) {
    return db().all(
      'SELECT a.*, u.`name` AS user_name FROM `activity` a ' +
      'LEFT JOIN `users` u ON u.`id` = a.`user_id` ORDER BY a.`id` DESC LIMIT ?',
      [Number(limit)]);
  },
};

/* ==================================================================== users */
const ROLES = ['admin', 'editor', 'sales', 'designer'];

const users = {
  ROLES,
  async count() {
    const r = await db().get('SELECT COUNT(*) AS n FROM `users`');
    return Number(r.n);
  },
  async byEmail(email) {
    return db().get('SELECT * FROM `users` WHERE `email` = ? AND `active` = 1', [email]);
  },
  async byId(id) {
    return db().get('SELECT * FROM `users` WHERE `id` = ?', [Number(id)]);
  },
  async all() {
    return db().all('SELECT * FROM `users` ORDER BY `role`, `name`');
  },
  async staff() {
    return db().all('SELECT `id`, `name`, `role` FROM `users` WHERE `active` = 1 ORDER BY `name`');
  },
  async create({ name, email, passwordHash, role }) {
    const r = await db().run(
      'INSERT INTO `users` (`name`,`email`,`password_hash`,`role`,`active`,`created_at`) VALUES (?,?,?,?,1,?)',
      [name, email, passwordHash, role, now()]);
    return r.lastId;
  },
  async setActive(id, active) {
    await db().run('UPDATE `users` SET `active` = ? WHERE `id` = ?', [active ? 1 : 0, Number(id)]);
  },
  async setRole(id, role) {
    await db().run('UPDATE `users` SET `role` = ? WHERE `id` = ?', [role, Number(id)]);
  },
  async setPassword(id, passwordHash) {
    await db().run('UPDATE `users` SET `password_hash` = ? WHERE `id` = ?', [passwordHash, Number(id)]);
  },
  async activeAdmins() {
    const r = await db().get(
      "SELECT COUNT(*) AS n FROM `users` WHERE `role` = 'admin' AND `active` = 1");
    return Number(r.n);
  },
};

/* ==================================================================== pages */
const PAGE_TYPES = ['service', 'industry', 'work', 'post'];
const PAGE_STATUSES = ['draft', 'published'];

/** Rows carry `body` as a JSON string; hydrate it for template use. */
function hydrate(row) {
  if (!row) return row;
  let body = {};
  if (row.body) {
    try { body = JSON.parse(row.body); } catch (_) { body = {}; }
  }
  return { ...row, body };
}

const pages = {
  PAGE_TYPES, PAGE_STATUSES,

  async listPublished(type) {
    const rows = await db().all(
      "SELECT * FROM `pages` WHERE `type` = ? AND `status` = 'published' ORDER BY `sort_order`, `id`",
      [type]);
    return rows.map(hydrate);
  },
  async listAll(type) {
    const rows = await db().all(
      'SELECT * FROM `pages` WHERE `type` = ? ORDER BY `sort_order`, `id`', [type]);
    return rows.map(hydrate);
  },
  async listEverything() {
    const rows = await db().all('SELECT * FROM `pages` ORDER BY `type`, `sort_order`, `id`');
    return rows.map(hydrate);
  },
  async bySlug(type, slug, { publishedOnly = true } = {}) {
    const sql = publishedOnly
      ? "SELECT * FROM `pages` WHERE `type` = ? AND `slug` = ? AND `status` = 'published'"
      : 'SELECT * FROM `pages` WHERE `type` = ? AND `slug` = ?';
    return hydrate(await db().get(sql, [type, slug]));
  },
  async byId(id) {
    return hydrate(await db().get('SELECT * FROM `pages` WHERE `id` = ?', [Number(id)]));
  },
  async slugExists(type, slug, exceptId = 0) {
    const r = await db().get(
      'SELECT COUNT(*) AS n FROM `pages` WHERE `type` = ? AND `slug` = ? AND `id` <> ?',
      [type, slug, Number(exceptId)]);
    return Number(r.n) > 0;
  },
  async create(p) {
    const ts = now();
    const r = await db().run(
      'INSERT INTO `pages` (`type`,`slug`,`nav_label`,`title`,`meta_title`,`meta_desc`,`eyebrow`,' +
      '`h1`,`lede`,`accent`,`pillar`,`hero_image`,`body`,`status`,`sort_order`,`created_at`,`updated_at`) ' +
      'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [p.type, p.slug, p.nav_label, p.title, p.meta_title ?? null, p.meta_desc ?? null,
        p.eyebrow ?? null, p.h1 ?? null, p.lede ?? null, p.accent ?? null, p.pillar ?? null,
        p.hero_image ?? null, JSON.stringify(p.body || {}), p.status || 'published',
        Number(p.sort_order || 0), ts, ts]);
    return r.lastId;
  },
  async update(id, p) {
    await db().run(
      'UPDATE `pages` SET `slug` = ?, `nav_label` = ?, `title` = ?, `meta_title` = ?, ' +
      '`meta_desc` = ?, `eyebrow` = ?, `h1` = ?, `lede` = ?, `accent` = ?, `pillar` = ?, ' +
      '`hero_image` = ?, `body` = ?, `status` = ?, `sort_order` = ?, `updated_at` = ? WHERE `id` = ?',
      [p.slug, p.nav_label, p.title, p.meta_title ?? null, p.meta_desc ?? null, p.eyebrow ?? null,
        p.h1 ?? null, p.lede ?? null, p.accent ?? null, p.pillar ?? null, p.hero_image ?? null,
        JSON.stringify(p.body || {}), p.status, Number(p.sort_order || 0), now(), Number(id)]);
  },
  async setStatus(id, status) {
    await db().run('UPDATE `pages` SET `status` = ?, `updated_at` = ? WHERE `id` = ?',
      [status, now(), Number(id)]);
  },
  async setSortOrder(id, order) {
    await db().run('UPDATE `pages` SET `sort_order` = ?, `updated_at` = ? WHERE `id` = ?',
      [Number(order), now(), Number(id)]);
  },
  async remove(id) {
    await db().run('DELETE FROM `pages` WHERE `id` = ?', [Number(id)]);
  },
  async countsByType() {
    const rows = await db().all(
      'SELECT `type`, `status`, COUNT(*) AS n FROM `pages` GROUP BY `type`, `status`');
    const out = {};
    for (const r of rows) {
      out[r.type] = out[r.type] || { published: 0, draft: 0 };
      out[r.type][r.status] = Number(r.n);
    }
    return out;
  },
  async recentlyEdited(limit = 8) {
    const rows = await db().all(
      'SELECT * FROM `pages` ORDER BY `updated_at` DESC, `id` DESC LIMIT ?', [Number(limit)]);
    return rows.map(hydrate);
  },
};

/* ================================================================= settings */
const settings = {
  async all() {
    const rows = await db().all('SELECT `skey`, `svalue` FROM `settings`');
    const out = {};
    for (const r of rows) {
      try { out[r.skey] = JSON.parse(r.svalue); }
      catch (_) { out[r.skey] = r.svalue; }
    }
    return out;
  },
  async get(key) {
    const r = await db().get('SELECT `svalue` FROM `settings` WHERE `skey` = ?', [key]);
    if (!r) return undefined;
    try { return JSON.parse(r.svalue); } catch (_) { return r.svalue; }
  },
  /** Read-then-write: portable, and avoids ON DUPLICATE KEY / ON CONFLICT. */
  async set(key, value) {
    const json = JSON.stringify(value);
    const existing = await db().get('SELECT `skey` FROM `settings` WHERE `skey` = ?', [key]);
    if (existing) {
      await db().run('UPDATE `settings` SET `svalue` = ?, `updated_at` = ? WHERE `skey` = ?',
        [json, now(), key]);
    } else {
      await db().run('INSERT INTO `settings` (`skey`,`svalue`,`updated_at`) VALUES (?,?,?)',
        [key, json, now()]);
    }
  },
  async setMany(obj) {
    for (const [k, v] of Object.entries(obj)) await settings.set(k, v);
  },
};

/* ==================================================================== media */
const media = {
  async list(limit = 300) {
    return db().all(
      'SELECT m.*, u.`name` AS uploader FROM `media` m ' +
      'LEFT JOIN `users` u ON u.`id` = m.`uploaded_by` ORDER BY m.`id` DESC LIMIT ?',
      [Number(limit)]);
  },
  async byId(id) {
    return db().get('SELECT * FROM `media` WHERE `id` = ?', [Number(id)]);
  },
  async create(m) {
    const r = await db().run(
      'INSERT INTO `media` (`filename`,`original_name`,`mime`,`bytes`,`alt`,`uploaded_by`,`created_at`) ' +
      'VALUES (?,?,?,?,?,?,?)',
      [m.filename, m.original_name ?? null, m.mime ?? null, Number(m.bytes || 0),
        m.alt ?? null, m.uploaded_by ?? null, now()]);
    return r.lastId;
  },
  async setAlt(id, alt) {
    await db().run('UPDATE `media` SET `alt` = ? WHERE `id` = ?', [alt, Number(id)]);
  },
  async remove(id) {
    await db().run('DELETE FROM `media` WHERE `id` = ?', [Number(id)]);
  },
  async totalBytes() {
    const r = await db().get('SELECT COALESCE(SUM(`bytes`),0) AS b FROM `media`');
    return Number(r.b);
  },
};

/* ==================================================================== menus */
const menus = {
  async byLocation(location) {
    return db().all(
      'SELECT * FROM `menus` WHERE `location` = ? ORDER BY `sort_order`, `id`', [location]);
  },
  /** Header menu as a two-level tree. */
  async tree(location) {
    const rows = await menus.byLocation(location);
    const tops = rows.filter((r) => !r.parent_id);
    return tops.map((t) => ({
      ...t,
      children: rows.filter((c) => c.parent_id === t.id),
    }));
  },
  async create(m) {
    const r = await db().run(
      'INSERT INTO `menus` (`location`,`label`,`href`,`parent_id`,`sort_order`) VALUES (?,?,?,?,?)',
      [m.location, m.label, m.href, m.parent_id ?? null, Number(m.sort_order || 0)]);
    return r.lastId;
  },
  async update(id, m) {
    await db().run(
      'UPDATE `menus` SET `label` = ?, `href` = ?, `sort_order` = ?, `parent_id` = ? WHERE `id` = ?',
      [m.label, m.href, Number(m.sort_order || 0), m.parent_id ?? null, Number(id)]);
  },
  async remove(id) {
    await db().run('DELETE FROM `menus` WHERE `parent_id` = ?', [Number(id)]);
    await db().run('DELETE FROM `menus` WHERE `id` = ?', [Number(id)]);
  },
  async byId(id) {
    return db().get('SELECT * FROM `menus` WHERE `id` = ?', [Number(id)]);
  },
};

/* ==================================================================== leads */
const LEAD_STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];

const leads = {
  LEAD_STATUSES,
  async create(l) {
    const ts = now();
    const r = await db().run(
      'INSERT INTO `leads` (`name`,`email`,`phone`,`company`,`service`,`message`,`source_page`,' +
      '`status`,`value`,`created_at`,`updated_at`) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [l.name, l.email, l.phone ?? null, l.company ?? null, l.service ?? null,
        l.message ?? null, l.source_page ?? null, l.status || 'new', Number(l.value || 0), ts, ts]);
    return r.lastId;
  },
  async byId(id) {
    return db().get('SELECT * FROM `leads` WHERE `id` = ?', [Number(id)]);
  },
  async list({ status, owner, search, limit = 200 } = {}) {
    const where = [];
    const params = [];
    if (status) { where.push('l.`status` = ?'); params.push(status); }
    if (owner) { where.push('l.`owner_id` = ?'); params.push(Number(owner)); }
    if (search) {
      where.push('(l.`name` LIKE ? OR l.`email` LIKE ? OR l.`company` LIKE ? OR l.`message` LIKE ?)');
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }
    const sql = 'SELECT l.*, u.`name` AS owner_name FROM `leads` l ' +
      'LEFT JOIN `users` u ON u.`id` = l.`owner_id` ' +
      (where.length ? 'WHERE ' + where.join(' AND ') + ' ' : '') +
      'ORDER BY l.`id` DESC LIMIT ?';
    return db().all(sql, [...params, Number(limit)]);
  },
  async update(id, { status, owner_id, value }) {
    await db().run(
      'UPDATE `leads` SET `status` = ?, `owner_id` = ?, `value` = ?, `updated_at` = ? WHERE `id` = ?',
      [status, owner_id ?? null, Number(value || 0), now(), Number(id)]);
  },
  async remove(id) {
    await db().run('DELETE FROM `leads` WHERE `id` = ?', [Number(id)]);
  },
};

/* ================================================================== tickets */
const TICKET_STATUSES = ['intake', 'in_progress', 'review', 'revision', 'delivered'];
const PRIORITIES = ['low', 'normal', 'rush'];
const JOB_TYPES = ['Vector redraw', 'Virtual mockup', 'Print artwork', 'Apparel graphic',
  'Web design', 'Web build', 'SEO audit', 'Ad creative', 'Social content', 'Other'];

const tickets = {
  TICKET_STATUSES, PRIORITIES, JOB_TYPES,
  async create(t, userId) {
    const ts = now();
    const r = await db().run(
      'INSERT INTO `tickets` (`ref`,`lead_id`,`title`,`job_type`,`description`,`status`,' +
      '`priority`,`owner_id`,`due_at`,`attachment`,`created_at`,`updated_at`) ' +
      'VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [null, t.lead_id ?? null, t.title, t.job_type, t.description ?? null,
        t.status || 'intake', t.priority || 'normal', t.owner_id ?? null,
        t.due_at ?? null, t.attachment ?? null, ts, ts]);
    const id = r.lastId;
    await db().run('UPDATE `tickets` SET `ref` = ? WHERE `id` = ?', ['SI-' + (1000 + id), id]);
    await activity.log('ticket', id, userId, 'created', t.title);
    return id;
  },
  async byId(id) {
    return db().get('SELECT * FROM `tickets` WHERE `id` = ?', [Number(id)]);
  },
  async list({ status, owner, search, limit = 200 } = {}) {
    const where = [];
    const params = [];
    if (status) { where.push('t.`status` = ?'); params.push(status); }
    if (owner) { where.push('t.`owner_id` = ?'); params.push(Number(owner)); }
    if (search) {
      where.push('(t.`title` LIKE ? OR t.`ref` LIKE ? OR t.`description` LIKE ?)');
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    // Sorted in JS afterwards: MySQL and SQLite disagree on how booleans inside
    // ORDER BY CASE expressions collate, and this keeps the SQL portable.
    const sql = 'SELECT t.*, u.`name` AS owner_name, l.`name` AS lead_name FROM `tickets` t ' +
      'LEFT JOIN `users` u ON u.`id` = t.`owner_id` ' +
      'LEFT JOIN `leads` l ON l.`id` = t.`lead_id` ' +
      (where.length ? 'WHERE ' + where.join(' AND ') + ' ' : '') +
      'ORDER BY t.`id` DESC LIMIT ?';
    const rows = await db().all(sql, [...params, Number(limit)]);
    const rank = { rush: 0, normal: 1, low: 2 };
    return rows.sort((a, b) => {
      const p = (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9);
      if (p) return p;
      if (!a.due_at && b.due_at) return 1;
      if (a.due_at && !b.due_at) return -1;
      if (a.due_at && b.due_at && a.due_at !== b.due_at) return a.due_at < b.due_at ? -1 : 1;
      return b.id - a.id;
    });
  },
  async update(id, { status, priority, owner_id, due_at }) {
    await db().run(
      'UPDATE `tickets` SET `status` = ?, `priority` = ?, `owner_id` = ?, `due_at` = ?, ' +
      '`updated_at` = ? WHERE `id` = ?',
      [status, priority, owner_id ?? null, due_at ?? null, now(), Number(id)]);
  },
};

/* ==================================================================== notes */
const notes = {
  async add(entityType, entityId, userId, body) {
    await db().run(
      'INSERT INTO `notes` (`entity_type`,`entity_id`,`user_id`,`body`,`created_at`) VALUES (?,?,?,?,?)',
      [entityType, Number(entityId), userId ?? null, body, now()]);
  },
  async forEntity(entityType, entityId) {
    return db().all(
      'SELECT n.*, u.`name` AS user_name FROM `notes` n LEFT JOIN `users` u ON u.`id` = n.`user_id` ' +
      'WHERE n.`entity_type` = ? AND n.`entity_id` = ? ORDER BY n.`id` DESC',
      [entityType, Number(entityId)]);
  },
};

/* ================================================================== metrics */
async function metrics() {
  const d = db();
  const one = async (sql, p) => (await d.get(sql, p));
  const leadsByStatus = {};
  for (const r of await d.all('SELECT `status`, COUNT(*) AS n FROM `leads` GROUP BY `status`')) {
    leadsByStatus[r.status] = Number(r.n);
  }
  const ticketsByStatus = {};
  for (const r of await d.all('SELECT `status`, COUNT(*) AS n FROM `tickets` GROUP BY `status`')) {
    ticketsByStatus[r.status] = Number(r.n);
  }
  const won = leadsByStatus.won || 0;
  const closed = won + (leadsByStatus.lost || 0);
  const cutoff7 = D.now(-7 * 86400000);

  return {
    leadsTotal: Number((await one('SELECT COUNT(*) AS n FROM `leads`')).n),
    leadsNew: leadsByStatus.new || 0,
    leadsByStatus,
    ticketsByStatus,
    ticketsOpen: Number((await one(
      "SELECT COUNT(*) AS n FROM `tickets` WHERE `status` <> 'delivered'")).n),
    ticketsOverdue: Number((await one(
      "SELECT COUNT(*) AS n FROM `tickets` WHERE `status` <> 'delivered' AND `due_at` IS NOT NULL AND `due_at` < ?",
      [D.today()])).n),
    pipelineValue: Number((await one(
      "SELECT COALESCE(SUM(`value`),0) AS v FROM `leads` WHERE `status` IN ('contacted','quoted')")).v),
    wonValue: Number((await one(
      "SELECT COALESCE(SUM(`value`),0) AS v FROM `leads` WHERE `status` = 'won'")).v),
    winRate: closed ? Math.round((won / closed) * 100) : 0,
    last7: Number((await one('SELECT COUNT(*) AS n FROM `leads` WHERE `created_at` >= ?', [cutoff7])).n),
  };
}

module.exports = {
  activity, users, pages, settings, media, menus, leads, tickets, notes, metrics,
  ROLES, PAGE_TYPES, PAGE_STATUSES, LEAD_STATUSES, TICKET_STATUSES, PRIORITIES, JOB_TYPES,
  hydrate,
};
