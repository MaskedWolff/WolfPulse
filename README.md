# WolfPulse

A public status page for small websites and APIs, powered by Cloudflare Workers and KV. No runtime dependencies. Open demo.html for an offline example with simulated data.

## Deploy

1. Install Node.js 24 and npm. From the extracted project directory run npm test.
2. Edit services in worker.js. Replace the placeholder with a direct HTTPS URL you control. Use distinct URLs and public display names. Start with up to five services. Never include tokens or private URLs. The target URLs appear in source and KV.
3. Run the following commands with your Cloudflare account.

       npx wrangler@4 login
       npx wrangler@4 kv namespace create HISTORY

4. Copy the returned namespace ID into wrangler.toml in place of REPLACE_WITH_KV_ID. Keep a single HISTORY binding.
5. Run npx wrangler@4 deploy and open the printed Worker URL. Wait for the first scheduled check. If Pending persists, check the cron trigger, KV binding and Worker logs. Check account quotas before deployment.

## Reading the dashboard

Each scheduled run sends one GET per service. Only 2xx responses count as up. Redirects are not followed. Latency measures time to headers. Network errors and the eight-second timeout report code 0. No response body is stored. A successful HTTP response does not guarantee correct page content.

Uptime is the fraction of successful samples in the last 24 hours, capped at 288 checks. Missed runs are excluded. Bars show the latest 60 samples, grey for unused slots. After 15 minutes without a new sample the status becomes stale. KV propagation may delay updates. This is a single scheduled observer with no notifications or multi-region guarantees.

GET /api/status returns a public JSON array with name, state, uptime and history. Each sample includes time (Unix milliseconds), ms, code and ok. Visitors cannot trigger checks or select URLs.

## Contributing

Run npm test and npm run preview to regenerate demo.html. Include regression tests with fixes. Use mock endpoints in tests. The GitHub Actions workflow runs tests on pushes and pull requests.

## Changelog

0.1.0 — Initial dashboard, scheduled probes, JSON endpoint and offline demo.

MIT licence. See LICENSE.
