import { writeFileSync } from "node:fs";
import { join } from "node:path";

const site = "https://orbyn.dev";
const screens = {
  engineering: { width: 2780, height: 1640, alt: "Orbyn Engineer showing a file diff for approval" },
  compute: { width: 2560, height: 1620, alt: "Orbyn Compute showing resource usage on this machine" },
};

function escape(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function canonical(path) {
  return path === "/404.html" ? null : site + path;
}

function searchTitle({ path, title }) {
  switch (path) {
    case "/": return "Orbyn · Coding agents and builds on your own machines";
    case "/engineering": return `${title} · Desktop workspace for Claude and Codex`;
    case "/compute": return `${title} · Run builds and tests on your own machines`;
    case "/download": return "Download Orbyn Engineer and Orbyn Compute";
    default: return title;
  }
}

export function metadata(page) {
  const title = escape(searchTitle(page));
  const description = escape(page.description);
  const tags = [`<title>${title}</title>`, `<meta name="description" content="${description}">`];
  const url = canonical(page.path);
  if (!url) return [...tags, '<meta name="robots" content="noindex">'].join("\n");

  const product = page.path === "/engineering" || page.path === "/compute";
  const id = product ? page.path.slice(1) : "engineering";
  const image = `${site}/screens/${id}-light.png`;
  const { width, height, alt } = screens[id];
  tags.push(
    `<link rel="canonical" href="${escape(url)}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Orbyn">',
    `<meta property="og:url" content="${escape(url)}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="${width}">`,
    `<meta property="og:image:height" content="${height}">`,
    `<meta property="og:image:alt" content="${escape(alt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
  );

  const data = {
    "@context": "https://schema.org",
    "@type": product ? "SoftwareApplication" : page.path === "/" ? "WebSite" : "WebPage",
    name: page.path === "/" ? "Orbyn" : page.title,
    url, description: page.description,
    ...(product && { applicationCategory: "DeveloperApplication", screenshot: image }),
  };
  // Keep literal closing tags out of the HTML parser's raw script content.
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  tags.push(`<script type="application/ld+json">${json}</script>`);
  return tags.join("\n");
}

export function writeDiscovery(out, pages) {
  const urls = new Set(pages.map(({ path }) => canonical(path)).filter(Boolean));
  const entries = [...urls].map(url => `  <url><loc>${escape(url)}</loc></url>`).join("\n");
  writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`);
  writeFileSync(join(out, "robots.txt"), `User-agent: *
Allow: /

Sitemap: ${site}/sitemap.xml
`);
}
