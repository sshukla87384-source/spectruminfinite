'use strict';
/**
 * End-to-end test suite. Boots the real app on an ephemeral port against a
 * throwaway database, then exercises the public site, the intake form, auth,
 * every CRM screen and the role permissions.
 *
 *   node tests/smoke.js
 *
 * Exits non-zero on the first failure so it can gate a deploy.
 */
const path = require('path');
const fs = require('fs');
const os = require('os');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'si-test-'));
process.env.DATA_DIR = TMP;
process.env.DB_PATH = path.join(TMP, 'test.db');
process.env.SESSION_SECRET = 'test-secret-not-for-production';

const app = require('../server');
const db = require('../db');
const { services } = require('../content/services');
const { industries } = require('../content/industries');
const { work, posts } = require('../content/work');

let pass = 0, fail = 0;
const failures = [];

function ok(cond, label, extra) {
  if (cond) { pass++; process.stdout.write('.'); }
  else {
    fail++; failures.push(label + (extra ? '\n      ' + extra : ''));
    process.stdout.write('X');
  }
}
function group(name) { process.stdout.write(`\n  ${name.padEnd(34)} `); }

/* Tiny cookie jar so sessions work across requests. */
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
    clear() { store.clear(); },
  };
}

let BASE;
async function req(method, url, { body, cookies, json, redirect = 'manual' } = {}) {
  const headers = {};
  if (cookies) headers.Cookie = cookies.header();
  let payload;
  if (body && json) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  else if (body) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    payload = new URLSearchParams(body).toString();
  }
  const res = await fetch(BASE + url, { method, headers, body: payload, redirect });
  if (cookies) cookies.absorb(res);
  const text = await res.text();
  return { status: res.status, text, location: res.headers.get('location'), res };
}

/** Pull the CSRF token out of a rendered form. */
function csrfFrom(html) {
  const m = html.match(/name="_csrf" value="([^"]+)"/);
  return m ? m[1] : null;
}

(async function main() {
  db.seed();
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  BASE = `http://127.0.0.1:${server.address().port}`;

  /* ---------------------------------------------------- public routes */
  group('public pages render');
  const publicUrls = [
    '/', '/services', '/industries', '/work', '/insights', '/about', '/contact',
    ...services.map((s) => `/services/${s.slug}`),
    ...industries.map((i) => `/industries/${i.slug}`),
    ...work.map((w) => `/work/${w.slug}`),
    ...posts.map((p) => `/insights/${p.slug}`),
  ];
  for (const u of publicUrls) {
    const r = await req('GET', u);
    ok(r.status === 200, `GET ${u} -> ${r.status}`, r.status !== 200 ? r.text.slice(0, 300) : '');
    ok(/<\/html>/.test(r.text), `GET ${u} returned a complete document`);
  }
  ok(publicUrls.length === 7 + 9 + 6 + 6 + 5, `expected 33 public urls, counted ${publicUrls.length}`);

  group('meta, canonical, schema');
  for (const u of ['/', '/services/seo', '/industries/ecommerce', '/insights/prepress-checklist']) {
    const r = await req('GET', u);
    ok(/<link rel="canonical"/.test(r.text), `${u} has a canonical tag`);
    ok(/<meta name="description"/.test(r.text), `${u} has a meta description`);
    ok(/<title>.+<\/title>/.test(r.text), `${u} has a title`);
  }
  const home = await req('GET', '/');
  const ld = [...home.text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  ok(ld.length === 1, 'home has one JSON-LD block');
  let graph = null;
  try { graph = JSON.parse(ld[0][1]); ok(true, 'home JSON-LD parses'); }
  catch (e) { ok(false, 'home JSON-LD parses', e.message); }
  if (graph) {
    const types = graph['@graph'].map((n) => n['@type']);
    ok(types.includes('Organization') && types.includes('FAQPage'),
      `home JSON-LD types: ${types.join(', ')}`);
  }
  const svc = await req('GET', '/services/google-ads');
  const svcLd = [...svc.text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  try { JSON.parse(svcLd[0][1]); ok(true, 'service JSON-LD parses'); }
  catch (e) { ok(false, 'service JSON-LD parses', e.message); }

  group('404 and robots/sitemap');
  const nf = await req('GET', '/services/does-not-exist');
  ok(nf.status === 404, `unknown service -> ${nf.status}`);
  ok(/Page not found|does not exist/i.test(nf.text), '404 page renders the error view');
  const rb = await req('GET', '/robots.txt');
  ok(rb.status === 200 && /Disallow: \/crm/.test(rb.text), 'robots.txt blocks /crm');
  const sm = await req('GET', '/sitemap.xml');
  ok(sm.status === 200 && /<urlset/.test(sm.text), 'sitemap.xml renders');
  const smCount = (sm.text.match(/<loc>/g) || []).length;
  ok(smCount === publicUrls.length, `sitemap lists all ${publicUrls.length} urls (found ${smCount})`);
  ok(!/\/crm/.test(sm.text), 'sitemap does not leak CRM urls');

  group('static assets');
  for (const a of ['/static/css/site.css', '/static/css/crm.css', '/static/js/site.js',
                   '/static/js/crm.js', '/static/img/spectrum-logo.png']) {
    const r = await req('GET', a);
    ok(r.status === 200, `GET ${a} -> ${r.status}`);
  }

  /* --------------------------------------------------- intake -> CRM */
  group('contact form creates a lead');
  const visitor = jar();
  const form = await req('GET', '/contact', { cookies: visitor });
  const token = csrfFrom(form.text);
  ok(!!token, 'contact form exposes a CSRF token');

  const before = db.metrics().leadsTotal;
  const submit = await req('POST', '/contact', {
    cookies: visitor,
    body: {
      _csrf: token, name: 'Test Buyer', email: 'buyer@example.com',
      phone: '+1 555 0100', company: 'Example Promo',
      service: 'Production Ready Artwork',
      message: 'Twelve logos to vectorise, needed Thursday.',
      source_page: '/services/production-ready-artwork', website_url: '',
    },
  });
  ok(submit.status === 200, `form submit -> ${submit.status}`, submit.text.slice(0, 300));
  ok(/Got it\. Reference #/.test(submit.text), 'submit renders the confirmation');
  const after = db.metrics().leadsTotal;
  ok(after === before + 1, `lead count ${before} -> ${after}`);
  const created = db.listLeads({ search: 'buyer@example.com' })[0];
  ok(created && created.name === 'Test Buyer', 'lead stored with the right name');
  ok(created && created.status === 'new', 'new lead defaults to status "new"');
  ok(created && created.source_page === '/services/production-ready-artwork',
    'lead records which page it came from');

  group('form validation');
  const bad = await req('POST', '/contact', {
    cookies: visitor, body: { _csrf: csrfFrom(form.text), name: 'x', email: 'nope', message: '' },
  });
  ok(bad.status === 422, `invalid submit -> ${bad.status}`);
  ok(/valid email address/i.test(bad.text), 'invalid email is reported back');
  const countAfterBad = db.metrics().leadsTotal;
  ok(countAfterBad === after, 'invalid submit created no lead');

  const honey = await req('POST', '/contact', {
    cookies: visitor,
    body: { _csrf: csrfFrom(form.text), name: 'Spam Bot', email: 'spam@example.com',
            message: 'buy things now', website_url: 'http://spam.example' },
  });
  ok(honey.status === 422, `honeypot submit -> ${honey.status}`);
  ok(db.metrics().leadsTotal === after, 'honeypot submission created no lead');

  group('CSRF is enforced');
  const noToken = await req('POST', '/contact', {
    cookies: visitor, body: { name: 'No Token', email: 'nt@example.com', message: 'hello there' },
  });
  ok(noToken.status === 403, `missing CSRF token -> ${noToken.status}`);
  const wrongToken = await req('POST', '/contact', {
    cookies: visitor,
    body: { _csrf: 'deadbeef', name: 'Bad Token', email: 'bt@example.com', message: 'hello there' },
  });
  ok(wrongToken.status === 403, `wrong CSRF token -> ${wrongToken.status}`);

  group('JSON api intake');
  const apiForm = await req('GET', '/contact', { cookies: visitor });
  const apiRes = await req('POST', '/api/leads', {
    cookies: visitor, json: true,
    body: { _csrf: csrfFrom(apiForm.text), name: 'Api Lead', email: 'api@example.com',
            message: 'Posted from an external form.', service: 'SEO' },
  });
  ok(apiRes.status === 201, `POST /api/leads -> ${apiRes.status}`, apiRes.text.slice(0, 200));
  let apiJson = null;
  try { apiJson = JSON.parse(apiRes.text); } catch (e) { /* handled below */ }
  ok(apiJson && apiJson.ok === true && typeof apiJson.id === 'number', 'api returns {ok, id}');

  /* ------------------------------------------------------------- auth */
  group('auth blocks the CRM');
  for (const u of ['/crm', '/crm/leads', '/crm/tickets', '/crm/pipeline', '/crm/users']) {
    const r = await req('GET', u);
    ok(r.status === 302 && /\/crm\/login/.test(r.location || ''),
      `anonymous GET ${u} -> ${r.status} ${r.location || ''}`);
  }
  const anonPost = await req('POST', '/crm/tickets', { body: { title: 'sneaky' } });
  ok(anonPost.status === 302 || anonPost.status === 403,
    `anonymous POST /crm/tickets -> ${anonPost.status}`);

  group('bad credentials rejected');
  const badJar = jar();
  const loginPage = await req('GET', '/crm/login', { cookies: badJar });
  ok(loginPage.status === 200, 'login page renders');
  const wrongPw = await req('POST', '/crm/login', {
    cookies: badJar,
    body: { _csrf: csrfFrom(loginPage.text), email: 'admin@spectruminfinite.com', password: 'wrong' },
  });
  ok(wrongPw.status === 401, `wrong password -> ${wrongPw.status}`);
  ok(!/side-logo/.test(wrongPw.text), 'failed login does not render the CRM shell');
  const noSuchUser = await req('POST', '/crm/login', {
    cookies: badJar,
    body: { _csrf: csrfFrom(loginPage.text), email: 'nobody@example.com', password: 'whatever' },
  });
  ok(noSuchUser.status === 401, `unknown user -> ${noSuchUser.status}`);

  /** Sign in and return a cookie jar. */
  async function signIn(email, password) {
    const j = jar();
    const page = await req('GET', '/crm/login', { cookies: j });
    const r = await req('POST', '/crm/login', {
      cookies: j, body: { _csrf: csrfFrom(page.text), email, password },
    });
    return { jar: j, res: r };
  }

  /* ------------------------------------------------------------ admin */
  group('admin can reach everything');
  const admin = await signIn('admin@spectruminfinite.com', 'ChangeMe!admin1');
  ok(admin.res.status === 302 && admin.res.location === '/crm',
    `admin login -> ${admin.res.status} ${admin.res.location}`);
  for (const u of ['/crm', '/crm/leads', '/crm/tickets', '/crm/pipeline', '/crm/users']) {
    const r = await req('GET', u, { cookies: admin.jar });
    ok(r.status === 200, `admin GET ${u} -> ${r.status}`, r.status !== 200 ? r.text.slice(0, 300) : '');
  }
  const dash = await req('GET', '/crm', { cookies: admin.jar });
  ok(/Dashboard/.test(dash.text), 'dashboard renders its heading');
  ok(/In pipeline/.test(dash.text), 'admin sees pipeline value KPI');
  ok(/Test Buyer/.test(dash.text), 'the lead submitted via the website appears in the CRM');

  group('lead detail and updates');
  const leadPage = await req('GET', `/crm/leads/${created.id}`, { cookies: admin.jar });
  ok(leadPage.status === 200, `lead detail -> ${leadPage.status}`);
  ok(/Twelve logos to vectorise/.test(leadPage.text), 'lead message shown on detail page');
  const upd = await req('POST', `/crm/leads/${created.id}`, {
    cookies: admin.jar,
    body: { _csrf: csrfFrom(leadPage.text), status: 'quoted', owner_id: '2', value: '4200' },
  });
  ok(upd.status === 302, `lead update -> ${upd.status}`);
  const reread = db.q.leadById.get(created.id);
  ok(reread.status === 'quoted', `status persisted as ${reread.status}`);
  ok(reread.value === 4200, `value persisted as ${reread.value}`);
  ok(reread.owner_id === 2, `owner persisted as ${reread.owner_id}`);

  const noteRes = await req('POST', `/crm/leads/${created.id}/notes`, {
    cookies: admin.jar, body: { _csrf: csrfFrom(leadPage.text), body: 'Called, sending a quote.' },
  });
  ok(noteRes.status === 302, `add note -> ${noteRes.status}`);
  ok(db.q.notesFor.all('lead', created.id).length === 1, 'note persisted');

  group('lead -> ticket conversion');
  const conv = await req('POST', `/crm/leads/${created.id}/tickets`, {
    cookies: admin.jar,
    body: { _csrf: csrfFrom(leadPage.text), title: 'Vectorise twelve logos',
            job_type: 'Vector redraw', priority: 'rush', owner_id: '3', due_at: '2026-08-05' },
  });
  ok(conv.status === 302 && /\/crm\/tickets\/\d+/.test(conv.location || ''),
    `convert to ticket -> ${conv.status} ${conv.location}`);
  const newTicketId = Number((conv.location || '').split('/').pop());
  const tk = db.q.ticketById.get(newTicketId);
  ok(!!tk, 'ticket row created');
  ok(tk && tk.lead_id === created.id, 'ticket linked back to the lead');
  ok(tk && /^SI-\d+$/.test(tk.ref), `ticket got a reference (${tk && tk.ref})`);
  ok(tk && tk.priority === 'rush', 'priority saved');

  const tkPage = await req('GET', `/crm/tickets/${newTicketId}`, { cookies: admin.jar });
  ok(tkPage.status === 200, `ticket detail -> ${tkPage.status}`);
  ok(new RegExp(tk.ref).test(tkPage.text), 'ticket detail shows its reference');
  const tkUpd = await req('POST', `/crm/tickets/${newTicketId}`, {
    cookies: admin.jar,
    body: { _csrf: csrfFrom(tkPage.text), status: 'review', priority: 'normal',
            owner_id: '3', due_at: '2026-08-07' },
  });
  ok(tkUpd.status === 302, `ticket update -> ${tkUpd.status}`);
  ok(db.q.ticketById.get(newTicketId).status === 'review', 'ticket status persisted');

  group('invalid values are rejected');
  const badStatus = await req('POST', `/crm/leads/${created.id}`, {
    cookies: admin.jar,
    body: { _csrf: csrfFrom(leadPage.text), status: 'DROP TABLE leads', owner_id: '', value: '-99' },
  });
  ok(badStatus.status === 302, 'bogus status does not 500');
  const stillThere = db.q.leadById.get(created.id);
  ok(stillThere && stillThere.status === 'quoted', 'bogus status ignored, previous value kept');
  ok(stillThere.value === 0, 'negative value clamped to 0');
  ok(db.metrics().leadsTotal > 0, 'leads table survived the injection attempt');

  const badTicketStatus = await req('POST', `/crm/tickets/${newTicketId}`, {
    cookies: admin.jar,
    body: { _csrf: csrfFrom(tkPage.text), status: 'nonsense', priority: 'nonsense' },
  });
  ok(badTicketStatus.status === 302, 'bogus ticket status does not 500');
  const tkNow = db.q.ticketById.get(newTicketId);
  ok(tkNow.status === 'review' && tkNow.priority === 'normal', 'bogus ticket values ignored');

  group('search and filters');
  const filtered = await req('GET', '/crm/leads?status=quoted', { cookies: admin.jar });
  ok(filtered.status === 200 && /Test Buyer/.test(filtered.text), 'status filter finds the lead');
  const searched = await req('GET', '/crm/leads?search=' + encodeURIComponent("' OR 1=1 --"),
    { cookies: admin.jar });
  ok(searched.status === 200, `injection-style search -> ${searched.status}`);
  ok(/No leads match that filter/.test(searched.text),
    'injection-style search returns nothing rather than everything');
  const tkFiltered = await req('GET', '/crm/tickets?status=review', { cookies: admin.jar });
  ok(tkFiltered.status === 200 && /Vectorise twelve logos/.test(tkFiltered.text),
    'ticket status filter works');

  group('pipeline drag endpoint');
  const pipe = await req('GET', '/crm/pipeline', { cookies: admin.jar });
  ok(pipe.status === 200, `pipeline -> ${pipe.status}`);
  ok(/data-status="won"/.test(pipe.text), 'pipeline renders all five columns');
  const move = await req('POST', `/crm/api/leads/${created.id}/status`, {
    cookies: admin.jar, json: true,
    body: { _csrf: csrfFrom(pipe.text), status: 'won' },
  });
  ok(move.status === 200, `drag to won -> ${move.status}`, move.text.slice(0, 200));
  ok(db.q.leadById.get(created.id).status === 'won', 'drag persisted the new status');
  const badMove = await req('POST', `/crm/api/leads/${created.id}/status`, {
    cookies: admin.jar, json: true, body: { _csrf: csrfFrom(pipe.text), status: 'invented' },
  });
  ok(badMove.status === 422, `invalid drag status -> ${badMove.status}`);

  group('team management');
  const usersPage = await req('GET', '/crm/users', { cookies: admin.jar });
  const uToken = csrfFrom(usersPage.text);
  const addUser = await req('POST', '/crm/users', {
    cookies: admin.jar,
    body: { _csrf: uToken, name: 'New Designer', email: 'new.designer@spectruminfinite.com',
            password: 'LongEnoughPassword1', role: 'designer' },
  });
  ok(addUser.status === 302, `create user -> ${addUser.status}`);
  ok(!!db.q.userByEmail.get('new.designer@spectruminfinite.com'), 'user row created');
  const shortPw = await req('POST', '/crm/users', {
    cookies: admin.jar,
    body: { _csrf: uToken, name: 'Weak', email: 'weak@spectruminfinite.com',
            password: 'short', role: 'designer' },
  });
  ok(shortPw.status === 302, 'short password redirects with a message');
  ok(!db.q.userByEmail.get('weak@spectruminfinite.com'), 'short password did not create a user');
  const dupe = await req('POST', '/crm/users', {
    cookies: admin.jar,
    body: { _csrf: uToken, name: 'Dupe', email: 'admin@spectruminfinite.com',
            password: 'LongEnoughPassword1', role: 'admin' },
  });
  ok(dupe.status === 302, 'duplicate email handled without a 500');
  const admins = db.q.allUsers.all().filter((u) => u.role === 'admin');
  ok(admins.length === 1, 'duplicate email did not create a second admin');

  const selfOff = await req('POST', '/crm/users/1/toggle', {
    cookies: admin.jar, body: { _csrf: uToken },
  });
  ok(selfOff.status === 302, 'self-deactivation redirects');
  ok(db.q.userById.get(1).active === 1, 'admin cannot deactivate their own account');

  const demoteSelf = await req('POST', '/crm/users/1/role', {
    cookies: admin.jar, body: { _csrf: uToken, role: 'designer' },
  });
  ok(demoteSelf.status === 302, 'last-admin demotion redirects');
  ok(db.q.userById.get(1).role === 'admin', 'last admin cannot demote themselves');

  /* ------------------------------------------------------------ sales */
  group('sales role permissions');
  const sales = await signIn('sales@spectruminfinite.com', 'ChangeMe!sales1');
  ok(sales.res.status === 302, 'sales can sign in');
  ok((await req('GET', '/crm/pipeline', { cookies: sales.jar })).status === 200,
    'sales can see the pipeline');
  const salesUsers = await req('GET', '/crm/users', { cookies: sales.jar });
  ok(salesUsers.status === 403, `sales GET /crm/users -> ${salesUsers.status}`);
  const salesAddUser = await req('POST', '/crm/users', {
    cookies: sales.jar,
    body: { _csrf: csrfFrom((await req('GET', '/crm', { cookies: sales.jar })).text),
            name: 'Sneak', email: 'sneak@example.com', password: 'LongEnoughPassword1', role: 'admin' },
  });
  ok(salesAddUser.status === 403, `sales POST /crm/users -> ${salesAddUser.status}`);
  ok(!db.q.userByEmail.get('sneak@example.com'), 'sales could not create a user');
  const salesDelete = await req('POST', `/crm/leads/${created.id}/delete`, {
    cookies: sales.jar,
    body: { _csrf: csrfFrom((await req('GET', `/crm/leads/${created.id}`, { cookies: sales.jar })).text) },
  });
  ok(salesDelete.status === 403, `sales delete lead -> ${salesDelete.status}`);
  ok(!!db.q.leadById.get(created.id), 'lead was not deleted by sales');

  /* --------------------------------------------------------- designer */
  group('designer role permissions');
  const designer = await signIn('design@spectruminfinite.com', 'ChangeMe!design1');
  ok(designer.res.status === 302, 'designer can sign in');
  const dDash = await req('GET', '/crm', { cookies: designer.jar });
  ok(dDash.status === 200, 'designer sees the dashboard');
  ok(!/In pipeline/.test(dDash.text), 'designer does not see pipeline value KPI');
  ok(!/href="\/crm\/pipeline"/.test(dDash.text), 'pipeline link hidden from designer nav');
  ok(!/href="\/crm\/users"/.test(dDash.text), 'team link hidden from designer nav');
  const dPipe = await req('GET', '/crm/pipeline', { cookies: designer.jar });
  ok(dPipe.status === 403, `designer GET /crm/pipeline -> ${dPipe.status}`);
  const dUsers = await req('GET', '/crm/users', { cookies: designer.jar });
  ok(dUsers.status === 403, `designer GET /crm/users -> ${dUsers.status}`);

  const dLead = await req('GET', `/crm/leads/${created.id}`, { cookies: designer.jar });
  ok(dLead.status === 200, 'designer can read a lead');
  ok(/read-only access to leads/.test(dLead.text), 'designer sees the read-only notice');
  const dUpdate = await req('POST', `/crm/leads/${created.id}`, {
    cookies: designer.jar, body: { _csrf: csrfFrom(dLead.text), status: 'lost', value: '0' },
  });
  ok(dUpdate.status === 403, `designer lead update -> ${dUpdate.status}`);
  ok(db.q.leadById.get(created.id).status === 'won', 'designer could not change lead status');

  const dTicketPage = await req('GET', `/crm/tickets/${newTicketId}`, { cookies: designer.jar });
  const dTicketUpd = await req('POST', `/crm/tickets/${newTicketId}`, {
    cookies: designer.jar,
    body: { _csrf: csrfFrom(dTicketPage.text), status: 'delivered', priority: 'normal', owner_id: '3' },
  });
  ok(dTicketUpd.status === 302, `designer ticket update -> ${dTicketUpd.status}`);
  ok(db.q.ticketById.get(newTicketId).status === 'delivered',
    'designer CAN progress their own ticket');

  group('session isolation and logout');
  const dOut = await req('POST', '/crm/logout', {
    cookies: designer.jar, body: { _csrf: csrfFrom(dDash.text) },
  });
  ok(dOut.status === 302, `logout -> ${dOut.status}`);
  const afterOut = await req('GET', '/crm', { cookies: designer.jar });
  ok(afterOut.status === 302 && /login/.test(afterOut.location || ''),
    'session is dead after logout');
  const adminStill = await req('GET', '/crm', { cookies: admin.jar });
  ok(adminStill.status === 200, 'the admin session was unaffected by that logout');

  group('escaping / no template leaks');
  const xssJar = jar();
  const xssForm = await req('GET', '/contact', { cookies: xssJar });
  await req('POST', '/contact', {
    cookies: xssJar,
    body: { _csrf: csrfFrom(xssForm.text), name: '<script>alert(1)</script>',
            email: 'xss@example.com', message: '<img src=x onerror=alert(2)>' },
  });
  const leadsList = await req('GET', '/crm/leads?search=xss@example.com', { cookies: admin.jar });
  ok(!/<script>alert\(1\)<\/script>/.test(leadsList.text), 'script tag from a lead name is escaped');
  ok(/&lt;script&gt;/.test(leadsList.text), 'the name is shown escaped rather than dropped');
  ok(!/onerror=alert/.test(leadsList.text), 'inline handler in the message is escaped');

  group('security headers');
  const hdr = await req('GET', '/');
  ok(hdr.res.headers.get('x-content-type-options') === 'nosniff', 'nosniff header present');
  ok(/default-src 'self'/.test(hdr.res.headers.get('content-security-policy') || ''),
    'CSP header present');
  ok(!hdr.res.headers.get('x-powered-by'), 'x-powered-by suppressed');
  const crmHdr = await req('GET', '/crm/login');
  ok(/noindex/.test(crmHdr.text), 'CRM pages carry a noindex meta tag');

  group('rate limiting');
  let limited = false;
  const rlJar = jar();
  const rlForm = await req('GET', '/contact', { cookies: rlJar });
  const rlToken = csrfFrom(rlForm.text);
  for (let i = 0; i < 12; i++) {
    const r = await req('POST', '/contact', {
      cookies: rlJar,
      body: { _csrf: rlToken, name: `Flood ${i}`, email: `flood${i}@example.com`,
              message: 'Testing the limiter behaviour.' },
    });
    if (r.status === 429) { limited = true; break; }
  }
  ok(limited, 'the intake form is rate limited');

  /* ------------------------------------------------------------- done */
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
