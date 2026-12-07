# Deployment

> `githubrecap.orbyn.dev` (`orbyn-dev/orbyn-recap`) is live in production; the other Orbyn apps are still in active development and staging, and `orbyn.dev` is a static site.

`orbyn.dev` is a zero-dependency Node (`>=22`, `"type": "module"`) static site. It can be deployed either to **Cloudflare Workers Static Assets** (`wrangler.jsonc`) or on a **single Docker host behind a Cloudflare Tunnel** (`compose.yaml`, `deploy/`, `scripts/deploy.sh`).

---

## Prerequisites & local build / staging preview

Requires **Node.js >= 22** (no `npm install` needed).

### Build & verify

```sh
node scripts/build-site.mjs          # build 11 static pages into dist/
node scripts/build-site.mjs --check  # verify links, CSP, GitHub links, and pre-launch wording
```

`npm run build` and `npm run check` run the same commands.

- `scripts/build-site.mjs` builds 11 static HTML pages into `dist/`, hashes `site/src/{styles.css,site.js,theme.js}` into `dist/assets/`, and copies `site/fonts/`, `site/previews/`, and `site/public/` (including `_headers`).
- `--check` builds into a temporary directory and fails on broken links, inline `style="..."` attributes or `<script>` tags (blocked by the CSP), GitHub links outside `orbyn-dev`, or wording that claims a product is available or for sale.

### Local staging preview

```sh
node scripts/serve-site.mjs 4321     # default port is 4321; open http://localhost:4321
```

`scripts/serve-site.mjs` (or `npm run serve`) serves `dist/` locally to match production routing:

- Strips trailing slashes on `/apps/`, `/download/`, `/pricing/`, `/security/`, `/planner/`, `/notes/`, `/studio/`, and `/engineering/` with `301` redirects.
- Answers `/booking` and `/booking/*` with `dist/booking/404.html` (`404`) and other missing paths with `dist/404.html` (`404`).
- Does not serve `/_headers`.

### Additional repository checks

```sh
node --test scripts/check-commit-messages.test.mjs
bash -n scripts/deploy.sh
```

CI (`.github/workflows/ci.yml`) also runs `shellcheck scripts/deploy.sh`, `docker compose config --quiet` (with `.env` copied from `.env.example`), and `docker build -f deploy/Dockerfile -t orbyn-dev-site .`.

---

## Production Option A — Cloudflare Workers Static Assets

Configured in [`wrangler.jsonc`](../wrangler.jsonc) (not used by the Docker deployment):

- `name`: `"orbyn-dev"`
- `compatibility_date`: `"2026-10-01"`
- `build.command`: `"node scripts/build-site.mjs"`
- `assets.directory`: `"./dist"`
- `assets.not_found_handling`: `"404-page"`
- `assets.html_handling`: `"drop-trailing-slash"`

Security and cache headers come from [`site/public/_headers`](../site/public/_headers), which `scripts/build-site.mjs` copies into `dist/_headers` (`Cache-Control: public, max-age=31536000, immutable` on `/assets/*` and `/fonts/*`, and strict HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy` on `/*`).

### Preview & deploy

```sh
npx wrangler dev     # local Workers preview
npx wrangler deploy  # build and deploy to Cloudflare Workers
```

---

## Production Option B — Single Docker Host + Cloudflare Tunnel

Configured in [`compose.yaml`](../compose.yaml), [`deploy/`](../deploy), and [`scripts/deploy.sh`](../scripts/deploy.sh).

### Container build & hardening

[`deploy/Dockerfile`](../deploy/Dockerfile) uses a two-stage build:

1. **Build stage (`node:22-alpine`)**: copies `scripts/build-site.mjs` and `site/`, runs `node scripts/build-site.mjs`, removes `dist/_headers` (nginx sends the same headers), and writes `$GIT_SHA` (default `dev`) into `dist/version.txt`.
2. **Runtime stage (`nginxinc/nginx-unprivileged:1.28-alpine`)**: serves `/usr/share/nginx/html` with [`deploy/nginx.conf`](../deploy/nginx.conf) and [`deploy/security-headers.conf`](../deploy/security-headers.conf).

In `compose.yaml`, the `web` service runs with:

- `read_only: true` and `tmpfs: [/tmp]`
- `cap_drop: [ALL]` and `security_opt: ["no-new-privileges:true"]`
- `ports: ["127.0.0.1:${WEB_PORT:-8080}:8080"]` (bound to loopback only; public traffic enters via the tunnel)
- Healthcheck on `http://127.0.0.1:8080/healthz`

### Configuration

Copy `.env.example` to `.env` on the Docker host and fill in the values. Never commit `.env` or `.env.production`, and never print secret values.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `CLOUDFLARE_TUNNEL_TOKEN` | For public tunnel | empty | Cloudflare Zero Trust tunnel token (`cloudflared` runs only when non-empty) |
| `APP_URL` | No | `https://orbyn.dev` | Public URL printed after deploy |
| `WEB_PORT` | No | `8080` | Localhost port (`127.0.0.1`) for host health checks |

### Dry-run first (`--check`)

Always run `--check` before deploying. It changes nothing, validates `compose.yaml` and `.env` (`docker compose config --quiet`), and prints what old containers, volumes, and images would be removed and what services would be started:

```sh
./scripts/deploy.sh --check
```

### Deploy

```sh
./scripts/deploy.sh
```

On Windows, run it through Git Bash:

```bat
"C:\Program Files\Git\bin\bash.exe" ./scripts/deploy.sh
```

Useful flags:

- `--no-pull` — skip `git pull --ff-only` and build/deploy what is currently checked out.
- `--keep-old` — deploy the site and leave any remaining old Orbyn app containers, volumes, and images alone.

#### First-run old-app backup & safety

On a host that still has containers, volumes, or images from the previous Orbyn app in the same Compose project, `./scripts/deploy.sh` (without `--keep-old`):

1. Builds the new `web` image first; if the build fails, it exits without touching the old app.
2. Stops the old containers and writes a final backup to `backups/orbyn-final-<timestamp>/` (mode `0700`):
   - `database.dump` (`pg_dump -Fc` of the old Postgres database)
   - `page_files.tar.gz` and `import_files.tar.gz` (if those volumes exist)
   - `keys.env` (`SECRETS_KEY`, `FILES_MASTER_KEY`, `FILES_SECRET`, `DOC_PDF_KEY` extracted from the old containers or `.env`, without printing values)
3. **Aborts if any part of the backup fails**, leaving all old containers, volumes, and data intact (`docker start` on the stopped containers brings the old app back).
4. Removes the old containers, volumes, and images only after the backup succeeds, then starts `web` and (when `CLOUDFLARE_TUNNEL_TOKEN` is set) `cloudflared` under the `tunnel` profile.

### Cloudflare tunnel routing

In Cloudflare Zero Trust (`Networks -> Tunnels`), point the public hostname `orbyn.dev` at:

- `http://web:8080` (primary)
- `http://gateway:8081` (legacy route from the old app; kept working via `aliases: [gateway]` in `compose.yaml` and `listen 8081;` in `deploy/nginx.conf`)

`cloudflared` reads `TUNNEL_TOKEN` from its environment (not the command line) and waits for `web` to become healthy.

### Verification & health checks

```sh
curl -fsS "http://127.0.0.1:${WEB_PORT:-8080}/healthz"      # returns 200 "ok\n"
curl -fsS "http://127.0.0.1:${WEB_PORT:-8080}/version.txt"  # returns $GIT_SHA
```

### Rollback

- **Docker host**: check out the previous commit and deploy without pulling:
  ```sh
  git checkout <previous-commit>
  ./scripts/deploy.sh --no-pull --keep-old
  ```
- **Cloudflare Workers**: check out the previous commit and redeploy:
  ```sh
  git checkout <previous-commit>
  npx wrangler deploy
  ```

---

## Orbyn product-line domain map (1-to-1)

`githubrecap.orbyn.dev` (`orbyn-dev/orbyn-recap`) is live in production; the other Orbyn apps are in active development and staging. Each public domain maps 1-to-1 to its owning repository:

| Domain | Repository | Role |
| --- | --- | --- |
| `orbyn.dev` | `orbyn-dev/orbyn.dev` | Root marketing and product-line landing site |
| `doc.orbyn.dev` | `orbyn-dev/orbyn-doc` | Public product-line documentation hub |
| `api.orbyn.dev` + `log.orbyn.dev` | `orbyn-dev/orbyn-engine` | Shared backend, OPAQUE auth, sync, keychain, and keyservice |
| `account.orbyn.dev` | `orbyn-dev/orbyn-account` | Orbyn Account web portal (sign-up, sign-in, 2FA, devices, connected apps) |
| `engineer.orbyn.dev` | `orbyn-dev/orbyn-engineering` | Orbyn Engineering |
| `compute.orbyn.dev` | `orbyn-dev/orbyn-compute` | Orbyn Compute |
| `planner.orbyn.dev` | `orbyn-dev/orbyn-planner` | Orbyn Planner |
| `notes.orbyn.dev` | `orbyn-dev/orbyn-notes` | Orbyn Notes |
| `githubrecap.orbyn.dev` | `orbyn-dev/orbyn-recap` | Orbyn GitHub Recap (live in production) |
| `designs.orbyn.dev` | `orbyn-dev/orbyn-designs` | **For engineers and contributors working on Orbyn products only** — not for third-party or unrelated products; the Orbyn name, logos, and design assets are for Orbyn products only |
