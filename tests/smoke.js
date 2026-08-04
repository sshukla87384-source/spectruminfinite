'use strict';
/**
 * End-to-end suite. Boots the real app on an ephemeral port against a throwaway
 * database, then exercises the public site, form intake, auth, the admin panel,
 * the CRM, and every role's permissions in both directions.
 *
 *   node tests/smoke.js
 *
 * Runs against SQLite. The MySQL binding is proven separately by
 * scripts/verify-mysql.js, which you run against your own database.
 */
const path = require('path');
const fs = require('fs');
const os = require('os');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'si-test-'));
process.env.DATA_DIR = TMP;
process.env.DB_PATH = path.join(TMP, 'test.db');
process.env.DB_DRIVER = 'sqlite';
process.env.UPLOAD_DIR = path.join(TMP, 'uploads');
process.env.SESSION_SECRET = 'test-secret-not-for-production';

const app = require('../server');
const { seed } = require('../db/seed');
const M = require('../models');

let pass = 0, fail = 0;
const failures = [];

function ok(cond, label, extra) {
  if (cond) { pass++; process.stdout.write('.'); }
  else { fail++; failures.push(label + (extra ? '\n      ' + String(extra).slice(0, 300) : '')); process.stdout.write('X'); }
}
function group(name) { process.stdout.write(`\n  ${name.padEnd(36)} `); }

function jar() {
  const store = new Map();
  return {
    header() { return [...store].map(([k, v]) => `${k}=${v}`).join('; '); },
    absorb(res) {
      const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      for (const c of raw) {
        const [pair] = c.split(';');
        const i = pair.indexOf('=');
        store.set(pair.slice(0, i), pair.slice(i + 1));
      }
    },
  };
}

let BASE;
async function req(method, url, { body, cookies, json, multipart } = {}) {
  const headers = {};
  if (cookies) headers.Cookie = cookies.header();
  let payload;
  if (multipart) { payload = multipart; }
  else if (body && json) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  else if (body) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    payload = new URLSearchParams(body).toString();
  }
  const res = await fetch(BASE + url, { method, headers, body: payload, redirect: 'manual' });
  if (cookies) cookies.absorb(res);
  return { status: res.status, text: await res.text(), location: res.headers.get('location'), res };
}
const csrfFrom = (html) => (html.match(/name="_csrf" value="([^"]+)"/) || [])[1];

(async function main() {
  await seed();
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  BASE = `http://127.0.0.1:${server.address().port}`;

  const svc = await M.pages.listPublished('service');
  const ind = await M.pages.listPublished('industry');
  const wrk = await M.pages.listPublished('work');
  const pst = await M.pages.listPublished('post');

  /* ------------------------------------------------------- public routes */
  group('public pages render');
  const publicUrls = [
    '/', '/services', '/industries', '/work', '/insights', '/about', '/contact',
    ...svc.map((x) => `/services/${x.slug}`), ...ind.map((x) => `/industries/${x.slug}`),
    ...wrk.map((x) => `/work/${x.slug}`), ...pst.map((x) => `/insights/${x.slug}`),
  ];
  for (const u of publicUrls) {
    const r = await req('GET', u);
    ok(r.status === 200, `GET ${u} -> ${r.status}`, r.status !== 200 ? r.text : '');
    ok(/<\/html>/.test(r.text), `GET ${u} returned a complete document`);
  }
  ok(publicUrls.length === 33, `expected 33 public urls, got ${publicUrls.length}`);

  group('content comes from the database');
  const home = await req('GET', '/');
  const brandName = await M.settings.get('brand_name');
  ok(home.text.includes(brandName), 'homepage renders the brand name from settings');
  const menu = await M.menus.tree('header');
  ok(home.text.includes(menu[0].label), 'header menu rendered from the menus table');
  ok(/Services/.test(home.text) && home.text.includes(`/services/${svc[0].slug}`),
    'service dropdown links come from the database');

  group('meta, canonical, schema');
  for (const u of ['/', `/services/${svc[0].slug}`, `/industries/${ind[0].slug}`, `/insights/${pst[0].slug}`]) {
    const r = await req('GET', u);
    ok(/<link rel="canonical"/.test(r.text), `${u} has a canonical tag`);
    ok(/<meta name="description"/.test(r.text), `${u} has a meta description`);
  }
  const ld = [...home.text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  ok(ld.length === 1, 'home has one JSON-LD block');
  let graph = null;
  try { graph = JSON.parse(ld[0][1]); ok(true, 'home JSON-LD parses'); }
  catch (e) { ok(false, 'home JSON-LD parses', e.message); }
  if (graph) {
    const types = graph['@graph'].map((n) => n['@type']);
    ok(types.includes('Organization') && types.includes('FAQPage'), `JSON-LD types: ${types}`);
  }

  group('404, robots, sitemap');
  ok((await req('GET', '/services/nope')).status === 404, 'unknown service 404s');
  ok((await req('GET', '/nope')).status === 404, 'unknown path 404s');
  const rb = await req('GET', '/robots.txt');
  ok(/Disallow: \/crm/.test(rb.text) && /Disallow: \/admin/.test(rb.text),
    'robots.txt blocks both back-office areas');
  const sm = await req('GET', '/sitemap.xml');
  ok((sm.text.match(/<loc>/g) || []).length === 33, 'sitemap lists all 33 pages');
  ok(!/\/crm|\/admin/.test(sm.text), 'sitemap leaks neither back-office area');

  group('static assets');
  for (const a of ['/static/css/site.css', '/static/css/crm.css', '/static/js/site.js',
                   '/static/js/crm.js', '/static/js/office.js', '/static/img/spectrum-logo.png']) {
    ok((await req('GET', a)).status === 200, `GET ${a}`);
  }

  /* ------------------------------------------------------ intake -> CRM */
  group('contact form creates a lead');
  const visitor = jar();
  const form = await req('GET', '/contact', { cookies: visitor });
  const token = csrfFrom(form.text);
  ok(!!token, 'contact form exposes a CSRF token');
  const before = (await M.metrics()).leadsTotal;
  const submit = await req('POST', '/contact', {
    cookies: visitor,
    body: { _csrf: token, name: 'Test Buyer', email: 'buyer@example.com', phone: '+1 555 0100',
      company: 'Example Promo', service: 'Production Ready Artwork',
      message: 'Twelve logos to vectorise, needed Thursday.',
      source_page: '/services/production-ready-artwork', website_url: '' },
  });
  ok(submit.status === 200 && /Reference #/.test(submit.text), `submit -> ${submit.status}`, submit.text);
  ok((await M.metrics()).leadsTotal === before + 1, 'lead count incremented by exactly one');
  const created = (await M.leads.list({ search: 'buyer@example.com' }))[0];
  ok(created && created.status === 'new', 'new lead defaults to status new');
  ok(created && created.source_page === '/services/production-ready-artwork',
    'lead records the originating page');

  group('form validation and abuse');
  const bad = await req('POST', '/contact', {
    cookies: visitor, body: { _csrf: token, name: 'x', email: 'nope', message: '' } });
  ok(bad.status === 422 && /valid email/i.test(bad.text), `invalid submit -> ${bad.status}`);
  const honey = await req('POST', '/contact', {
    cookies: visitor, body: { _csrf: token, name: 'Bot', email: 'b@example.com',
      message: 'spam spam', website_url: 'http://spam.example' } });
  ok(honey.status === 422, `honeypot -> ${honey.status}`);
  ok((await M.metrics()).leadsTotal === before + 1, 'neither rejected submit created a lead');
  ok((await req('POST', '/contact', { cookies: visitor,
    body: { name: 'No Token', email: 'nt@example.com', message: 'hello there' } })).status === 403,
    'missing CSRF token is rejected');
  ok((await req('POST', '/contact', { cookies: visitor,
    body: { _csrf: 'wrong', name: 'Bad', email: 'bt@example.com', message: 'hello there' } })).status === 403,
    'wrong CSRF token is rejected');

  group('JSON intake api');
  const apiForm = await req('GET', '/contact', { cookies: visitor });
  const api = await req('POST', '/api/leads', { cookies: visitor, json: true,
    body: { _csrf: csrfFrom(apiForm.text), name: 'Api Lead', email: 'api@example.com',
      message: 'Posted from an external form.', service: 'SEO' } });
  ok(api.status === 201, `POST /api/leads -> ${api.status}`, api.text);
  let apiJson = null; try { apiJson = JSON.parse(api.text); } catch (_) {}
  ok(apiJson && apiJson.ok === true && typeof apiJson.id === 'number', 'api returns {ok, id}');

  /* -------------------------------------------------------------- auth */
  group('back office requires auth');
  for (const u of ['/admin', '/admin/content/service', '/admin/media', '/admin/settings',
                   '/admin/seo', '/admin/menus', '/admin/users',
                   '/crm', '/crm/leads', '/crm/tickets', '/crm/pipeline']) {
    const r = await req('GET', u);
    ok(r.status === 302 && /\/login/.test(r.location || ''), `anonymous ${u} -> ${r.status}`);
  }

  group('credentials are checked');
  const lj = jar();
  const lp = await req('GET', '/login', { cookies: lj });
  ok(lp.status === 200, 'login page renders');
  ok((await req('POST', '/login', { cookies: lj,
    body: { _csrf: csrfFrom(lp.text), email: 'admin@spectruminfinite.com', password: 'wrong' } })).status === 401,
    'wrong password -> 401');
  ok((await req('POST', '/login', { cookies: lj,
    body: { _csrf: csrfFrom(lp.text), email: 'nobody@example.com', password: 'whatever' } })).status === 401,
    'unknown account -> 401');

  async function signIn(email, password) {
    const j = jar();
    const page = await req('GET', '/login', { cookies: j });
    const r = await req('POST', '/login', { cookies: j,
      body: { _csrf: csrfFrom(page.text), email, password } });
    return { jar: j, res: r };
  }

  group('open redirect is blocked');
  const orJar = jar();
  const orPage = await req('GET', '/login?next=https://evil.example/x', { cookies: orJar });
  const orRes = await req('POST', '/login', { cookies: orJar,
    body: { _csrf: csrfFrom(orPage.text), email: 'admin@spectruminfinite.com',
      password: 'ChangeMe!admin1', next: 'https://evil.example/x' } });
  ok(orRes.status === 302 && !/evil\.example/.test(orRes.location || ''),
    `?next to an external host ignored (went to ${orRes.location})`);

  /* ------------------------------------------------- role access matrix */
  group('role access matrix');
  const ADMIN_URLS = ['/admin', '/admin/content/service', '/admin/media', '/admin/settings',
    '/admin/seo', '/admin/menus'];
  const expected = {
    admin:    { admin: 200, users: 200, crm: 200, leads: 200, pipeline: 200 },
    editor:   { admin: 200, users: 403, crm: 200, leads: 200, pipeline: 403 },
    sales:    { admin: 403, users: 403, crm: 200, leads: 200, pipeline: 200 },
    designer: { admin: 403, users: 403, crm: 200, leads: 200, pipeline: 403 },
  };
  const creds = {
    admin: ['admin@spectruminfinite.com', 'ChangeMe!admin1'],
    editor: ['editor@spectruminfinite.com', 'ChangeMe!editor1'],
    sales: ['sales@spectruminfinite.com', 'ChangeMe!sales1'],
    designer: ['design@spectruminfinite.com', 'ChangeMe!design1'],
  };
  const sessions = {};
  for (const [role, [email, pw]] of Object.entries(creds)) {
    const s = await signIn(email, pw);
    ok(s.res.status === 302, `${role} signs in`);
    sessions[role] = s.jar;
    const e = expected[role];
    for (const u of ADMIN_URLS) {
      const r = await req('GET', u, { cookies: s.jar });
      ok(r.status === e.admin, `${role} GET ${u} -> ${r.status}, wanted ${e.admin}`);
    }
    for (const [u, want] of [['/admin/users', e.users], ['/crm', e.crm],
                             ['/crm/leads', e.leads], ['/crm/pipeline', e.pipeline]]) {
      const r = await req('GET', u, { cookies: s.jar });
      ok(r.status === want, `${role} GET ${u} -> ${r.status}, wanted ${want}`);
    }
  }

  group('write permissions are enforced');
  // A sales user must not be able to POST into the admin panel.
  const salesDash = await req('GET', '/crm', { cookies: sessions.sales });
  const salesToken = csrfFrom(salesDash.text);
  const salesWrite = await req('POST', '/admin/settings', { cookies: sessions.sales,
    body: { _csrf: salesToken, brand_name: 'Hijacked' } });
  ok(salesWrite.status === 403, `sales POST /admin/settings -> ${salesWrite.status}`);
  ok(await M.settings.get('brand_name') !== 'Hijacked', 'settings were not changed by sales');

  // A designer must not be able to change a lead.
  const dLead = await req('GET', `/crm/leads/${created.id}`, { cookies: sessions.designer });
  ok(dLead.status === 200 && /read-only/.test(dLead.text), 'designer sees leads read-only');
  const dWrite = await req('POST', `/crm/leads/${created.id}`, { cookies: sessions.designer,
    body: { _csrf: csrfFrom(dLead.text), status: 'lost', value: '0' } });
  ok(dWrite.status === 403, `designer lead write -> ${dWrite.status}`);
  ok((await M.leads.byId(created.id)).status === 'new', 'lead status unchanged by designer');

  // An editor must not be able to create users.
  const eDash = await req('GET', '/admin', { cookies: sessions.editor });
  const eWrite = await req('POST', '/admin/users', { cookies: sessions.editor,
    body: { _csrf: csrfFrom(eDash.text), name: 'Sneak', email: 'sneak@example.com',
      password: 'LongEnoughPassword1', role: 'admin' } });
  ok(eWrite.status === 403, `editor POST /admin/users -> ${eWrite.status}`);
  ok(!await M.users.byEmail('sneak@example.com'), 'editor could not create a user');

  // A designer can still progress their own ticket.
  const anyTicket = (await M.tickets.list({ limit: 1 }))[0];
  const dTicket = await req('GET', `/crm/tickets/${anyTicket.id}`, { cookies: sessions.designer });
  const dTicketWrite = await req('POST', `/crm/tickets/${anyTicket.id}`, { cookies: sessions.designer,
    body: { _csrf: csrfFrom(dTicket.text), status: 'review', priority: 'normal', owner_id: '' } });
  ok(dTicketWrite.status === 302, `designer ticket write -> ${dTicketWrite.status}`);
  ok((await M.tickets.byId(anyTicket.id)).status === 'review', 'designer progressed the ticket');

  // A second designer session, because the first is deliberately logged out later.
  sessions.designer2 = (await signIn(...creds.designer)).jar;

  group('deal values hidden from designer');
  const dCrm = await req('GET', '/crm', { cookies: sessions.designer });
  ok(!/In pipeline/.test(dCrm.text), 'designer dashboard hides pipeline value');
  const aCrm = await req('GET', '/crm', { cookies: sessions.admin });
  ok(/In pipeline/.test(aCrm.text), 'admin dashboard shows pipeline value');

  /* ------------------------------------------------------- admin panel */
  group('admin edits content and it goes live');
  const listPage = await req('GET', '/admin/content/post', { cookies: sessions.admin });
  const editHref = (listPage.text.match(/href="(\/admin\/content\/post\/\d+)"/) || [])[1];
  ok(!!editHref, 'content list links to an editor');
  const editPage = await req('GET', editHref, { cookies: sessions.admin });
  ok(editPage.status === 200, `content editor -> ${editPage.status}`);
  const saved = await req('POST', editHref, { cookies: sessions.admin,
    body: { _csrf: csrfFrom(editPage.text), title: 'Edited By Test', slug: 'edited-by-test',
      nav_label: 'Edited', h1: 'Edited By Test', lede: 'Changed through the admin panel.',
      status: 'published', sort_order: '0', date: '2026-07-01', reading_time: '7',
      category: 'Production', sections: 'A heading | A paragraph.\n | No-heading paragraph.',
      meta_title: 'Edited By Test | SI', meta_desc: 'A description.' } });
  ok(saved.status === 302, `save -> ${saved.status}`, saved.text);
  const live = await req('GET', '/insights/edited-by-test');
  ok(live.status === 200 && /Edited By Test/.test(live.text), 'edit is live at the new slug');
  ok(/A paragraph\./.test(live.text), 'structured body rendered from the database');
  ok((await req('GET', '/sitemap.xml')).text.includes('/insights/edited-by-test'),
    'sitemap picked up the new slug');

  group('draft pages are not public');
  const draftId = await M.pages.create({ type: 'post', slug: 'a-draft-post', nav_label: 'Draft',
    title: 'A Draft Post', h1: 'A Draft Post', lede: 'Not for the public.',
    status: 'draft', sort_order: 0, body: { sections: [['', 'hidden']] } });
  ok((await req('GET', '/insights/a-draft-post')).status === 404, 'draft returns 404 publicly');
  ok(!(await req('GET', '/sitemap.xml')).text.includes('a-draft-post'), 'draft absent from sitemap');
  ok(!(await req('GET', '/insights')).text.includes('A Draft Post'), 'draft absent from the index');
  const adminSeesDraft = await req('GET', `/admin/content/post/${draftId}`, { cookies: sessions.admin });
  ok(adminSeesDraft.status === 200, 'admin can still open the draft');

  group('publish toggle');
  const pub = await req('POST', `/admin/content/post/${draftId}/status`, { cookies: sessions.admin,
    body: { _csrf: csrfFrom(adminSeesDraft.text) } });
  ok(pub.status === 302, `publish toggle -> ${pub.status}`);
  ok((await req('GET', '/insights/a-draft-post')).status === 200, 'now live after publishing');

  group('slug collisions and bad input');
  const newPage = await req('GET', '/admin/content/post/new', { cookies: sessions.admin });
  const dupe = await req('POST', '/admin/content/post/new', { cookies: sessions.admin,
    body: { _csrf: csrfFrom(newPage.text), title: 'Clash', slug: 'edited-by-test',
      status: 'published', sections: ' | body' } });
  ok(dupe.status === 302, 'duplicate slug redirects rather than 500ing');
  ok((await M.pages.listAll('post')).filter((p) => p.slug === 'edited-by-test').length === 1,
    'duplicate slug did not create a second page');
  const noTitle = await req('POST', '/admin/content/post/new', { cookies: sessions.admin,
    body: { _csrf: csrfFrom(newPage.text), title: '', slug: '', status: 'published' } });
  ok(noTitle.status === 302, 'missing title redirects with a message');

  group('pricing JSON is protected from typos');
  const svcList = await req('GET', '/admin/content/service', { cookies: sessions.admin });
  const svcHref = (svcList.text.match(/href="(\/admin\/content\/service\/\d+)"/) || [])[1];
  const svcEdit = await req('GET', svcHref, { cookies: sessions.admin });
  const svcId = Number(svcHref.split('/').pop());
  const tiersBefore = JSON.stringify((await M.pages.byId(svcId)).body.pricing.tiers);
  const badJson = await req('POST', svcHref, { cookies: sessions.admin,
    body: { _csrf: csrfFrom(svcEdit.text), title: 'Still Fine', slug: 'still-fine',
      status: 'published', pricing_tiers: '{{{ not json at all',
      problem_items: 'a | b', deliverable_groups: 'G | one', how_steps: 's | t', faqs: 'q | a' } });
  ok(badJson.status === 302, 'invalid pricing JSON does not 500');
  ok(JSON.stringify((await M.pages.byId(svcId)).body.pricing.tiers) === tiersBefore,
    'invalid pricing JSON left the existing tiers intact');

  group('settings drive the whole site');
  const setPage = await req('GET', '/admin/settings', { cookies: sessions.admin });
  const setSave = await req('POST', '/admin/settings', { cookies: sessions.admin,
    body: { _csrf: csrfFrom(setPage.text), brand_name: 'Spectrum Infinite', tagline: 'A new tagline here',
      positioning: 'p', years: '17+', projects: '1100+', regions: 'US · UAE · India',
      phone_us: '+1-732-917-4133', phone_in: '+91 97640 19333', email: 'team@spectruminfinite.com',
      offices: 'United States | 65 Van Zandt Dr | Hillsborough, NJ 08844',
      stats: '17 | + | Years in production', testimonials: 'Great work | A client | US',
      process: '01 | Call | Fifteen minutes.', home_faqs: 'Q one | A one',
      service_options: 'SEO\nGoogle Ads', work_categories: 'Logos' } });
  ok(setSave.status === 302, `settings save -> ${setSave.status}`);
  const afterSettings = await req('GET', '/');
  ok(/A new tagline here|17\+/.test(afterSettings.text), 'changed settings appear on the site');
  ok(afterSettings.text.includes('17+'), 'years figure updated in the footer/hero');
  const contactAfter = await req('GET', '/contact');
  // Inspect only the dropdown: "Website Care" also appears in the header menu,
  // which is a separate concern.
  const selectBlock = (contactAfter.text.match(/<select id="f-service"[\s\S]*?<\/select>/) || [''])[0];
  ok(/SEO/.test(selectBlock) && /Google Ads/.test(selectBlock),
    'enquiry dropdown contains the new service options');
  ok(!/Website Care/.test(selectBlock),
    'enquiry dropdown dropped the removed options');

  group('menu editor changes navigation');
  const menuPage = await req('GET', '/admin/menus', { cookies: sessions.admin });
  const addMenu = await req('POST', '/admin/menus', { cookies: sessions.admin,
    body: { _csrf: csrfFrom(menuPage.text), location: 'header', label: 'Careers',
      href: '/careers', sort_order: '7' } });
  ok(addMenu.status === 302, `add menu item -> ${addMenu.status}`);
  ok(/Careers/.test((await req('GET', '/')).text), 'new menu item appears in the header');
  const menuRows = await M.menus.byLocation('header');
  const careers = menuRows.find((m) => m.label === 'Careers');
  const del = await req('POST', `/admin/menus/${careers.id}/delete`, { cookies: sessions.admin,
    body: { _csrf: csrfFrom(menuPage.text) } });
  ok(del.status === 302, 'menu item deleted');
  ok(!/Careers/.test((await req('GET', '/')).text), 'removed item no longer in the header');

  group('media upload and validation');
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AARAADAP8A/wH2AAAAAElFTkSuQmCC',
    'base64');
  const mediaPage = await req('GET', '/admin/media', { cookies: sessions.admin });
  ok(mediaPage.status === 200, 'media page renders');
  const fd = new FormData();
  fd.append('_csrf', csrfFrom(mediaPage.text));
  fd.append('files', new Blob([png], { type: 'image/png' }), 'A Test Image.png');
  const up = await req('POST', '/admin/media', { cookies: sessions.admin, multipart: fd });
  ok(up.status === 302, `upload -> ${up.status}`, up.text);
  const items = await M.media.list(10);
  ok(items.length === 1, `one media row created (got ${items.length})`);
  ok(items[0] && /^a-test-image-[0-9a-f]{8}\.png$/.test(items[0].filename),
    `filename sanitised (got ${items[0] && items[0].filename})`);
  ok(fs.existsSync(path.join(process.env.UPLOAD_DIR, items[0].filename)),
    'file written to the upload directory');
  ok((await req('GET', `/uploads/${items[0].filename}`)).status === 200, 'uploaded file is served');

  const badFd = new FormData();
  badFd.append('_csrf', csrfFrom(mediaPage.text));
  badFd.append('files', new Blob([Buffer.from('#!/bin/sh\nrm -rf /')], { type: 'application/x-sh' }), 'evil.sh');
  const badUp = await req('POST', '/admin/media', { cookies: sessions.admin, multipart: badFd });
  ok(badUp.status === 302, 'non-image upload redirects');
  ok((await M.media.list(10)).length === 1, 'non-image was not stored');
  ok(!fs.existsSync(path.join(process.env.UPLOAD_DIR, 'evil.sh')), 'non-image not written to disk');

  const altSave = await req('POST', `/admin/media/${items[0].id}/alt`, { cookies: sessions.admin,
    body: { _csrf: csrfFrom(mediaPage.text), alt: 'A descriptive alt text' } });
  ok(altSave.status === 302, 'alt text saved');
  ok((await M.media.byId(items[0].id)).alt === 'A descriptive alt text', 'alt text persisted');

  group('hero image renders on the page');
  const svcNow = await M.pages.byId(svcId);
  await M.pages.update(svcId, { ...svcNow, hero_image: items[0].filename, body: svcNow.body });
  app.bustCache();
  const withHero = await req('GET', `/services/${svcNow.slug}`);
  ok(withHero.status === 200 && withHero.text.includes(`/uploads/${items[0].filename}`),
    'hero image appears on the public service page');
  ok(/class="ip-hero has-art"/.test(withHero.text), 'hero layout switches when an image is set');

  group('injection and escaping');
  ok((await req('GET', '/crm/leads?search=' + encodeURIComponent("' OR 1=1 --"),
    { cookies: sessions.admin })).text.includes('No leads match'),
    'injection-style search returns nothing rather than everything');
  const xssJar = jar();
  const xssForm = await req('GET', '/contact', { cookies: xssJar });
  await req('POST', '/contact', { cookies: xssJar,
    body: { _csrf: csrfFrom(xssForm.text), name: '<script>alert(1)</script>',
      email: 'xss@example.com', message: '<img src=x onerror=alert(2)>' } });
  const leadsList = await req('GET', '/crm/leads?search=xss@example.com', { cookies: sessions.admin });
  ok(!/<script>alert\(1\)<\/script>/.test(leadsList.text), 'script tag escaped in the CRM');
  ok(!/onerror=alert/.test(leadsList.text), 'inline handler escaped in the CRM');
  const xssPage = await req('POST', '/admin/content/post/new', { cookies: sessions.admin,
    body: { _csrf: csrfFrom(newPage.text), title: '<script>alert(3)</script>', slug: 'xss-title',
      status: 'published', h1: '<script>alert(4)</script>', lede: 'x', sections: ' | body' } });
  ok(xssPage.status === 302, 'page with script tags in the title saved');
  const xssLive = await req('GET', '/insights/xss-title');
  ok(!/<script>alert\(3\)<\/script>/.test(xssLive.text) && !/<script>alert\(4\)<\/script>/.test(xssLive.text),
    'script tags from admin content are escaped on the public page');

  group('last admin cannot be locked out');
  const usersPage = await req('GET', '/admin/users', { cookies: sessions.admin });
  const ut = csrfFrom(usersPage.text);
  const admins = (await M.users.all()).filter((u) => u.role === 'admin');
  ok(admins.length === 1, 'exactly one admin in the fixture');
  await req('POST', `/admin/users/${admins[0].id}/role`, { cookies: sessions.admin,
    body: { _csrf: ut, role: 'designer' } });
  ok((await M.users.byId(admins[0].id)).role === 'admin', 'last admin cannot demote themselves');
  await req('POST', `/admin/users/${admins[0].id}/toggle`, { cookies: sessions.admin, body: { _csrf: ut } });
  ok((await M.users.byId(admins[0].id)).active === 1, 'last admin cannot deactivate themselves');

  group('user management');
  const addU = await req('POST', '/admin/users', { cookies: sessions.admin,
    body: { _csrf: ut, name: 'New Editor', email: 'new.editor@spectruminfinite.com',
      password: 'LongEnoughPassword1', role: 'editor' } });
  ok(addU.status === 302, 'user created');
  ok(!!await M.users.byEmail('new.editor@spectruminfinite.com'), 'user row exists');
  await req('POST', '/admin/users', { cookies: sessions.admin,
    body: { _csrf: ut, name: 'Weak', email: 'weak@spectruminfinite.com', password: 'short', role: 'editor' } });
  ok(!await M.users.byEmail('weak@spectruminfinite.com'), 'short password rejected');
  await req('POST', '/admin/users', { cookies: sessions.admin,
    body: { _csrf: ut, name: 'Dupe', email: 'admin@spectruminfinite.com',
      password: 'LongEnoughPassword1', role: 'admin' } });
  ok((await M.users.all()).filter((u) => u.role === 'admin').length === 1,
    'duplicate email did not create a second admin');
  const newUser = await M.users.byEmail('new.editor@spectruminfinite.com');
  const pwReset = await req('POST', `/admin/users/${newUser.id}/password`, { cookies: sessions.admin,
    body: { _csrf: ut, password: 'AnotherLongPassword2' } });
  ok(pwReset.status === 302, 'password reset accepted');
  const relogin = await signIn('new.editor@spectruminfinite.com', 'AnotherLongPassword2');
  ok(relogin.res.status === 302, 'user can sign in with the reset password');

  group('pipeline drag endpoint');
  const pipe = await req('GET', '/crm/pipeline', { cookies: sessions.admin });
  ok(/data-status="won"/.test(pipe.text), 'pipeline renders all five columns');
  const move = await req('POST', `/crm/api/leads/${created.id}/status`, { cookies: sessions.admin,
    json: true, body: { _csrf: csrfFrom(pipe.text), status: 'won' } });
  ok(move.status === 200, `drag to won -> ${move.status}`, move.text);
  ok((await M.leads.byId(created.id)).status === 'won', 'drag persisted');
  ok((await req('POST', `/crm/api/leads/${created.id}/status`, { cookies: sessions.admin,
    json: true, body: { _csrf: csrfFrom(pipe.text), status: 'invented' } })).status === 422,
    'invalid drag status rejected');

  group('lead to ticket conversion');
  const leadPage = await req('GET', `/crm/leads/${created.id}`, { cookies: sessions.admin });
  const conv = await req('POST', `/crm/leads/${created.id}/tickets`, { cookies: sessions.admin,
    body: { _csrf: csrfFrom(leadPage.text), title: 'Vectorise twelve logos',
      job_type: 'Vector redraw', priority: 'rush', due_at: '2026-08-05' } });
  ok(conv.status === 302 && /\/crm\/tickets\/\d+/.test(conv.location || ''), 'converted to a ticket');
  const tId = Number(conv.location.split('/').pop());
  const t = await M.tickets.byId(tId);
  ok(t && t.lead_id === created.id && /^SI-\d+$/.test(t.ref), `ticket linked with ref ${t && t.ref}`);

  group('session isolation and logout');
  const dOut = await req('POST', '/logout', { cookies: sessions.designer,
    body: { _csrf: csrfFrom(dCrm.text) } });
  ok(dOut.status === 302, `logout -> ${dOut.status}`);
  ok((await req('GET', '/crm', { cookies: sessions.designer })).status === 302,
    'session dead after logout');
  ok((await req('GET', '/crm', { cookies: sessions.admin })).status === 200,
    'other sessions unaffected');


  /* ============================================================
     Regressions from the security review. Each of these failed
     before the corresponding fix.
     ============================================================ */

  group('uploads cannot host executable content');
  const svgFd = new FormData();
  svgFd.append('_csrf', csrfFrom(mediaPage.text));
  svgFd.append('files', new Blob([Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(document.domain)"><script>alert(1)</script></svg>')],
    { type: 'image/svg+xml' }), 'pwn.svg');
  const svgUp = await req('POST', '/admin/media', { cookies: sessions.admin, multipart: svgFd });
  ok(svgUp.status === 302, 'SVG upload redirects');
  ok(!(await M.media.list(50)).some((m) => /\.svg$/.test(m.filename)), 'SVG was not stored');
  ok(!fs.existsSync(path.join(process.env.UPLOAD_DIR, 'pwn.svg')), 'SVG not written to disk');

  // A real PNG renamed and mislabelled as something else, and a fake PNG.
  const fakeFd = new FormData();
  fakeFd.append('_csrf', csrfFrom(mediaPage.text));
  fakeFd.append('files', new Blob([Buffer.from('<svg onload=alert(1)>')], { type: 'image/png' }), 'liar.png');
  await req('POST', '/admin/media', { cookies: sessions.admin, multipart: fakeFd });
  ok(!(await M.media.list(50)).some((m) => /liar/.test(m.filename)),
    'file claiming image/png but not actually a PNG was rejected by magic-byte check');

  group('static responses carry security headers');
  const cssRes = await req('GET', '/static/css/site.css');
  ok(cssRes.res.headers.get('x-content-type-options') === 'nosniff',
    'static assets get nosniff (headers registered before express.static)');
  const upRes = await req('GET', `/uploads/${items[0].filename}`);
  ok(upRes.res.headers.get('x-content-type-options') === 'nosniff', 'uploads get nosniff');
  ok(/default-src 'none'/.test(upRes.res.headers.get('content-security-policy') || ''),
    'uploads get a restrictive CSP of their own');

  group('sessions are database-backed and not minted for visitors');
  const dbNow = require('../db').get();
  const sessRowsBefore = Number((await dbNow.get('SELECT COUNT(*) AS n FROM `sessions`')).n);
  for (const u of ['/', '/services', '/about', '/contact', '/robots.txt', '/sitemap.xml']) {
    await fetch(BASE + u);
  }
  const sessRowsAfter = Number((await dbNow.get('SELECT COUNT(*) AS n FROM `sessions`')).n);
  ok(sessRowsAfter === sessRowsBefore,
    `six anonymous page views wrote no session rows (${sessRowsBefore} -> ${sessRowsAfter})`);
  const anonRes = await fetch(BASE + '/robots.txt');
  const anonCookies = anonRes.headers.getSetCookie ? anonRes.headers.getSetCookie() : [];
  ok(anonCookies.length === 0, `robots.txt sets no cookie (got ${anonCookies.length})`);
  const anonPage = await fetch(BASE + '/');
  const pageCookies = (anonPage.headers.getSetCookie ? anonPage.headers.getSetCookie() : []).join(';');
  ok(!/si\.sid/.test(pageCookies), 'a rendered page sets no session cookie for a visitor');
  ok(/si\.csrf/.test(pageCookies), 'a rendered page does issue a CSRF cookie');
  const sessCount = Number((await require('../db').get()
    .get('SELECT COUNT(*) AS n FROM `sessions`')).n);
  ok(sessCount > 0, `signed-in sessions are persisted to the database (${sessCount} rows)`);
  const sessionRows = await require('../db').get()
    .all('SELECT `data` FROM `sessions` LIMIT 50');
  ok(sessionRows.some((r) => /"user"/.test(r.data) && /"role"/.test(r.data)),
    'at least one persisted session holds a signed-in user');
  ok(sessionRows.every((r) => !/password/i.test(r.data)),
    'no session row stores a password');

  group('read-only roles cannot write notes');
  const eLead = await req('GET', `/crm/leads/${created.id}`, { cookies: sessions.editor });
  const notesBefore = (await M.notes.forEntity('lead', created.id)).length;
  const eNote = await req('POST', `/crm/leads/${created.id}/notes`, { cookies: sessions.editor,
    body: { _csrf: csrfFrom(eLead.text), body: 'NOTE-BY-EDITOR' } });
  ok(eNote.status === 403, `editor POST lead note -> ${eNote.status}`);
  ok((await M.notes.forEntity('lead', created.id)).length === notesBefore,
    'editor note was not persisted');
  const anyT = (await M.tickets.list({ limit: 1 }))[0];
  const eTicketNote = await req('POST', `/crm/tickets/${anyT.id}/notes`, { cookies: sessions.editor,
    body: { _csrf: csrfFrom(eLead.text), body: 'TNOTE-BY-EDITOR' } });
  ok(eTicketNote.status === 403, `editor POST ticket note -> ${eTicketNote.status}`);
  const dNote = await req('POST', `/crm/leads/${created.id}/notes`, { cookies: sessions.designer2,
    body: { _csrf: 'x', body: 'NOTE-BY-DESIGNER' } });
  ok(dNote.status === 403, `designer POST lead note -> ${dNote.status}`);

  group('reorder route is not shadowed by :id');
  const svcOrder = await M.pages.listAll('service');
  const reversed = svcOrder.map((s) => s.id).reverse();
  const reorder = await req('POST', '/admin/content/service/reorder', { cookies: sessions.admin,
    body: { _csrf: csrfFrom(svcEdit.text), order: reversed.join(',') } });
  ok(reorder.status === 200, `reorder -> ${reorder.status} (was 302 to /new before the fix)`);
  let reorderJson = null; try { reorderJson = JSON.parse(reorder.text); } catch (_) {}
  ok(reorderJson && reorderJson.ok === true, 'reorder returns JSON, not an HTML redirect');
  const afterOrder = (await M.pages.listAll('service')).map((s) => s.id);
  ok(JSON.stringify(afterOrder) === JSON.stringify(reversed), 'new order persisted');
  ok(!(await M.pages.listAll('service')).some((s) => s.slug === 'reorder'),
    'reorder did not create a junk page');

  group('admin content cannot inject markup into public pages');
  const setPage2 = await req('GET', '/admin/settings', { cookies: sessions.admin });
  await req('POST', '/admin/settings', { cookies: sessions.admin,
    body: { _csrf: csrfFrom(setPage2.text), brand_name: 'Spectrum Infinite', tagline: 't',
      positioning: 'p', years: '17+', projects: '1100+', regions: 'r',
      phone_us: '+1-732-917-4133', phone_in: '+91 97640 19333', email: 'team@spectruminfinite.com',
      offices: 'US | <img src=x onerror=alert(1)> | <b>bold</b>',
      stats: '1 | + | x', testimonials: 'q | w | e', process: '01 | t | b',
      home_faqs: 'q | a', service_options: 'SEO', work_categories: 'Logos' } });
  for (const u of ['/about', '/contact', '/']) {
    const r = await req('GET', u);
    ok(!/<img src=x onerror=alert\(1\)>/.test(r.text), `${u} escapes markup from office settings`);
  }

  group('repeated query parameters do not 500');
  for (const u of ['/crm/leads?status=new&status=won', '/crm/tickets?status=a&status=b',
                   '/crm/leads?search=a&search=b', '/crm/leads?owner=1&owner=2']) {
    ok((await req('GET', u, { cookies: sessions.admin })).status === 200, `${u} -> 200`);
  }

  group('transactions are connection-scoped');
  const dbh = require('../db').get();
  const txOut = await dbh.tx(async (tx) => {
    ok(typeof tx.run === 'function' && typeof tx.get === 'function',
      'tx() hands the callback a scoped handle');
    await tx.run('INSERT INTO `settings` (`skey`,`svalue`,`updated_at`) VALUES (?,?,?)',
      ['__tx_commit__', '"yes"', require('../db').now()]);
    return 'done';
  });
  ok(txOut === 'done', 'tx() returns the callback result');
  ok(await M.settings.get('__tx_commit__') === 'yes', 'committed write is visible');
  try {
    await dbh.tx(async (tx) => {
      await tx.run('INSERT INTO `settings` (`skey`,`svalue`,`updated_at`) VALUES (?,?,?)',
        ['__tx_rollback__', '"no"', require('../db').now()]);
      throw new Error('deliberate');
    });
  } catch (_) { /* expected */ }
  ok(await M.settings.get('__tx_rollback__') === undefined, 'failed transaction rolled back');
  // Concurrent transactions must not corrupt the shared handle.
  await Promise.all([1, 2, 3, 4].map((n) => dbh.tx(async (tx) => {
    await tx.run('INSERT INTO `settings` (`skey`,`svalue`,`updated_at`) VALUES (?,?,?)',
      [`__tx_conc_${n}__`, String(n), require('../db').now()]);
  })));
  const concOk = await Promise.all([1, 2, 3, 4].map((n) => M.settings.get(`__tx_conc_${n}__`)));
  ok(concOk.every((v) => v !== undefined), 'four concurrent transactions all committed');
  ok((await dbh.get('SELECT 1 AS ok')).ok === 1,
    'the shared handle still works after concurrent transactions');

  group('error page survives a broken session table');
  // The session store is on the request path for every request. If it fails, the
  // visitor must still get a branded page rather than a bare Express error.
  await dbNow.run('DROP TABLE IF EXISTS `sessions_backup_test`');
  await dbNow.exec('CREATE TABLE `sessions_backup_test` AS SELECT * FROM `sessions`');
  await dbNow.run('DROP TABLE `sessions`');
  const brokenHome = await req('GET', '/', { cookies: sessions.admin });
  ok(brokenHome.status === 200, `homepage still 200 with no sessions table (got ${brokenHome.status})`);
  ok(/<\/html>/.test(brokenHome.text), 'homepage renders a complete document');
  const brokenRobots = await req('GET', '/robots.txt', { cookies: sessions.admin });
  ok(brokenRobots.status === 200, 'robots.txt still served');
  const brokenAdmin = await req('GET', '/admin', { cookies: sessions.admin });
  ok(brokenAdmin.status === 302, 'back office falls back to requiring sign-in, not a crash');
  const broken404 = await req('GET', '/definitely-not-a-page', { cookies: sessions.admin });
  ok(broken404.status === 404 && /Page not found/.test(broken404.text),
    'the branded 404 still renders');
  await dbNow.exec('CREATE TABLE `sessions` (`sid` TEXT NOT NULL PRIMARY KEY, `data` TEXT NOT NULL, `expires_at` TEXT NOT NULL)');
  await dbNow.run('INSERT INTO `sessions` SELECT * FROM `sessions_backup_test`');
  await dbNow.run('DROP TABLE `sessions_backup_test`');
  ok((await req('GET', '/crm', { cookies: sessions.admin })).status === 200,
    'sessions work again once the table is back');

  group('nested transactions fail loudly');
  let nestedErr = null;
  try {
    await dbNow.tx(async () => { await dbNow.tx(async () => {}); });
  } catch (e) { nestedErr = e; }
  ok(nestedErr && /cannot be nested/.test(nestedErr.message),
    'a nested tx() throws a clear error instead of deadlocking');
  ok((await dbNow.get('SELECT 1 AS ok')).ok === 1, 'the handle still works after that');


  group('security headers');
  const hdr = await req('GET', '/');
  ok(hdr.res.headers.get('x-content-type-options') === 'nosniff', 'nosniff present');
  ok(/default-src 'self'/.test(hdr.res.headers.get('content-security-policy') || ''), 'CSP present');
  ok(!hdr.res.headers.get('x-powered-by'), 'x-powered-by suppressed');
  ok(/noindex/.test((await req('GET', '/login')).text), 'back office is noindex');
  ok(/noindex/.test((await req('GET', '/admin', { cookies: sessions.admin })).text),
    'admin panel is noindex');

  group('healthz reports the database');
  const hz = await req('GET', '/healthz');
  const hzJson = JSON.parse(hz.text);
  ok(hz.status === 200 && hzJson.ok === true, 'healthz ok');
  ok(hzJson.db === 'sqlite', `healthz names the driver (${hzJson.db})`);

  group('rate limiting');
  let limited = false;
  const rlJar = jar();
  const rlForm = await req('GET', '/contact', { cookies: rlJar });
  const rlToken = csrfFrom(rlForm.text);
  for (let i = 0; i < 12; i++) {
    const r = await req('POST', '/contact', { cookies: rlJar,
      body: { _csrf: rlToken, name: `Flood ${i}`, email: `flood${i}@example.com`,
        message: 'Testing the limiter behaviour.' } });
    if (r.status === 429) { limited = true; break; }
  }
  ok(limited, 'the intake form is rate limited');

  server.close();
  fs.rmSync(TMP, { recursive: true, force: true });

  console.log(`\n\n  ${pass} passed, ${fail} failed\n`);
  if (fail) {
    console.log('  Failures:');
    failures.forEach((f) => console.log('   - ' + f));
    console.log('');
    process.exit(1);
  }
  console.log('  All checks passed.\n');
  process.exit(0);
})().catch((e) => {
  console.error('\n\nTest harness crashed:\n', e);
  process.exit(2);
});
