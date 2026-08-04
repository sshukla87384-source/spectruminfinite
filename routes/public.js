'use strict';
/** Public website. Everything is read from the database. */
const express = require('express');
const M = require('../models');
const P = require('../lib/present');

module.exports = function ({ requireCsrf, rateLimit }) {
  const r = express.Router();
  const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

  /* ------------------------------------------------------------------ home */
  r.get('/', wrap(async (req, res) => {
    const s = res.locals.settings;
    const [services, industries, work, posts] = await Promise.all([
      M.pages.listPublished('service'), M.pages.listPublished('industry'),
      M.pages.listPublished('work'), M.pages.listPublished('post'),
    ]);
    res.render('public/home', {
      metaTitle: s.home_meta_title, metaDesc: s.home_meta_desc, canonical: '/',
      pillars: s.pillars || [], stats: s.stats || [], testimonials: s.testimonials || [],
      process: s.process || [], faqs: s.home_faqs || [],
      services: P.pages(services), industries: P.pages(industries),
      work: P.pages(work).slice(0, 3), posts: P.pages(posts).slice(0, 3),
    });
  }));

  /* -------------------------------------------------------------- services */
  r.get('/services', wrap(async (req, res) => {
    const services = P.pages(await M.pages.listPublished('service'));
    res.render('public/services-index', {
      metaTitle: `Services | Design, Web, Marketing, Local Search | ${res.locals.brand.name}`,
      metaDesc: 'Nine services across four bottlenecks: artwork production, websites, paid acquisition and local presence.',
      canonical: '/services', services, pillars: res.locals.settings.pillars || [],
    });
  }));

  r.get('/services/:slug', wrap(async (req, res, next) => {
    const s = P.page(await M.pages.bySlug('service', req.params.slug));
    if (!s) return next();
    const all = P.pages(await M.pages.listPublished('service'));
    const sameP = all.filter((x) => x.slug !== s.slug && x.pillar === s.pillar).slice(0, 3);
    const related = sameP.length ? sameP : all.filter((x) => x.slug !== s.slug).slice(0, 3);
    const industries = P.pages(await M.pages.listPublished('industry')).slice(0, 4);
    res.render('public/service', {
      metaTitle: s.meta_title, metaDesc: s.meta_desc,
      canonical: `/services/${s.slug}`, s, related, industries,
    });
  }));

  /* ------------------------------------------------------------ industries */
  r.get('/industries', wrap(async (req, res) => {
    res.render('public/industries-index', {
      metaTitle: `Industries We Work In | ${res.locals.brand.name}`,
      metaDesc: 'Promotional products, custom apparel, print and packaging, e-commerce, healthcare, and white-label work for agencies.',
      canonical: '/industries', industries: P.pages(await M.pages.listPublished('industry')),
    });
  }));

  r.get('/industries/:slug', wrap(async (req, res, next) => {
    const i = P.page(await M.pages.bySlug('industry', req.params.slug));
    if (!i) return next();
    const others = P.pages(await M.pages.listPublished('industry')).filter((x) => x.slug !== i.slug);
    res.render('public/industry', {
      metaTitle: i.meta_title, metaDesc: i.meta_desc,
      canonical: `/industries/${i.slug}`, i, others,
    });
  }));

  /* ------------------------------------------------------------------ work */
  r.get('/work', wrap(async (req, res) => {
    res.render('public/work-index', {
      metaTitle: `Selected Work | ${res.locals.brand.name}`,
      metaDesc: 'Production artwork, storefronts, campaigns and local search work across promotional products, apparel, print and healthcare.',
      canonical: '/work', work: P.pages(await M.pages.listPublished('work')),
      categories: res.locals.settings.work_categories || [],
    });
  }));

  r.get('/work/:slug', wrap(async (req, res, next) => {
    const w = P.page(await M.pages.bySlug('work', req.params.slug));
    if (!w) return next();
    const more = P.pages(await M.pages.listPublished('work')).filter((x) => x.slug !== w.slug).slice(0, 3);
    res.render('public/work-detail', {
      metaTitle: w.meta_title, metaDesc: w.meta_desc,
      canonical: `/work/${w.slug}`, w, more,
    });
  }));

  /* -------------------------------------------------------------- insights */
  r.get('/insights', wrap(async (req, res) => {
    res.render('public/insights-index', {
      metaTitle: `Insights | Production, Websites and Growth | ${res.locals.brand.name}`,
      metaDesc: 'Practical writing on artwork production, website performance and paid acquisition, aimed at people who have to ship the work.',
      canonical: '/insights', posts: P.pages(await M.pages.listPublished('post')),
    });
  }));

  r.get('/insights/:slug', wrap(async (req, res, next) => {
    const p = P.page(await M.pages.bySlug('post', req.params.slug));
    if (!p) return next();
    const more = P.pages(await M.pages.listPublished('post')).filter((x) => x.slug !== p.slug).slice(0, 3);
    res.render('public/insight', {
      metaTitle: p.meta_title, metaDesc: p.meta_desc,
      canonical: `/insights/${p.slug}`, p, more,
    });
  }));

  /* ----------------------------------------------------------------- about */
  r.get('/about', wrap(async (req, res) => {
    const s = res.locals.settings;
    res.render('public/about', {
      metaTitle: `About ${s.brand_name} | ${s.years} Years in Production`,
      metaDesc: 'A production studio and growth team working across the US, UAE and India. What we do, how we work, and who we do it for.',
      canonical: '/about',
      stats: s.stats || [], process: s.process || [],
      testimonials: s.testimonials || [], aboutBody: s.about_body || [],
    });
  }));

  /* --------------------------------------------------------------- contact */
  r.get('/contact', wrap(async (req, res) => {
    res.render('public/contact', {
      metaTitle: `Contact ${res.locals.brand.name} | Start a Project`,
      metaDesc: 'Tell us what is stuck. Offices in New Jersey and Mumbai, serving the US, UAE and India. Replies within one business day.',
      canonical: '/contact', sent: false,
    });
  }));

  /* ---------------------------------------------------- form intake -> CRM */
  const clean = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const looksLikeEmail = (v) => /^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test(v);

  async function handleIntake(req, res, wantsJson) {
    const name = clean(req.body.name, 120);
    const email = clean(req.body.email, 160);
    const phone = clean(req.body.phone, 60);
    const company = clean(req.body.company, 160);
    const service = clean(req.body.service, 80);
    const message = clean(req.body.message, 4000);
    const sourcePage = clean(req.body.source_page, 200) || req.get('referer') || '/';

    const errors = [];
    if (name.length < 2) errors.push('Enter your name.');
    if (!looksLikeEmail(email)) errors.push('Enter a valid email address.');
    if (message.length < 5) errors.push('Tell us briefly what you need.');
    if (clean(req.body.website_url, 200)) errors.push('Submission rejected.');

    if (errors.length) {
      if (wantsJson) return res.status(422).json({ ok: false, errors });
      return res.status(422).render('public/contact', {
        metaTitle: `Contact ${res.locals.brand.name}`, metaDesc: 'Tell us what is stuck.',
        canonical: '/contact', sent: false, errors,
        values: { name, email, phone, company, service, message },
      });
    }

    const id = await M.leads.create({
      name, email, phone: phone || null, company: company || null,
      service: service || null, message, source_page: sourcePage,
    });
    await M.activity.log('lead', id, null, 'received',
      `${service || 'General enquiry'} via ${sourcePage}`);

    if (wantsJson) return res.status(201).json({ ok: true, id });
    return res.render('public/contact', {
      metaTitle: `Thank you | ${res.locals.brand.name}`,
      metaDesc: 'Your enquiry has been received.', canonical: '/contact',
      sent: true, ref: id,
    });
  }

  const intakeLimit = rateLimit({ windowMs: 10 * 60_000, max: 8 });
  r.post('/contact', intakeLimit, requireCsrf, wrap(async (req, res) => handleIntake(req, res, false)));
  r.post('/api/leads', intakeLimit, requireCsrf, wrap(async (req, res) => handleIntake(req, res, true)));

  /* -------------------------------------------------------- robots/sitemap */
  r.get('/robots.txt', wrap(async (req, res) => {
    const extra = res.locals.settings.robots_extra || '';
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /crm\nDisallow: /admin\n${extra ? extra + '\n' : ''}\n` +
      `Sitemap: ${req.protocol}://${req.get('host')}/sitemap.xml\n`);
  }));

  r.get('/sitemap.xml', wrap(async (req, res) => {
    const base = `${req.protocol}://${req.get('host')}`;
    const [services, industries, work, posts] = await Promise.all([
      M.pages.listPublished('service'), M.pages.listPublished('industry'),
      M.pages.listPublished('work'), M.pages.listPublished('post'),
    ]);
    const urls = [
      '/', '/services', '/industries', '/work', '/insights', '/about', '/contact',
      ...services.map((x) => `/services/${x.slug}`),
      ...industries.map((x) => `/industries/${x.slug}`),
      ...work.map((x) => `/work/${x.slug}`),
      ...posts.map((x) => `/insights/${x.slug}`),
    ];
    res.type('application/xml').send(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n') +
      '\n</urlset>\n');
  }));

  return r;
};
