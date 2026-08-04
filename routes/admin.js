'use strict';
/**
 * Admin panel: site content, media, settings, SEO, navigation, accounts.
 *
 * Content is stored as a generic `pages` row plus a JSON `body`, so one set of
 * routes serves all four content types and the editor form varies by type.
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const multer = require('multer');

const M = require('../models');
const U = require('../lib/uploads');
const { requireUser, requireCap, deny, permsFor } = require('../lib/auth');

const TYPES = {
  service: { label: 'Service pages', plural: 'services', route: '/services' },
  industry: { label: 'Industry pages', plural: 'industries', route: '/industries' },
  work: { label: 'Case studies', plural: 'work', route: '/work' },
  post: { label: 'Articles', plural: 'insights', route: '/insights' },
};

module.exports = function ({ requireCsrf, bustCache }) {
  const r = express.Router();
  const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
  const flash = (req, kind, text) => { req.session.flash = { kind, text }; };

  r.use(requireUser);
  r.use(requireCap('admin'));
  r.use((req, res, next) => { res.locals.area = 'admin'; res.locals.TYPES = TYPES; next(); });

  const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const slugify = (v) => str(v, 190).toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 190);
  /** Split a textarea into trimmed non-empty lines. */
  const lines = (v) => String(v || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  /** Parse "Heading | Body" rows out of a textarea into pairs. */
  const pairs = (v) => lines(v).map((l) => {
    const i = l.indexOf('|');
    return i === -1 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()];
  });
  /** Parse "A | B | C" rows into triples, padding to 3. */
  const triples = (v) => lines(v).map((l) => {
    const p = l.split('|').map((x) => x.trim());
    return [p[0] || '', p[1] || '', p[2] || ''];
  });

  /* ------------------------------------------------------------ dashboard */
  r.get('/', wrap(async (req, res) => {
    const [counts, recent, activity, mediaBytes, m] = await Promise.all([
      M.pages.countsByType(), M.pages.recentlyEdited(8), M.activity.recent(12),
      M.media.totalBytes(), M.metrics(),
    ]);
    res.render('admin/dashboard', {
      metaTitle: `Admin | ${res.locals.brand.name}`,
      counts, recent, activity, mediaBytes, m,
      uploadWarning: U.uploadDirIsVolatile(),
    });
  }));

  /* -------------------------------------------------------------- content */
  r.get('/content/:type', requireCap('content', 'read'), wrap(async (req, res, next) => {
    const type = req.params.type;
    if (!TYPES[type]) return next();
    res.render('admin/content-list', {
      metaTitle: `${TYPES[type].label} | Admin`,
      type, meta: TYPES[type], items: await M.pages.listAll(type),
    });
  }));

  r.get('/content/:type/new', requireCap('content', 'write'), wrap(async (req, res, next) => {
    const type = req.params.type;
    if (!TYPES[type]) return next();
    res.render('admin/content-edit', {
      metaTitle: `New ${type} | Admin`,
      type, meta: TYPES[type], p: null, media: await M.media.list(60),
    });
  }));

  r.get('/content/:type/:id', requireCap('content', 'read'), wrap(async (req, res, next) => {
    const type = req.params.type;
    if (!TYPES[type]) return next();
    const p = await M.pages.byId(req.params.id);
    if (!p || p.type !== type) return next();
    res.render('admin/content-edit', {
      metaTitle: `${p.title} | Admin`,
      type, meta: TYPES[type], p, media: await M.media.list(60),
    });
  }));

  // Registered before /content/:type/:id, otherwise "reorder" is captured as an
  // id and the request silently falls through to the create handler.
  r.post('/content/:type/reorder', requireCsrf, requireCap('content', 'write'), wrap(async (req, res) => {
    const order = String(req.body.order || '').split(',').map((x) => Number(x)).filter(Boolean);
    for (const [i, id] of order.entries()) await M.pages.setSortOrder(id, i);
    bustCache();
    res.json({ ok: true, count: order.length });
  }));

  /** Build the JSON body for a page from the submitted form, by type. */
  function bodyFromForm(type, b, existing = {}) {
    if (type === 'service') {
      return {
        problem: {
          heading: str(b.problem_heading, 200) || 'The problem',
          items: pairs(b.problem_items),
        },
        deliverables: {
          heading: str(b.deliverables_heading, 200) || 'What you get',
          groups: lines(b.deliverable_groups).map((l) => {
            const [title, ...rest] = l.split('|').map((x) => x.trim());
            return { title, items: rest.filter(Boolean) };
          }),
        },
        how: {
          heading: str(b.how_heading, 200) || 'How it runs',
          steps: pairs(b.how_steps),
        },
        pricing: {
          heading: str(b.pricing_heading, 200) || 'Pricing',
          note: str(b.pricing_note, 1000),
          unit: str(b.pricing_unit, 60),
          // Pricing tables are structural; editing them as raw JSON is honest
          // about the complexity rather than pretending a textarea can do it.
          tiers: safeJson(b.pricing_tiers, existing.pricing ? existing.pricing.tiers : []),
        },
        faqs: pairs(b.faqs),
      };
    }
    if (type === 'industry') {
      return { truths: lines(b.truths), weDo: triples(b.we_do), faqs: pairs(b.faqs) };
    }
    if (type === 'work') {
      return {
        category: str(b.category, 120), client: str(b.client, 190), region: str(b.region, 120),
        bottleneck: str(b.bottleneck, 2000), did: str(b.did, 4000), result: str(b.result, 2000),
        tags: lines(b.tags),
      };
    }
    // post
    return {
      date: str(b.date, 20) || new Date().toISOString().slice(0, 10),
      readingTime: Math.max(1, Number(b.reading_time) || 5),
      category: str(b.category, 120) || 'General',
      sections: pairs(b.sections),
    };
  }

  function safeJson(raw, fallback) {
    if (!raw || !String(raw).trim()) return fallback;
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : fallback;
    } catch (_) { return fallback; }
  }

  async function saveContent(req, res, next) {
    const type = req.params.type;
    if (!TYPES[type]) return next();
    if (req.params.id && !/^\d+$/.test(req.params.id)) return next();
    const id = req.params.id ? Number(req.params.id) : 0;
    const existing = id ? await M.pages.byId(id) : null;
    if (id && (!existing || existing.type !== type)) return next();

    const title = str(req.body.title, 255);
    let slug = slugify(req.body.slug || title);
    if (!title || !slug) {
      flash(req, 'err', 'A title and a URL slug are both required.');
      return res.redirect(id ? `/admin/content/${type}/${id}` : `/admin/content/${type}/new`);
    }
    if (await M.pages.slugExists(type, slug, id)) {
      flash(req, 'err', `The slug "${slug}" is already used by another ${type} page.`);
      return res.redirect(id ? `/admin/content/${type}/${id}` : `/admin/content/${type}/new`);
    }

    const row = {
      type, slug, title,
      nav_label: str(req.body.nav_label, 190) || title,
      meta_title: str(req.body.meta_title, 255) || null,
      meta_desc: str(req.body.meta_desc, 500) || null,
      eyebrow: str(req.body.eyebrow, 190) || null,
      h1: str(req.body.h1, 500) || title,
      lede: str(req.body.lede, 2000) || null,
      accent: /^#[0-9a-fA-F]{3,8}$/.test(str(req.body.accent, 20)) ? str(req.body.accent, 20) : null,
      pillar: str(req.body.pillar, 30) || null,
      hero_image: str(req.body.hero_image, 255) || null,
      status: M.PAGE_STATUSES.includes(req.body.status) ? req.body.status : 'draft',
      sort_order: Number(req.body.sort_order) || 0,
      body: bodyFromForm(type, req.body, existing ? existing.body : {}),
    };

    if (id) {
      await M.pages.update(id, row);
      await M.activity.log('page', id, req.session.user.id, 'content_updated', `${type}: ${title}`);
      flash(req, 'ok', `Saved. ${row.status === 'published' ? 'Live now.' : 'Still a draft.'}`);
      bustCache();
      return res.redirect(`/admin/content/${type}/${id}`);
    }
    const newId = await M.pages.create(row);
    await M.activity.log('page', newId, req.session.user.id, 'content_created', `${type}: ${title}`);
    flash(req, 'ok', 'Created.');
    bustCache();
    return res.redirect(`/admin/content/${type}/${newId}`);
  }

  r.post('/content/:type/new', requireCsrf, requireCap('content', 'write'), wrap(saveContent));
  r.post('/content/:type/:id', requireCsrf, requireCap('content', 'write'), wrap(saveContent));

  r.post('/content/:type/:id/status', requireCsrf, requireCap('content', 'write'), wrap(async (req, res, next) => {
    const p = await M.pages.byId(req.params.id);
    if (!p || p.type !== req.params.type) return next();
    const status = p.status === 'published' ? 'draft' : 'published';
    await M.pages.setStatus(p.id, status);
    await M.activity.log('page', p.id, req.session.user.id, 'status_changed',
      `${p.title}: ${p.status} -> ${status}`);
    bustCache();
    flash(req, 'ok', `"${p.title}" is now ${status}.`);
    res.redirect(`/admin/content/${req.params.type}`);
  }));

  r.post('/content/:type/:id/delete', requireCsrf, wrap(async (req, res, next) => {
    if (!req.can.deleteContent) return deny(res, req, 'delete content');
    const p = await M.pages.byId(req.params.id);
    if (!p || p.type !== req.params.type) return next();
    await M.pages.remove(p.id);
    await M.activity.log('page', p.id, req.session.user.id, 'content_deleted', `${p.type}: ${p.title}`);
    bustCache();
    flash(req, 'ok', `Deleted "${p.title}".`);
    res.redirect(`/admin/content/${req.params.type}`);
  }));

  /* ---------------------------------------------------------------- media */
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 6 * 1024 * 1024, files: 10 },
    fileFilter: (req, file, cb) => cb(null, !!U.ALLOWED[file.mimetype]),
  });

  r.get('/media', requireCap('media', 'read'), wrap(async (req, res) => {
    res.render('admin/media', {
      metaTitle: 'Media | Admin',
      items: await M.media.list(300),
      totalBytes: await M.media.totalBytes(),
      dir: U.uploadDir(), volatile: U.uploadDirIsVolatile(), writable: U.isWritable(),
    });
  }));

  // multer runs first: it populates req.body for multipart requests, which the
  // CSRF check needs. Nothing is written to disk until after that check passes,
  // because upload uses memoryStorage.
  r.post('/media', upload.array('files', 10), requireCsrf, requireCap('media', 'write'),
    wrap(async (req, res) => {
      const files = req.files || [];
      if (!files.length) {
        flash(req, 'err', 'No usable image was uploaded. Allowed: JPG, PNG, GIF, WebP or AVIF, up to 6 MB.');
        return res.redirect('/admin/media');
      }
      if (!U.isWritable()) {
        flash(req, 'err', `Upload directory is not writable: ${U.uploadDir()}`);
        return res.redirect('/admin/media');
      }
      let saved = 0;
      let rejected = 0;
      for (const f of files) {
        // Trust the bytes, not the declared Content-Type.
        const real = U.sniff(f.buffer);
        if (!real || !U.ALLOWED[real]) { rejected += 1; continue; }
        const filename = U.safeName(f.originalname, real);
        fs.writeFileSync(path.join(U.uploadDir(), filename), f.buffer);
        await M.media.create({
          filename, original_name: f.originalname, mime: real,
          bytes: f.size, alt: '', uploaded_by: req.session.user.id,
        });
        saved += 1;
      }
      if (!saved) {
        flash(req, 'err', 'Those files are not real images. Allowed: JPG, PNG, GIF, WebP, AVIF.');
        return res.redirect('/admin/media');
      }
      await M.activity.log('media', null, req.session.user.id, 'uploaded', `${saved} file(s)`);
      flash(req, saved && rejected ? 'err' : 'ok',
        `Uploaded ${saved} file${saved === 1 ? '' : 's'}.`
        + (rejected ? ` ${rejected} rejected as not a real image.` : ' Add alt text below.'));
      return res.redirect('/admin/media');
    }));

  r.post('/media/:id/alt', requireCsrf, requireCap('media', 'write'), wrap(async (req, res) => {
    await M.media.setAlt(req.params.id, str(req.body.alt, 255));
    flash(req, 'ok', 'Alt text saved.');
    res.redirect('/admin/media');
  }));

  r.post('/media/:id/delete', requireCsrf, requireCap('media', 'write'), wrap(async (req, res, next) => {
    const m = await M.media.byId(req.params.id);
    if (!m) return next();
    U.remove(m.filename);
    await M.media.remove(m.id);
    await M.activity.log('media', m.id, req.session.user.id, 'deleted', m.filename);
    flash(req, 'ok', 'Deleted.');
    res.redirect('/admin/media');
  }));

  /* ------------------------------------------------------------- settings */
  r.get('/settings', requireCap('settings', 'read'), wrap(async (req, res) => {
    res.render('admin/settings', {
      metaTitle: 'Site settings | Admin', s: res.locals.settings,
    });
  }));

  r.post('/settings', requireCsrf, requireCap('settings', 'write'), wrap(async (req, res) => {
    const b = req.body;
    await M.settings.setMany({
      brand_name: str(b.brand_name, 160),
      tagline: str(b.tagline, 300),
      positioning: str(b.positioning, 1000),
      years: str(b.years, 20),
      projects: str(b.projects, 20),
      regions: str(b.regions, 120),
      phone_us: str(b.phone_us, 60),
      phone_us_href: 'tel:' + str(b.phone_us, 60).replace(/[^\d+]/g, ''),
      phone_in: str(b.phone_in, 60),
      phone_in_href: 'tel:' + str(b.phone_in, 60).replace(/[^\d+]/g, ''),
      email: str(b.email, 190),
      offices: lines(b.offices).map((l) => {
        const [label, ...rest] = l.split('|').map((x) => x.trim());
        return { label, lines: rest.filter(Boolean) };
      }),
      stats: triples(b.stats).map(([value, suffix, label]) => ({ value, suffix, label })),
      testimonials: triples(b.testimonials).map(([quote, who, where]) => ({ quote, who, where })),
      process: triples(b.process).map(([n, title, body]) => ({ n, title, body })),
      home_faqs: pairs(b.home_faqs).map(([q, a]) => ({ q, a })),
      service_options: lines(b.service_options),
      work_categories: lines(b.work_categories),
    });
    await M.activity.log('settings', null, req.session.user.id, 'settings_updated', null);
    bustCache();
    flash(req, 'ok', 'Settings saved.');
    res.redirect('/admin/settings');
  }));

  /* ------------------------------------------------------------------ SEO */
  r.get('/seo', requireCap('settings', 'read'), wrap(async (req, res) => {
    const pages = await M.pages.listEverything();
    res.render('admin/seo', {
      metaTitle: 'SEO | Admin', s: res.locals.settings, pages,
      issues: pages.filter((p) => !p.meta_desc || !p.meta_title
        || (p.meta_title && p.meta_title.length > 65)
        || (p.meta_desc && p.meta_desc.length > 165)),
    });
  }));

  r.post('/seo', requireCsrf, requireCap('settings', 'write'), wrap(async (req, res) => {
    await M.settings.setMany({
      home_meta_title: str(req.body.home_meta_title, 255),
      home_meta_desc: str(req.body.home_meta_desc, 500),
      robots_extra: str(req.body.robots_extra, 2000),
      ga_measurement_id: str(req.body.ga_measurement_id, 40),
    });
    await M.activity.log('settings', null, req.session.user.id, 'seo_updated', null);
    bustCache();
    flash(req, 'ok', 'SEO settings saved.');
    res.redirect('/admin/seo');
  }));

  /* ---------------------------------------------------------------- menus */
  r.get('/menus', requireCap('menus', 'read'), wrap(async (req, res) => {
    const [header, footer, pages] = await Promise.all([
      M.menus.tree('header'), M.menus.byLocation('footer'), M.pages.listEverything(),
    ]);
    res.render('admin/menus', {
      metaTitle: 'Navigation | Admin', header, footer,
      suggestions: [
        '/', '/services', '/industries', '/work', '/insights', '/about', '/contact',
        ...pages.filter((p) => p.status === 'published')
          .map((p) => `${TYPES[p.type].route}/${p.slug}`),
      ],
    });
  }));

  r.post('/menus', requireCsrf, requireCap('menus', 'write'), wrap(async (req, res) => {
    const location = ['header', 'footer'].includes(req.body.location) ? req.body.location : 'header';
    const label = str(req.body.label, 190);
    const href = str(req.body.href, 255);
    if (!label || !href) { flash(req, 'err', 'A menu item needs a label and a link.'); return res.redirect('/admin/menus'); }
    const parent = req.body.parent_id ? Number(req.body.parent_id) : null;
    await M.menus.create({
      location, label, href,
      parent_id: parent || null,
      sort_order: Number(req.body.sort_order) || 99,
    });
    bustCache();
    flash(req, 'ok', 'Menu item added.');
    res.redirect('/admin/menus');
  }));

  r.post('/menus/:id', requireCsrf, requireCap('menus', 'write'), wrap(async (req, res, next) => {
    const item = await M.menus.byId(req.params.id);
    if (!item) return next();
    await M.menus.update(item.id, {
      label: str(req.body.label, 190) || item.label,
      href: str(req.body.href, 255) || item.href,
      sort_order: Number(req.body.sort_order) || 0,
      parent_id: item.parent_id,
    });
    bustCache();
    flash(req, 'ok', 'Menu item updated.');
    res.redirect('/admin/menus');
  }));

  r.post('/menus/:id/delete', requireCsrf, requireCap('menus', 'write'), wrap(async (req, res, next) => {
    const item = await M.menus.byId(req.params.id);
    if (!item) return next();
    await M.menus.remove(item.id);
    bustCache();
    flash(req, 'ok', `Removed "${item.label}".`);
    res.redirect('/admin/menus');
  }));

  /* ---------------------------------------------------------------- users */
  r.get('/users', requireCap('users'), wrap(async (req, res) => {
    res.render('admin/users', {
      metaTitle: 'Team | Admin',
      users: await M.users.all(), activity: await M.activity.recent(25),
      CAN: permsFor, ROLES: M.ROLES,
    });
  }));

  r.post('/users', requireCsrf, requireCap('users'), wrap(async (req, res) => {
    const name = str(req.body.name, 160);
    const email = str(req.body.email, 190).toLowerCase();
    const password = String(req.body.password || '');
    const role = M.ROLES.includes(req.body.role) ? req.body.role : 'designer';

    if (name.length < 2 || !/^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test(email)) {
      flash(req, 'err', 'A name and a valid email address are required.');
      return res.redirect('/admin/users');
    }
    if (password.length < 10) {
      flash(req, 'err', 'Password must be at least 10 characters.');
      return res.redirect('/admin/users');
    }
    try {
      const id = await M.users.create({ name, email, passwordHash: bcrypt.hashSync(password, 10), role });
      await M.activity.log('user', id, req.session.user.id, 'user_created', `${email} (${role})`);
      flash(req, 'ok', `${name} added as ${role}.`);
    } catch (e) {
      flash(req, 'err', /unique|duplicate/i.test(String(e.message))
        ? 'That email address already has an account.' : 'Could not create that user.');
    }
    res.redirect('/admin/users');
  }));

  r.post('/users/:id/role', requireCsrf, requireCap('users'), wrap(async (req, res) => {
    const u = await M.users.byId(req.params.id);
    const role = M.ROLES.includes(req.body.role) ? req.body.role : null;
    if (!u || !role) return res.redirect('/admin/users');
    if (u.role === 'admin' && role !== 'admin' && await M.users.activeAdmins() <= 1) {
      flash(req, 'err', 'That is the last admin. Promote someone else first.');
      return res.redirect('/admin/users');
    }
    await M.users.setRole(u.id, role);
    await M.activity.log('user', u.id, req.session.user.id, 'role_changed', `${u.role} -> ${role}`);
    flash(req, 'ok', `${u.name} is now ${role}.`);
    res.redirect('/admin/users');
  }));

  r.post('/users/:id/toggle', requireCsrf, requireCap('users'), wrap(async (req, res) => {
    const u = await M.users.byId(req.params.id);
    if (!u) return res.redirect('/admin/users');
    if (u.id === req.session.user.id) {
      flash(req, 'err', 'You cannot deactivate your own account.');
      return res.redirect('/admin/users');
    }
    if (u.role === 'admin' && u.active && await M.users.activeAdmins() <= 1) {
      flash(req, 'err', 'That is the last active admin. Promote someone else first.');
      return res.redirect('/admin/users');
    }
    await M.users.setActive(u.id, !u.active);
    await M.activity.log('user', u.id, req.session.user.id,
      u.active ? 'user_deactivated' : 'user_reactivated', u.email);
    flash(req, 'ok', `${u.name} ${u.active ? 'deactivated' : 'reactivated'}.`);
    res.redirect('/admin/users');
  }));

  r.post('/users/:id/password', requireCsrf, requireCap('users'), wrap(async (req, res) => {
    const u = await M.users.byId(req.params.id);
    const password = String(req.body.password || '');
    if (!u) return res.redirect('/admin/users');
    if (password.length < 10) {
      flash(req, 'err', 'Password must be at least 10 characters.');
      return res.redirect('/admin/users');
    }
    await M.users.setPassword(u.id, bcrypt.hashSync(password, 10));
    await M.activity.log('user', u.id, req.session.user.id, 'password_reset', u.email);
    flash(req, 'ok', `Password reset for ${u.name}.`);
    res.redirect('/admin/users');
  }));

  return r;
};
