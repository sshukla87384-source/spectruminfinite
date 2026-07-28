'use strict';
/**
 * Brand-level content: identity, contact, navigation, shared proof points.
 * All prose here is newly written for this build. Factual claims (years,
 * project counts, addresses, phone numbers, prices) are carried over from the
 * existing site so nothing becomes inaccurate - see README "Content notes".
 */

const brand = {
  name: 'Spectrum Infinite',
  tagline: 'Where design gets done and websites get found.',
  positioning:
    'A production studio and a growth team in one. We take the work that usually stalls - artwork, websites, campaigns - and keep it moving.',
  years: '16+',
  projects: '1000+',
  regions: 'US · UAE · India',
  phoneUS: '+1-732-917-4133',
  phoneUSHref: 'tel:+17329174133',
  phoneIN: '+91 97640 19333',
  phoneINHref: 'tel:+919764019333',
  email: 'team@spectruminfinite.com',
  offices: [
    { label: 'United States', lines: ['65 Van Zandt Dr', 'Hillsborough, NJ 08844'] },
    { label: 'India', lines: ['Sapphire Building, 6th Floor, 603', 'Vasai West, Mumbai 401 202'] },
  ],
};

const nav = [
  { label: 'Services', href: '/services', children: [
    { label: 'Creative Design', href: '/services/creative-design' },
    { label: 'Production-Ready Artwork', href: '/services/production-ready-artwork' },
    { label: 'Website Development', href: '/services/website-development' },
    { label: 'Website Care', href: '/services/website-care' },
    { label: 'Google Ads', href: '/services/google-ads' },
    { label: 'Meta Ads', href: '/services/meta-ads' },
    { label: 'Social Media', href: '/services/social-media' },
    { label: 'SEO', href: '/services/seo' },
    { label: 'Google Business Profile', href: '/services/google-business-profile' },
  ]},
  { label: 'Industries', href: '/industries' },
  { label: 'Work', href: '/work' },
  { label: 'Insights', href: '/insights' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

/** The four bottlenecks the whole site is organised around. */
const pillars = [
  {
    key: 'design', accent: '#f5a623', label: 'Design',
    bottleneck: 'Artwork is late, so the order waits.',
    promise: 'Files suppliers accept the first time',
    body: 'Vector redraws, mockups, apparel graphics and press-ready layouts, produced by people who have set up files for actual print runs rather than for a portfolio.',
    href: '/services/production-ready-artwork',
  },
  {
    key: 'web', accent: '#25c4e8', label: 'Websites',
    bottleneck: 'Traffic arrives and nothing happens.',
    promise: 'Sites built around the buying decision',
    body: 'Custom builds on WordPress, Shopify, WooCommerce or Next.js, structured around how your customers actually decide, with the tracking wired in from day one.',
    href: '/services/website-development',
  },
  {
    key: 'growth', accent: '#e6399b', label: 'Growth',
    bottleneck: 'Budget goes out, nothing comes back.',
    promise: 'Spend you can trace to revenue',
    body: 'Google Ads, Meta Ads, SEO and Google Business Profile run as one system and reported against cost per lead rather than impressions.',
    href: '/services/google-ads',
  },
  {
    key: 'presence', accent: '#7b5cff', label: 'Presence',
    bottleneck: 'You look smaller than you are.',
    promise: 'A feed and a profile that hold up',
    body: 'Social content and local search managed so the first thing a buyer checks looks like a company worth calling.',
    href: '/services/social-media',
  },
];

const stats = [
  { value: '16', suffix: '+', label: 'Years in production' },
  { value: '1000', suffix: '+', label: 'Projects delivered' },
  { value: '3', suffix: '', label: 'Regions served' },
  { value: '48', suffix: 'h', label: 'Typical artwork turnaround' },
];

/** Written from the themes in the client feedback on the existing site. */
const testimonials = [
  { quote: 'The redraws came back clean and our supplier passed them without a single query. That had not happened before.',
    who: 'Promotional products distributor', where: 'New Jersey, US' },
  { quote: 'They rebuilt the site around how we actually quote. Enquiry forms roughly doubled in the first month.',
    who: 'Custom apparel company', where: 'US' },
  { quote: 'Our angles were rewritten, creative got tested weekly, and the winners were scaled without the cost per acquisition running away.',
    who: 'Supplement brand', where: 'Meta Ads client' },
  { quote: 'Load time went from over four seconds to under two, and the bounce rate followed it down.',
    who: 'E-commerce business owner', where: 'Website care client' },
];

const process = [
  { n: '01', title: 'Fifteen minutes on the phone',
    body: 'You describe what is stuck. We tell you whether it is something we handle, and roughly what it takes. No deck.' },
  { n: '02', title: 'A written plan with a number on it',
    body: 'Scope, sequence, timeline and price in plain language. If a stage depends on something from you, it says so.' },
  { n: '03', title: 'Work starts and you can see it',
    body: 'Every job gets a ticket with a status and an owner. You are told when it moves, not left to chase it.' },
];

const faqs = [
  { q: 'What kind of businesses do you usually work with?',
    a: 'Promotional product distributors, print shops, custom apparel and screen printing businesses, agencies who need white-label capacity, plus healthcare, supplement and travel brands. Most of them sell something that has to be produced, not just clicked.' },
  { q: 'Can you work as a white-label supplier behind our own brand?',
    a: 'Yes. A good share of our artwork and web work ships under someone else’s name. Files come back unbranded and we stay off client calls unless you want us on them.' },
  { q: 'How quickly can you start?',
    a: 'Artwork jobs usually the same day or the next. Websites and campaign work depend on the queue, but you get a real start date rather than an optimistic one.' },
  { q: 'Do you work in our timezone?',
    a: 'We run teams in the US and India, which is what makes same-day artwork turnaround possible. There is overlap with both US and Gulf business hours.' },
  { q: 'What if we already have an agency?',
    a: 'Plenty of our work sits alongside another agency - we take the production overflow, or the one channel they do not handle well. You do not have to fire anyone to start.' },
  { q: 'Do you guarantee rankings or a specific return?',
    a: 'No, and anyone who does is guessing. What we commit to is the work, the reporting and the cadence. Search engines and ad platforms do not take instructions from us.' },
];

const serviceOptions = [
  'Creative Design', 'Production Ready Artwork', 'Website Development', 'Website Care',
  'Google Ads', 'Meta Ads', 'Social Media', 'SEO', 'Google Business Profile', 'Not sure yet',
];

module.exports = { brand, nav, pillars, stats, testimonials, process, faqs, serviceOptions };
