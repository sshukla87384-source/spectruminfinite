'use strict';
/**
 * Renders every route and checks the produced HTML: tag balance, unique ids,
 * resolvable in-page anchors, no unresolved template markers, labelled form
 * controls, images with alt text, and internal links that point at real routes.
 *
 *   node tests/html-validate.js
 */
const path = require('path');
const fs = require('fs');
const os = require('os');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'si-html-'));
process.env.DATA_DIR = TMP;
process.env.DB_PATH = path.join(TMP, 'test.db');
process.env.DB_DRIVER = 'sqlite';
process.env.UPLOAD_DIR = path.join(TMP, 'uploads');
process.env.SESSION_SECRET = 'test-secret';

const app = require('../server');
const { seed } = require('../db/seed');
const M = require('../models');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'source', 'track', 'wbr']);

function parse(html) {
  const stack = [];
  const errors = [];
  const ids = [];
  const tagRe = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let m;
  while ((m = tagRe.exec(html))) {
    const closing = m[1] === '/';
    const name = m[2].toLowerCase();
    const attrs = m[3] || '';
    if (name === 'script' || name === 'style') {
      if (!closing) {
        const end = html.indexOf(`</${name}>`, tagRe.lastIndex);
        if (end === -1) { errors.push(`unclosed <${name}>`); break; }
        tagRe.lastIndex = end + name.length + 3;
      }
      continue;
    }
    // Void elements, plus XML-style self-closing tags (common inside inline SVG).
    if (VOID.has(name) || /\/\s*$/.test(attrs)) {
      const idm = attrs.match(/\bid="([^"]+)"/);
      if (idm) ids.push(idm[1]);
      continue;
    }
    if (closing) {
      if (!stack.length) { errors.push(`stray </${name}>`); continue; }
      if (stack[stack.length - 1] !== name) {
        const at = stack.lastIndexOf(name);
        if (at === -1) { errors.push(`stray </${name}>`); continue; }
        errors.push(`</${name}> closes <${stack[stack.length - 1]}>`);
        stack.length = at;
      } else stack.pop();
    } else {
      const idm = attrs.match(/\bid="([^"]+)"/);
      if (idm) ids.push(idm[1]);
      stack.push(name);
    }
  }
  const unclosed = stack.filter((t) => !['html', 'body'].includes(t));
  return { errors, unclosed, ids };
}

let problems = 0;
function report(url, list) {
  if (!list.length) return;
  problems += list.length;
  console.log(`\n  ${url}`);
  list.forEach((l) => console.log(`     - ${l}`));
}

(async function main() {
  await seed();
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const BASE = `http://127.0.0.1:${server.address().port}`;

  // Routes are derived from the database, so this validates whatever is
  // actually published rather than a hardcoded list that can go stale.
  const [services, industries, work, posts] = await Promise.all([
    M.pages.listPublished('service'), M.pages.listPublished('industry'),
    M.pages.listPublished('work'), M.pages.listPublished('post'),
  ]);
  const urls = [
    '/', '/services', '/industries', '/work', '/insights', '/about', '/contact',
    ...services.map((s) => `/services/${s.slug}`),
    ...industries.map((i) => `/industries/${i.slug}`),
    ...work.map((w) => `/work/${w.slug}`),
    ...posts.map((p) => `/insights/${p.slug}`),
  ];

  const knownRoutes = new Set([...urls, '/crm', '/admin', '/login', '/robots.txt', '/sitemap.xml']);
  console.log(`\n  Validating ${urls.length} public pages…\n`);

  let totalKb = 0;
  for (const u of urls) {
    const res = await fetch(BASE + u);
    const html = await res.text();
    totalKb += Buffer.byteLength(html) / 1024;
    const issues = [];

    const { errors, unclosed, ids } = parse(html);
    errors.forEach((e) => issues.push(`tag: ${e}`));
    if (unclosed.length) issues.push(`unclosed: ${unclosed.join(', ')}`);

    const dupes = ids.filter((x, i) => ids.indexOf(x) !== i);
    if (dupes.length) issues.push(`duplicate ids: ${[...new Set(dupes)].join(', ')}`);

    // in-page anchors resolve
    const frags = [...html.matchAll(/href="#([^"]+)"/g)].map((x) => x[1]);
    const missing = [...new Set(frags)].filter((f) => !ids.includes(f));
    if (missing.length) issues.push(`broken in-page anchors: ${missing.join(', ')}`);

    // internal links point at real routes
    const links = [...html.matchAll(/href="(\/[^"#?]*)"/g)].map((x) => x[1]);
    const bad = [...new Set(links)].filter((l) =>
      !l.startsWith('/static/') && !l.startsWith('/uploads/')
      && !knownRoutes.has(l) && !l.startsWith('/crm') && !l.startsWith('/admin'));
    if (bad.length) issues.push(`links to unknown routes: ${bad.join(', ')}`);

    // template leakage
    if (/<%|%>|\[object Object\]|undefined<|>undefined/.test(html)) {
      issues.push('unrendered template markers or undefined values in output');
    }

    // one h1
    const h1s = (html.match(/<h1[\s>]/g) || []).length;
    if (h1s !== 1) issues.push(`expected exactly one <h1>, found ${h1s}`);

    // images have alt
    const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((x) => x[0]);
    const noAlt = imgs.filter((t) => !/\balt="/.test(t));
    if (noAlt.length) issues.push(`${noAlt.length} <img> without alt`);

    // form controls are labelled
    const controls = [...html.matchAll(/<(input|select|textarea)\b[^>]*>/g)].map((x) => x[0]);
    const unlabelled = controls.filter((t) => {
      if (/type="(hidden|submit)"/.test(t)) return false;
      const idm = t.match(/\bid="([^"]+)"/);
      if (!idm) return !/aria-label=/.test(t);
      return !html.includes(`for="${idm[1]}"`) && !/aria-label=/.test(t);
    });
    if (unlabelled.length) issues.push(`${unlabelled.length} form control(s) without a label`);

    // lang + viewport
    if (!/<html lang="/.test(html)) issues.push('missing lang attribute');
    if (!/name="viewport"/.test(html)) issues.push('missing viewport meta');

    report(u, issues);
  }

  server.close();
  fs.rmSync(TMP, { recursive: true, force: true });

  console.log(`\n  Average page weight: ${(totalKb / urls.length).toFixed(1)} kB of HTML`);
  if (problems) {
    console.log(`\n  ${problems} issue(s) found.\n`);
    process.exit(1);
  }
  console.log('\n  All pages valid: tag balance, unique ids, anchors, links, labels, alt text.\n');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
