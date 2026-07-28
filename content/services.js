'use strict';
/**
 * The nine service pages. Every page shares one shape so a single template
 * renders them all: hero, the problem, what you get, how it runs, pricing,
 * FAQ. Prose is newly written; prices and stated timelines are carried over
 * from the current site (see README "Content notes" for the ones that need
 * confirming before launch).
 */

const services = [
  /* ------------------------------------------------------------------ 1 */
  {
    slug: 'production-ready-artwork',
    pillar: 'design', accent: '#f5a623', order: 1,
    nav: 'Production-Ready Artwork',
    title: 'Production-Ready Artwork Services',
    metaTitle: 'Production-Ready Artwork | Vector Redraws & Mockups | Spectrum Infinite',
    metaDesc: 'Press-ready artwork for promotional products, apparel and print. Vector redraws, virtual mockups, supplier-spec files. Same-day on most jobs.',
    eyebrow: 'Artwork production',
    h1: 'Your deadline is real. Your artwork should not be the thing holding it up.',
    lede: 'A stalled order is rarely a sales problem. It is a file problem - a logo pulled off a website, art with no outlines, the wrong imprint dimensions, a format the supplier’s system rejects. Send us the file and the deadline.',
    problem: {
      heading: 'What actually goes wrong',
      items: [
        ['The logo came from a website', 'A 72dpi JPG lifted from a footer will not hold up at 12 inches on a tote bag. It needs rebuilding, not resizing.'],
        ['Nobody outlined the type', 'The supplier opens the file, the font substitutes, and the proof comes back wrong. Now you are a day behind and it looks like your fault.'],
        ['The spec was guessed at', 'Imprint area, decoration method and colour count all change how art must be built. Guess one and the job bounces.'],
        ['Revisions ping-pong', 'Three rounds of "can you just" because nobody wrote down what the supplier needed in the first place.'],
      ],
    },
    deliverables: {
      heading: 'What you get',
      groups: [
        { title: 'Rebuilds and cleanup', items: [
          'Raster-to-vector conversion', 'Vector redraws, simple through complex',
          'Logo cleanup and reconstruction', 'Artwork edits when the open file exists'] },
        { title: 'Decoration-ready art', items: [
          'Screen printing separations', 'Embroidery-friendly files for digitising',
          'T-shirt and apparel graphics', 'Colour counts and Pantone matching'] },
        { title: 'Selling tools', items: [
          'Virtual mockups on product', 'Product photo retouching and background removal',
          'Bulk-order templates', 'Presentation-ready proof sheets'] },
        { title: 'Print collateral', items: [
          'Fliers and postcards', 'Business cards and letterhead',
          'Catalogues and brochures', 'Menu cards and sales sheets'] },
      ],
    },
    how: {
      heading: 'How a job runs',
      steps: [
        ['Send the file and the deadline', 'Email, ticket or shared folder. Tell us the decoration method and imprint size if you know them; if you do not, we will ask.'],
        ['Price back within the hour', 'Most jobs are priced off a published rate, so there is nothing to negotiate.'],
        ['Art comes back production-ready', 'Outlined, correctly sized, in the formats your supplier accepts - typically AI, EPS and PDF.'],
        ['One round of changes included', 'If something needs adjusting, it gets adjusted. Rebuilds caused by a spec change are quoted separately.'],
      ],
    },
    pricing: {
      heading: 'Published rates',
      note: 'Per-item pricing based on jobs processed over the last several years. Confirm current rates when you book - the published list on our previous site was fixed to a period that has now passed.',
      unit: 'per item',
      tiers: [
        { name: 'Mockups and edits', items: [
          ['Virtual mockup, logo on product', '$8'],
          ['Artwork edit, open file supplied', '$5'],
          ['Vector redraw, simple', '$10'],
          ['Vector redraw, complex (3 hours or more)', '$25'],
        ]},
        { name: 'Design and print', items: [
          ['Letterhead design', '$30'],
          ['Business card concepts', '$50'],
          ['Flier design for email campaigns', '$60'],
          ['Postcards', '$60'],
          ['T-shirt design, simple concept', '$60'],
          ['Design concepts', '$80'],
          ['T-shirt design from scratch', '$90'],
        ]},
      ],
    },
    faqs: [
      ['How fast is same-day, really?', 'Simple redraws and mockups sent in the morning generally come back the same working day. Complex rebuilds and multi-item batches get a stated date, not a hopeful one.'],
      ['Do you work to our supplier’s spec sheet?', 'Yes - send it with the job. Working to the spec is the entire point; it is why files stop bouncing.'],
      ['Can you handle a batch of forty logos?', 'Regularly. Batches get one ticket, one price and a rolling delivery so you are not waiting for the last one to see the first.'],
      ['Will our client know you were involved?', 'Not unless you tell them. Files come back unbranded.'],
      ['What if the redraw is wrong?', 'One round of changes is included. If we misread the brief, fixing it is on us.'],
    ],
  },

  /* ------------------------------------------------------------------ 2 */
  {
    slug: 'creative-design',
    pillar: 'design', accent: '#f5a623', order: 2,
    nav: 'Creative Design',
    title: 'Creative Design Services',
    metaTitle: 'Creative Design Services | Branding, Catalogues, Social | Spectrum Infinite',
    metaDesc: 'Design that has to perform, not just look good: logos and branding, catalogues, social graphics, product imagery and campaign creative.',
    eyebrow: 'Design studio',
    h1: 'Design that has a job to do.',
    lede: 'Most design gets judged on whether it looks nice. We would rather it be judged on whether it sold something, printed correctly, or made a buyer stop and read. Same studio that handles production artwork, working further up the funnel.',
    problem: {
      heading: 'Where design usually breaks down',
      items: [
        ['It looks good and does nothing', 'Beautiful work that ignores what the buyer needs to know is decoration, not design.'],
        ['The brand falls apart across formats', 'A logo that works on a website and collapses on a tote bag, a pen and a booth panel was never finished.'],
        ['Every request starts from zero', 'Without templates and a defined system, the tenth catalogue costs the same as the first.'],
        ['Turnaround kills momentum', 'A campaign idea that takes three weeks to visualise has usually stopped being a campaign.'],
      ],
    },
    deliverables: {
      heading: 'What we produce',
      groups: [
        { title: 'Brand', items: [
          'Logo design and redraws', 'Visual identity and usage rules',
          'Brand collateral systems', 'Stationery and templates'] },
        { title: 'Sales material', items: [
          'Catalogues and brochures', 'Sales sheets and line sheets',
          'Menu cards', 'Trade show and booth graphics'] },
        { title: 'Digital creative', items: [
          'Social media graphics', 'Ad creative sets and variations',
          'YouTube thumbnails', 'Website graphics and illustration'] },
        { title: 'Product imagery', items: [
          'Background removal', 'Colour correction and enhancement',
          'Retouching for catalogue and e-commerce', 'Consistent product galleries'] },
      ],
    },
    how: {
      heading: 'How we work',
      steps: [
        ['Brief in plain language', 'What it is for, who sees it, where it appears, what it has to make them do.'],
        ['Concepts, not a hundred options', 'A focused set of directions with a reason behind each. Endless variants are a way of avoiding a decision.'],
        ['Refinement with a defined end', 'Rounds are counted and stated up front so the project has a finish line.'],
        ['Handover as a system', 'Source files, exports and templates, so the next piece does not start from nothing.'],
      ],
    },
    pricing: {
      heading: 'How design is priced',
      note: 'Per-piece for defined items, monthly retainer for ongoing volume. Ask for a quote against your actual list - it is more useful than a package.',
      unit: '',
      tiers: [
        { name: 'Per piece', items: [
          ['Design concepts', 'from $80'],
          ['Flier or email campaign creative', 'from $60'],
          ['Business card concepts', 'from $50'],
          ['Catalogue and brochure layout', 'quoted on page count'],
        ]},
        { name: 'Ongoing', items: [
          ['Monthly design retainer', 'quoted on volume'],
          ['White-label overflow for agencies', 'quoted on volume'],
          ['Template system build', 'quoted on scope'],
        ]},
      ],
    },
    faqs: [
      ['Do you do brand identity from scratch?', 'Yes, including the parts people forget - how the mark behaves at one inch, in one colour, and stitched.'],
      ['Can you match our existing brand?', 'Yes. Send whatever guidelines exist. If none do, we will document what we infer from your current material.'],
      ['Do you work white-label for agencies?', 'Regularly, and it is a large share of the studio’s volume.'],
      ['How many revision rounds are included?', 'Stated per project before work starts, usually two on concept work.'],
    ],
  },

  /* ------------------------------------------------------------------ 3 */
  {
    slug: 'website-development',
    pillar: 'web', accent: '#25c4e8', order: 3,
    nav: 'Website Development',
    title: 'Website Development Services',
    metaTitle: 'Website Development Services | Built to Convert | Spectrum Infinite',
    metaDesc: 'Custom websites on WordPress, Shopify, WooCommerce and Next.js - built around the buying decision, with tracking wired in from day one.',
    eyebrow: 'Websites',
    h1: 'A website is a salesperson. Yours should be working.',
    lede: 'If it loads slowly, buries the thing people came for, or cannot be found, you lose deals while you sleep. We build sites around the decision a buyer actually makes, then instrument them so you can see where that decision breaks.',
    problem: {
      heading: 'The numbers behind the problem',
      items: [
        ['Slow pages lose people fast', 'A large share of visitors abandon a page that takes more than three seconds. The fix is engineering, not a faster host.'],
        ['Most of your traffic is on a phone', 'Mobile is over 60% of web traffic and the majority of shopping sessions. A desktop design squeezed down is not a mobile design.'],
        ['Carts get abandoned at scale', 'Industry-average cart abandonment sits near 70%. Some of that is unavoidable; a lot of it is friction you can remove.'],
        ['Templates make you invisible', 'When your site looks like every competitor using the same theme, there is nothing for a buyer to remember.'],
      ],
    },
    deliverables: {
      heading: 'What is in the build',
      groups: [
        { title: 'Foundation', items: [
          'Performance engineering, target under two seconds', 'Mobile-first responsive layout',
          'Core Web Vitals attention', 'Accessibility basics, WCAG 2.0 AA upward'] },
        { title: 'Conversion', items: [
          'Buyer decision flow and messaging structure', 'Lead capture and quote request paths',
          'A/B testing where volume supports it', 'Trust signals in the right places'] },
        { title: 'Platforms', items: [
          'WordPress and WooCommerce', 'Shopify', 'Next.js and headless CMS',
          'Progressive web apps and custom applications'] },
        { title: 'Plumbing', items: [
          'SSL, daily backups, admin 2FA', 'GA4 and conversion tracking',
          'CRM and payment integrations', 'Technical SEO groundwork'] },
      ],
    },
    how: {
      heading: 'Six stages',
      steps: [
        ['Discovery and strategy', 'Who buys, what they need to see, what currently stops them.'],
        ['User-centred design', 'Structure first, then interface. Content and layout are decided together.'],
        ['Development and integration', 'Built on the platform that fits your operation, connected to the tools you already use.'],
        ['Testing and optimisation', 'Devices, browsers, speed, forms, tracking. Verified rather than assumed.'],
        ['Launch and training', 'You are shown how to run it, and given documentation you can hand to someone else.'],
        ['Ongoing support and growth', 'Optional care plan, iterative improvement against real numbers.'],
      ],
    },
    pricing: {
      heading: 'Build packages',
      note: 'Starting prices. Final quotes depend on exact scope and integrations. Timelines assume feedback comes back within a couple of days at each stage.',
      unit: 'starting at',
      tiers: [
        { name: 'Go Dynamic', price: '$987', highlight: false, items: [
          ['Pages', 'Up to 5'], ['Revisions', '2'], ['Bug-fix window', '7 days'],
          ['Timeline', '2 to 3 weeks'], ['Stock images', '5'],
        ]},
        { name: 'Go Bazinga', price: '$1,367', highlight: false, items: [
          ['Pages', 'Up to 8'], ['Revisions', '3'], ['Bug-fix window', '14 days'],
          ['Timeline', '3 to 4 weeks'], ['Included care', '1 month'], ['Stock images', '15'],
        ]},
        { name: 'Go Marathon', price: '$1,997', highlight: true, items: [
          ['Pages', 'Up to 15'], ['Revisions', '4'], ['Bug-fix window', '30 days'],
          ['Timeline', '4 to 6 weeks'], ['Included care', '3 months'],
          ['Products', 'Up to 50 SKUs'], ['Stock images', '30'],
        ]},
        { name: 'Go Extreme', price: '$2,997', highlight: false, items: [
          ['Pages', 'Up to 25'], ['Revisions', 'Unlimited within 30 days'],
          ['Launch support', '60-day concierge'], ['Timeline', '6 to 8 weeks'],
          ['Included care', '6 months'], ['Products', 'Unlimited SKUs'],
          ['Extras', '20+ breakpoints, 3 live A/B tests, penetration test'],
        ]},
      ],
    },
    faqs: [
      ['How long does a website take?', 'Packages run from two to eight weeks depending on size. Larger e-commerce builds with heavy integration work can reach eight to twelve weeks - you will be told which bracket you are in before you commit.'],
      ['Which platforms do you build on?', 'WordPress, WooCommerce, Shopify, Webflow, Next.js with a headless CMS. The choice follows your team’s ability to run it, not our preference.'],
      ['Will you maintain it afterwards?', 'If you want. See website care - and if you would rather handle it in-house, you get the documentation to do that.'],
      ['Can you integrate our existing tools?', 'Usually. Stripe, PayPal, HubSpot, Zoho, GA4, Hotjar and Looker Studio are common. Tell us the stack and we will confirm before quoting.'],
      ['How do you approach security?', 'SSL, daily backups, two-factor on admin accounts, and monitoring. Higher packages add penetration testing.'],
      ['What makes this different from a cheaper build?', 'Nothing, if all you need is pages. The difference shows when the site has to be found, load fast, and convert - that work happens before anything is designed.'],
    ],
  },

  /* ------------------------------------------------------------------ 4 */
  {
    slug: 'website-care',
    pillar: 'web', accent: '#25c4e8', order: 4,
    nav: 'Website Care',
    title: 'Website Care and Maintenance',
    metaTitle: 'Website Maintenance & Care Plans | Spectrum Infinite',
    metaDesc: 'Security monitoring, speed work, backups, content updates and technical SEO upkeep. Plans from $67 a month.',
    eyebrow: 'Website care',
    h1: 'The site was fine at launch. Nobody has looked at it since.',
    lede: 'Websites decay quietly. Plugins fall behind, images bloat, a form stops sending, and a competitor overtakes you in search. Care plans exist so somebody is responsible for noticing.',
    problem: {
      heading: 'What goes wrong while nobody is watching',
      items: [
        ['Sites get compromised constantly', 'Tens of thousands of websites are hacked daily, most through outdated components rather than anything clever.'],
        ['Speed drifts downward', 'More than half of mobile visitors leave a page that takes over three seconds. That threshold creeps up as content is added.'],
        ['Backups are assumed, not tested', 'A backup nobody has restored from is a theory. The time to discover that is not during an outage.'],
        ['Small updates queue up for weeks', 'A price change or new page waits because there is no one whose job it is.'],
      ],
    },
    deliverables: {
      heading: 'What is covered',
      groups: [
        { title: 'Security', items: [
          'Malware scanning', 'Firewall and intrusion prevention',
          'Security patches within 24 to 48 hours', 'SSL certificate management'] },
        { title: 'Performance', items: [
          'Speed audits and optimisation', 'Image compression',
          'Browser caching', 'Database cleanup'] },
        { title: 'Continuity', items: [
          'Automated backups', 'Off-site storage',
          'Restoration when needed', 'Version control'] },
        { title: 'Upkeep', items: [
          'Text and image updates', 'New page builds',
          'Blog publishing', 'Broken link monitoring, schema and mobile checks'] },
      ],
    },
    how: {
      heading: 'The monthly rhythm',
      steps: [
        ['Continuous monitoring', 'Uptime, malware and vulnerability scanning run without anyone asking.'],
        ['Patching on a schedule', 'Core, plugin and theme updates applied and tested, critical security fixes inside 24 to 48 hours.'],
        ['Your update queue', 'Content changes handled within your plan’s hours, with a stated turnaround.'],
        ['A report you can read', 'What changed, what was blocked, what is slowing the site down and what we suggest next.'],
      ],
    },
    pricing: {
      heading: 'Care plans',
      note: 'Monthly, no long contract. Content hours are per month and do not roll over.',
      unit: 'per month',
      tiers: [
        { name: 'Basic', price: '$67', items: [
          ['Updates', 'Monthly'], ['Backups', 'Weekly'], ['Content hours', '3 to 4'],
          ['Security', 'Scanning and patching'],
        ]},
        { name: 'Standard', price: '$137', items: [
          ['Updates', 'Biweekly'], ['Backups', 'Daily'], ['Content hours', '6 to 8'],
          ['Security', 'Scanning, patching, firewall'],
        ]},
        { name: 'Premium', price: '$287', highlight: true, items: [
          ['Updates', 'Weekly'], ['Backups', 'Daily, off-site'], ['Content hours', '10 to 14'],
          ['Security', 'Full monitoring'], ['Extras', 'Speed optimisation, technical SEO upkeep'],
        ]},
        { name: 'Go Bazinga', price: '$637 to $787', items: [
          ['Updates', 'Real time'], ['Backups', 'Real-time cloud'], ['Content hours', '20 to 30'],
          ['Security', 'Full monitoring and response'], ['Extras', 'Priority queue, emergency handling'],
        ]},
      ],
    },
    faqs: [
      ['How often does a site need maintenance?', 'Monthly at minimum for a brochure site. Anything taking payments or handling patient data wants weekly at least.'],
      ['What happens if we get hacked while under care?', 'We clean it, restore from a known-good backup, and close the hole that let it in. On monitored plans this usually starts before you notice.'],
      ['Do you maintain sites you did not build?', 'Yes. It starts with an audit so we both know the condition of what we are taking on.'],
      ['Can we change plan later?', 'Any month, in either direction.'],
      ['Is this the same as hosting?', 'No. Hosting is where the site lives; care is somebody being responsible for its condition. We work with your existing host.'],
      ['How do emergencies work?', 'Higher plans include priority response. On lower plans emergencies are handled as fast as capacity allows and billed hourly.'],
    ],
  },

  /* ------------------------------------------------------------------ 5 */
  {
    slug: 'google-ads',
    pillar: 'growth', accent: '#e6399b', order: 5,
    nav: 'Google Ads',
    title: 'Google Ads Management',
    metaTitle: 'Google Ads Management | Search, Shopping, Remarketing | Spectrum Infinite',
    metaDesc: 'Google Ads managed against cost per lead, not impressions. Search, Shopping and remarketing with conversion tracking you can audit.',
    eyebrow: 'Performance marketing',
    h1: 'Know where every dollar went, and what it brought back.',
    lede: 'Most accounts we inherit are spending real money on terms that will never buy. We rebuild around intent, wire up tracking that can be audited, and cut what does not convert - then put the budget behind what does.',
    problem: {
      heading: 'Why accounts leak',
      items: [
        ['Broad match with no negatives', 'You pay for every loosely related search until somebody sits down and writes the exclusion list.'],
        ['Conversions that are not conversions', 'If a page view counts as a conversion, the algorithm optimises toward nothing. Everything downstream of that is fiction.'],
        ['Ads pointing at the wrong page', 'A specific search landing on a generic homepage wastes the click you just paid for.'],
        ['Reporting that hides the answer', 'Impressions and clicks up, revenue flat. The report was written to look good, not to be used.'],
      ],
    },
    deliverables: {
      heading: 'What is managed',
      groups: [
        { title: 'Campaign build', items: [
          'Keyword research by buying intent', 'Audience segmentation',
          'Account structure rebuild', 'Bidding strategy selection'] },
        { title: 'Creative', items: [
          'Ad copywriting and testing', 'Responsive search ads',
          'Ad extensions', 'Display creative'] },
        { title: 'Landing pages', items: [
          'Message match to the search', 'A/B testing',
          'Load speed work', 'Trust signals'] },
        { title: 'Measurement and scale', items: [
          'Conversion tracking setup', 'Enhanced e-commerce tracking',
          'Shopping feed optimisation', 'Dynamic remarketing'] },
      ],
    },
    how: {
      heading: 'How it runs',
      steps: [
        ['Weeks 1 to 2 - discovery and strategy', 'Account audit, keyword and competitor research, tracking verified before a cent is spent.'],
        ['Weeks 2 to 3 - build and launch', 'Structure, copy, extensions and landing pages. Setup typically takes one to two weeks.'],
        ['Ongoing - optimise and scale', 'Daily bid adjustments, weekly analysis, biweekly ad testing, monthly strategy review.'],
        ['What to expect when', 'First 30 days generally 15 to 25% better than baseline; days 31 to 90 typically 25 to 40% improvement in cost per acquisition.'],
      ],
    },
    pricing: {
      heading: 'Management fees',
      note: 'Management fee only - ad spend is paid directly to Google. Month to month after an initial 60-day commitment. Minimum recommended spend is $1,000 a month; below that the fee outweighs the benefit.',
      unit: 'per month',
      tiers: [
        { name: 'Starter', price: '$497', items: [
          ['Suited to ad spend', '$700 to $1,500'], ['Keyword optimisation', 'Weekly'],
          ['Ad copy refresh', 'Monthly'], ['Reporting', 'Monthly'],
        ]},
        { name: 'Growth', price: '$997', highlight: true, items: [
          ['Suited to ad spend', '$2,500 to $5,000'], ['Keyword optimisation', 'Twice weekly'],
          ['Ad copy refresh', 'Biweekly'], ['Reporting', 'Biweekly with strategy call'],
        ]},
        { name: 'Advanced', price: '$1,997', items: [
          ['Suited to ad spend', '$10,000 to $16,500'], ['Keyword optimisation', 'Three times weekly'],
          ['Ad copy refresh', 'Weekly'], ['Reporting', 'Weekly plus live dashboard'],
        ]},
        { name: 'Enterprise', price: 'Custom', items: [
          ['Suited to ad spend', '$25,000+'], ['Keyword optimisation', 'Daily'],
          ['Ad copy refresh', 'Continuous'], ['Reporting', 'On demand, custom dashboards'],
        ]},
      ],
    },
    faqs: [
      ['How long until campaigns are live?', 'One to two weeks. Rushing setup is how accounts end up needing a rebuild.'],
      ['What budget do we need?', 'At least $1,000 a month in ad spend for the data to mean anything. Below that, spend it on SEO or artwork instead.'],
      ['Do you lock us into a contract?', 'Month to month after an initial 60-day commitment - which exists because judging an account on three weeks is not fair to either side.'],
      ['Can you work in our existing account?', 'Yes, and usually we prefer it. The history is worth keeping even when the structure is not.'],
      ['How is success measured?', 'Cost per qualified lead and return on ad spend. Click-through rate is diagnostic, not a result.'],
      ['How often do we get reports?', 'Monthly through to on-demand depending on plan, plus a live dashboard on Advanced and above.'],
    ],
  },

  /* ------------------------------------------------------------------ 6 */
  {
    slug: 'meta-ads',
    pillar: 'growth', accent: '#e6399b', order: 6,
    nav: 'Meta Ads',
    title: 'Facebook and Instagram Ads Management',
    metaTitle: 'Facebook & Instagram Ads Management | Meta Ads | Spectrum Infinite',
    metaDesc: 'Meta ads built on creative that earns the first three seconds, with server-side tracking and retargeting that recovers abandoned carts.',
    eyebrow: 'Performance marketing',
    h1: 'Stop the scroll, then earn the click.',
    lede: 'On Meta, creative is the targeting. If the first three seconds do not land, no audience setting saves the campaign. We build creative in volume, test it properly, and scale the winners without letting cost per acquisition run away.',
    problem: {
      heading: 'Why Meta campaigns stall',
      items: [
        ['Creative that looks like an ad', 'People are scrolling past advertising specifically. Something that announces itself as an ad gets skipped before the offer is read.'],
        ['One creative, one audience', 'With nothing to compare against you cannot tell whether the audience or the ad failed.'],
        ['Broken attribution', 'Without the Conversions API and server-side events, iOS reporting under-counts and you optimise against bad numbers.'],
        ['Scaling by turning the budget up', 'Tripling spend on a winning ad usually kills it. Scaling is a structure problem.'],
      ],
    },
    deliverables: {
      heading: 'What is managed',
      groups: [
        { title: 'Targeting', items: [
          'Custom audiences', 'Lookalike development',
          'Interest and behaviour targeting', 'Geographic and demographic layering'] },
        { title: 'Creative', items: [
          'Static and video ad production', 'Carousel and collection formats',
          'Hook and angle writing', 'Ongoing creative refresh'] },
        { title: 'Conversion', items: [
          'Landing page message match', 'Mobile-first page optimisation',
          'A/B testing', 'Cart recovery sequences'] },
        { title: 'Tracking and scale', items: [
          'Conversions API implementation', 'Custom event setup',
          'Cross-device attribution', 'Budget scaling and placement optimisation'] },
      ],
    },
    how: {
      heading: 'How it runs',
      steps: [
        ['Weeks 1 to 2 - discovery and strategy', 'Offer, audience and creative angles. Pixel and Conversions API checked before launch.'],
        ['Weeks 2 to 3 - build and launch', 'Creative produced, campaigns structured, tracking confirmed end to end.'],
        ['Ongoing - optimise and scale', 'Daily monitoring, weekly creative refreshes, biweekly audience refinement, monthly strategy review.'],
        ['What to expect when', 'Early indicators in 7 to 14 days, meaningful results usually 30 to 60 days.'],
      ],
    },
    pricing: {
      heading: 'Management fees',
      note: 'Management fee only - ad spend is paid directly to Meta. Minimum recommended spend is around $50 a day, roughly $1,500 a month.',
      unit: 'per month',
      tiers: [
        { name: 'Starter', price: '$597', items: [
          ['Campaign budget up to', '$1,800'], ['Campaigns', '1 to 2'],
          ['Testing', '2 ad variations'], ['Reporting', 'Monthly'],
        ]},
        { name: 'Growth', price: '$897', highlight: true, items: [
          ['Campaign budget up to', '$3,000'], ['Campaigns', '3 to 5'],
          ['Testing', 'Ongoing, biweekly'], ['Reporting', 'Biweekly and monthly'],
        ]},
        { name: 'Advanced', price: '$1,997', items: [
          ['Campaign budget up to', '$8,000'], ['Campaigns', '5 to 10+'],
          ['Testing', 'High volume, daily'], ['Reporting', 'Weekly plus live dashboard'],
        ]},
        { name: 'Enterprise', price: 'Custom', items: [
          ['Campaign budget', '$8,000 to $40,000+'], ['Campaigns', 'Custom, multi-account'],
          ['Testing', 'Continuous multivariate and lift studies'], ['Reporting', 'Real-time custom dashboards'],
        ]},
      ],
    },
    faqs: [
      ['How soon do we see results?', 'Early indicators in one to two weeks; a fair read at 30 to 60 days once the account has enough conversion data.'],
      ['What budget is needed?', 'Around $50 a day is the practical floor. Below that, testing takes so long the platform never learns.'],
      ['Do you make the creative?', 'Yes - it is the main lever on Meta, so it is not something we outsource back to you.'],
      ['Can you use our existing Business Manager?', 'Yes, and it is better if we do. You keep ownership of the assets and the pixel history.'],
      ['How do you handle Meta changing things constantly?', 'By not relying on any single tactic. When attribution or targeting shifts, campaigns built on strong creative and clean tracking bend rather than break.'],
      ['How is success measured?', 'Return on ad spend and cost per acquisition, checked against your own revenue numbers rather than only the platform’s.'],
    ],
  },

  /* ------------------------------------------------------------------ 7 */
  {
    slug: 'social-media',
    pillar: 'presence', accent: '#7b5cff', order: 7,
    nav: 'Social Media',
    title: 'Social Media Management',
    metaTitle: 'Social Media Management | Content, Community, Reporting | Spectrum Infinite',
    metaDesc: 'Social content that sounds like your business, managed with a calendar, real engagement and reporting tied to enquiries. Plans from $300 a month.',
    eyebrow: 'Presence',
    h1: 'Posting is not a strategy.',
    lede: 'Most business accounts publish into a void - pretty photos, no engagement, no enquiries. We build a calendar around what your buyers actually respond to, write in your voice, and report against enquiries rather than likes.',
    problem: {
      heading: 'Why business accounts go quiet',
      items: [
        ['It sounds outsourced', 'Hashtag spam and stock phrasing tell a buyer nobody at your company is behind the account.'],
        ['No calendar, so no consistency', 'Three posts in a week then nothing for a month reads as a business with other problems.'],
        ['Nobody answers the DMs', 'Enquiries arrive in messages and comments, then sit there. Publishing without monitoring wastes the reach.'],
        ['Reporting on the wrong things', 'Follower count is a vanity number. Saves, shares, DMs and enquiries are the ones that predict revenue.'],
      ],
    },
    deliverables: {
      heading: 'What is managed',
      groups: [
        { title: 'Strategy', items: [
          'Platform selection and setup', 'Competitive analysis',
          'Content calendar', 'Audience growth planning'] },
        { title: 'Content', items: [
          'Custom graphics', 'Short-form video',
          'Copywriting and captions', 'User-generated content curation'] },
        { title: 'Community', items: [
          'Comment and message monitoring', 'Proactive engagement',
          'Review management', 'Crisis communication planning'] },
        { title: 'Reporting', items: [
          'Analytics dashboard', 'Competitive benchmarking',
          'Content performance analysis', 'Enquiry attribution'] },
      ],
    },
    how: {
      heading: 'How it runs',
      steps: [
        ['Weeks 1 to 2 - discovery and strategy', 'Voice, audience, platform mix and the first content calendar.'],
        ['Weeks 2 to 3 - setup and optimisation', 'Profiles cleaned up, templates built, publishing and monitoring in place.'],
        ['Monthly - management and growth', 'Publishing, engagement, reporting and a calendar for the month ahead.'],
        ['What to expect when', 'Content quality changes immediately. Engagement usually shifts in 30 to 60 days, enquiries and sales more like 60 to 90.'],
      ],
    },
    pricing: {
      heading: 'Management plans',
      note: 'Monthly. Post counts include design and copy. Ad spend on any campaigns is separate.',
      unit: 'per month',
      tiers: [
        { name: 'Starter', price: '$300', items: [
          ['Posts', '15'], ['Videos', '5'], ['Platforms', '2'],
          ['Ad campaigns', '1'], ['Engagement', 'Basic monitoring'],
        ]},
        { name: 'Basic', price: '$497', items: [
          ['Posts', '20'], ['Videos', '7'], ['Platforms', '3'],
          ['Ad campaigns', '2'], ['Engagement', 'Enhanced, 10+ daily interactions'],
        ]},
        { name: 'Pro', price: '$697', highlight: true, items: [
          ['Posts', '27'], ['Videos', '10'], ['Platforms', '4'],
          ['Ad campaigns', '2 plus retargeting'], ['Engagement', 'Advanced, live Q&A and polls'],
        ]},
        { name: 'Premium', price: '$867', items: [
          ['Posts', '30+'], ['Videos', '15'], ['Platforms', '4'],
          ['Ad campaigns', '2'], ['Engagement', 'Full funnel, UGC and influencer coordination'],
        ]},
      ],
    },
    faqs: [
      ['Which platforms should we be on?', 'Usually fewer than you think. For most of our clients that means Instagram and LinkedIn done properly rather than five done badly.'],
      ['How quickly will we see results?', 'The feed looks different immediately. Engagement typically moves in 30 to 60 days, enquiries in 60 to 90.'],
      ['Do you need material from us?', 'Some. Product shots, job-site photos and anything from the floor beat stock every time - but we can work from a small library and build from there.'],
      ['Can you take over our existing accounts?', 'Yes, and keeping the history is better than starting fresh in almost every case.'],
      ['How is ROI measured?', 'Enquiries and attributed revenue where tracking allows, plus saves and shares as leading indicators.'],
    ],
  },

  /* ------------------------------------------------------------------ 8 */
  {
    slug: 'seo',
    pillar: 'growth', accent: '#e6399b', order: 8,
    nav: 'SEO',
    title: 'Industry-Focused SEO Services',
    metaTitle: 'SEO Services for Promo, Print, Apparel & Healthcare | Spectrum Infinite',
    metaDesc: 'White-hat SEO built around industry buying terms: technical foundation, content, authority and local search. Plans from $637 a month.',
    eyebrow: 'Search',
    h1: 'Rank for the terms your buyers actually type.',
    lede: 'Generic SEO chases volume. In your industry the valuable searches are specific, low-volume and written by someone about to place an order. We build around those, fix the technical base underneath, then earn the authority to hold position.',
    problem: {
      heading: 'Why SEO underdelivers',
      items: [
        ['The keywords were chosen for volume', 'Ranking for a broad term brings browsers. Ranking for "24 hour vector redraw service" brings buyers.'],
        ['The technical base is broken', 'Slow pages, thin templates, missing schema and crawl waste cap what content can achieve.'],
        ['No authority behind it', 'Well-written pages with nothing linking to them do not move in a competitive category.'],
        ['Local search ignored', 'For anyone with a service area, the map pack is often more valuable than position four.'],
      ],
    },
    deliverables: {
      heading: 'What is included',
      groups: [
        { title: 'Keywords and content', items: [
          'Industry-specific keyword analysis', 'Search intent mapping',
          'Competitor gap analysis', 'On-page optimisation'] },
        { title: 'Technical', items: [
          'Full technical audit', 'Site speed work',
          'Mobile responsiveness', 'Structured data implementation'] },
        { title: 'Authority', items: [
          'Industry-relevant link acquisition', 'Digital PR',
          'Content-driven link strategies', 'Competitor backlink analysis'] },
        { title: 'Local and reporting', items: [
          'Google Business Profile optimisation', 'Citation building',
          'Location content', 'Ranking, traffic and attribution reporting'] },
      ],
    },
    how: {
      heading: 'The twelve-month arc',
      steps: [
        ['Months 1 to 2 - foundation', 'Technical audit and fixes, keyword strategy, on-page work on the pages that already have potential.'],
        ['Months 3 to 6 - content and authority', 'New pages against mapped intent, link acquisition, internal structure.'],
        ['Months 6 to 12 - compounding', 'Expanding coverage, defending positions, converting the traffic that arrives.'],
        ['What to expect when', 'Early movement typically two to three months. Meaningful results usually months four to six. Anyone promising faster is selling something else.'],
      ],
    },
    pricing: {
      heading: 'SEO plans',
      note: 'Monthly, white-hat only, in line with Google’s guidelines. We do not guarantee specific rankings or traffic numbers - see the FAQ.',
      unit: 'per month',
      tiers: [
        { name: 'Spectrum Basic', price: '$637', items: [
          ['Keywords', '10 to 15'], ['On-page', 'Up to 10 pages'],
          ['Content', 'Optimisation of existing pages'], ['Reporting', 'Monthly'],
        ]},
        { name: 'Spectrum Plus', price: '$1,200', highlight: true, items: [
          ['Keywords', '20 to 30'], ['On-page', '20+ pages'],
          ['Content', '2 new pieces a month'], ['Reporting', 'Monthly plus a 30-minute call'],
        ]},
        { name: 'Spectrum Elite', price: '$1,900+', items: [
          ['Keywords', '50+'], ['On-page', 'Site-wide'],
          ['Content', '4+ pieces a month plus digital PR'], ['Reporting', 'Dedicated account manager, live dashboard'],
        ]},
      ],
    },
    faqs: [
      ['How long until SEO works?', 'Two to three months for early movement, four to six for results worth reporting to a board. It compounds, which is both the drawback and the point.'],
      ['Will you guarantee rankings or traffic?', 'No. Nobody can, because nobody controls the algorithm. We guarantee the work, the cadence and honest reporting on both.'],
      ['Do you use anything risky?', 'No. White-hat only, within Google’s guidelines. Recovering a penalised domain costs far more than ranking slowly.'],
      ['How do you handle algorithm updates?', 'By building on technical health, genuine relevance and real authority - the things updates tend to reward rather than punish.'],
      ['Can SEO work in a competitive category?', 'Yes, by being specific. You will not outrank a national distributor for a head term; you can own the exact phrasing your buyers use.'],
      ['What does reporting look like?', 'Rankings, organic traffic, and where possible the enquiries and revenue attached to it. Monthly, with a dashboard on higher plans.'],
    ],
  },

  /* ------------------------------------------------------------------ 9 */
  {
    slug: 'google-business-profile',
    pillar: 'presence', accent: '#7b5cff', order: 9,
    nav: 'Google Business Profile',
    title: 'Google Business Profile Optimisation',
    metaTitle: 'Google Business Profile Optimisation | Local SEO | Spectrum Infinite',
    metaDesc: 'Get into the map pack: profile optimisation, review generation, citations, posts and local schema. Plans from $297 a month.',
    eyebrow: 'Local search',
    h1: 'Your Google profile is the storefront most buyers see first.',
    lede: 'Before anyone visits your website they look at your Google listing - hours, photos, reviews, whether it looks maintained. A thin profile costs you calls from people who were ready to buy and picked whoever looked more established.',
    problem: {
      heading: 'What a neglected profile costs',
      items: [
        ['You are absent from the map pack', 'Three results sit above the organic listings. If you are not one of them for your own town, that traffic is going to a competitor.'],
        ['Inconsistent details', 'A different address or phone number across directories makes Google less confident about you, and confidence is what ranks.'],
        ['Reviews unanswered', 'A wall of unanswered reviews, good or bad, reads as a business that stopped paying attention.'],
        ['No photos, no posts', 'Empty profiles look closed. Buyers assume a business that cannot maintain a listing will not maintain their order.'],
      ],
    },
    deliverables: {
      heading: 'What is managed',
      groups: [
        { title: 'Profile', items: [
          'Verification and ownership', 'Category and attribute selection',
          'Keyword-aware business description', 'Full service and product listings'] },
        { title: 'Visual', items: [
          'Photo optimisation', 'Virtual tours',
          'Product and service galleries', 'Logo and cover imagery'] },
        { title: 'Reputation', items: [
          'Review generation system', 'Response management',
          'Sentiment analysis', 'Dispute handling for fake reviews'] },
        { title: 'Local reach', items: [
          'Citation building and cleanup', 'Local schema',
          'Local link building', 'Google Posts and Q&A management'] },
      ],
    },
    how: {
      heading: 'How it runs',
      steps: [
        ['Weeks 1 to 2 - foundation', 'Profile rebuilt properly, name-address-phone consistency fixed across directories.'],
        ['Weeks 3 to 8 - visibility', 'Citations, posts, photos, review generation and Q&A build the signals Google weighs.'],
        ['Month 3 onward - growth', 'Ongoing posting, review responses and reporting on calls, direction requests and clicks.'],
        ['What to expect when', 'Initial improvement typically two to four weeks, meaningful change one to three months.'],
      ],
    },
    pricing: {
      heading: 'Local plans',
      note: 'Monthly. Multi-location businesses are quoted per location with a discount at volume.',
      unit: 'per month',
      tiers: [
        { name: 'Basic', price: '$297', items: [
          ['Google Posts', '1 to 2 at setup'], ['Citations', '5 directories'],
          ['Reviews', 'Response guidance'], ['Reporting', 'Monthly'],
        ]},
        { name: 'Standard', price: '$350 to $500', highlight: true, items: [
          ['Google Posts', '4 a month'], ['Citations', '10 to 20 directories'],
          ['Q&A', 'Weekly'], ['Reviews', 'Managed responses'],
        ]},
        { name: 'Premium', price: '$500 to $800', items: [
          ['Google Posts', '8+ a month'], ['Citations', 'Full cleanup and expansion'],
          ['Q&A', 'Daily'], ['Reviews', 'Responses within 24 to 48 hours'],
          ['Extras', '360° tours, dedicated account manager'],
        ]},
      ],
    },
    faqs: [
      ['How much does a Google Business Profile actually matter?', 'For anyone with a service area or a physical location, often more than the website. It is where the call button is.'],
      ['What is NAP consistency?', 'Name, address and phone matching everywhere they appear. Mismatches make Google less certain your business is what it claims, which costs you local ranking.'],
      ['How quickly do results show?', 'Two to four weeks for initial movement, one to three months for a meaningful change in calls and direction requests.'],
      ['Can you deal with fake or unfair reviews?', 'We can file disputes and manage the response publicly. Google decides removals, so nobody can promise deletion - a good response often does more than removal anyway.'],
      ['Is a one-time setup enough?', 'It helps, then decays. Profiles that post, answer questions and gather reviews outrank static ones.'],
      ['How is success measured?', 'Calls, direction requests, website clicks and map pack positions for the searches that matter locally.'],
    ],
  },
];

const bySlug = Object.fromEntries(services.map((s) => [s.slug, s]));
module.exports = { services, bySlug };
