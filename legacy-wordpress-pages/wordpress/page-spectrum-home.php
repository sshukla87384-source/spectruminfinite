<?php
/**
 * Template Name: Spectrum Infinite Home
 * Description: Custom homepage template - GSAP circular assembly-floor hero
 *              and bottleneck diagnostic. (No Three.js/WebGL in this build.)
 * Uses the active theme's header and footer. Enqueue spectrum-home.css/js
 * via the functions.php snippet in README-INSTALL.md.
 */
get_header(); ?>

<noscript><style>
  /* Reveal animations are JS-driven; without JS .rv would stay at
     opacity:0 and the page would look empty. Show everything. */
  .rv,.b-chip,.layer,.stamp-watch{opacity:1!important;transform:none!important}
</style></noscript>

<!-- Load GSAP CDN for template self-sufficiency (spectrum-home.js degrades
     gracefully if this request is blocked) -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>

<main id="spectrum-home">

<!-- ============ S1 HERO: FLAT CIRCULAR GSAP CAROUSEL ============ -->
<section class="hero">
  <div class="wrap hero-grid">
    <div>
      <span class="job-open"><i></i> Design &middot; Development &middot; Marketing &middot; AI Systems</span>
      <h1>We help businesses ship the work <span class="grad">buyers actually see.</span></h1>
      <p class="entity">Spectrum Infinite connects design, development, marketing, and AI systems so your ideas move faster from plan to page, campaign, inquiry, and follow-up.</p>
      <div class="ctas">
        <a class="btn btn-red" href="#intake">Start a project &rarr;</a>
        <a class="btn btn-ghost" href="#diag">See how the system works</a>
      </div>
      <div class="stats">
        <div><b data-count="16" data-suffix="+">16+</b><span>Years in production</span></div>
        <div><b data-count="1000" data-suffix="+">1000+</b><span>Businesses served</span></div>
        <div><b data-count="48" data-suffix="h">48h</b><span>Landing pages</span></div>
        <div><b>US/EU/IN/UAE</b><span>Regions served</span></div>
      </div>
    </div>

    <div class="assembly-circle-container" aria-label="Spectrum Infinite business assembly floor">
      <div class="circle-track">
        <div class="laser-wrapper" id="laserWrapper"><div class="orbital-laser"></div></div>
        
        <!-- Input Card -->
        <div class="assembly-card idea-card" style="left: 0%; top: 50%;">
          <span class="mono-tag">[ INPUT ]</span>
          <b>Raw Idea</b>
          <div class="output-preview">Unstructured plans</div>
        </div>
        
        <!-- Stations -->
        <div class="station-node node-design" data-station="01" style="left: 25%; top: 6.7%;">
          <span class="status-led"></span>
          <span class="mono-tag">STATION 01</span>
          <b>Design</b>
          <div class="output-preview">Brand assets &amp; art</div>
          <div class="badge-popup">
            <strong>Design Deliverables:</strong>
            <div style="margin-top:4px; opacity:0.8; font-size: 9px; line-height: 1.2;">
              &middot; Brand systems<br>
              &middot; Production artwork<br>
              &middot; Sales collateral<br>
              &middot; Packaging &amp; creative
            </div>
          </div>
        </div>
        
        <div class="station-node node-dev" data-station="02" style="left: 75%; top: 6.7%;">
          <span class="status-led"></span>
          <span class="mono-tag">STATION 02</span>
          <b>Development</b>
          <div class="output-preview">Live website &amp; forms</div>
          <div class="badge-popup">
            <strong>Web Deliverables:</strong>
            <div style="margin-top:4px; opacity:0.8; font-size: 9px; line-height: 1.2;">
              &middot; WordPress websites<br>
              &middot; 48h landing pages<br>
              &middot; Quote &amp; intake forms<br>
              &middot; Shopify e-commerce
            </div>
          </div>
        </div>
        
        <div class="station-node node-mkt" data-station="03" style="left: 100%; top: 50%;">
          <span class="status-led"></span>
          <span class="mono-tag">STATION 03</span>
          <b>Marketing</b>
          <div class="output-preview">Meta, Google &amp; SEO</div>
          <div class="badge-popup">
            <strong>Marketing Deliverables:</strong>
            <div style="margin-top:4px; opacity:0.8; font-size: 9px; line-height: 1.2;">
              &middot; Meta &amp; Google Ads<br>
              &middot; LinkedIn campaigns<br>
              &middot; Email sequences<br>
              &middot; SEO &amp; AEO visibility
            </div>
          </div>
        </div>
        
        <div class="station-node node-ai" data-station="04" style="left: 75%; top: 93.3%;">
          <span class="status-led"></span>
          <span class="mono-tag">STATION 04</span>
          <b>AI Systems</b>
          <div class="output-preview">Sales lead workflows</div>
          <div class="badge-popup">
            <strong>AI System Deliverables:</strong>
            <div style="margin-top:4px; opacity:0.8; font-size: 9px; line-height: 1.2;">
              &middot; Automated lead qualification<br>
              &middot; Intake-to-proposal flows<br>
              &middot; FAQ assistant systems<br>
              &middot; Team workflows
            </div>
          </div>
        </div>
        
        <!-- Output Card -->
        <div class="assembly-card launch-card" style="left: 25%; top: 93.3%;">
          <span class="mono-tag">[ OUTPUT ]</span>
          <b>Launch Ready</b>
          <div class="output-preview">System is online</div>
          <span class="stamp-shipped">SHIPPED</span>
        </div>
      </div>
      <p class="rig-hint" style="margin-top: 10px;">Hover a station to view deliverables. Click to see details below.</p>
    </div>
  </div>

  <!-- conveyor marquee -->
  <div class="belt" aria-hidden="true">
    <div class="belt-track" id="belt">
      <span>Design systems</span><span>WordPress websites</span><span>48-hour landing pages</span><span>Meta Ads</span><span>Google Ads</span><span>LinkedIn growth</span><span>SEO + AEO</span><span>Email flows</span><span>AI quote intake</span><span>Proposal support</span><span>Sales collateral</span><span>Packaging</span><span>Catalogs</span><span>Production artwork</span><span>Vector redraws</span><span>Virtual proofs</span>
    </div>
  </div>
</section>

<!-- ============ S2 AEO SPEC SHEET ============ -->
<section class="spec" style="position: relative; overflow: hidden;">
  <div class="reg-mark" style="top: -20px; right: 40px;">
    <svg viewBox="0 0 100 100" fill="none" stroke="rgba(15,26,112,0.12)" stroke-width="1">
      <circle cx="50" cy="50" r="40" stroke-dasharray="4 3"/>
      <circle cx="50" cy="50" r="25"/>
      <line x1="50" y1="5" x2="50" y2="95"/>
      <line x1="5" y1="50" x2="95" y2="50"/>
    </svg>
  </div>
  <div class="reg-mark" style="bottom: -20px; left: 40px;">
    <svg viewBox="0 0 100 100" fill="none" stroke="rgba(15,26,112,0.12)" stroke-width="1">
      <circle cx="50" cy="50" r="40" stroke-dasharray="4 3"/>
      <circle cx="50" cy="50" r="25"/>
      <line x1="50" y1="5" x2="50" y2="95"/>
      <line x1="5" y1="50" x2="95" y2="50"/>
    </svg>
  </div>
  <div class="wrap">
    <div class="spec-card regmarks rv"><span class="rm"></span>
      <span class="spec-no">Spec no. 01 / What we do / Short answer</span>
      <p><strong>Spectrum Infinite helps businesses move from idea to market faster with design, website development, digital marketing, and practical AI systems.</strong> The work includes production-ready design assets, WordPress websites, landing pages, Meta and Google Ads, LinkedIn growth, SEO and AEO, email marketing, and AI tools that support lead intake, proposals, and follow-up. This helps businesses launch faster and respond to buyers sooner without hiring a large internal team.</p>
    </div>
  </div>
</section>

<!-- ============ S3 DIAGNOSTIC ============ -->
<section class="diag" id="diag">
  <div class="wrap">
    <div class="sec-tag"><b>/02</b> The diagnostic</div>
    <h2 class="rv">Where is it stuck?</h2>
    <p class="lede rv">You don't have a creativity problem. You have a bottleneck problem. Pick yours. We'll show you exactly what we'd fix.</p>

    <div class="d-row rv" style="--acc:var(--c1)">
      <button class="d-head" aria-expanded="false">
        <div class="diag-circle-num">
          <svg class="dial-ring" viewBox="0 0 36 36">
            <circle class="ring-bg" cx="18" cy="18" r="16" fill="none" stroke="rgba(15,26,112,0.08)" stroke-width="1.5"/>
            <circle class="ring-active" cx="18" cy="18" r="16" fill="none" stroke="var(--acc)" stroke-width="2"/>
          </svg>
          <span class="num">01</span>
        </div>
        <span class="t">The creative work is stuck</span>
        <span class="ind">+</span>
      </button>
      <div class="d-body">
        <div class="d-inner">
          <span></span>
          <div class="diag-split">
            <div class="diag-text">
              <p class="pain">"The order, launch, campaign, or sales push is waiting on creative work. Maybe it is a supplier-ready file. Maybe it is packaging, a sales sheet, ad creative, or a product mockup. Either way, the work cannot move until the creative is ready."</p>
              <p class="fix">We create and clean up the design assets businesses need to sell, print, promote, launch, and move faster. Production artwork is still part of our core. We clean, redraw, prep, and deliver files that suppliers can actually use, but it is one part of a bigger system that helps businesses get to market faster.</p>
              <div class="d-chips">
                <span>Production art</span>
                <span>Brand assets</span>
                <span>Ad creative</span>
                <span>Packaging</span>
                <span>Sales sheets</span>
                <span>Same-day prep</span>
              </div>
              <a class="btn btn-navy" href="/creative-design/">Fix my design bottleneck &rarr;</a>
            </div>
            <div class="diag-visual">
              <div class="rig">
                <div class="rig-frame" id="rig">
                  <!-- BEFORE: the client file (blurry raster on transparency checker) -->
                  <svg viewBox="0 0 560 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <defs>
                      <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7"/><feGaussianBlur stdDeviation="2.6"/></filter>
                    </defs>
                    <g filter="url(#rough)" opacity=".8">
                      <path d="M280 78 L318 168 L414 176 L342 240 L364 334 L280 286 L196 334 L218 240 L146 176 L242 168 Z" fill="#8a93c9"/>
                      <circle cx="280" cy="205" r="46" fill="#6f79b5"/>
                    </g>
                    <text x="280" y="382" text-anchor="middle" font-family="monospace" font-size="13" fill="#9aa3d8">client-logo-FINAL-v3 (2).jpg &middot; 72dpi &middot; 41kb</text>
                  </svg>
                  <!-- AFTER: production-ready vector with spec annotations -->
                  <div class="after-layer">
                    <svg viewBox="0 0 560 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <defs>
                        <linearGradient id="sg" x1="0" y1="0" x2="560" y2="0" gradientUnits="userSpaceOnUse">
                          <stop offset="0" stop-color="#f5a623"/><stop offset=".34" stop-color="#e6399b"/>
                          <stop offset=".67" stop-color="#7b5cff"/><stop offset="1" stop-color="#25c4e8"/>
                        </linearGradient>
                      </defs>
                      <!-- bleed frame -->
                      <rect x="26" y="26" width="508" height="330" fill="none" stroke="#e6399b" stroke-width="1.2" stroke-dasharray="6 5"/>
                      <text x="34" y="20" font-family="monospace" font-size="11" fill="#e6399b">BLEED 0.25"</text>
                      <!-- clean mark -->
                      <path d="M280 78 L318 168 L414 176 L342 240 L364 334 L280 286 L196 334 L218 240 L146 176 L242 168 Z" fill="#0f1a70"/>
                      <circle cx="280" cy="205" r="46" fill="none" stroke="url(#sg)" stroke-width="9"/>
                      <!-- anchor points -->
                      <g fill="#fff" stroke="#25c4e8" stroke-width="1.6">
                        <rect x="275" y="73" width="10" height="10"/><rect x="409" y="171" width="10" height="10"/>
                        <rect x="359" y="329" width="10" height="10"/><rect x="191" y="329" width="10" height="10"/>
                        <rect x="141" y="171" width="10" height="10"/>
                      </g>
                      <!-- dimension line -->
                      <line x1="146" y1="368" x2="414" y2="368" stroke="#0f1a70" stroke-width="1.2"/>
                      <line x1="146" y1="362" x2="146" y2="374" stroke="#0f1a70" stroke-width="1.2"/>
                      <line x1="414" y1="362" x2="414" y2="374" stroke="#0f1a70" stroke-width="1.2"/>
                      <text x="280" y="384" text-anchor="middle" font-family="monospace" font-size="12" fill="#0f1a70">3.75" IMPRINT &middot; VECTOR &middot; OUTLINED</text>
                      <!-- PMS chips -->
                      <g font-family="monospace" font-size="10.5" fill="#252728">
                        <rect x="452" y="60" width="20" height="20" fill="#0f1a70"/><text x="452" y="94">PMS 2748C</text>
                        <rect x="452" y="110" width="20" height="20" fill="#e6399b"/><text x="452" y="144">PMS 219C</text>
                      </g>
                    </svg>
                  </div>
                  <span class="tag before">Before: client file</span>
                  <span class="tag after">After: vector file</span>
                  <div class="divider" aria-hidden="true"></div>
                  <input type="range" id="rigRange" min="0" max="100" value="50" aria-label="Drag to compare the client file with the production-ready artwork">
                </div>
                <p class="rig-hint" style="margin-top: 8px; color: rgba(15,26,112,0.65);">Drag the slider to test vector transformation.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="d-row rv" style="--acc:var(--c4)">
      <button class="d-head" aria-expanded="false">
        <div class="diag-circle-num">
          <svg class="dial-ring" viewBox="0 0 36 36">
            <circle class="ring-bg" cx="18" cy="18" r="16" fill="none" stroke="rgba(15,26,112,0.08)" stroke-width="1.5"/>
            <circle class="ring-active" cx="18" cy="18" r="16" fill="none" stroke="var(--acc)" stroke-width="2"/>
          </svg>
          <span class="num">02</span>
        </div>
        <span class="t">The website isn't converting</span>
        <span class="ind">+</span>
      </button>
      <div class="d-body">
        <div class="d-inner">
          <span></span>
          <div>
            <p class="pain">"The site looks fine. Buyers still call to ask what we do, or worse, they don't."</p>
            <p class="fix">A website should answer the buyer's questions before your sales team has to. We build and rebuild business websites, WordPress and Shopify, with clear messaging, quote forms people finish, and structure that ranks in Google and gets cited by AI search. One client's quote submissions doubled in the first month.</p>
            <div class="d-chips"><span>WordPress</span><span>Shopify</span><span>Landing pages</span><span>48-hour pages</span><span>SEO + AEO structure</span></div>
            <a class="btn btn-navy" href="/website-development-services/">Fix my website bottleneck &rarr;</a>
          </div>
        </div>
      </div>
    </div>

    <div class="d-row rv" style="--acc:var(--c2)">
      <button class="d-head" aria-expanded="false">
        <div class="diag-circle-num">
          <svg class="dial-ring" viewBox="0 0 36 36">
            <circle class="ring-bg" cx="18" cy="18" r="16" fill="none" stroke="rgba(15,26,112,0.08)" stroke-width="1.5"/>
            <circle class="ring-active" cx="18" cy="18" r="16" fill="none" stroke="var(--acc)" stroke-width="2"/>
          </svg>
          <span class="num">03</span>
        </div>
        <span class="t">The ads leak money</span>
        <span class="ind">+</span>
      </button>
      <div class="d-body">
        <div class="d-inner">
          <span></span>
          <div>
            <p class="pain">"We get clicks. Then nothing. The budget disappears and nobody can say where."</p>
            <p class="fix">Ads fail in the gaps: good ads on a weak page, clicks with no follow-up. We run Meta and Google Ads with the creative, the landing page and the email follow-up built as one system, tested weekly, reported in plain language. A supplement client went from barely profitable to 2.8x ROAS in 60 days.</p>
            <div class="d-chips"><span>Meta Ads</span><span>Google Ads</span><span>Ad creative testing</span><span>Email follow-up</span><span>LinkedIn</span></div>
            <a class="btn btn-navy" href="/google-ads-management/">Fix my marketing bottleneck &rarr;</a>
          </div>
        </div>
      </div>
    </div>

    <div class="d-row rv" style="--acc:var(--c3)">
      <button class="d-head" aria-expanded="false">
        <div class="diag-circle-num">
          <svg class="dial-ring" viewBox="0 0 36 36">
            <circle class="ring-bg" cx="18" cy="18" r="16" fill="none" stroke="rgba(15,26,112,0.08)" stroke-width="1.5"/>
            <circle class="ring-active" cx="18" cy="18" r="16" fill="none" stroke="var(--acc)" stroke-width="2"/>
          </svg>
          <span class="num">04</span>
        </div>
        <span class="t">Sales is drowning in repeat work</span>
        <span class="ind">+</span>
      </button>
      <div class="d-body">
        <div class="d-inner">
          <span></span>
          <div>
            <p class="pain">"Every quote means chasing details, retyping answers, rebuilding the same proposal."</p>
            <p class="fix">We build practical AI systems that eat the busywork: intake forms that ask what a rep would ask, leads scored and routed in minutes, proposals drafted from the intake, follow-up that never forgets. Human judgment stays in the loop. No AI theater.</p>
            <div class="d-chips"><span>AI quote intake</span><span>Lead qualification</span><span>Form-to-proposal</span><span>Content systems</span></div>
            <a class="btn btn-navy" href="/contact-us/">Fix my sales bottleneck &rarr;</a>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ============ S4 PROOF WALL ============ -->
<section class="wall" id="wall">
  <div class="wrap">
    <div class="sec-tag"><b>/03</b> The job log</div>
    <h2 class="rv">Work that shipped. Deadlines that held.</h2>
    <p class="lede rv">A slice of the job log. Real work types, real outcomes, no stock-photo theater. Swipe through.</p>
  </div>
  <div class="wrap">
    <div class="rail" id="rail">
      <div class="job stamp-watch"><span class="no">Job / Landing Page</span><h3>48h offer page launch</h3><span class="ind-tag">Supplement Brand</span><p>Designed, coded, and launched an offer-specific page in 2 days. Traffic ready.</p><span class="stamp">48h ship</span></div>
      <div class="job stamp-watch"><span class="no">Job / Website</span><h3>Quote-focused rebuild</h3><span class="ind-tag">Custom Apparel Company</span><p>Process-first website rebuild. Quote form submissions doubled in the first month.</p><span class="stamp">2x forms</span></div>
      <div class="job stamp-watch"><span class="no">Job / Marketing</span><h3>Meta Ads creative testing</h3><span class="ind-tag">E-Commerce Brand</span><p>Angles rewritten, creatives tested weekly, winners scaled carefully.</p><span class="stamp">2.8x ROAS</span></div>
      <div class="job stamp-watch"><span class="no">Job / AI System</span><h3>Quote intake workflow</h3><span class="ind-tag">Service Business</span><p>Leads scored and routed in minutes instead of a shared inbox.</p><span class="stamp">Live</span></div>
      <div class="job stamp-watch"><span class="no">Job / Design</span><h3>Same-day prep &amp; cleanup</h3><span class="ind-tag">Promotional Products Distributor</span><p>Turned screenshots and napkin sketches into supplier-ready vectors, same day.</p><span class="stamp">Same day</span></div>
      <div class="job stamp-watch"><span class="no">Job / Design</span><h3>Catalog &amp; package layouts</h3><span class="ind-tag">Apparel &amp; Print Brand</span><p>Press-ready catalog and packaging layouts with exact bleed setup.</p><span class="stamp">Approved</span></div>
    </div>
    <p class="rail-hint">Drag or scroll sideways &rarr; &middot; Full portfolio available on request while the gallery page is built</p>
  </div>

  <!-- numbers band overlapping into next section -->
  <div class="wrap">
    <div class="num-band rv" id="numbers">
      <div class="n"><b><span data-count="16">0</span>+</b><span>Years of production experience</span></div>
      <div class="n"><b><span data-count="1000">0</span>+</b><span>Businesses served</span></div>
      <div class="n"><b><em>48</em>h</b><span>Landing page turnaround</span></div>
      <div class="n"><b><span data-count="4">0</span></b><span>Regions: US / EU / IN / UAE</span></div>
    </div>
  </div>
</section>

<!-- ============ S5 SYSTEM ============ -->
<section class="system" style="position: relative; overflow: hidden;">
  <div class="reg-mark" style="top: 20px; right: -20px; width: 140px; height: 140px; opacity: 0.05;">
    <svg viewBox="0 0 100 100" fill="none" stroke="rgba(15,26,112,0.15)" stroke-width="0.8">
      <circle cx="50" cy="50" r="40" stroke-dasharray="2 3"/>
      <circle cx="50" cy="50" r="30"/>
      <circle cx="50" cy="50" r="12"/>
      <line x1="50" y1="2" x2="50" y2="98"/>
      <line x1="2" y1="50" x2="98" y2="50"/>
    </svg>
  </div>
  <div class="wrap grid">
    <div>
      <div class="sec-tag"><b>/04</b> Why it works</div>
      <h2 class="rv">Not a service menu. One connected system.</h2>
      <div class="sys-points rv">
        <div class="pt"><i>A.</i><div><b>We've sat on your side of the deadline</b><p>16 years of production work means we know what a rejected file costs, what a slow proof does to an order, and why "we'll get back to you" loses deals.</p></div></div>
        <div class="pt"><i>B.</i><div><b>Human judgment, AI speed</b><p>Experienced designers and developers, supported by AI-assisted workflows. You get the speed without the sloppiness.</p></div></div>
        <div class="pt"><i>C.</i><div><b>One partner across the whole path</b><p>The artwork, the page it sells on, the ads that drive traffic, and the system that follows up. Fewer handoffs, fewer things lost between vendors.</p></div></div>
      </div>
    </div>
    <div>
      <div class="stackv2 rv">
        <div class="layer">Strategy <span>Layer 01</span></div>
        <div class="layer">Copy and design <span>Layer 02</span></div>
        <div class="layer">Website and landing pages <span>Layer 03</span></div>
        <div class="layer">Traffic and campaigns <span>Layer 04</span></div>
        <div class="layer">Follow-up and email <span>Layer 05</span></div>
        <div class="layer">AI systems and automation <span>Layer 06</span></div>
        <p class="cap">Every layer connects to the next. That's why the work compounds instead of scattering across vendors.</p>
      </div>
    </div>
  </div>
</section>

<!-- ============ S6 APPROVALS + INDUSTRIES ============ -->
<section class="approvals" id="approvals">
  <div class="wrap">
    <div class="sec-tag"><b>/05</b> Signed off</div>
    <h2 class="rv" style="color:var(--navy);font-size:clamp(30px,4vw,50px)">Approvals from people with deadlines.</h2>
    <div class="a-grid rv">
      <div class="a-card stamp-watch"><span class="stamp">Approved</span><p class="q">"Our old site was a glorified business card. Spectrum turned it into a sales tool. Clients can actually find what they need without calling us."</p><span class="who">Promotional products distributor, US</span></div>
      <div class="a-card stamp-watch"><span class="stamp">Repeat client</span><p class="q">"They built us a site that shows how our process works. Quote form submissions doubled in the first month."</p><span class="who">Custom apparel company</span></div>
      <div class="a-card stamp-watch"><span class="stamp">Scaled</span><p class="q">"They rewrote our angles, tested creatives weekly, and scaled the winners. In 60 days we went from barely profitable to 2.8x ROAS."</p><span class="who">Supplement brand, Meta Ads client</span></div>
    </div>
    <div class="ind-ribbon rv">
      <span class="lbl">Built for:</span>
      <span class="chip">Promo distributors</span>
      <span class="chip">Print shops</span>
      <span class="chip">Apparel decorators</span>
      <span class="chip">Healthcare</span>
      <span class="chip">Supplement brands</span>
      <span class="chip">E-commerce</span>
      <span class="chip">Agencies (white-label)</span>
      <span class="chip">Startups</span>
    </div>
  </div>
</section>

<!-- ============ S7 PROCESS + FAQ ============ -->
<section class="line">
  <div class="wrap">
    <div class="sec-tag"><b>/06</b> The line</div>
    <h2 class="rv">Three stations. No pitch deck.</h2>
    <div class="track" id="track">
      <span class="dot" aria-hidden="true"></span>
      <div class="station" data-n="01"><b>Book a call</b><p>15 minutes. Tell us what's slowing you down. No pitch, no pressure, just answers.</p></div>
      <div class="station" data-n="02"><b>Get a plan</b><p>What we'll do, how long it takes, what it costs. In writing, before any work starts.</p></div>
      <div class="station" data-n="03"><b>Watch things move</b><p>We work, you get updates without chasing, and problems start disappearing.</p></div>
    </div>
  </div>
</section>

<section class="faq" id="faq">
  <div class="wrap">
    <div class="sec-tag"><b>/07</b> Questions</div>
    <h2 class="rv" style="color:var(--navy);font-size:clamp(30px,4vw,50px)">Answers before you ask.</h2>
    <div class="faq-list rv">
      <details class="fq"><summary><span class="qn">Q.01</span>What does Spectrum Infinite do?</summary><div class="a">We provide design, website development, digital marketing and AI systems for businesses that need dependable execution without building large internal teams. Core specialties include production artwork, business websites, paid ads and AI-assisted sales tools.</div></details>
      <details class="fq"><summary><span class="qn">Q.02</span>Who do you work with?</summary><div class="a">Mostly promotional product distributors, print shops, custom apparel businesses, healthcare practices, supplement brands, startups and agencies, in the US, Europe, India and the UAE.</div></details>
      <details class="fq"><summary><span class="qn">Q.03</span>Do you replace our internal team or work with them?</summary><div class="a">Both. Some clients use us as their full creative and marketing arm. Others plug us in for overflow, specific skills, or white-label production behind their own brand.</div></details>
      <details class="fq"><summary><span class="qn">Q.04</span>How fast can you turn work around?</summary><div class="a">Production artwork is often same-day. Landing pages can ship in 48 hours. Websites and campaigns get a clear timeline in the proposal before we start.</div></details>
      <details class="fq"><summary><span class="qn">Q.05</span>Do you build websites on WordPress?</summary><div class="a">Yes. We build and support WordPress websites, landing pages, and service pages. We can also work with Shopify when the project needs e-commerce support.</div></details>
      <details class="fq"><summary><span class="qn">Q.06</span>What kind of AI systems do you build?</summary><div class="a">We build practical AI-assisted systems for lead intake, proposal support, content workflows, FAQ responses, follow-up, and internal sales support. The goal is to reduce repeat work, not add another tool nobody uses.</div></details>
      <details class="fq"><summary><span class="qn">Q.07</span>What does it cost?</summary><div class="a">It depends on scope, and we'll tell you before we start, not after. Every project begins with a written plan that includes timeline and cost. No hidden fees.</div></details>
    </div>
  </div>
</section>

<!-- ============ S8 INTAKE ============ -->
<section class="intake" id="intake">
  <div class="wrap intake-grid">
    <div>
      <div class="sec-tag" style="color:var(--ice)"><b>/08</b> Start a job</div>
      <h2 class="rv">Ready to stop waiting on your own vendors?</h2>
      <p class="sub rv">Open a ticket or book a 15-minute call. We'll map what's actually broken and the fastest way to fix it. No pitch deck, no pressure.</p>
      <p class="phone rv">Prefer a human right away? <a href="tel:+17329174133">+1-732-917-4133</a><br>team@spectruminfinite.com &middot; Replies within 24 hours, usually much faster.</p>
    </div>
    <form class="iticket rv" action="/contact-us/" method="get">
      <div class="it-head"><b>New job ticket</b><span>No commitment</span></div>
      <label for="f1">What's stuck?</label>
      <select id="f1" name="topic">
        <option>Artwork or design files</option>
        <option>Website or landing page</option>
        <option>Ads and marketing</option>
        <option>Sales busywork / AI systems</option>
        <option>Not sure yet</option>
      </select>
      <label for="f2">Your email</label>
      <input id="f2" name="email" type="email" placeholder="you@company.com" required>
      <label for="f3">When do you need it?</label>
      <select id="f3" name="deadline">
        <option>This week</option>
        <option>This month</option>
        <option>Just planning</option>
      </select>
      <button class="btn btn-red" type="submit">Open the ticket &rarr;</button>
      <p class="note">A real person reads this within the hour, most days.</p>
    </form>
  </div>
</section>

</main>

<!-- Structured data: Organization + WebSite + FAQPage -->
<script type="application/ld+json">
{
  "@context":"https://schema.org",
  "@graph":[
    {"@type":"Organization","@id":"https://spectruminfinite.com/#org","name":"Spectrum Infinite","url":"https://spectruminfinite.com/","logo":"https://spectruminfinite.com/wp-content/uploads/2025/12/spectrum_logo.png","description":"Spectrum Infinite is a design, website development, marketing and AI systems partner helping businesses move from idea to market faster.","email":"team@spectruminfinite.com","telephone":"+1-732-917-4133","areaServed":["United States","Europe","India","United Arab Emirates"]},
    {"@type":"WebSite","@id":"https://spectruminfinite.com/#website","url":"https://spectruminfinite.com/","name":"Spectrum Infinite","publisher":{"@id":"https://spectruminfinite.com/#org"}},
    {"@type":"FAQPage","mainEntity":[
      {"@type":"Question","name":"What does Spectrum Infinite do?","acceptedAnswer":{"@type":"Answer","text":"Spectrum Infinite provides design, website development, digital marketing and AI systems for businesses that need dependable execution without building large internal teams. Core specialties include production artwork, business websites, paid ads and AI-assisted sales tools."}},
      {"@type":"Question","name":"Who does Spectrum Infinite work with?","acceptedAnswer":{"@type":"Answer","text":"Mostly promotional product distributors, print shops, custom apparel businesses, healthcare practices, supplement brands, startups and agencies, in the US, Europe, India and the UAE."}},
      {"@type":"Question","name":"Do you replace our internal team or work with them?","acceptedAnswer":{"@type":"Answer","text":"Both. Some clients use Spectrum Infinite as their full creative and marketing arm. Others plug the team in for overflow, specific skills, or white-label production behind their own brand."}},
      {"@type":"Question","name":"How fast can you turn work around?","acceptedAnswer":{"@type":"Answer","text":"Production artwork is often same-day. Landing pages can ship in 48 hours. Websites and campaigns get a clear timeline in the proposal before work starts."}},
      {"@type":"Question","name":"Do you build websites on WordPress?","acceptedAnswer":{"@type":"Answer","text":"Yes. Spectrum Infinite builds and supports WordPress websites, landing pages, and service pages, and can also work with Shopify when a project needs e-commerce support."}},
      {"@type":"Question","name":"What kind of AI systems do you build?","acceptedAnswer":{"@type":"Answer","text":"Practical AI-assisted systems for lead intake, proposal support, content workflows, FAQ responses, follow-up, and internal sales support. The goal is to reduce repeat work, not add another tool nobody uses."}},
      {"@type":"Question","name":"What does it cost?","acceptedAnswer":{"@type":"Answer","text":"It depends on scope, and Spectrum Infinite provides the price before work starts. Every project begins with a written plan that includes timeline and cost. No hidden fees."}}
    ]}
  ]
}
</script>

<?php get_footer(); ?>
