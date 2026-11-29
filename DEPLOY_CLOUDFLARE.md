# Cloudflare Pages

Vercel stays in place (`vercel.json` and `api/`). This is the Pages setup for the same site. Pages ignores `vercel.json`. Vercel ignores `_headers` and `_routes.json`.

## Project settings

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` (repository root) |
| Functions directory | `/functions` (the Pages default; leave `api/` for Vercel) |
| Production branch | `main` |
| Node.js version | `20` |

Set the environment variable `NODE_VERSION` to `20`. Leave the install command as the default `npm install` (`.npmrc` already sets `legacy-peer-deps=true`).

Under **Settings → Runtime → Fail open / closed**, choose **Fail open** so a Functions daily quota still serves the static site.

## SPA routing

Pages serves a file that exists (`/quizzes/*`, `/images/*`, `/audio/*`, `/downloads/smartlineman.apk`, `/download/`, hashed `/assets/*`) as that file. Every other path, including `/verify/:id`, is `/index.html` with status 200. That fallback is built in when the build output has no top-level `404.html`. This repo does not ship one. Keep it that way: a root `404.html` turns client routes into 404s.

There is no `public/_redirects`. Pages rejects `/* /index.html 200` as a redirect loop and ignores it. `/* / 200` is the rule that rewrites real files to HTML, so the APK, quiz JSON, and `/download/` page would all come back as the app shell.

`public/_routes.json` invokes Functions only for `/api/landing-visits`, `/api/landing-stats`, and `/api/landing-boards`. Static files and client routes stay on the unlimited static path.

## Headers

`public/_headers` copies the `vercel.json` APK headers onto `/downloads/*.apk`:

- `Content-Type: application/vnd.android.package-archive`
- `Content-Disposition: attachment; filename="smartlineman.apk"`
- `Cache-Control: public, max-age=0, must-revalidate`

## Environment variables

Set these for **Production**. Add the same names to **Preview** if preview URLs should talk to the live counter and Supabase.

`VITE_*` values are inlined into the public JavaScript bundle at build time. A change needs a new deployment. Encrypting them does not hide them from the browser. Encrypt `UPSTASH_REDIS_REST_TOKEN` and `SUPABASE_SERVICE_ROLE_KEY`.

### Build (`VITE_*`)

| Name | Required | Used for |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | Supabase client in the app, and the stats/boards functions |
| `VITE_SUPABASE_ANON_KEY` | yes | Supabase client in the app; fallback key for the stats/boards functions |
| `VITE_VAPID_PUBLIC_KEY` | no | Web push. Leave unset to keep push off |
| `VITE_LANDING_VISIT_BASELINE` | no | Browser fallback if `/api/landing-visits` cannot be reached |

### Runtime (Pages Functions)

`/api/landing-visits` reads Upstash (same names as `api/landing-visits.js`):

| Name | Required | Used for |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | yes, for a live counter | Upstash Redis REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | yes, for a live counter | Upstash Redis REST token |
| `LANDING_VISIT_BASELINE` | no | Seed and fallback count. Default `12840` |
| `KV_REST_API_URL` | no | Alias for the REST URL |
| `KV_REST_API_TOKEN` | no | Alias for the REST token |

With the URL or token unset, `GET` and `POST` `/api/landing-visits` return `{ "count": <baseline>, "static": true }` and status 200.

`/api/landing-stats` and `/api/landing-boards` call Supabase, same as the Vercel routes (they do not use Redis):

| Name | Required | Used for |
| --- | --- | --- |
| `SUPABASE_URL` | no | Alias for `VITE_SUPABASE_URL` |
| `SUPABASE_SERVICE_ROLE_KEY` | preferred | Server key for the stats and boards queries |
| `SUPABASE_ANON_KEY` | no | Alias for `VITE_SUPABASE_ANON_KEY` |

## Custom domains

Add both hostnames on the Pages project:

- `www.smartlineman.in`
- `smartlineman.in`

The Android app loads `https://www.smartlineman.in/android-latest.json` and `https://www.smartlineman.in/downloads/smartlineman.apk`. The `www` hostname has to answer those URLs directly. Pointing the apex `smartlineman.in` at `www` with a redirect is fine. A redirect on `www` itself breaks native APK and image downloads.

On a Cloudflare DNS zone, adding the custom domains creates the records. Otherwise set `www` as a CNAME to the `*.pages.dev` target Pages shows, and set the apex to the flattened CNAME / ALIAS Pages shows. After the hostnames resolve to Pages, remove them from the Vercel project so only one service answers.

## `public/` size check

Checked against the Pages free-plan limits (25 MiB per file, 20,000 files):

| | Result |
| --- | --- |
| Files in `public/` | 2094, under 20,000 |
| Largest file | `public/downloads/smartlineman.apk` at 16,665,645 bytes (15.89 MiB), under 25 MiB |
| Files over 25 MiB | none |

The Pages upload is `dist/` (public files plus the Vite bundle). After `npm run build` that folder is 2174 files, 118.35 MiB total, and the same APK is still the largest file.
