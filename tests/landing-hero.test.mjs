import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("the home route uses dedicated desktop and mobile hero compositions", () => {
  assert.match(html, /class="landing-page" id="landingPage"/);
  assert.match(html, /hero-mobile-640\.avif 640w, \/assets\/landing\/hero-mobile-960\.avif 960w, \/assets\/landing\/hero-mobile-1152\.avif 1152w/);
  assert.match(html, /hero-desktop-1024\.avif 1024w, \/assets\/landing\/hero-desktop-1600\.avif 1600w, \/assets\/landing\/hero-desktop-2048\.avif 2048w/);
  assert.match(html, /type="image\/webp"/);
  assert.match(html, /type="image\/jpeg"/);
  assert.match(html, /class="landing-image"[^>]*fetchpriority="high"[^>]*loading="eager"/);
  assert.match(html, /\.landing-page\{[^}]*height:100svh[^}]*min-height:100svh/);
  assert.match(html, /body\.home-active \.site-header\{[^}]*position:absolute[^}]*background:transparent/);
  assert.match(html, /\.landing-shop\{[^}]*background:rgba\(0,0,0,\.68\)/);
  assert.match(html, /\.landing-watch-link\{[^}]*color:rgba\(0,0,0,\.42\)/);
  assert.match(html, /watchLink\.textContent = 'HEUER AUTAVIA 7763C • AVAILABLE SOON'/);
  assert.match(html, /watchLink\.target = '_blank'/);
  assert.match(html, /hero-mobile-1152\.jpg'[\s\S]*hero-desktop-2048\.jpg'/);
  assert.match(html, /button\.textContent = 'SHOP'/);
  assert.match(html, /gallery\.scrollIntoView\(\{ behavior:reduceMotion \? 'auto' : 'smooth', block:'start' \}\)/);
});

test("the homepage preloads and displays the product catalogue beneath the hero", () => {
  assert.ok(html.includes("const href=/^\\/(?:$|buy\\/?$|search\\/?$|watches\\/)/i.test(p)?'/api/watches?schema=5'"));
  assert.match(html, /const showsCatalogue = isHome \|\| isBuy;/);
  assert.match(html, /const catalogueRoute = \['home','buy','search'\]\.includes\(key\)/);
  assert.match(html, /body\.home-active #buyPage\{display:block!important;order:2/);
  assert.match(html, /href="https:\/\/res\.cloudinary\.com" rel="preconnect"/);
});

test("home and catalogue remain distinct routes", () => {
  assert.match(html, /function goHome\(\)\{[\s\S]*?showRoute\('home'\);[\s\S]*?setRoute\('home'\)/);
  assert.match(html, /function goCatalogue\(\)\{[\s\S]*?showRoute\('buy'\);[\s\S]*?setRoute\('buy'\)/);
  assert.match(html, /const isHome = key === 'home';/);
  assert.match(html, /const isBuy = !isHome && !isInfo && !isSell && !isJournal;/);
});

test("responsive hero assets stay within the performance budget", async () => {
  const budgets = {
    "hero-desktop-1024.avif": 30_000,
    "hero-desktop-1600.avif": 50_000,
    "hero-desktop-2048.avif": 65_000,
    "hero-mobile-640.avif": 22_000,
    "hero-mobile-960.avif": 35_000,
    "hero-mobile-1152.avif": 45_000,
    "hero-desktop-2048.webp": 90_000,
    "hero-mobile-1152.webp": 60_000,
    "hero-desktop-2048.jpg": 210_000,
    "hero-mobile-1152.jpg": 150_000,
  };
  for (const [name, maxBytes] of Object.entries(budgets)) {
    const file = await stat(new URL(`../assets/landing/${name}`, import.meta.url));
    assert.ok(file.size <= maxBytes, `${name} is ${file.size} bytes; budget is ${maxBytes}`);
  }
});
