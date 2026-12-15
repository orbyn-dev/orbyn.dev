# orbyn.dev

The home of Orbyn Engineer and Orbyn Compute.
Each product has a page with a link to its public repository.

## What is here

| Path | What it is |
| --- | --- |
| `site/src/` | The stylesheet and the one small script every page loads |
| `site/fonts/` | Geist and JetBrains Mono, self-hosted (SIL Open Font License) |
| `site/public/` | Static files including the app screenshots, release lookup and Cloudflare headers |
| `scripts/build-site.mjs` | Builds every page into `dist/` and checks links and wording |
| `scripts/serve-site.mjs` | Serves `dist/` locally the way production does |
| `scripts/deploy.sh` | Deploys on one Docker host and removes the old app's data |
| `compose.yaml`, `deploy/` | The nginx image and the Cloudflare tunnel |
| `wrangler.jsonc` | The same site on Cloudflare Workers static assets |

The design adapts the internal home and catalog frames (70577557, `#home`
and `#apps`) for the two desktop apps. The copy lives in
`scripts/build-site.mjs`. The build uses Node 22 with no dependencies.

The build writes canonical links, social preview metadata, JSON-LD, `robots.txt`
and `sitemap.xml` for the production origin. The error page stays out of the sitemap.
The product screenshots link to the original captures without JavaScript.
Scroll-linked motion and pointer tilt respect the visitor’s reduced-motion setting.

## Desktop downloads

The downloads page checks the latest public GitHub release of `orbyn-dev/orbyn-engineering`
and `orbyn-dev/orbyn-compute` when a visitor opens it. Publishing a stable release
with a DMG, NSIS `-setup.exe`, MSI, AppImage or DEB makes that installer appear
without a site rebuild. Both release pages stay linked if the API is unavailable.
The nginx and Cloudflare policies allow only these two external API endpoints.

The icons come from each app’s Tauri bundle. The unedited screenshots show the
Engineer approval fixture (`fe70188`) and Compute’s This Machine demo (`bcc762f`)
in light, dark and dim modes.

## Work on it

```sh
node scripts/build-site.mjs        # build into dist/
node scripts/serve-site.mjs 4321   # open http://localhost:4321
node scripts/build-site.mjs --check
node --test scripts/*.test.mjs
```

## Pull request checks

CI uses GitHub-hosted runners. The repository Actions policy for
`.github/workflows/cla.yml` allows `pull_request_target` and `issue_comment`
only for that file. Keep it scoped to the pinned agreement workflow, which
reads pull request metadata and never runs code from the pull request.
If the file moves, update the policy path so GitHub can start the CLA check.

## Deploy

On the Docker host, with `.env` copied from `.env.example` and filled in:

```sh
./scripts/deploy.sh --check   # lists what it will remove and start; changes nothing
./scripts/deploy.sh
```

On Windows, run it through Git Bash: `"C:\Program Files\Git\bin\bash.exe" ./scripts/deploy.sh`.

The first run also removes everything the old Orbyn app left in this Compose
project: its containers, volumes (database, uploads, page files, OCR model, mail
queue) and images. Before it deletes anything it saves one final dump of the old
database to `backups/`. If that dump fails, nothing is removed. `--keep-old`
deploys the site and leaves the old data alone.

The Cloudflare tunnel's public hostname for orbyn.dev should point at
`http://web:8080`; `http://gateway:8081`, the old app's route, keeps working too.

To use Cloudflare Workers instead: `npx wrangler deploy`.

## Licence

orbyn.dev is licensed under the [PolyForm Strict License 1.0.0](LICENSE).
Code this repository published earlier under the MIT License stays available
under MIT at those commits. Fonts keep their own licences in `site/fonts/`.
