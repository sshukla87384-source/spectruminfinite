'use strict';
/**
 * MySQL verifier.
 *
 * The automated test suite runs against SQLite, because a MySQL server was not
 * available in the environment this was built in. This script closes that gap:
 * it points the real data layer at your real MySQL database and exercises every
 * table and every query the application uses, then cleans up after itself.
 *
 * Run it once after setting up the database on Hostinger:
 *
 *   DB_DRIVER=mysql DB_HOST=localhost DB_USER=... DB_PASSWORD=... DB_NAME=... \
 *     npm run verify:mysql
 *
 * Exit code 0 means the MySQL path is proven end to end. Anything else prints
 * the failing statement so you know exactly what to look at.
 *
 * Safe to run against a database that already holds real data: everything it
 * creates is prefixed `__verify__` and deleted at the end, and it never
 * modifies or deletes a row it did not create.
 */
const D = require('../db');
const schema = require('../db/schema');
const M = require('../models');

let pass = 0;
const failures = [];

async function step(label, fn) {
  try {
    const out = await fn();
    pass += 1;
    process.stdout.write('.');
    return out;
  } catch (e) {
    failures.push(`${label}\n        ${String((e && e.message) || e).split('\n')[0]}`);
    process.stdout.write('X');
    return undefined;
  }
}

(async () => {
  if (D.DRIVER !== 'mysql') {
    // VERIFY_ALLOW_SQLITE exists so the verifier's own logic can be tested
    // without a MySQL server. It proves the script is correct; it does not
    // prove anything about MySQL.
    if (process.env.VERIFY_ALLOW_SQLITE !== '1') {
      console.error('\n  This script must run against MySQL.');
      console.error('  Set DB_DRIVER=mysql plus DB_HOST, DB_USER, DB_PASSWORD and DB_NAME.\n');
      process.exit(2);
    }
    console.log('\n  [note] Running against SQLite to self-test the verifier.');
    console.log('         This does NOT verify MySQL. Re-run with real MySQL credentials.');
  }

  const db = D.get();
  console.log(`\n  Verifying ${db.label}\n`);

  const MARK = '__verify__';
  const created = { users: [], leads: [], tickets: [], pages: [], menus: [], media: [], settings: [] };

  process.stdout.write('  connection and schema    ');
  await step('SELECT 1', () => db.get('SELECT 1 AS ok'));
  if (D.DRIVER === 'mysql') {
    await step('server reports its character set', async () => {
      await db.get("SHOW VARIABLES LIKE 'character_set_client'");
    });
  }
  await step('migrate creates every table', () => schema.migrate(db));
  for (const t of schema.TABLES) {
    await step(`table ${t} exists and is queryable`,
      () => db.get(`SELECT COUNT(*) AS n FROM \`${t}\``));
  }

  process.stdout.write('\n  writes and reads         ');
  const userId = await step('users.create', () => M.users.create({
    name: MARK + ' User', email: `${MARK}@example.invalid`,
    passwordHash: 'x'.repeat(60), role: 'designer',
  }));
  if (userId) created.users.push(userId);
  await step('users.byEmail', () => M.users.byEmail(`${MARK}@example.invalid`));
  await step('users.byId', () => M.users.byId(userId));
  await step('users.staff', () => M.users.staff());
  await step('users.activeAdmins', () => M.users.activeAdmins());
  await step('users.setRole', () => M.users.setRole(userId, 'sales'));
  await step('users.setActive', () => M.users.setActive(userId, 0));

  const leadId = await step('leads.create', () => M.leads.create({
    name: MARK + ' Lead', email: `${MARK}lead@example.invalid`,
    phone: '+1 000 000 0000', company: MARK, service: 'SEO',
    message: 'Verification row. Safe to delete.', source_page: '/verify',
  }));
  if (leadId) created.leads.push(leadId);
  await step('leads.byId', () => M.leads.byId(leadId));
  await step('leads.update', () => M.leads.update(leadId, { status: 'quoted', owner_id: userId, value: 1234.56 }));
  await step('leads.list unfiltered', () => M.leads.list({ limit: 5 }));
  await step('leads.list by status', () => M.leads.list({ status: 'quoted', limit: 5 }));
  await step('leads.list by owner', () => M.leads.list({ owner: userId, limit: 5 }));
  await step('leads.list with search (LIKE binding)', () => M.leads.list({ search: MARK, limit: 5 }));
  await step('leads.list search with a quote character', () => M.leads.list({ search: "' OR 1=1 --", limit: 5 }));
  await step('decimal value round-trips', async () => {
    const l = await M.leads.byId(leadId);
    if (Math.abs(Number(l.value) - 1234.56) > 0.001) throw new Error(`value came back as ${l.value}`);
  });

  const ticketId = await step('tickets.create', () => M.tickets.create({
    lead_id: leadId, title: MARK + ' Ticket', job_type: 'Vector redraw',
    description: 'Verification row.', priority: 'rush', owner_id: userId, due_at: D.today(3),
  }, userId));
  if (ticketId) created.tickets.push(ticketId);
  await step('tickets.byId and ref generated', async () => {
    const t = await M.tickets.byId(ticketId);
    if (!t.ref) throw new Error('ticket ref was not written back');
  });
  await step('tickets.update', () => M.tickets.update(ticketId, {
    status: 'review', priority: 'normal', owner_id: userId, due_at: D.today(5),
  }));
  await step('tickets.list with joins', () => M.tickets.list({ limit: 5 }));
  await step('tickets.list by status', () => M.tickets.list({ status: 'review', limit: 5 }));
  await step('tickets.list with search', () => M.tickets.list({ search: MARK, limit: 5 }));

  await step('notes.add', () => M.notes.add('lead', leadId, userId, 'Verification note.'));
  await step('notes.forEntity', () => M.notes.forEntity('lead', leadId));
  await step('activity.log', () => M.activity.log('system', null, userId, 'verify_run', 'MySQL verification'));
  await step('activity.recent', () => M.activity.recent(5));

  process.stdout.write('\n  content, JSON and unicode ');
  const bigBody = {
    problem: { heading: 'H', items: [['a', 'b'], ['c', 'd']] },
    deliverables: { heading: 'D', groups: [{ title: 'G', items: ['1', '2'] }] },
    how: { heading: 'How', steps: [['s', 't']] },
    pricing: { heading: 'P', note: 'n', unit: 'u', tiers: [{ name: 'T', price: '$1', items: [['k', 'v']] }] },
    faqs: [['q', 'a']],
    unicode: 'Émoji ✓ — ₹ 中文 «quotes» \'apostrophe\' "double"',
  };
  const pageId = await step('pages.create with JSON body', () => M.pages.create({
    type: 'service', slug: MARK + '-page', nav_label: MARK, title: MARK + ' Page',
    meta_title: 'T', meta_desc: 'D', eyebrow: 'E', h1: 'H1', lede: 'L',
    accent: '#f5a623', pillar: 'design', status: 'draft', sort_order: 999, body: bigBody,
  }));
  if (pageId) created.pages.push(pageId);
  await step('pages.byId round-trips the JSON body exactly', async () => {
    const p = await M.pages.byId(pageId);
    if (JSON.stringify(p.body) !== JSON.stringify(bigBody)) {
      throw new Error('JSON body did not survive the round trip');
    }
  });
  await step('unicode survives utf8mb4', async () => {
    const p = await M.pages.byId(pageId);
    if (p.body.unicode !== bigBody.unicode) throw new Error(`got: ${p.body.unicode}`);
  });
  await step('pages.update', () => M.pages.update(pageId, {
    slug: MARK + '-page', nav_label: MARK, title: MARK + ' Page 2',
    meta_title: 'T2', meta_desc: 'D2', eyebrow: 'E', h1: 'H1', lede: 'L',
    accent: '#25c4e8', pillar: 'web', hero_image: null,
    status: 'published', sort_order: 998, body: bigBody,
  }));
  await step('pages.slugExists finds a duplicate', async () => {
    if (!await M.pages.slugExists('service', MARK + '-page', 0)) throw new Error('should have found it');
  });
  await step('pages.slugExists excludes the row itself', async () => {
    if (await M.pages.slugExists('service', MARK + '-page', pageId)) throw new Error('should have excluded it');
  });
  await step('pages.listPublished', () => M.pages.listPublished('service'));
  await step('pages.listAll', () => M.pages.listAll('service'));
  await step('pages.listEverything', () => M.pages.listEverything());
  await step('pages.bySlug', () => M.pages.bySlug('service', MARK + '-page'));
  await step('pages.countsByType (GROUP BY)', () => M.pages.countsByType());
  await step('pages.recentlyEdited', () => M.pages.recentlyEdited(5));
  await step('pages.setStatus', () => M.pages.setStatus(pageId, 'draft'));
  await step('pages.setSortOrder', () => M.pages.setSortOrder(pageId, 997));

  process.stdout.write('\n  settings, menus, media   ');
  await step('settings.set inserts', () => M.settings.set(MARK, { a: 1, b: 'two' }));
  created.settings.push(MARK);
  await step('settings.set updates (portable upsert)', () => M.settings.set(MARK, { a: 2 }));
  await step('settings.get returns the updated value', async () => {
    const v = await M.settings.get(MARK);
    if (!v || v.a !== 2) throw new Error(`got ${JSON.stringify(v)}`);
  });
  await step('settings.all', () => M.settings.all());

  const menuId = await step('menus.create', () => M.menus.create({
    location: 'header', label: MARK, href: '/verify', sort_order: 900,
  }));
  if (menuId) created.menus.push(menuId);
  const childId = await step('menus.create child', () => M.menus.create({
    location: 'header', label: MARK + ' child', href: '/verify/child',
    parent_id: menuId, sort_order: 901,
  }));
  if (childId) created.menus.push(childId);
  await step('menus.tree nests children', async () => {
    const tree = await M.menus.tree('header');
    const node = tree.find((n) => n.id === menuId);
    if (!node || !node.children.some((c) => c.id === childId)) {
      throw new Error('child was not nested under its parent');
    }
  });
  await step('menus.update', () => M.menus.update(menuId, { label: MARK + '2', href: '/v2', sort_order: 902, parent_id: null }));
  await step('menus.byLocation', () => M.menus.byLocation('header'));

  const mediaId = await step('media.create', () => M.media.create({
    filename: MARK + '.png', original_name: 'verify.png', mime: 'image/png',
    bytes: 2048, alt: 'verification', uploaded_by: userId,
  }));
  if (mediaId) created.media.push(mediaId);
  await step('media.list', () => M.media.list(5));
  await step('media.setAlt', () => M.media.setAlt(mediaId, 'updated alt'));
  await step('media.totalBytes (SUM)', () => M.media.totalBytes());

  process.stdout.write('\n  aggregates and transactions ');
  await step('metrics() runs every aggregate', async () => {
    const m = await M.metrics();
    for (const k of ['leadsTotal', 'ticketsOpen', 'ticketsOverdue', 'pipelineValue', 'wonValue', 'winRate', 'last7']) {
      if (typeof m[k] !== 'number' || Number.isNaN(m[k])) throw new Error(`${k} came back as ${m[k]}`);
    }
  });
  await step('transaction commits', async () => {
    await db.tx(async () => { await M.settings.set(MARK + '_tx', 'committed'); });
    if (await M.settings.get(MARK + '_tx') !== 'committed') throw new Error('commit did not persist');
    created.settings.push(MARK + '_tx');
  });
  await step('transaction rolls back on error', async () => {
    try {
      await db.tx(async () => {
        await M.settings.set(MARK + '_rb', 'should not survive');
        throw new Error('deliberate');
      });
    } catch (_) { /* expected */ }
    const v = await M.settings.get(MARK + '_rb');
    if (v !== undefined) {
      created.settings.push(MARK + '_rb');
      throw new Error('rollback did not discard the write');
    }
  });

  process.stdout.write('\n  cleanup                  ');
  for (const id of created.tickets) await step('delete ticket', () => db.run('DELETE FROM `tickets` WHERE `id` = ?', [id]));
  for (const id of created.leads) await step('delete lead', () => db.run('DELETE FROM `leads` WHERE `id` = ?', [id]));
  for (const id of created.pages) await step('delete page', () => M.pages.remove(id));
  for (const id of created.menus) await step('delete menu', () => db.run('DELETE FROM `menus` WHERE `id` = ?', [id]));
  for (const id of created.media) await step('delete media', () => M.media.remove(id));
  for (const k of created.settings) await step('delete setting', () => db.run('DELETE FROM `settings` WHERE `skey` = ?', [k]));
  await step('delete notes', () => db.run('DELETE FROM `notes` WHERE `body` = ?', ['Verification note.']));
  await step('delete activity', () => db.run('DELETE FROM `activity` WHERE `action` = ?', ['verify_run']));
  for (const id of created.users) await step('delete user', () => db.run('DELETE FROM `users` WHERE `id` = ?', [id]));

  await db.close();

  console.log(`\n\n  ${pass} checks passed, ${failures.length} failed\n`);
  if (failures.length) {
    console.log('  Failures:');
    failures.forEach((f) => console.log('   - ' + f));
    console.log('\n  The MySQL path is NOT verified. Do not go live until these pass.\n');
    process.exit(1);
  }
  if (D.DRIVER === 'mysql') {
    console.log('  Every table, query, aggregate and transaction works on your MySQL server.');
  } else {
    console.log('  The verifier itself is sound (ran against SQLite).');
    console.log('  MySQL is still UNVERIFIED - re-run with real MySQL credentials.');
  }
  console.log('  All verification rows were removed.\n');
  process.exit(0);
})().catch((e) => {
  console.error('\n\n  Verifier crashed before it could finish:\n ', e);
  console.error('\n  Usually this means the connection details are wrong or the database');
  console.error('  user lacks CREATE permission. Check DB_HOST, DB_USER, DB_PASSWORD, DB_NAME.\n');
  process.exit(2);
});
