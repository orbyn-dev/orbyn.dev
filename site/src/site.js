// Theme menu. Without JavaScript the site follows the device.
(() => {
  // Theme. System (no stored choice) follows the device live through CSS.
  const root = document.documentElement;
  const LABELS = { system: "System", light: "Light", dark: "Dark", dim: "Dim" };
  const current = () => root.dataset.theme || "system";
  const deviceDark = matchMedia("(prefers-color-scheme: dark)");
  const screens = document.querySelectorAll(".screen");
  const sync = () => {
    const t = current();
    const dark = t === "system" ? deviceDark.matches : t !== "light";
    screens.forEach((screen) => {
      const source = screen.querySelector("source");
      source.srcset = t === "dim" ? source.dataset.dim : source.dataset.dark;
      source.media = dark ? "all" : "not all";
      screen.href = dark ? source.srcset : screen.querySelector("img").src;
    });
    document.querySelectorAll("[data-theme-choice]").forEach((el) => el.setAttribute("aria-checked", String(el.dataset.themeChoice === t)));
    const b = document.getElementById("theme-btn");
    if (b) b.setAttribute("aria-label", `Theme: ${LABELS[t]}`);
  };
  const applyTheme = (t) => {
    // Every surface changes colour together in 150 ms (Motion Designs "Theme switch").
    root.classList.add("th-anim");
    if (t === "system") delete root.dataset.theme; else root.dataset.theme = t;
    try { if (t === "system") localStorage.removeItem("orbyn-th"); else localStorage.setItem("orbyn-th", t); } catch {}
    sync();
    setTimeout(() => root.classList.remove("th-anim"), 200);
  };
  sync();

  deviceDark.addEventListener("change", sync);

  const tbtn = document.getElementById("theme-btn");
  const tmenu = document.getElementById("theme-menu");
  if (tbtn && tmenu) {
    const items = [...tmenu.querySelectorAll(".mi")];
    const open = (focusIndex) => {
      tbtn.setAttribute("aria-expanded", "true");
      tmenu.classList.add("open");
      const i = focusIndex ?? Math.max(0, items.findIndex((x) => x.getAttribute("aria-checked") === "true"));
      items[i].focus();
    };
    const close = (refocus) => {
      tbtn.setAttribute("aria-expanded", "false");
      tmenu.classList.remove("open");
      if (refocus) tbtn.focus();
    };
    tbtn.addEventListener("click", () => (tbtn.getAttribute("aria-expanded") === "true" ? close(false) : open()));
    tbtn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(e.key === "ArrowUp" ? items.length - 1 : 0); }
    });
    items.forEach((it, i) => {
      it.addEventListener("click", () => { applyTheme(it.dataset.themeChoice); close(true); });
      it.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus(); }
        else if (e.key === "Home") { e.preventDefault(); items[0].focus(); }
        else if (e.key === "End") { e.preventDefault(); items[items.length - 1].focus(); }
        else if (e.key === "Escape") { e.preventDefault(); close(true); }
        else if (e.key === "Tab") close(false);
      });
    });
    document.addEventListener("click", (e) => { if (!tmenu.contains(e.target) && !tbtn.contains(e.target)) close(false); });
  }
  addEventListener("storage", (e) => {
    if (e.key !== "orbyn-th" && e.key !== null) return;
    if (["light", "dark", "dim"].includes(e.newValue)) root.dataset.theme = e.newValue;
    else delete root.dataset.theme;
    sync();
  });
})();

// Move only the app window. Its scroll position is controlled separately in CSS.
function enableDepth(screen) {
  const motion = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  let frame = 0;
  let tilt;
  let pointer;
  function update() {
    frame = 0;
    if (!motion.matches) return;
    const box = screen.getBoundingClientRect();
    const axis = (p, start, size) => Math.max(-1, Math.min(1, (p - start) * 2 / size - 1));
    const x = pointer ? axis(pointer.clientX, box.left, box.width) : 0;
    const y = pointer ? axis(pointer.clientY, box.top, box.height) : 0;
    const from = getComputedStyle(screen).transform;
    tilt?.cancel();
    tilt = screen.animate([
      { transform: from },
      { transform: pointer ? `perspective(1250px) rotateX(${-y * 3}deg) rotateY(${x * 4}deg)` : "none" },
    ], { duration: pointer ? 180 : 320, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
    if (!pointer) tilt.onfinish = event => event.target.cancel();
  }
  function track(event) {
    if (!motion.matches || event.pointerType === "touch") return;
    pointer = event.type === "pointermove" ? event : null;
    if (!frame) frame = requestAnimationFrame(update);
  }
  motion.addEventListener("change", () => {
    pointer = null;
    tilt?.cancel();
  });
  screen.addEventListener("pointermove", track);
  screen.addEventListener("pointerleave", track);
  screen.addEventListener("pointercancel", track);
}

// A normal image link still works without scripting and with modifier keys.
const previews = document.querySelectorAll(".screen");
if (previews.length && typeof HTMLDialogElement !== "undefined") {
  const viewer = document.createElement("dialog");
  viewer.className = "viewer";
  const image = document.createElement("img");
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "×";
  close.setAttribute("aria-label", "Close preview");
  const original = document.createElement("a");
  original.textContent = "Full resolution ↗";
  original.target = "_blank";
  original.rel = "noopener";
  const toolbar = document.createElement("div");
  toolbar.append(original, close);
  viewer.append(toolbar);
  document.body.append(viewer);
  close.addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target === viewer || event.target === image) viewer.close();
  });
  previews.forEach(screen => {
    if (screen.animate) enableDepth(screen);
    screen.setAttribute("aria-haspopup", "dialog");
    screen.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      image.src = original.href = screen.href;
      viewer.append(image);
      image.alt = screen.querySelector("img").alt;
      viewer.setAttribute("aria-label", image.alt);
      viewer.showModal();
      close.focus({ preventScroll: true });
    });
  });
}
