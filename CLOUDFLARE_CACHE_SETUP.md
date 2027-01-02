# Stapleford catalogue cache setup

Complete this setup before merging the cache change into production. The binding below makes one saved catalogue work across Cloudflare's whole network; that is the important step for keeping Airtable comfortably below the free allowance while updates remain dependable.

## One-time Cloudflare setup

1. In Cloudflare, create a Workers KV namespace named `stapleford-catalog-cache`.
2. Open the Stapleford Watches Pages project, then go to **Settings → Bindings → KV namespace bindings**.
3. Add the namespace to both Production and Preview with the variable name `CATALOG_CACHE`.
4. Redeploy the latest commit so the binding is available to the Pages Functions.

Without the KV binding, the website still uses Cloudflare's local edge cache, but different locations cannot share it. With KV, visitors in different locations reuse the same catalogue snapshot and do not each cause Airtable traffic.

## Keep catalogue changes instant

The production function creates and renews two authenticated Airtable API webhooks automatically: one for Watches and one for Journal. Airtable signs every notification, and the function rejects notifications whose signature does not match. The receiver retrieves all pending Airtable webhook payload pages, advances the saved cursor, and only acknowledges the notification after the affected catalogue has been rebuilt successfully. Watch edit notifications are never discarded by a time-based debounce; overlapping refreshes in the same worker run sequentially so a completed title gets a subsequent read. Failed rebuilds return a retryable response. No paid Airtable automation is required.

The Airtable personal access token used by Cloudflare must include the `webhook:manage` scope as well as its existing record access. Webhook status is available at `https://staplefordwatches.co.uk/api/airtable-webhook`; this endpoint exposes health only and never returns secrets or webhook IDs.

Watches and Journal use a six-hour stale-while-revalidate safety window in addition to webhook delivery. Once a shared snapshot is six hours old, the next catalogue request returns the last good snapshot immediately and refreshes Airtable in the background. Visitors never wait for that refresh. Watch responses use `no-store` and consult the shared KV snapshot on each request so browser and local edge copies cannot hide a completed webhook update. Open catalogue and product views check that snapshot every 30 seconds while visible and when the tab regains focus; these checks reuse the shared catalogue rather than reading Airtable each time. The local browser snapshot is used only if the catalogue request fails. If Airtable is temporarily unavailable, the last good snapshot remains available. Airtable webhooks expire after seven days unless renewed, so catalogue cache maintenance also checks their expiry and renews them at least two days early.

Stripe payment events already update the shared watch status and remove the old edge copy, so a sold watch is not left behind waiting for the normal refresh.

## Quick verification

After deployment, request `/api/watches` twice and inspect the response header `X-Stapleford-Cache`:

- `MISS` means Airtable was read and a new snapshot was saved.
- `EDGE` means Cloudflare served its nearby copy.
- `SHARED` means this Cloudflare location reused the global KV snapshot.
- `STALE` means Airtable had a problem and the last good catalogue was served so the website stayed online.

The KV snapshot is global, so visitors share the same refresh rather than each causing an Airtable request. The six-hour fallback allows at most one normal catalogue refresh per six hours of active traffic in each refresh path; webhook deliveries can refresh sooner. With both catalogues continuously active, the fallback accounts for about 240 Airtable reads in a 30-day month, leaving most of the free allowance available for webhook refreshes, checkouts, and form submissions.
