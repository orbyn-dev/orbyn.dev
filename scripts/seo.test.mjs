import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { metadata, writeDiscovery } from "./seo.mjs";

const routes = ["/", "/engineering", "/compute", "/download", "/404.html"];
const pages = routes.map(path => ({ path, title: "Orbyn", description: "Desktop apps" }));

test("indexable pages have unique titles, matching canonical and social URLs, and real screenshots", () => {
  const titles = new Set();
  for (const page of pages.slice(0, 4)) {
    const html = metadata(page);
    const url = "https://orbyn.dev" + page.path;
    assert.equal(html.match(/<title>/g).length, 1);
    titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
    assert.equal(html.match(/name="description"/g).length, 1);
    assert.equal(html.match(/rel="canonical"/g).length, 1);
    assert.ok(html.includes(`rel="canonical" href="${url}"`));
    assert.ok(html.includes(`property="og:url" content="${url}"`));
    assert.doesNotMatch(html, /noindex/);
    const id = page.path === "/compute" ? "compute" : "engineering";
    const image = `/screens/${id}-light.png`;
    assert.ok(html.includes(`property="og:image" content="https://orbyn.dev${image}"`));
    const png = readFileSync(new URL("../site/public" + image, import.meta.url));
    assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
    for (const [dimension, offset] of [["width", 16], ["height", 20]]) {
      assert.ok(html.includes(`property="og:image:${dimension}" content="${png.readUInt32BE(offset)}"`));
    }
  }
  assert.equal(titles.size, 4);
});

test("HTML escapes copy while structured data preserves the original plain text", () => {
  const hostile = 'A & "B" </script><script>alert(1)</script>';
  const html = metadata({ path: "/compute", title: hostile, description: hostile });
  assert.match(html, /A &amp; &quot;B&quot; &lt;\/script&gt;/);
  assert.equal(html.match(/<script/g).length, 1);
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(data["@type"], "SoftwareApplication");
  assert.equal(data.name, hostile);
  assert.equal(data.description, hostile);
  assert.equal(data.screenshot, "https://orbyn.dev/screens/compute-light.png");
});

test("the error page stays out of search, and robots points to the canonical sitemap", t => {
  const error = metadata(pages.at(-1));
  assert.match(error, /name="robots" content="noindex"/);
  assert.doesNotMatch(error, /canonical|og:url|ld\+json/);
  const out = mkdtempSync(join(tmpdir(), "orbyn-seo-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  writeDiscovery(out, [...pages, pages[0]]);
  const robots = readFileSync(join(out, "robots.txt"), "utf8");
  assert.match(robots, /User-agent: \*\nAllow: \//);
  assert.ok(robots.includes("Sitemap: https://orbyn.dev/sitemap.xml"));
  const sitemap = readFileSync(join(out, "sitemap.xml"), "utf8");
  const locations = Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), match => match[1]);
  assert.deepEqual(locations, ["/", "/engineering", "/compute", "/download"].map(path => "https://orbyn.dev" + path));
});
