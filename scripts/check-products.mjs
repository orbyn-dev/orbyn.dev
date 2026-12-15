import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";

// Keep the public lineup independent of the data used to generate the pages.
const products = ["engineering", "compute"];

export function checkProducts(out, problems) {
  const retiredRoutes = /^(?:engine|booking|planner|notes|studio)(?:\/|\.html$)/i;
  const links = new Map();
  for (const entry of readdirSync(out, { recursive: true })) {
    const file = entry.split(sep).join("/");
    if (file === "previews") problems.push("Retired product previews are still shipped");
    if (!file.endsWith(".html")) continue;
    if (file.startsWith("previews/")) continue;
    if (retiredRoutes.test(file)) problems.push(`Retired public page: ${file}`);
    const html = readFileSync(join(out, file), "utf8");
    const retired = html.match(/\bOrbyn (?:Engine|Planner|Notes|Studio)\b|>\s*(?:Engine|Planner|Notes|Studio)\s*</i);
    if (/href="(?:\/engine|https:\/\/github\.com\/orbyn-dev\/orbyn-engine)(?:[\/#?"])/i.test(html)) problems.push(`${file}: backend product link`);
    if (retired) problems.push(`${file}: retired product ${retired[0]}`);
    links.set(file, new Set(Array.from(html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/gi), match => match[1])));
  }

  for (const id of products) {
    if (!links.get("index.html")?.has(`/${id}`)) problems.push(`Homepage must link to /${id}`);
    for (const page of ["index.html", `${id}/index.html`]) {
      if (!links.get(page)?.has(`/download#${id}`)) problems.push(`${page}: missing download for ${id}`);
    }
    const repo = `https://github.com/orbyn-dev/orbyn-${id}`;
    if (!links.get("download/index.html")?.has(`${repo}/releases`)) problems.push(`Missing release fallback for ${id}`);
    if (!links.get(`${id}/index.html`)?.has(repo)) problems.push(`/${id} must link to ${repo}`);
  }
}
