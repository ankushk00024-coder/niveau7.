# Deployment notes

## Vercel (current preview host)

- **Project:** `niveau7` on Vercel, linked to this repository. Every push to `main` redeploys automatically.
- **Root Directory:** `apps/web`. **Framework:** Next.js. **Node:** 22.x. pnpm is detected from `pnpm-lock.yaml`.
- **Access:** public, with Deployment Protection turned off at the owner's request, so anyone with the link can open it. The main address is https://niveau7-eight.vercel.app.
- **Environment variables:** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (both public; set on Vercel for production, preview and development). Without them the app runs on the in-browser mock. See `docs/SUPABASE.md`.

## Cloudflare (planned target; not set up yet)

Next.js runs on Cloudflare Workers through the OpenNext adapter. Keep the code compatible so the move is a configuration change, not a rewrite.

### Rules to keep while building

1. **No Node-only APIs in server code:** no `fs` and no `child_process`. The app is currently client-rendered, with no `fs`, middleware or API routes.
2. **`next/image`:** if it is used, set `images.unoptimized` or a Cloudflare Images loader. The app uses inline SVG and CSS today.
3. **Server routes (`app/api/*`, added with Supabase):** use Web-standard APIs (`fetch`, `Request`, `Response`, Web Crypto) and keep them stateless.
4. **Secrets:** read only from environment variables (Wrangler secrets on Cloudflare, project env on Vercel). Never commit them.
5. **Long jobs** (scoring pipeline, IRT refit, plan refresh) belong in queues/cron (Supabase or Cloudflare Queues/Cron Triggers), not inside a request.
6. **Bundle size:** a Worker bundle has a limit (about 3 MB compressed on the free plan, 10 MB on paid). Keep heavy libraries out of server bundles.

### Setup when we switch

1. `pnpm -F web add -D @opennextjs/cloudflare wrangler`
2. Add `apps/web/wrangler.jsonc`:
   - `main: ".open-next/worker.js"`
   - `assets: { directory: ".open-next/assets", binding: "ASSETS" }`
   - `compatibility_flags: ["nodejs_compat"]`
   - a current `compatibility_date`
3. Add `apps/web/open-next.config.ts` (`defineCloudflareConfig()`).
4. Add these scripts:
   - `"preview": "opennextjs-cloudflare build && opennextjs-cloudflare preview"`
   - `"deploy": "opennextjs-cloudflare build && opennextjs-cloudflare deploy"`
5. Set the env vars and secrets in the Cloudflare dashboard or with `wrangler secret put`. Attach the custom domain on Cloudflare.
6. Run the browser regression suites against the Cloudflare preview URL before moving DNS.
