# Spectrum Infinite — website, admin panel and CRM

A complete digital-marketing website with two back-office areas behind it: an **admin panel** for the website itself and a **CRM** for leads and production jobs. One codebase, no build step, no third-party services.

**Stack:** Node 22 · Express · EJS · MySQL in production, SQLite for local work · plain CSS and vanilla JS.

Built for **Hostinger Cloud Startup** — see [DEPLOY-HOSTINGER.md](DEPLOY-HOSTINGER.md), which covers the two ways that platform can silently destroy your data and how this app avoids both.

---

## Run it

```bash
npm install
npm start
```

| | |
|---|---|
| Website | http://localhost:3000 |
| Admin panel | http://localhost:3000/admin |
| CRM | http://localhost:3000/crm |

With no configuration it uses SQLite and seeds itself. Four accounts are created and printed to the console:

| Email | Role | Reaches |
|---|---|---|
| `admin@spectruminfinite.com` | admin | everything |
| `editor@spectruminfinite.com` | editor | the website; leads read-only |
| `sales@spectruminfinite.com` | sales | leads, tickets, pipeline |
| `design@spectruminfinite.com` | designer | job tickets |

Local passwords are `ChangeMe!<role>1`. **In production they are randomised per install and printed once** — a deployment cannot go live using a password published in this repository.

```bash
npm test              # 287 functional checks, SQL portability, HTML validation
npm run verify:mysql  # prove the MySQL path against your own database
npm run dev           # auto-restart
npm run reset         # wipe the local SQLite database and reseed
```

---

## What is in it

### Website — 33 pages, all editable

Home, 9 service pages, 6 industry pages, 6 case studies, 5 articles, about, contact, plus `sitemap.xml` and `robots.txt`. Every page carries a canonical URL, meta description, Open Graph and Twitter tags; home, service and industry pages emit `FAQPage` structured data, service pages also `Service` and `BreadcrumbList`, articles `BlogPosting`.

### Admin panel — `/admin`

- **Content** — create and edit all four page types with structured editors (the problem, deliverables, process, pricing, FAQ), publish/unpublish, drag to reorder. Drafts return 404 publicly and are absent from the sitemap.
- **Media** — upload images with alt text. Real magic-byte validation, not just a trusted `Content-Type`.
- **Settings** — business name, phone numbers, email, offices, stats, testimonials, process, homepage FAQ, enquiry-form options. All of it drives the live site immediately.
- **SEO** — homepage meta, extra robots rules, and a check across every page flagging missing or over-long titles and descriptions.
- **Navigation** — edit the header (including the Services dropdown) and footer menus.
- **Team** — accounts, roles, password resets, and an audit log.

### CRM — `/crm`

Dashboard KPIs, lead inbox recording which page each enquiry came from, job tickets with reference/priority/owner/due date and a five-stage workflow, lead-to-ticket conversion, a drag-and-drop pipeline, and notes throughout.

### Roles

| Area | admin | editor | sales | designer |
|---|---|---|---|---|
| Website content, media, settings, SEO, navigation | write | write | — | — |
| Leads | write | read | write | read |
| Job tickets | write | read | write | write |
| Pipeline | yes | — | yes | — |
| Deal values | visible | hidden | visible | hidden |
| Delete leads | yes | — | — | — |
| Manage team | yes | — | — | — |

Defined once in `lib/auth.js`, enforced server-side, and asserted in the tests in both directions — the suite checks that a designer POSTing to an admin route gets 403, not just that the link is hidden.

---

## Architecture notes

**Content lives in the database.** `content/*.js` is the factory default used to seed a fresh install; after that the database is the source of truth and the admin panel edits it. `npm run reset` restores the original site.

**Two database drivers, one interface.** `db/index.js` exposes `all/get/run/tx`; `models/index.js` holds every SQL statement in the application. All of it is written in a subset valid on both MySQL and SQLite, and `npm run test:db` fails the build on anything engine-specific — it reads the SQL and rejects `NOW()`, `datetime('now')`, `ON DUPLICATE KEY`, `RETURNING`, `LIMIT x,y` and a dozen more, and cross-checks that both schema variants declare identical tables and columns.

**Why that matters:** the automated suite runs against SQLite, because no MySQL server was reachable in the environment this was built in. `scripts/verify-mysql.js` closes the gap — point it at your real database and it exercises every table, query, aggregate and transaction, then removes everything it created. Run it once after deploying. Until you do, treat MySQL as unverified.

**Transactions take a scoped handle:** `await db.tx(async (t) => { await t.run(...) })`. Do not reach for the outer `db` inside a transaction, and do not nest them — nesting throws a clear error rather than deadlocking.

---

## Security

Reviewed adversarially, twice, with findings fixed and regression-tested. What is in place:

- bcrypt password hashing; login compares against a real hash when the account does not exist, so timing cannot enumerate accounts.
- Session ID regenerated on login. Sessions are stored in the database, so they survive restarts, expire properly and would work across multiple processes — and if the store fails, the request degrades to anonymous with a branded page instead of a bare error.
- CSRF on every state-changing route, including the multipart upload and both JSON endpoints. The token is a signed double-submit cookie rather than session state, so a crawler reading pages never causes a database write.
- Every SQL value is a bound parameter. The tests fire `' OR 1=1 --` at the search box and assert it returns nothing.
- Uploads: **SVG is refused** (it is an executable document and would give an editor a script-execution primitive on your own origin), magic bytes are checked so a renamed file is rejected, filenames are rebuilt from scratch, and `/uploads` is served with its own `default-src 'none'; sandbox` CSP and `nosniff`.
- Security headers are registered *before* `express.static`, so static and uploaded files get them too. HSTS in production.
- JSON-LD is emitted through a serialiser that escapes `< > &`, because `JSON.stringify` does not escape `</script>` and admin-editable content would otherwise break out of the block.
- Enum values (status, role, priority) validated against allow-lists, so a hand-crafted POST cannot write an arbitrary state.
- Rate limiting on the enquiry form and on login, keyed on IP *and* submitted email.
- `?next=` is restricted to same-site paths; the tests throw `//evil.com`, `/\evil.com` and `javascript:` at it.
- The last active admin cannot be demoted or deactivated.

**Known limits, stated plainly:** the rate limiter and the settings cache are per-process, so running more than one instance needs both moved to shared storage. `req.ip` comes from `X-Forwarded-For` with `trust proxy` enabled, which is right behind Hostinger's LiteSpeed but spoofable if the app is ever exposed directly. Absolute URLs in the sitemap are built from the `Host` header rather than a pinned origin.

---

## Editing content

Everything is in the admin panel. The one place that intentionally exposes raw JSON is the **pricing tiers** field on service pages — pricing tables are too structured for a textarea, and invalid JSON there is discarded rather than saved, so a typo cannot wipe your prices.

To change something not in the admin panel, the files are:

| File | Contains |
|---|---|
| `content/services.js` etc. | Factory-default content used only when seeding |
| `lib/auth.js` | The role matrix |
| `public/css/site.css` | Public site styling |
| `public/css/crm.css` | Admin and CRM styling |

---

## Content that still needs your decision

Copy was written fresh; facts and prices were carried over from the existing site so nothing became inaccurate. These still need you:

1. **Artwork pricing was time-boxed.** The published rate card said it applied "until the end of 2025". That has passed, so the section is labelled indicative. Update the numbers or drop the note.
2. **Years in business contradicts itself** on the current site: the footer says 16+ years / 1000+ projects, the About page says over 10 years / 100+ brands. Settings uses 16+ and 1000+ everywhere. Tell me which is right, or change it in **Admin → Settings**.
3. **Three case-study outcomes are placeholders.** The existing portfolio is an unlabelled gallery with no client names or results, so there was nothing to carry over. Fill them in or delete those lines — inventing client outcomes is worse than showing none.
4. **Testimonials are paraphrased by theme** and attributed anonymously by client type, which is more defensible than the original first-name attributions. Use real names only with written permission.
5. **The industry statistics** in the website-development copy (three-second abandonment, ~70% cart abandonment, 60%+ mobile) come from your current site and are widely cited, but no source was given. Cite one or soften the wording.
6. **Case-study images** are gradient placeholders. Upload real work in **Admin → Media** and set it as the hero image on each case study.

---

## Testing

`npm test` runs three suites, all exiting non-zero on failure so they can gate a deploy.

**`tests/db-portability.js`** — reads the SQL and rejects anything engine-specific; compares both schema variants table by table and column by column.

**`tests/smoke.js`** — 287 assertions: every public route; content genuinely coming from the database; JSON-LD parsing; sitemap matching the published set and excluding both back-office areas; form intake, validation, honeypot, CSRF and rate limiting; the full role matrix positively and negatively; admin edits going live; drafts staying private; slug collisions; invalid pricing JSON being discarded; settings and menu changes reaching the site; upload validation including SVG and fake-PNG rejection; hero images rendering; injection and XSS payloads being escaped; the last admin being protected; session isolation; the site surviving a broken sessions table; transactions committing, rolling back, running concurrently and refusing to nest.

**`tests/html-validate.js`** — renders all 33 pages and checks tag balance, unique ids, in-page anchors, internal links resolving to real routes, exactly one `<h1>`, `alt` on every image, a label for every form control, `lang` and viewport, and no unrendered template markers.

**Not covered:** real browser rendering. Nobody has looked at this on an actual phone. Do that before launch.
