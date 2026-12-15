// Only offer desktop installers from the product's latest public release.
const formats = [
  [/\.dmg$/i, "macOS"],
  [/-setup\.exe$/i, "Windows"],
  [/\.msi$/i, "Windows · MSI"],
  [/\.AppImage$/i, "Linux · AppImage"],
  [/\.deb$/i, "Linux · Debian"],
];

function architecture(name, platform) {
  const mac = platform === "macOS";
  if (/aarch64|arm64/i.test(name)) return mac ? "Apple silicon" : "ARM64";
  if (/x86_64|amd64|x64/i.test(name)) return mac ? "Intel" : "x64";
  if (/universal/i.test(name)) return "Universal";
  return "";
}

export function installers(release, id) {
  if (!["engineering", "compute"].includes(id) || !release || release.draft ||
      release.prerelease || !Array.isArray(release.assets)) return [];
  const prefix = `https://github.com/orbyn-dev/orbyn-${id}/releases/download/`;
  const results = [];
  for (const asset of release.assets) {
    if (asset?.state !== "uploaded" || !(asset.size > 0)) continue;
    const { name, browser_download_url: url } = asset;
    const format = formats.find(([pattern]) => pattern.test(name));
    if (!format || typeof url !== "string" || !url.startsWith(prefix)) continue;
    try {
      const path = new URL(url).pathname;
      if (!path.startsWith(new URL(prefix).pathname) || decodeURIComponent(path.split("/").pop()) !== name) continue;
    } catch {
      continue;
    }
    const platform = format[1];
    const arch = architecture(name, platform);
    results.push({ label: [platform, arch].filter(Boolean).join(" · "), url });
  }
  return results;
}

async function loadDownloads(container) {
  const id = container.dataset.downloads;
  const status = document.createElement("p");
  status.className = "release-status";
  status.setAttribute("role", "status");
  container.replaceChildren(status);
  status.textContent = "Checking GitHub Releases…";
  try {
    const response = await fetch(`https://api.github.com/repos/orbyn-dev/orbyn-${id}/releases/latest`, {
      credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) {
      status.textContent = "No installer has been published yet.";
      return;
    }
    if (!response.ok) throw new Error("Release lookup failed");
    const release = await response.json();
    const files = installers(release, id);
    if (!files.length) {
      status.textContent = "The latest release has no desktop installers.";
      return;
    }
    status.textContent = `Release ${release.tag_name}`;
    const list = document.createElement("ul");
    list.className = "installers";
    for (const file of files) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = file.url;
      link.textContent = `Download for ${file.label}`;
      item.append(link);
      list.append(item);
    }
    container.append(list);
  } catch {
    status.textContent = "Couldn’t check for installers. Try GitHub Releases.";
  }
}

if (typeof document !== "undefined") {
  document.querySelectorAll("[data-downloads]").forEach(loadDownloads);
}
