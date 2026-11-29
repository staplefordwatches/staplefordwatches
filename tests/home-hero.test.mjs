import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const html = await readFile(new URL("index.html", root), "utf8");

test("the homepage uses responsive Lemania artwork and the requested campaign copy", async () => {
  assert.match(html, /<source media="\(max-width: 767px\)" srcset="\/assets\/home-hero-lemania-mobile\.jpg">/);
  assert.match(html, /<img src="\/assets\/home-hero-lemania-desktop\.jpg"/);
  assert.match(html, /id="homeHeroTitle">Watches that tell a story<\/h1>/);
  assert.match(html, /class="home-hero__cta" href="\/buy\/">Shop now<\/a>/);
  assert.match(html, /Lemania HS9 · c\. 1950s/);
  assert.doesNotMatch(html, /Listing ID SW075/);
  assert.match(html, /document\.body\.classList\.toggle\('home-active', key === 'home'\)/);

  await Promise.all([
    access(new URL("assets/home-hero-lemania-desktop.jpg", root)),
    access(new URL("assets/home-hero-lemania-mobile.jpg", root)),
  ]);
});

test("the hero is isolated to the home route and keeps reduced-motion support", () => {
  assert.match(html, /#homeHero\{display:none\}/);
  assert.match(html, /body\.home-active #homeHero\{display:block\}/);
  assert.match(html, /\.home-hero__media\{z-index:0\}/);
  assert.doesNotMatch(html, /\.home-hero__media\{z-index:-1\}/);
  assert.match(html, /@media \(prefers-reduced-motion:reduce\)\{\.home-hero__cta\{transition:none\}\}/);
});
