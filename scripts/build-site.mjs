#!/usr/bin/env node
// Builds orbyn.dev into dist/: plain HTML, one stylesheet, one small script and
// self-hosted fonts. No dependencies. Internal designs #home and #apps (70577557) adapted for the desktop apps.
//
//   node scripts/build-site.mjs          build into dist/
//   node scripts/build-site.mjs --check  build into a temporary folder and verify it
import { metadata, writeDiscovery } from "./seo.mjs";
import { checkProducts } from "./check-products.mjs";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const out = check ? mkdtempSync(join(tmpdir(), "orbyn-site-")) : join(root, "dist");

const ICONS = {
  "i-laptop": '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 18.5h18"/>',
  "i-check2": '<path d="M5.5 12.5l4 4 9-9"/>',
  "i-sun": '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  "i-moon": '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
};
const ic = (id, cls = "ic sm", extra = "") => `<svg class="${cls}${extra}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>`;
const THEMES = [["system", "System", "i-laptop", "Follows this device"], ["light", "Light", "i-sun", ""], ["dark", "Dark", "i-moon", ""], ["dim", "Dim", "i-moon", "Softer dark"]];
function themeControl() {
  const items = THEMES.map(([v, label, icon, note], i) =>
    `<button class="mi" type="button" role="menuitemradio" data-theme-choice="${v}" aria-checked="${i === 0}" tabindex="-1">${ic(icon)}<span class="grow">${label}</span>` +
    `${note ? `<small class="t4">${note}</small>` : ""}<span class="tick">${ic("i-check2")}</span></button>`).join("");
  return `<button class="icb thbtn" type="button" id="theme-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="theme-menu" aria-label="Theme: System">` +
    THEMES.map(([v, , icon]) => ic(icon, "ic sm", ` th-${v}`)).join("") + `</button>` +
    `<div class="menu thmenu" id="theme-menu" role="menu" aria-label="Theme"><div class="mh2" aria-hidden="true">Theme</div>${items}</div>`;
}


const GITHUB = "https://github.com/orbyn-dev";
const products = [
  {
    id: "engineering",
    name: "Engineer",
    description: "Work with Claude and Codex, review changes, and commit code in one desktop app.",
    alt: "Orbyn Engineer showing a file diff for approval",
    width: 2780, height: 1640,
    headline: ["Code with agents.", "Review every edit."],
    story: ["From a request", "to a commit."],
    features: [
      ["Start with your own project", "Open the folder you already use. Give Claude or Codex a task in a new thread, with the terminal and project files close at hand."],
      ["See what needs your approval", "In supervised mode, check the command an agent wants to run and the files it wants to change. Allow the action or tell the agent what to do differently."],
      ["Review the diff before committing", "Read the changes alongside the conversation that led to them. Create a checkpoint, then commit the edits you want to keep."],
    ],
  },
  {
    id: "compute",
    name: "Compute",
    description: "Send builds, tests, and batch jobs to trusted computers you control.",
    alt: "Orbyn Compute showing resource usage on this machine",
    width: 2560, height: 1620,
    headline: ["Queue the work.", "Keep your laptop free."],
    story: ["From a build", "to its results."],
    features: [
      ["Choose the machines you trust", "Add a computer with capacity to spare. Set local limits on the resources it can share and check its usage in the desktop app."],
      ["Send a job from your laptop", "Submit a build, a test suite, or a batch job. Compute assigns the work to a machine that can run it within the limits you set."],
      ["Bring the results back", "Follow progress, read the logs, and collect the output from your laptop. Your devices encrypt the commands, inputs, logs, and results."],
    ],
  },
];

const appIcon = ({ id }) => `<img class="app-icon" src="/screens/${id}-icon.png" width="80" height="80" alt="">`;
const downloadLink = ({ id, name }) =>
  `<a class="btn" href="/download#${id}" aria-label="Download Orbyn ${name}">Download <span aria-hidden="true">↓</span></a>`;

function screenshot({ id, name, alt, width, height }) {
  return `<a class="screen" href="/screens/${id}-light.png" aria-label="View Orbyn ${name} full size">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="/screens/${id}-dark.png" data-dark="/screens/${id}-dark.png" data-dim="/screens/${id}-dim.png">
      <img src="/screens/${id}-light.png" alt="${alt}" width="${width}" height="${height}">
    </picture>
  </a>`;
}

const brand = '<a class="brand" href="/"><span class="logo" aria-hidden="true"></span>Orbyn</a>';
function nav(current) {
  const links = [...products, { id: "download", name: "Downloads" }].map(({ id, name }) =>
    `<a href="/${id}"${current === id ? ' aria-current="page"' : ""}>${name}</a>`).join("");
  return `<header>${brand}<nav aria-label="Main">${links}</nav>
    <div class="end">${themeControl()}</div></header>`;
}

function page({ path, title, description, current, body }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${metadata({ path, title, description, current })}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/geist-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/geist-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<script src="${ASSETS.theme}"></script>
<link rel="stylesheet" href="${ASSETS.css}">
<script src="${ASSETS.js}" defer></script>
${path === "/download" ? '<script type="module" src="/downloads.js"></script>' : ""}
</head>
<body>
<a class="skip btn" href="#main">Skip to content</a>
<div class="page">
${nav(current)}
<main id="main">
${body}
</main>

<footer>${brand}<span>© 2026 Orbyn</span><a href="${GITHUB}">GitHub <span aria-hidden="true">↗</span></a></footer>
</div>
</body>
</html>
`;
}

const pages = [{
  path: "/", file: "index.html", title: "Orbyn · Engineer and Compute",
  description: "Work with coding agents in Orbyn Engineer and run jobs on your own machines with Orbyn Compute.",
  body: `<h1 class="headline"><span>Code with agents.</span> <span>Run jobs on your own machines.</span></h1>
    <div class="apps">${products.map(product =>
      `<section class="app ${product.id}">
        ${appIcon(product)}
        <h2>Orbyn ${product.name}</h2>
        <p>${product.description}</p>
        <div class="actions">
          ${downloadLink(product)}
          <a class="more" href="/${product.id}" aria-label="Learn more about Orbyn ${product.name}">Learn more <span aria-hidden="true">→</span></a>
        </div>
        ${screenshot(product)}
      </section>`).join("")}</div>`,
}];

for (const product of products) {
  const { id, name, description, headline, story, features } = product;
  pages.push({
    path: `/${id}`, file: `${id}/index.html`, current: id, title: `Orbyn ${name}`, description,
    body: `<section class="detail ${id}">
      <div class="intro">
        <div>
          <h1><span class="identity">${appIcon(product)} Orbyn ${name}</span>
            <span>${headline[0]}</span> <span>${headline[1]}</span></h1>
        </div>
        <div class="summary">
          <p>${description}</p>
          <div class="actions">
            ${downloadLink(product)}
            <a class="more" href="${GITHUB}/orbyn-${id}">View source <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
      <div class="showcase">${screenshot(product)}</div>
      <section class="story">
        <h2>${story[0]} <span>${story[1]}</span></h2>
        <ol>${features.map(([heading, text]) =>
          `<li><h3>${heading}</h3><p>${text}</p></li>`).join("")}</ol>
      </section>
    </section>`,
  });
}

pages.push({
  path: "/download", file: "download/index.html", current: "download", title: "Downloads · Orbyn",
  description: "Find desktop installers for Orbyn Engineer and Orbyn Compute.",
  body: `<h1 class="headline">Downloads</h1>
    <div class="apps downloads">${products.map(product =>
      `<section class="app ${product.id}" id="${product.id}">
        ${appIcon(product)}
        <h2><a href="/${product.id}">Orbyn ${product.name}</a></h2>
        <div data-downloads="${product.id}"></div>
        <a class="more" href="${GITHUB}/orbyn-${product.id}/releases">GitHub Releases <span aria-hidden="true">↗</span></a>
      </section>`).join("")}</div>`,
});

pages.push({
  path: "/404.html", file: "404.html", title: "Page not found · Orbyn",
  description: "This page could not be found.",
  body: `<section class="missing"><p>404</p><h1>Page not found</h1>
    <a class="btn" href="/"><span aria-hidden="true">←</span> Back to Orbyn</a></section>`,
});

// ---------------------------------------------------------------------------
// Write
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 10);
const css = readFileSync(join(root, "site/src/styles.css"), "utf8");
const js = readFileSync(join(root, "site/src/site.js"), "utf8");
const theme = readFileSync(join(root, "site/src/theme.js"), "utf8");
const ASSETS = { css: `/assets/styles.${hash(css)}.css`, js: `/assets/site.${hash(js)}.js`, theme: `/assets/theme.${hash(theme)}.js` };
mkdirSync(join(out, "assets"));
writeFileSync(join(out, ASSETS.css), css);
writeFileSync(join(out, ASSETS.js), js);
writeFileSync(join(out, ASSETS.theme), theme);
cpSync(join(root, "site/fonts"), join(out, "fonts"), { recursive: true });
cpSync(join(root, "site/public"), out, { recursive: true });
writeDiscovery(out, pages);
for (const p of pages) {
  mkdirSync(dirname(join(out, p.file)), { recursive: true });
  writeFileSync(join(out, p.file), page(p));
}

// ---------------------------------------------------------------------------
// Check links, CSP compatibility and unsupported availability claims.
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); });
walk(out);
const problems = [];
checkProducts(out, problems);
const exists = (href, from) => {
  const p = href.replace(/[#?].*$/, "");
  const base = p.startsWith("/") ? out : dirname(from);
  const isFile = (t) => { try { return statSync(t).isFile(); } catch { return false; } };
  const target = p.endsWith("/") ? join(base, p, "index.html") : join(base, p);
  // A path without a trailing slash may name a folder with an index page, as the server serves it.
  return isFile(target) || (!p.endsWith("/") && isFile(join(target, "index.html")));
};
for (const f of files.filter((f) => f.endsWith(".html"))) {
  const html = readFileSync(f, "utf8");
  for (const [, href] of html.matchAll(/(?:href|src|srcset|data-dim)="([^"]+)"/g)) {
    if (href.startsWith("#") || href.startsWith("https://")) continue;
    if (!exists(href, f)) problems.push(`${relative(out, f)}: broken link ${href}`);
  }
  if (/style="/.test(html)) problems.push(`${relative(out, f)}: inline style (blocked by the CSP)`);
  if (/<script>/.test(html)) problems.push(`${relative(out, f)}: inline script (blocked by the CSP)`);
  for (const word of ["Available", "Buy", "Subscribe", "Sign in</a>", "Waitlist", "Install now", "Get started"]) {
    if (html.includes(word)) problems.push(`${relative(out, f)}: says "${word}"`);
  }
  for (const [, href] of html.matchAll(/href="(https:\/\/github\.com\/[^"]+)"/g)) {
    if (!/^https:\/\/github\.com\/orbyn-dev(\/|$)/.test(href)) problems.push(`${relative(out, f)}: GitHub link outside orbyn-dev: ${href}`);
  }
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(check ? `Checked ${pages.length} pages.` : `Built ${pages.length} pages into dist/.`);
if (check) rmSync(out, { recursive: true, force: true });
