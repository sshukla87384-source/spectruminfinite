# Spectrum Infinite — website + CRM

A complete digital marketing website with an internal CRM behind it. One codebase, no build step, no external services.

**Stack:** Node 22 · Express · EJS · SQLite (via built-in `node:sqlite`) · plain CSS and vanilla JS.

Nothing compiles and nothing is bundled. `npm install` pulls five small packages and none of them need a C++ toolchain, which is the usual reason a Node app fails to install on a cheap host.

---

## Run it

```bash
npm install
npm start
```

Then open **http://localhost:3000** for the website and **http://localhost:3000/crm** for the CRM.

The database is created and seeded automatically on first run. Three accounts exist:

| Email | Password | Role |
|---|---|---|
| `admin@spectruminfinite.com` | `ChangeMe!admin1` | admin |
| `sales@spectruminfinite.com` | `ChangeMe!sales1` | sales |
| `design@spectruminfinite.com` | `ChangeMe!design1` | designer |

**Change all three before this is reachable from the internet.** Sign in as admin → Team → create your real accounts → deactivate these.

```bash
npm test          # 202 functional checks + HTML validation of all 33 pages
npm run dev       # auto-restart on file changes
npm run reset     # wipe the database and reseed
```

---

## What is in it

### Website — 33 pages

| Section | Pages |
|---|---|
| Home | Hero, bottleneck diagnostic, services, industries, work, testimonials, process, insights, FAQ, enquiry form |
| Services | Index plus 9 service pages: production-ready artwork, creative design, website development, website care, Google Ads, Meta Ads, social media, SEO, Google Business Profile |
| Industries | Index plus 6: promo distributors, custom apparel, print & packaging, e-commerce, healthcare, agencies (white label) |
| Work | Index plus 6 case studies |
| Insights | Index plus 5 full articles |
| Company | About, Contact |
| Machine-readable | `/sitemap.xml`, `/robots.txt` (which blocks `/crm`) |

Every service page follows the same structure — hero, the problem, scope, process, pricing, FAQ — so adding a tenth service means adding one object to `content/services.js`, not building a page.

Each page carries a canonical URL, meta description, Open Graph and Twitter tags. Home, service and industry pages emit `FAQPage` JSON-LD; service pages also emit `Service` and `BreadcrumbList`; articles emit `BlogPosting`.

### CRM

- **Dashboard** — new leads, last-7-day volume, open and overdue tickets, pipeline and won value, win rate, your tickets, activity feed.
- **Leads** — everything the website form captures, including which page it came from. Filter by status, owner or free text. Status, owner, deal value, notes.
- **Job tickets** — the artwork/production queue. Reference number, job type, priority (including rush), owner, due date, five-stage workflow from intake to delivered. Create standalone or convert straight from a lead.
- **Pipeline** — drag-and-drop board across new → contacted → quoted → won → lost, with per-column totals. Falls back to the lead page if JavaScript is off.
- **Team** — create accounts, change roles, deactivate people, and an audit log of who changed what.

### Roles

| Area | admin | sales | designer |
|---|---|---|---|
| Leads | write | write | read only |
| Job tickets | write | write | write |
| Pipeline | yes | yes | no |
| Deal values | visible | visible | hidden |
| Delete leads | yes | no | no |
| Manage team | yes | no | no |

Permissions live in one object (`CAN` in `routes/crm.js`) so they can be audited at a glance, and they are enforced server-side — hiding a nav link is cosmetic, the route check is what matters. The test suite asserts that a designer POSTing to an admin route gets a 403 rather than a redirect.

---

## How the website feeds the CRM

The enquiry form appears on nearly every page and posts to `/contact`. Each submission becomes a lead with the originating page recorded, so you can see which service page produces work.

There is also a JSON endpoint for forms hosted elsewhere:

```
POST /api/leads
Content-Type: application/json
x-csrf-token: <token from a GET of any page>

{ "name": "…", "email": "…", "message": "…", "service": "SEO", "company": "…", "phone": "…" }
→ 201 { "ok": true, "id": 42 }
```

Useful if you keep WordPress on the front and want submissions landing here.

---

## Security

- Passwords hashed with bcrypt; login compares against a dummy hash when the user does not exist so response timing cannot be used to enumerate accounts.
- Session ID regenerated on login to prevent session fixation. Cookies are `httpOnly`, `sameSite=lax`, and `secure` when `NODE_ENV=production`.
- CSRF token required on every non-GET request, including the JSON API.
- Every SQL statement uses bound parameters. Filter and search inputs are never concatenated — the tests fire `' OR 1=1 --` at the search box and assert it returns nothing rather than everything.
- Status, role and priority values are validated against allow-lists, so a hand-crafted POST cannot write an arbitrary status.
- Rate limiting on the enquiry form (8 per 10 minutes per IP) and on login (10 per 15 minutes, keyed on IP *and* submitted email, so one attacker cannot lock out a real user).
- Honeypot field on the enquiry form.
- CSP, `nosniff`, `X-Frame-Options`, `Referrer-Policy` set. `X-Powered-By` removed.
- The last active admin cannot be demoted or deactivated, so you cannot lock yourself out.
- All output escaped by default; the tests submit `<script>alert(1)</script>` as a lead name and assert it renders escaped.

**Session store.** Sessions are held in memory. That is fine for one process, but they are lost on restart and will not work across multiple instances. If you scale beyond one process, add a session store backed by SQLite or Redis — it is a five-line change in `server.js`.

---

## Deploying

Any host that runs Node 22.5+ will do. Set `SESSION_SECRET`, put the app behind HTTPS, and make sure `DATA_DIR` points somewhere persistent.

```bash
docker build -t spectrum-infinite .
docker run -p 3000:3000 -v spectrum-data:/app/data \
  -e SESSION_SECRET=$(openssl rand -hex 32) -e NODE_ENV=production \
  spectrum-infinite
```

On hosts with ephemeral disks (Heroku, some Render tiers) an unmounted SQLite file is wiped on every deploy. Mount a volume, or move to Postgres — the query layer is small and isolated in `db.js`.

`/healthz` returns JSON for uptime checks.

---

## Editing content

No CMS. Content is plain JavaScript objects, which means edits are diffable and reviewable:

| File | Contains |
|---|---|
| `content/site.js` | Brand name, phone numbers, email, offices, navigation, the four pillars, stats, testimonials, process, homepage FAQ |
| `content/services.js` | All 9 service pages |
| `content/industries.js` | All 6 industry pages |
| `content/work.js` | Case studies and articles |

Adding a service: append one object to `content/services.js` with the same keys as its neighbours. The route, navigation entry, sitemap entry and page all follow automatically.

---

## Content notes — read before launch

Copy was written fresh for this build. Facts, prices and figures were carried over from the current site so nothing became inaccurate. Several need your confirmation:

1. **Artwork pricing was time-boxed.** The published rate card stated it applied "until the end of 2025". That date has passed, so the pricing section is labelled indicative and asks people to confirm on booking. Update the numbers or remove the note.

2. **Years in business conflicts with itself.** The current site's footer says "16+ years" and "1000+ projects" while its About page says "over 10 years" and "100+ brands". This build uses 16+ and 1000+ consistently. Tell me which is right.

3. **Case study outcomes are placeholders.** The existing portfolio is an unlabelled image gallery — no client names, no results, nothing to carry over. Three of the six entries have `result` fields marked as placeholders. Fill them in or delete those lines. Inventing client outcomes is worse than showing none.

4. **Testimonials are paraphrased by theme.** The originals are attributed to first names and initials with no verifiable source. These are rewritten as anonymous by client type, which is more defensible. If you have permission to use real names, use them.

5. **Statistics in the website-development copy** (three-second abandonment, ~70% cart abandonment, 60%+ mobile traffic) come from the existing site and are widely cited industry figures, but no source was given. Either cite one or soften the wording.

6. **Regions.** Set to US, UAE and India, matching the current site. Earlier page drafts also claimed EU — still unresolved.

7. **The `/work` gallery uses gradient placeholders.** Drop real images in `public/img/` and set the `.w-thumb` background.

---

## Testing

`npm test` runs 202 assertions plus HTML validation.

Functional (`tests/smoke.js`): every public route returns 200 and a complete document; JSON-LD parses; sitemap matches the route list and excludes the CRM; the contact form creates a real lead and validation, honeypot and CSRF all reject correctly; anonymous CRM access redirects; wrong passwords 401; each role is checked positively (what it can do) and negatively (what it must not); invalid enum values are ignored rather than written; injection-style search returns nothing; XSS payloads render escaped; logging out kills one session and leaves others alone; rate limiting engages.

Structural (`tests/html-validate.js`): renders all 33 pages and checks tag balance, unique `id`s, in-page anchors resolving, internal links pointing at real routes, exactly one `<h1>`, `alt` on every image, a label for every form control, `lang` and viewport, and no unrendered template markers or stray `undefined` in the output.

Both exit non-zero on failure, so they can gate a deploy.

Not covered: real browser rendering. The HTML and behaviour are verified programmatically, but nobody has looked at this on an actual iPhone. Do that before launch.
