import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const regularFont = await readFile(new URL("../fonts/sweet-sans-pro-regular-v1.otf", import.meta.url));

test("the initial document avoids embedded images and oversized fonts", () => {
  assert.doesNotMatch(html, /data:image\//);
  assert.match(html, /img\{color:transparent;font-size:0;line-height:0\}/);
  assert.match(html, /src="\/assets\/stapleford-watches-logo@2x\.png\?v=1"/);
  assert.match(html, /\.site-header \.logo::before\{[^}]*background:var\(--sw-navy,#000\)/);
  assert.match(html, /\.site-header \.logo-mark\{[^}]*opacity:0/);
  assert.match(html, /href="\/fonts\/sweet-sans-pro-regular-v1\.otf"/);
  assert.ok(regularFont.byteLength < 75_000);
});

test("the catalogue opens with a responsive full-bleed image landing section", () => {
  assert.match(html, /intro\.className = 'landing-hero'/);
  assert.match(html, /srcset="\/assets\/lemania-hero-mobile\.jpg"/);
  assert.match(html, /src="\/assets\/lemania-hero-desktop\.jpg"/);
  assert.match(html, /class="landing-hero-browse" href="#gallery">Browse <svg/);
  assert.match(html, /\.landing-hero-browse svg\{[^}]*width:13px[^}]*stroke:currentColor/);
  assert.match(html, /\.landing-hero\{--hero-tail:clamp\(84px,10vh,120px\);[^}]*min-height:calc\(100svh \+ var\(--hero-tail\)\)/);
  assert.match(html, /\.landing-hero-content\{[^}]*right:auto;bottom:calc\(var\(--hero-tail\) \+ 32px\);left:var\(--site-edge-rail\)/);
  assert.match(html, /@media \(max-width:767px\)[\s\S]*?\.landing-hero\{--hero-tail:72px\}[\s\S]*?\.landing-hero-content\{bottom:calc\(var\(--hero-tail\) \+ 24px\);left:var\(--site-edge-rail\)\}/);
  assert.doesNotMatch(html, /\.landing-hero-browse,[^{]+\{[^}]*border:/);
  assert.doesNotMatch(html, /Curated time\.|landingLondonTime|Europe\/London/);
  assert.match(html, />\.site-header\{position:absolute!important;top:0;right:0;left:0;background:transparent!important\}/);
  assert.match(html, /\.landing-hero\{[^}]*min-height:calc\(100svh \+ var\(--hero-tail\)\)/);
  assert.match(html, /--sw-navy:#000/);
  assert.doesNotMatch(html, /Curator of modern and vintage timepieces/);
});

test("the footer and menu use the light monochrome treatment", () => {
  assert.match(html, /html body \.site-footer\{background:var\(--curated-shell,#f2f2f0\)!important;color:#000!important/);
  assert.match(html, /\.site-menu-popover\{background:#fff!important/);
  assert.match(html, /\.sw-menu-toggle\.is-open \.sw-menu-toggle-bar\{background:#000!important\}/);
});

test("contact actions share the same bordered treatment", () => {
  assert.match(html, /\.info-hero \.curated-hero-action\{border:1px solid var\(--curated-line\)!important;border-radius:999px!important\}/);
  assert.match(html, /actions:\[\{ label:'Email us'.*\{ label:'Chat to us'/);
});

test("only the LCP candidate gets high network priority", () => {
  assert.match(html, /const eager = index < listingColumns\(\);/);
  assert.match(html, /const priority = index === 0;/);
  assert.match(html, /loading="\$\{eager \? 'eager' : 'lazy'\}"/);
  assert.match(html, /fetchpriority="\$\{priority \? 'high' : 'auto'\}"/);
});

test("an unchanged fresh catalogue does not replace already-painted cards", () => {
  assert.match(
    html,
    /if\(lastCatalogRaw && sameWatchData\(lastCatalogRaw, fresh\)\)\{ saveCache\(fresh\); return; \}/,
  );
});

test("the catalogue uses a current server snapshot and keeps local data as an error fallback", () => {
  assert.match(html, /stapleford_watches_cache_v16_complete_catalogue/);
  assert.match(html, /fetch\('\/api\/watches\?schema=5', \{/);
  assert.match(html, /cache:'default'/);
  assert.match(html, /credentials:'omit'/);
  assert.match(html, /const CACHE_MAX_AGE = 1000 \* 60 \* 60 \* 24;/);
  assert.match(html, /if\(cached\)\{ renderLoaded\(cached, \{ fromCache:true \}\)/);
  assert.match(html, /setInterval\(refreshVisibleCatalog, 30000\)/);
});

test("catalogue data is preloaded and checkout code is loaded only on demand", () => {
  assert.match(html, /'\/api\/watches\?schema=5'/);
  assert.match(html, /l\.href=href/);
  assert.doesNotMatch(html, /<script async src="https:\/\/js\.stripe\.com\/v3\/">/);
  assert.match(html, /script\.src = 'https:\/\/js\.stripe\.com\/v3\/';/);
});
