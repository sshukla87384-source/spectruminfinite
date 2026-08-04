'use strict';
/**
 * First-run seeding. Takes the content modules (which were the source of truth
 * before the admin panel existed) and writes them into the database, which is
 * the source of truth from then on. The content/*.js files remain as the
 * factory default, so `npm run reset` restores a known-good site.
 *
 * Idempotent: seeding only runs when the users table is empty.
 */
const bcrypt = require('bcryptjs');
const D = require('./index');
const schema = require('./schema');
const M = require('../models');

const site = require('../content/site');
const { services } = require('../content/services');
const { industries } = require('../content/industries');
const { work, posts, categories } = require('../content/work');

/* Map the in-code shapes onto the generic `pages` row + JSON body. */
function serviceRow(s, i) {
  return {
    type: 'service', slug: s.slug, nav_label: s.nav, title: s.title,
    meta_title: s.metaTitle, meta_desc: s.metaDesc, eyebrow: s.eyebrow,
    h1: s.h1, lede: s.lede, accent: s.accent, pillar: s.pillar,
    status: 'published', sort_order: s.order ?? i,
    body: { problem: s.problem, deliverables: s.deliverables, how: s.how, pricing: s.pricing, faqs: s.faqs },
  };
}

function industryRow(x, i) {
  return {
    type: 'industry', slug: x.slug, nav_label: x.nav, title: x.title,
    meta_title: x.metaTitle, meta_desc: x.metaDesc, eyebrow: 'Industry',
    h1: x.h1, lede: x.lede, accent: x.accent, pillar: null,
    status: 'published', sort_order: i,
    body: { truths: x.truths, weDo: x.weDo, faqs: x.faqs },
  };
}

function workRow(w, i) {
  return {
    type: 'work', slug: w.slug, nav_label: w.title, title: w.title,
    meta_title: `${w.title} | Work | ${site.brand.name}`, meta_desc: w.bottleneck,
    eyebrow: w.category, h1: w.title, lede: `${w.client} · ${w.region}`,
    accent: w.accent, pillar: null, status: 'published', sort_order: i,
    body: {
      category: w.category, client: w.client, region: w.region,
      bottleneck: w.bottleneck, did: w.did, result: w.result, tags: w.tags,
    },
  };
}

function postRow(p, i) {
  return {
    type: 'post', slug: p.slug, nav_label: p.title, title: p.title,
    meta_title: `${p.title} | ${site.brand.name}`, meta_desc: p.excerpt,
    eyebrow: p.category, h1: p.title, lede: p.excerpt,
    accent: null, pillar: null, status: 'published', sort_order: i,
    body: { date: p.date, readingTime: p.readingTime, category: p.category, sections: p.body },
  };
}

/**
 * Seeded credentials.
 *
 * In production, passwords are random per install and printed once to the boot
 * log, so a deployment that goes live before anyone reads the terminal is not
 * sitting on a password that is published in this repository. Set
 * SEED_PASSWORD to choose your own. Tests and local development use the fixed
 * values so they stay reproducible.
 */
const crypto = require('crypto');
function seedPassword(role) {
  if (process.env.SEED_PASSWORD) return process.env.SEED_PASSWORD;
  if (process.env.NODE_ENV === 'production') {
    return crypto.randomBytes(12).toString('base64url');
  }
  return { admin: 'ChangeMe!admin1', editor: 'ChangeMe!editor1',
    sales: 'ChangeMe!sales1', designer: 'ChangeMe!design1' }[role];
}

async function seed({ withDemoCrmData = true } = {}) {
  const db = D.get();
  await schema.migrate(db);

  if (await M.users.count() > 0) return { seeded: false };

  const hash = (p) => bcrypt.hashSync(p, 10);
  const ids = {};
  const accounts = [];
  for (const [role, name, email] of [
    ['admin', 'Yogesh Shinde', 'admin@spectruminfinite.com'],
    ['editor', 'Asmita Soni', 'editor@spectruminfinite.com'],
    ['sales', 'Priya Raghavan', 'sales@spectruminfinite.com'],
    ['designer', 'Sandeep Pathak', 'design@spectruminfinite.com'],
  ]) {
    const password = seedPassword(role);
    ids[role] = await M.users.create({ name, email, passwordHash: hash(password), role });
    // Carry the real email through, rather than reconstructing it from the role
    // name - the designer account is design@, not designer@.
    accounts.push({ role, email, password });
  }

  /* ---------------------------------------------------------------- content */
  for (const [i, s] of services.entries()) await M.pages.create(serviceRow(s, i));
  for (const [i, x] of industries.entries()) await M.pages.create(industryRow(x, i));
  for (const [i, w] of work.entries()) await M.pages.create(workRow(w, i));
  for (const [i, p] of posts.entries()) await M.pages.create(postRow(p, i));

  /* --------------------------------------------------------------- settings */
  await M.settings.setMany({
    brand_name: site.brand.name,
    tagline: site.brand.tagline,
    positioning: site.brand.positioning,
    years: site.brand.years,
    projects: site.brand.projects,
    regions: site.brand.regions,
    phone_us: site.brand.phoneUS,
    phone_us_href: site.brand.phoneUSHref,
    phone_in: site.brand.phoneIN,
    phone_in_href: site.brand.phoneINHref,
    email: site.brand.email,
    offices: site.brand.offices,
    pillars: site.pillars,
    stats: site.stats,
    testimonials: site.testimonials,
    process: site.process,
    home_faqs: site.faqs,
    service_options: site.serviceOptions,
    work_categories: categories,
    home_meta_title: `Design, Websites, Marketing and Local Search | ${site.brand.name}`,
    home_meta_desc: 'Spectrum Infinite clears the bottlenecks that slow a business down: production-ready artwork, websites that convert, and marketing measured against revenue.',
    home_h1_a: 'The work is fine. It is the',
    home_h1_grad: 'waiting',
    home_h1_b: 'that costs you.',
    about_body: [
      ['What we actually are', 'Two teams in two timezones - New Jersey and Mumbai - running one queue. That structure is not a cost decision dressed up as a benefit; it is the only way same-day artwork turnaround works for a client in the US.'],
      ['', 'The work splits into four groups: getting artwork production-ready, building websites that hold up commercially, running paid acquisition against real numbers, and keeping the local and social presence in a state that does not lose you the call.'],
      ['How we are different from the agency you left', 'We will tell you when something is not worth doing. If your ad spend is too low for the data to mean anything, we would rather put that money into artwork capacity or search visibility than take a management fee for babysitting a budget that cannot win.'],
      ['', 'We also do not do the thing where a strategist presents and someone junior delivers. The people who scope your job are the people who run it.'],
      ['What we will not claim', 'No guaranteed rankings. No promised return on ad spend. No case studies with numbers we cannot show you the source of. Those three restraints cost us some deals and save every client who stays.'],
    ],
    robots_extra: '',
    ga_measurement_id: '',
  });

  /* ------------------------------------------------------------------ menus */
  const servicesTop = await M.menus.create({ location: 'header', label: 'Services', href: '/services', sort_order: 1 });
  for (const [i, s] of services.entries()) {
    await M.menus.create({
      location: 'header', label: s.nav, href: `/services/${s.slug}`,
      parent_id: servicesTop, sort_order: i,
    });
  }
  const headerItems = [
    ['Industries', '/industries', 2], ['Work', '/work', 3],
    ['Insights', '/insights', 4], ['About', '/about', 5], ['Contact', '/contact', 6],
  ];
  for (const [label, href, order] of headerItems) {
    await M.menus.create({ location: 'header', label, href, sort_order: order });
  }
  const footerItems = [
    ['Services', '/services', 1], ['Industries', '/industries', 2], ['Work', '/work', 3],
    ['Insights', '/insights', 4], ['About', '/about', 5], ['Contact', '/contact', 6],
  ];
  for (const [label, href, order] of footerItems) {
    await M.menus.create({ location: 'footer', label, href, sort_order: order });
  }

  /* ---------------------------------------------------------- demo CRM data */
  if (withDemoCrmData) {
    const demo = [
      ['Marcus Webb', 'marcus@northgatepromo.com', '+1 908 555 0142', 'Northgate Promotional',
        'Production Ready Artwork', 'Need 40 logos vectorised for a Q3 catalogue. Supplier keeps rejecting our EPS files.',
        '/services/production-ready-artwork', 'quoted', 3200, ids.sales],
      ['Dana Iyer', 'dana@threadhousetees.com', '+1 732 555 0198', 'Threadhouse Tees',
        'Website Development', 'Shopify theme looks like everyone else. Want a custom build that shows our process.',
        '/services/website-development', 'contacted', 8500, ids.sales],
      ['Ravi Menon', 'ravi@coastalnutra.in', '+91 98200 41122', 'Coastal Nutraceuticals',
        'Meta Ads', 'Spending 4k a month with 1.6x ROAS. Need someone who can fix the creative.',
        '/services/meta-ads', 'new', 0, null],
      ['Ellen Brooks', 'ebrooks@brightpathdental.com', '+1 609 555 0177', 'Brightpath Dental',
        'Google Business Profile', 'We do not show up in the map pack for our own town.',
        '/services/google-business-profile', 'new', 0, null],
      ['Tom Alvarez', 'tom@pressworksprint.com', '+1 215 555 0163', 'Pressworks Print',
        'SEO', 'Organic traffic flat for two years. Want industry-specific keywords, not generic ones.',
        '/services/seo', 'won', 7644, ids.sales],
      ['Sofia Lindqvist', 'sofia@atlasgifting.com', null, 'Atlas Corporate Gifting',
        'Creative Design', 'Need a rebrand plus catalogue templates before our trade show.',
        '/services/creative-design', 'lost', 0, ids.sales],
    ];
    const leadIds = [];
    for (const l of demo) {
      const id = await M.leads.create({
        name: l[0], email: l[1], phone: l[2], company: l[3],
        service: l[4], message: l[5], source_page: l[6],
      });
      await M.leads.update(id, { status: l[7], owner_id: l[9], value: l[8] });
      leadIds.push(id);
    }

    const t1 = await M.tickets.create({
      lead_id: leadIds[0], title: 'Vector redraw batch - 40 logos', job_type: 'Vector redraw',
      description: 'Client supplied JPGs at 72dpi. Rebuild as clean vector, supply AI + EPS + PDF.',
      status: 'in_progress', priority: 'rush', owner_id: ids.designer, due_at: D.today(2),
    }, ids.admin);
    await M.tickets.create({
      lead_id: leadIds[1], title: 'Threadhouse - homepage wireframe', job_type: 'Web design',
      description: 'Process-led homepage. Show design approval to delivery flow.',
      status: 'review', priority: 'normal', owner_id: ids.designer, due_at: D.today(5),
    }, ids.admin);
    await M.tickets.create({
      lead_id: leadIds[4], title: 'Pressworks - technical SEO audit', job_type: 'SEO audit',
      description: 'Crawl, Core Web Vitals, schema gaps, keyword map for prepress services.',
      status: 'delivered', priority: 'normal', owner_id: ids.sales, due_at: D.today(-3),
    }, ids.admin);
    await M.tickets.create({
      title: 'Trade show booth panels - Atlas', job_type: 'Print artwork',
      description: 'Three 900x2000mm roll-up panels, press-ready with bleed.',
      status: 'intake', priority: 'normal', owner_id: null, due_at: D.today(-1),
    }, ids.admin);

    await M.notes.add('lead', leadIds[0], ids.sales,
      'Called - they want a per-logo rate, not hourly. Quoted at $10 simple / $25 complex.');
    await M.notes.add('ticket', t1, ids.designer,
      'First 12 redraws done and uploaded. Two logos need the client to confirm Pantone.');
  }

  await M.activity.log('system', null, ids.admin, 'seeded',
    `Content, settings and menus created (${D.get().dialect})`);
  return { seeded: true, accounts };
}

module.exports = { seed, seedPassword };
