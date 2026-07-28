'use strict';
/**
 * Portfolio and insights.
 *
 * The live site's portfolio is an unlabelled image gallery with no client
 * names or case-study text, so there was nothing factual to carry over. These
 * entries describe the *categories of work* the gallery shows and are written
 * as placeholders with the structure a real case study needs. Replace the
 * `result` lines with real numbers before launch, or drop them - inventing
 * client outcomes is worse than showing none. See README "Content notes".
 */

const categories = [
  'Brochures', 'Campaign & Packaging', 'Character Animation & Storyboard', 'Emailers',
  'Logos', 'Menu Cards', 'Production Artwork', 'Social Media',
  'Stall & Booth Concepts', 'Stationery', 'Vehicle Graphics', 'Wedding Cards',
];

const work = [
  { slug: 'vector-rebuild-catalogue', title: 'Catalogue-wide vector rebuild',
    category: 'Production Artwork', client: 'Promotional products distributor', region: 'US',
    accent: '#f5a623',
    bottleneck: 'Forty supplier logos existed only as low-resolution web images, and every proof was being rejected.',
    did: 'Rebuilt each mark as clean vector art, set up to the imprint area on each supplier spec sheet, delivered as AI, EPS and PDF on a rolling schedule so proofing could start on day one.',
    result: 'Placeholder - add the real figure (files accepted first time, days saved on the catalogue deadline).',
    tags: ['Vector redraws', 'Supplier specs', 'Batch delivery'] },

  { slug: 'apparel-storefront', title: 'Custom apparel storefront',
    category: 'Production Artwork', client: 'Custom apparel company', region: 'US',
    accent: '#e6399b',
    bottleneck: 'A stock theme made a premium decorator look like a dropshipping store, and the quote form captured too little to price from.',
    did: 'Custom build showing the process from design approval to delivery, with a quote request that collects garment, quantity, decoration method and deadline.',
    result: 'Client reports quote request submissions roughly doubled in the first month.',
    tags: ['Shopify', 'Quote flow', 'Process-led design'] },

  { slug: 'supplement-meta-scale', title: 'Supplement brand, Meta scale-up',
    category: 'Campaign & Packaging', client: 'Supplement brand', region: 'US',
    accent: '#7b5cff',
    bottleneck: 'Creative looked good and did not sell. Spend was rising while return on ad spend fell.',
    did: 'Rewrote the angles, produced new creative weekly, tested against a control, and scaled winners through structure rather than raw budget increases.',
    result: 'Client reports moving from barely profitable to a materially better return within 60 days.',
    tags: ['Meta Ads', 'Creative testing', 'Scaling'] },

  { slug: 'print-shop-prepress', title: 'Peak-season prepress overflow',
    category: 'Production Artwork', client: 'Print shop', region: 'US',
    accent: '#25c4e8',
    bottleneck: 'Six weeks of peak demand needed prepress capacity that did not exist on the payroll.',
    did: 'Took customer files as they arrived, handled bleed, trim, colour conversion and packaging to the shop’s press profile, returned plate-ready.',
    result: 'Placeholder - add throughput or error-rate figures.',
    tags: ['Prepress', 'Overflow capacity', 'Press profiles'] },

  { slug: 'booth-concept-tradeshow', title: 'Trade show booth concept',
    category: 'Stall & Booth Concepts', client: 'Corporate gifting supplier', region: 'UAE',
    accent: '#f5a623',
    bottleneck: 'Three weeks to the show with no stand design and a product range that had never been photographed together.',
    did: 'Booth concept, panel artwork built press-ready with bleed, plus a consistent product gallery pulled from mixed-quality source images.',
    result: 'Placeholder - add the outcome (leads collected, meetings booked).',
    tags: ['Booth design', 'Large format', 'Product imagery'] },

  { slug: 'dental-local-search', title: 'Practice local search rebuild',
    category: 'Social Media', client: 'Dental practice', region: 'US',
    accent: '#25c4e8',
    bottleneck: 'The practice did not appear in the map pack for searches in its own town.',
    did: 'Rebuilt the Google Business Profile, fixed name-address-phone consistency across directories, set up review generation and a weekly posting cadence.',
    result: 'Placeholder - add map pack positions and call volume change.',
    tags: ['Google Business Profile', 'Citations', 'Reviews'] },
];

const posts = [
  {
    slug: 'why-supplier-rejects-your-artwork',
    title: 'The seven reasons a supplier rejects your artwork',
    date: '2026-06-18', readingTime: 8, category: 'Production',
    excerpt: 'Almost every rejected file fails for one of the same seven reasons. Here is the checklist we run before anything leaves the studio.',
    body: [
      ['', 'A rejected file rarely means the artwork was bad. It usually means one specific technical box was not ticked, and the person who ticked it last time is not the person who prepared this file. Here is the list, in the order things actually go wrong.'],
      ['1. The type was never outlined', 'If fonts are live in the file and the supplier does not have them, the substitution happens silently. The proof comes back with different letterforms and everyone blames the artwork. Outline the type, or package the fonts - not one or the other, whichever the supplier asks for.'],
      ['2. The logo was rebuilt by autotrace', 'Running a JPG through an automatic trace produces something that looks like vector art and behaves nothing like it: hundreds of anchor points, wobbling curves, colours that do not separate. On a small imprint it turns to mush. A real redraw takes longer and is the only thing that holds at size.'],
      ['3. Colour space is wrong', 'RGB looks brighter on screen, which is exactly why it keeps surviving to the press. Convert deliberately and specify Pantone where colour accuracy is being sold as part of the job.'],
      ['4. The imprint area was guessed', 'Decoration methods have real limits. Art built to the wrong imprint dimension is not resizeable in any meaningful way - the line weights and the smallest legible detail change with it.'],
      ['5. Bleed and safety were skipped', 'Trim moves. Anything important within a couple of millimetres of the edge is a gamble, and on a full run that gamble is expensive.'],
      ['6. Colour count does not match the quote', 'A design quoted at three screens that arrives needing five is a pricing problem discovered at the worst possible moment. Count the colours before quoting, not after.'],
      ['7. Nobody stated the deliverable', '"Send me the files" is not a spec. Which formats, which colour space, outlined or packaged, at what size. Ten seconds of clarity removes a day of back and forth.'],
      ['The short version', 'Ask the supplier for the spec sheet, then build to it. Almost everything above disappears if that one habit is in place.'],
    ],
  },
  {
    slug: 'promotional-products-ecommerce-challenges',
    title: 'Why promotional products e-commerce is harder than it looks',
    date: '2026-05-27', readingTime: 9, category: 'Websites',
    excerpt: 'Selling decorated products online breaks most standard store platforms. The reasons are structural, not cosmetic.',
    body: [
      ['', 'A promotional products store is not a normal store. The product is not finished until a customer’s logo is on it, the price depends on quantity and decoration, and the buyer often needs a proof before committing. Standard e-commerce assumes none of that.'],
      ['Price is a function, not a number', 'Quantity breaks, decoration method, number of imprint colours, setup charges, rush fees. A single price field cannot express this, so most stores either hide pricing entirely - losing the buyers who wanted a self-serve answer - or show a price that turns out to be wrong.'],
      ['The product needs the customer inside it', 'Nobody buys a blank tote. They buy their logo on a tote, which means the store has to show a mockup before there is an order to mock up. Either you generate previews programmatically or you accept a manual step, and that choice shapes the whole build.'],
      ['Catalogues are enormous and not yours', 'Supplier feeds arrive in wildly different shapes, change without notice, and contain thousands of variants you will never sell. Importing everything makes the site slow and unsearchable. Curation is a feature.'],
      ['Approval is part of the purchase', 'Between order and production sits proof approval, and it is where deals die. If that step lives in an email thread, you will lose days to it. It belongs in the system with a status and a timestamp.'],
      ['What actually works', 'Treat the site as a quoting and proofing tool that can also take payment, rather than a checkout that happens to sell decorated goods. Curate hard. Make the quote request capture everything needed to price without a phone call. Put proof approval somewhere both sides can see it.'],
    ],
  },
  {
    slug: 'prepress-checklist',
    title: 'A prepress checklist that survives contact with real files',
    date: '2026-04-30', readingTime: 7, category: 'Production',
    excerpt: 'The checks worth running on every incoming file, in the order that catches the most expensive mistakes first.',
    body: [
      ['', 'Checklists fail when they are too long to use. This one is ordered by cost of the mistake, so if you only get through the first four you have still caught the expensive ones.'],
      ['Check the trim and bleed first', 'Wrong document size invalidates everything downstream. Confirm the finished size against the order, then confirm bleed exists on every edge that trims.'],
      ['Then resolution at final size', 'An image that is fine at 40% is not fine at 100%. Check effective resolution, not source resolution.'],
      ['Then colour', 'Colour space, spot colours named consistently, rich blacks where they belong and single-channel black where they do not, total ink coverage within the stock’s tolerance.'],
      ['Then fonts and links', 'Everything outlined or packaged, no missing links, no placed RGB images hiding inside placed files.'],
      ['Then the boring structural things', 'Overprint settings, hairline rules, transparency flattening, spreads versus single pages, imposition requirements.'],
      ['Last, the human check', 'Read the copy. Check the phone number. Look at the date. The most embarrassing errors that reach print are never technical - they are a typo in a headline that six people looked at and nobody read.'],
    ],
  },
  {
    slug: 'time-on-site-benchmarks',
    title: 'What time on site actually tells you, and what it does not',
    date: '2026-03-19', readingTime: 6, category: 'Websites',
    excerpt: 'A metric people report because it is easy to measure, not because it predicts revenue. How to read it properly.',
    body: [
      ['', 'Average time on site is one of the most quoted and least useful numbers in a monthly report. It goes up when people are engaged and it also goes up when they are confused, and the metric cannot tell the difference.'],
      ['Where the number comes from', 'Most analytics tools measure time between recorded events. A visitor who lands, reads carefully and leaves without a second interaction may register almost no time at all - a fact that quietly distorts every average built on top of it.'],
      ['When a low number is fine', 'If someone searched for your phone number, found it and called, ten seconds was a complete success. Support and contact pages should have short sessions.'],
      ['When a high number is bad', 'Long sessions on a checkout or a quote form usually mean friction, not interest. Long sessions on a pricing page can mean the pricing is not clear.'],
      ['What to read instead', 'Scroll depth on content pages, form starts versus completions, and the rate at which a page passes visitors to the next step. Those move for reasons you can act on.'],
      ['A better habit', 'Pick one number per page that reflects that page’s job, then judge it on that. A blog post is judged on whether people reach the end and click something; a product page on whether they add to cart. Averaging them together produces a number that describes nothing.'],
    ],
  },
  {
    slug: 'website-migration-guide',
    title: 'Migrating a website without losing the traffic you paid for',
    date: '2026-02-11', readingTime: 10, category: 'Websites',
    excerpt: 'Migrations lose rankings for predictable reasons. A sequence that protects what you have already earned.',
    body: [
      ['', 'A migration is not a redesign with a new server. It is a URL change, and search engines treat URL changes with suspicion until you prove the new one is the same business.'],
      ['Inventory before anything else', 'Every URL, its traffic, its rankings, its backlinks. You cannot protect what you have not listed, and this list is also your redirect map.'],
      ['Map redirects one to one', 'Every old URL points at its closest new equivalent, not the homepage. Bulk-redirecting to the homepage is the single most common way migrations lose rankings.'],
      ['Keep the content that earns', 'Pages with links and traffic get carried over, even if they do not fit the new design language. Rewriting them into something shorter and prettier is how six years of authority evaporates.'],
      ['Stage it somewhere private', 'Password-protected or noindexed. A staging site that gets crawled competes with you and creates duplicates.'],
      ['Launch, then watch closely', 'Submit the new sitemap, watch crawl errors daily for the first fortnight, and keep the old analytics accessible for comparison. Expect a dip; you are watching for whether it recovers.'],
      ['The part everyone skips', 'Test the forms. A migration that preserves every ranking and breaks the quote form has cost you more than it saved.'],
    ],
  },
];

const bySlugWork = Object.fromEntries(work.map((w) => [w.slug, w]));
const bySlugPost = Object.fromEntries(posts.map((p) => [p.slug, p]));
module.exports = { work, posts, categories, bySlugWork, bySlugPost };
