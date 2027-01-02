import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

class MemoryCache {
  constructor() {
    this.values = new Map();
  }

  async match(request) {
    const value = this.values.get(request.url);
    return value ? value.clone() : undefined;
  }

  async put(request, response) {
    this.values.set(request.url, response.clone());
  }

  async delete(request) {
    return this.values.delete(request.url);
  }
}

test("watches endpoint returns one compact catalogue and caches the Airtable read", async () => {
  globalThis.caches = { default: new MemoryCache() };
  const originalFetch = globalThis.fetch;
  const originalNow = Date.now;
  let now = originalNow();
  Date.now = () => now;
  globalThis.__airtableWebhookChecks = 0;
  let airtableReads = 0;
  globalThis.fetch = async (request) => {
    const url = new URL(request.url || request);
    assert.equal(url.hostname, "api.airtable.com");
    airtableReads += 1;
    return Response.json({
      records: [{
        id: "rec123",
        fields: {
          SKU: "SW001",
          Brand: "Rolex",
          Title: "Submariner",
          Price: 10000 + airtableReads,
          Status: "Available",
          "Date Added": "2026-09-09",
          "Image Count": 3,
          "Main Image URL": "https://images.example.com/sw001/main.jpg",
          Reference: "126610LN",
          GTIN: "05012345678903",
          "Google Product Type": "Luxury Watches > Rolex > Submariner",
          "Google Category": "201",
          "Google Color": "Black",
          "Google Age Group": "Adult",
          "Google Gender": "Unisex",
          "Google Shopping Ready": "Yes",
          Year: "2024",
        },
      }],
    });
  };

  try {
    const cacheSource = await readFile(new URL("../functions/_utils/data-cache.js", import.meta.url), "utf8");
    const cacheUrl = `data:text/javascript;base64,${Buffer.from(cacheSource).toString("base64")}`;
    const webhookSource = [
      "export const AIRTABLE_CATALOGS = [{}];",
      "export function ensureAirtableWebhook(){",
      "  globalThis.__airtableWebhookChecks += 1;",
      "  return Promise.resolve(null);",
      "}",
    ].join("\n");
    const webhookUrl = `data:text/javascript;base64,${Buffer.from(webhookSource).toString("base64")}`;
    const imagesSource = await readFile(new URL("../functions/_utils/watch-images.js", import.meta.url), "utf8");
    const imagesUrl = `data:text/javascript;base64,${Buffer.from(imagesSource).toString("base64")}`;
    const watchesSource = (await readFile(new URL("../functions/api/watches.js", import.meta.url), "utf8"))
      .replace('"../_utils/data-cache.js"', `"${cacheUrl}"`)
      .replace('"../_utils/airtable-webhooks.js"', `"${webhookUrl}"`)
      .replace('"../_utils/watch-images.js"', `"${imagesUrl}"`);
    const { onRequest } = await import(`data:text/javascript;base64,${Buffer.from(watchesSource).toString("base64")}`);
    const makeContext = () => {
      const pending = [];
      return {
        env: { AIRTABLE_TOKEN: "test", AIRTABLE_BASE_ID: "app123" },
        request: new Request("https://example.com/api/watches"),
        waitUntil(promise) { pending.push(promise); },
        pending,
      };
    };

    const first = await onRequest(makeContext());
    const payload = await first.json();
    const second = await onRequest(makeContext());
    now += (60 * 60 * 6 + 1) * 1000;
    const staleContext = makeContext();
    const stale = await onRequest(staleContext);
    const stalePayload = await stale.json();
    await Promise.all(staleContext.pending);
    const refreshed = await onRequest(makeContext());
    const refreshedPayload = await refreshed.json();

    assert.equal(first.status, 200);
    assert.equal(first.headers.get("Cache-Control"), "no-store");
    assert.equal(second.headers.get("X-Stapleford-Cache"), "EDGE");
    assert.equal(airtableReads, 2);
    assert.equal(globalThis.__airtableWebhookChecks, 4);
    assert.equal(stale.headers.get("X-Stapleford-Cache"), "STALE");
    assert.equal(stalePayload.watches[0].price, 10001);
    assert.equal(refreshed.headers.get("X-Stapleford-Cache"), "EDGE");
    assert.equal(refreshedPayload.watches[0].price, 10002);
    assert.equal(payload.count, 1);
    assert.equal(payload.watches[0].listingId, "SW001");
    assert.equal(payload.watches[0].images.length, 4);
    assert.equal(payload.watches[0].image, "https://images.example.com/sw001/main.jpg");
    assert.equal(payload.watches[0].specs.reference, "126610LN");
    assert.equal(payload.watches[0].mpn, "126610LN");
    assert.equal(payload.watches[0].gtin, "05012345678903");
    assert.equal(payload.watches[0].productType, "Luxury Watches > Rolex > Submariner");
    assert.equal(payload.watches[0].googleCategory, "201");
    assert.equal(payload.watches[0].color, "Black");
    assert.equal(payload.watches[0].ageGroup, "Adult");
    assert.equal(payload.watches[0].gender, "Unisex");
    assert.equal(payload.watches[0].shoppingReady, "Yes");
    assert.equal(payload.watches[0].dateAdded, "2026-09-09");
    assert.equal("items" in payload, false);
    assert.equal("data" in payload, false);
    assert.equal("gallery" in payload.watches[0], false);
    assert.equal("mainImageUrl" in payload.watches[0], false);
  } finally {
    globalThis.fetch = originalFetch;
    Date.now = originalNow;
    delete globalThis.__airtableWebhookChecks;
  }
});

test("watches use a six-hour stale-while-revalidate fallback", async () => {
  const source = await readFile(new URL("../functions/api/watches.js", import.meta.url), "utf8");
  assert.match(source, /freshSeconds: 60 \* 60 \* 6,/);
  assert.match(source, /blockingRefreshWhenStale: false,/);
  assert.match(source, /browserSeconds: 0,/);
});
