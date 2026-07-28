# Spectrum Infinite Homepage: WordPress Installation Guide

Three files, one snippet, five minutes. Works with your current Elementor-based WordPress site without touching any other page.

> **Revised.** The previous version of this guide described a Three.js/WebGL 3D hero. That build no longer exists — the current template uses a flat GSAP circular "assembly floor" hero. Everything below matches the files as they actually ship.

## What's in this folder

| File | What it is | Where it goes |
|---|---|---|
| `page-spectrum-home.php` | The homepage template (all sections + schema) | Your active theme or child theme folder |
| `spectrum-home.css` | All homepage styles, scoped to this template | `/theme-folder/assets/` (or theme root) |
| `spectrum-home.js` | Scroll reveals, before/after slider, diagnostic accordion, circular assembly floor, stat counters | Same place as the CSS |

The preview file (`../spectrum-home-v2.html`) is the same build with a temporary header/footer, so you can open it in any browser right now and review before installing anything.

## Install steps

**1. Use a child theme (recommended).** If you don't have one, create a child theme of your current theme first so updates never wipe these files. Any child theme generator plugin works, or ask us.

**2. Upload the files.** Via FTP or the file manager in your hosting panel:

- `page-spectrum-home.php` into the child theme root
- `spectrum-home.css` and `spectrum-home.js` into the child theme root (or an `assets/` subfolder; adjust paths in the snippet below to match)

**3. Add this to the child theme's `functions.php`:**

```php
/* Spectrum Infinite home template assets */
add_action('wp_enqueue_scripts', function () {
    if (is_page_template('page-spectrum-home.php')) {
        wp_enqueue_style('spectrum-home',
            get_stylesheet_directory_uri() . '/spectrum-home.css', [], '1.1');
        wp_enqueue_style('spectrum-fonts',
            'https://fonts.googleapis.com/css2?family=Anton&family=Instrument+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&family=IBM+Plex+Mono:wght@400;500;600&display=swap', [], null);
        wp_enqueue_script('spectrum-home',
            get_stylesheet_directory_uri() . '/spectrum-home.js', [], '1.1', true);
    }
});
```

Note the font list now includes **IBM Plex Mono** — the stylesheet uses it for the small mono labels (section tags, ribbons, job tickets). Without it those labels fall back to the system monospace font.

**4. Assign the template.** Pages → your homepage (or a new draft page) → Page Attributes → Template → **"Spectrum Infinite Home"** → Publish. Elementor is simply not used on this one page; every other page keeps working exactly as before.

**5. Preview on a draft first.** Create a new page called "Home 2026", assign the template, and review it at its draft URL before swapping it in as the site's front page (Settings → Reading).

## Notes and adjustments

**GSAP loads itself.** `page-spectrum-home.php` includes its own `<script>` tag for GSAP 3.12.5 from the cdnjs CDN, so the enqueue snippet above does not need to load it. GSAP drives the accordion slide, the dial sweeps, the assembly-floor highlights, the laser orbit and the stat counters.

**If GSAP can't load, the page still works.** `spectrum-home.js` detects a missing GSAP and substitutes a lightweight stand-in that applies each animation's end state instantly. You lose the motion, not the content — the accordion still opens, the counters still show their final numbers, and nothing stays hidden. (Before this revision, a blocked CDN threw an error that aborted the script and left the whole page at `opacity:0`.)

**JavaScript disabled entirely.** Reveal animations are JS-driven, so the template ships a `<noscript>` block that forces revealed elements visible. All copy is real HTML and the FAQ uses native `<details>` accordions, so the page reads fine with scripting off.

**Reduced motion.** Visitors with `prefers-reduced-motion: reduce` get the static layout: no orbit, no counting, no slide animation, everything visible immediately.

**Internal links.** All buttons and footer links now point at the live URL structure as it exists today:

| Link | Destination |
|---|---|
| Design pillar CTA | `/creative-design/` |
| Website pillar CTA | `/website-development-services/` |
| Marketing pillar CTA | `/google-ads-management/` |
| Sales/AI pillar CTA | `/contact-us/` (no AI-systems page exists yet) |
| Footer Services | `/#services` (the homepage services anchor) |
| Footer About / Portfolio / Contact | `/about-us/` · `/portfolio/` · `/contact-us/` |
| Intake form `action` | `/contact-us/` |

**One page still needs a slug.** `industry-promotional-products.html` has no live equivalent. Links pointing at it use `/promotional-products-distributors/`. Publish that page at that slug, or change the links if you prefer a different one.

**Industry chips are not links.** The "Built for:" ribbon lists eight industries. There are no industry pages on the site, so these render as plain chips rather than links to 404s. Turn any of them back into an `<a>` once the matching page exists.

**Schema.** Organization, WebSite and FAQPage JSON-LD is embedded in the template. If you use an SEO plugin that outputs Organization schema (RankMath/Yoast), disable one of the two to avoid duplicates; keep whichever is more complete.

**Meta title and description.** Set in your SEO plugin for this page:

- Title: `Design, Web, Marketing and AI Partner | Spectrum Infinite`
- Description: `Spectrum Infinite helps businesses move from idea to market faster with design, websites, marketing, and AI systems that cut delays. See how we help.`

**Header/footer.** The template uses your theme's existing header and footer, so navigation and branding stay consistent sitewide. The standalone preview file has its own temporary header/footer purely for browsing.

**Portfolio thumbnails.** The work cards use brand-gradient placeholders. Replace each `.thumb` div's background with a real work image (`style="background:url(...) center/cover"`) as portfolio assets are chosen. Keep the tag / title / bottleneck-solved labels.

**Hero video (preview file only).** `spectrum-home-v2.html` references an optional ambient loop at `assets/spectrum-hero-loop.mp4`, which is not included. The page renders identically without it. The WordPress template does not reference it at all.

**Fonts.** Anton (closest web match to the brandbook's Impact), Instrument Sans and IBM Plex Mono, loaded from Google Fonts. For EU privacy strictness, self-host them later; the CSS only references the family names so nothing else changes.

**Phone/CTA.** All primary CTAs use `tel:+17329174133`. Swap to a Calendly/booking URL whenever you're ready; search for `tel:+17329174133` in the template.

## Validation checklist (after install)

- Homepage loads with hero copy visible immediately
- **Content is visible at all** — scroll down and confirm sections fade in rather than staying blank (this was the main bug fixed in this revision)
- Block GSAP in devtools (Network → block `cdnjs.cloudflare.com`) and reload: page still renders, accordion still opens, counters show final values, no uncaught errors
- Disable JavaScript entirely and reload: all copy visible, FAQ still expands
- Turn on OS reduced-motion: static layout, everything visible, no orbit animation
- Diagnostic accordion rows open and close, and clicking an assembly-floor station scrolls to and opens the matching row
- Before/after slider drags and the reveal follows the handle
- FAQ accordions open with keyboard (Tab + Enter)
- Every button goes to a real page — no 404s (see the link table above)
- Rich results test (search.google.com/test/rich-results) sees FAQPage + Organization
- PageSpeed: hero copy paints before GSAP loads
- No console errors on Chrome, Safari, Firefox, and one Android + one iPhone
- All other site pages unaffected (template loads only on the assigned page)
