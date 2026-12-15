import assert from "node:assert/strict";
import test from "node:test";
import { installers } from "../site/public/downloads.js";

function asset(id, suffix) {
  const name = `Orbyn-${id}_1.2.3_${suffix}`;
  return {
    name, state: "uploaded", size: 123,
    browser_download_url: `https://github.com/orbyn-dev/orbyn-${id}/releases/download/v1.2.3/${name}`,
  };
}

const release = (...assets) => ({ tag_name: "v1.2.3", draft: false, prerelease: false, assets });

test("published installers have a label and preserve their exact GitHub download URL", () => {
  for (const id of ["engineering", "compute"]) {
    const assets = ["aarch64.dmg", "x64-setup.exe", "x64_en-US.msi", "amd64.AppImage", "amd64.deb"]
      .map(suffix => asset(id, suffix));
    const links = installers(release(...assets), id);
    assert.deepEqual(links.map(link => link.url).sort(), assets.map(a => a.browser_download_url).sort());
    for (const { label } of links) assert.match(label, /\S/);
  }
});

test("drafts and prereleases never offer downloads", () => {
  const stable = release(asset("compute", "aarch64.dmg"));
  assert.deepEqual(installers({ ...stable, draft: true }, "compute"), []);
  assert.deepEqual(installers({ ...stable, prerelease: true }, "compute"), []);
});

test("skip unfinished uploads, empty files, signatures and source archives in a mixed release", () => {
  const valid = asset("engineering", "aarch64.dmg");
  const result = installers(release(
    { ...asset("engineering", "x64-setup.exe"), state: "starter" },
    { ...asset("engineering", "amd64.deb"), size: 0 },
    asset("engineering", "aarch64.dmg.sig"),
    asset("engineering", "source.zip"),
    asset("engineering", "source.tar.gz"),
    valid,
  ), "engineering");
  assert.deepEqual(result.map(link => link.url), [valid.browser_download_url]);
});

test("installer URLs must belong to the requested product on GitHub", () => {
  const valid = asset("compute", "aarch64.dmg");
  const url = valid.browser_download_url;
  for (const wrong of [
    url.replace("github.com", "github.com.example.org"),
    url.replace("/orbyn-dev/", "/unrelated/"),
    url.replace("/orbyn-compute/", "/orbyn-engineering/"),
    url.replace("/orbyn-compute/", "/orbyn-compute-fork/"),
  ]) {
    assert.deepEqual(installers(release({ ...valid, browser_download_url: wrong }), "compute"), [], wrong);
  }
});
