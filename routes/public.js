'use strict';
const express = require('express');
const { q, log } = require('../db');
const site = require('../content/site');
const { services, bySlug: serviceBySlug } = require('../content/services');
const { industries, bySlug: industryBySlug } = require('../content/industries');
const { work, posts, categories, bySlugWork, bySlugPost } = require('../content/work');

module.exports = function ({ requireCsrf, rateLimit }) {
  const r = express.Router();

  const ordered = [...services].sort((a, b) => a.order - b.order);

  /* ------------------------------------------------------------------ home */
  r.get('/', (req, res) => {
    res.render('public/home', {
      metaTitle: 'Design, Websites, Marketing and Local Search | Spectrum Infinite',
      metaDesc: 'Spectrum Infinite clears the bottlenecks that slow a business down: production-ready artwork, websites that convert, and marketing measured against revenue.',
      canonical: '/',
      pillars: site.pillars, stats: site.stats, testimonials: site.testimonials,
      process: site.process, faqs: site.faqs, services: ordered,
      industries, work: work.slice(0, 3), posts: posts.slice(0, 3),
      serviceOptions: site.serviceOptions,
    });
  });

  /* -------------------------------------------------------------- services */
  r.get('/services', (req, res) => {
    res.render('public/services-index', {
      metaTitle: 'Services | Design, Web, Marketing, Local Search | Spectrum Infinite',
      metaDesc: 'Nine services across four bottlenecks: artwork production, websites, paid acquisition and local presence.',
      canonical: '/services',
      services: ordered, pillars: site.pillars,
    });
  });

  r.get('/services/:slug', (req, res, next) => {
    const s = serviceBySlug[req.params.slug];
    if (!s) return next();
    const related = ordered.filter((x) => x.slug !== s.slug && x.pillar === s.pillar).slice(0, 3);
    const fallback = ordered.filter((x) => x.slug !== s.slug).slice(0, 3);
    res.render('public/service', {
      metaTitle: s.metaTitle, metaDesc: s.metaDesc,
      canonical: `/services/${s.slug}`,
      s, related: related.length ? related : fallback,
      serviceOptions: site.serviceOptions, industries: industries.slice(0, 4),
    });
  });

  /* ------------------------------------------------------------ industries */
  r.get('/industries', (req, res) => {
    res.render('public/industries-index', {
      metaTitle: 'Industries We Work In | Spectrum Infinite',
      metaDesc: 'Promotional products, custom apparel, print and packaging, e-commerce, healthcare, and white-label work for agencies.',
      canonical: '/industries', industries,
    });
  });

  r.get('/industries/:slug', (req, res, next) => {
    const i = industryBySlug[req.params.slug];
    if (!i) return next();
    res.render('public/industry', {
      metaTitle: i.metaTitle, metaDesc: i.metaDesc,
      canonical: `/industries/${i.slug}`,
      i, serviceOptions: site.serviceOptions,
      others: industries.filter((x) => x.slug !== i.slug),
    });
  });

  /* ------------------------------------------------------------------ work */
  r.get('/work', (req, res) => {
    res.render('public/work-index', {
      metaTitle: 'Selected Work | Spectrum Infinite',
      metaDesc: 'Production artwork, storefronts, campaigns and local search work across promotional products, apparel, print and healthcare.',
      canonical: '/work', work, categories,
    });
  });

  r.get('/work/:slug', (req, res, next) => {
    const w = bySlugWork[req.params.slug];
    if (!w) return next();
    res.render('public/work-detail', {
      metaTitle: `${w.title} | Work | Spectrum Infinite`,
      metaDesc: w.bottleneck,
      canonical: `/work/${w.slug}`,
      w, more: work.filter((x) => x.slug !== w.slug).slice(0, 3),
    });
  });

  /* -------------------------------------------------------------- insights */
  r.get('/insights', (req, res) => {
    res.render('public/insights-index', {
      metaTitle: 'Insights | Production, Websites and Growth | Spectrum Infinite',
      metaDesc: 'Practical writing on artwork production, website performance and paid acquisition, aimed at people who have to ship the work.',
      canonical: '/insights', posts,
    });
  });

  r.get('/insights/:slug', (req, res, next) => {
    const p = bySlugPost[req.params.slug];
    if (!p) return next();
    res.render('public/insight', {
      metaTitle: `${p.title} | Spectrum Infinite`,
      metaDesc: p.excerpt, canonical: `/insights/${p.slug}`,
      p, more: posts.filter((x) => x.slug !== p.slug).slice(0, 3),
    });
  });

  /* ----------------------------------------------------------------- about */
  r.get('/about', (req, res) => {
    res.render('public/about', {
      metaTitle: 'About Spectrum Infinite | 16+ Years in Production',
      metaDesc: 'A production studio and growth team working across the US, UAE and India. What we do, how we work, and who we do it for.',
      canonical: '/about',
      stats: site.stats, process: site.process, testimonials: site.testimonials,
      pillars: site.pillars,
    });
  });

  /* --------------------------------------------------------------- contact */
  r.get('/contact', (req, res) => {
    res.render('public/contact', {
      metaTitle: 'Contact Spectrum Infinite | Start a Project',
      metaDesc: 'Tell us what is stuck. Offices in New Jersey and Mumbai, serving the US, UAE and India. Replies within one business day.',
      canonical: '/contact', serviceOptions: site.serviceOptions, sent: false,
    });
  });

  /* --------------------------------------------------- form intake -> CRM */
  const clean = (v, max = 2000) =>
    typeof v === 'string' ? v.trim().slice(0, max) : '';
  const looksLikeEmail = (v) => /^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test(v);

  function handleIntake(req, res, wantsJson) {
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
    // Honeypot: real users never fill this.
    if (clean(req.body.website_url, 200)) errors.push('Submission rejected.');

    if (errors.length) {
      if (wantsJson) return res.status(422).json({ ok: false, errors });
      return res.status(422).render('public/contact', {
        metaTitle: 'Contact Spectrum Infinite | Start a Project',
        metaDesc: 'Tell us what is stuck.', canonical: '/contact',
        serviceOptions: site.serviceOptions, sent: false, errors,
        values: { name, email, phone, company, service, message },
      });
    }

    const info = q.insertLead.run(name, email, phone || null, company || null,
      service || null, message, sourcePage);
    const id = Number(info.lastInsertRowid);
    log('lead', id, null, 'received', `${service || 'General enquiry'} via ${sourcePage}`);

    if (wantsJson) return res.status(201).json({ ok: true, id });
    return res.render('public/contact', {
      metaTitle: 'Thank you | Spectrum Infinite',
      metaDesc: 'Your enquiry has been received.', canonical: '/contact',
      serviceOptions: site.serviceOptions, sent: true, ref: id,
    });
  }

  const intakeLimit = rateLimit({ windowMs: 10 * 60_000, max: 8 });

  r.post('/contact', intakeLimit, requireCsrf, (req, res) => handleIntake(req, res, false));
  r.post('/api/leads', intakeLimit, requireCsrf, (req, res) => handleIntake(req, res, true));

  /* --------------------------------------------------------- sitemap/robots */
  r.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /crm\n\nSitemap: ${req.protocol}://${req.get('host')}/sitemap.xml\n`);
  });

  r.get('/sitemap.xml', (req, res) => {
    const base = `${req.protocol}://${req.get('host')}`;
    const urls = [
      '/', '/services', '/industries', '/work', '/insights', '/about', '/contact',
      ...ordered.map((s) => `/services/${s.slug}`),
      ...industries.map((i) => `/industries/${i.slug}`),
      ...work.map((w) => `/work/${w.slug}`),
      ...posts.map((p) => `/insights/${p.slug}`),
    ];
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n') +
      `\n</urlset>\n`);
  });

  return r;
};
