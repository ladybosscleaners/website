// Full-screen photo viewer: next/previous, zoom in/out, drag to pan, swipe, keyboard.
// Usage: openPhotoViewer([{ src, alt }, ...], startIndex)

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

let viewer = null;
let photos = [];
let index = 0;
let zoom = 1;
let panX = 0;
let panY = 0;
const pointers = new Map();
let dragStart = null;
let pinchStart = null;
let swipeStart = null;

const STYLES = `
html.photo-viewer-open { overflow: hidden; }
.photo-viewer {
  width: min(94vw, 1080px); max-width: none;
  height: min(90vh, 860px); max-height: none;
  margin: auto; padding: 0; border: 0; border-radius: 14px;
  background: #101c25; color: #fff; overflow: hidden;
  box-shadow: 0 24px 60px #0008;
}
.photo-viewer[open] { display: block; }
.photo-viewer::backdrop { background: #0b1620d9; }
.photo-viewer .pv-stage {
  position: absolute; inset: 0; display: grid; place-items: center;
  overflow: hidden; touch-action: none;
}
.photo-viewer .pv-stage img {
  display: block; max-width: 100%; max-height: 100%; object-fit: contain;
  transform-origin: center; transition: transform .15s ease-out; user-select: none;
}
.photo-viewer .pv-bar {
  position: absolute; top: 12px; right: 12px; z-index: 1;
  display: flex; align-items: center; gap: 2px; padding: 4px;
  border-radius: 10px; background: #0d1820b8;
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  box-shadow: 0 0 0 1px #ffffff14;
  font: 500 13px/1 "DM Sans", Arial, sans-serif;
}
.photo-viewer .pv-count {
  padding: 0 8px; color: #ffffffb3; font-variant-numeric: tabular-nums; white-space: nowrap;
}
.photo-viewer .pv-sep { width: 1px; height: 18px; margin: 0 4px; background: #ffffff26; }
.photo-viewer .pv-bar button {
  all: unset; box-sizing: border-box;
  display: inline-grid; place-items: center;
  min-width: 30px; height: 30px; padding: 0 6px; border-radius: 7px;
  color: #ffffffd9; font: inherit; cursor: pointer;
  transition: background-color .12s, color .12s;
}
.photo-viewer .pv-bar button svg { width: 16px; height: 16px; display: block; }
.photo-viewer .pv-bar .pv-zoom-reset { min-width: 46px; font-variant-numeric: tabular-nums; }
.photo-viewer .pv-bar button:hover:not(:disabled) { background: #ffffff1f; color: #fff; }
.photo-viewer .pv-bar button:disabled { opacity: .35; cursor: default; }
.photo-viewer .pv-bar button:focus-visible { outline: 2px solid #fac522; outline-offset: 1px; }
.photo-viewer .pv-bar [hidden] { display: none; }
@media (max-width: 520px) {
  .photo-viewer { width: 100vw; height: 100dvh; border-radius: 0; }
  .photo-viewer .pv-bar { top: 8px; right: 8px; left: 8px; justify-content: space-between; }
}
@media (prefers-reduced-motion: reduce) { .photo-viewer .pv-stage img { transition: none; } }
`;

const ICONS = {
  prev: '<path d="M15 18l-6-6 6-6"/>',
  next: '<path d="M9 18l6-6-6-6"/>',
  out: '<path d="M5 12h14"/>',
  in: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}

function button(label, content, className, onClick, isIcon = true) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  if (isIcon) b.innerHTML = icon(content);
  else b.textContent = content;
  b.setAttribute("aria-label", label);
  b.title = label;
  b.addEventListener("click", onClick);
  return b;
}

function separator() {
  const s = document.createElement("span");
  s.className = "pv-sep";
  s.setAttribute("aria-hidden", "true");
  return s;
}

function build() {
  if (!document.getElementById("photo-viewer-styles")) {
    const style = document.createElement("style");
    style.id = "photo-viewer-styles";
    style.textContent = STYLES;
    document.head.append(style);
  }

  viewer = document.createElement("dialog");
  viewer.className = "photo-viewer";
  viewer.setAttribute("aria-label", "Customer photos");

  const stage = document.createElement("div");
  stage.className = "pv-stage";
  const img = document.createElement("img");
  img.draggable = false;
  stage.append(img);

  const bar = document.createElement("div");
  bar.className = "pv-bar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Photo controls");
  const counter = document.createElement("span");
  counter.className = "pv-count";
  counter.setAttribute("aria-live", "polite");
  const navSep = separator();
  navSep.classList.add("pv-nav");
  bar.append(
    button("Previous photo", "prev", "pv-nav pv-prev", () => show(index - 1)),
    counter,
    button("Next photo", "next", "pv-nav pv-next", () => show(index + 1)),
    navSep,
    button("Zoom out", "out", "pv-zoom-out", () => setZoom(zoom - ZOOM_STEP)),
    button("Reset zoom", "100%", "pv-zoom-reset", () => setZoom(1), false),
    button("Zoom in", "in", "pv-zoom-in", () => setZoom(zoom + ZOOM_STEP)),
    separator(),
    button("Close", "close", "pv-close", () => viewer.close()),
  );

  viewer.append(stage, bar);
  document.body.append(viewer);

  // Clicking the dark area around the photo closes the viewer.
  viewer.addEventListener("click", (e) => {
    if (e.target === viewer || e.target === stage) viewer.close();
  });
  viewer.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(index + 1);
    else if (e.key === "ArrowLeft") show(index - 1);
    else if (e.key === "+" || e.key === "=") setZoom(zoom + ZOOM_STEP);
    else if (e.key === "-" || e.key === "_") setZoom(zoom - ZOOM_STEP);
    else if (e.key === "0") setZoom(1);
    else return;
    e.preventDefault();
  });
  viewer.addEventListener("close", () => {
    document.documentElement.classList.remove("photo-viewer-open");
  });

  stage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      setZoom(zoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP) / 2);
    },
    { passive: false },
  );
  img.addEventListener("dblclick", () => setZoom(zoom > 1 ? 1 : 2));

  stage.addEventListener("pointerdown", (e) => {
    if (e.target !== img) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    img.style.transition = "none";
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
      dragStart = null;
      swipeStart = null;
    } else if (zoom > 1) {
      dragStart = { x: e.clientX, y: e.clientY, panX, panY };
    } else {
      swipeStart = { x: e.clientX, y: e.clientY };
    }
  });
  stage.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchStart && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      setZoom((pinchStart.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinchStart.dist);
    } else if (dragStart) {
      panX = dragStart.panX + (e.clientX - dragStart.x);
      panY = dragStart.panY + (e.clientY - dragStart.y);
      apply();
    }
  });
  const end = (e) => {
    if (swipeStart && pointers.size === 1) {
      const dx = e.clientX - swipeStart.x;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - swipeStart.y)) {
        show(index + (dx < 0 ? 1 : -1));
      }
    }
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (!pointers.size) {
      viewer.querySelector(".pv-stage img").style.transition = "";
      dragStart = null;
      swipeStart = null;
    }
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
}

function clampPan() {
  const img = viewer.querySelector(".pv-stage img");
  const maxX = (img.offsetWidth * (zoom - 1)) / 2;
  const maxY = (img.offsetHeight * (zoom - 1)) / 2;
  panX = Math.max(-maxX, Math.min(maxX, panX));
  panY = Math.max(-maxY, Math.min(maxY, panY));
}

function apply() {
  clampPan();
  const img = viewer.querySelector(".pv-stage img");
  img.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  img.style.cursor = zoom > 1 ? "grab" : "zoom-in";
  viewer.querySelector(".pv-zoom-reset").textContent = `${Math.round(zoom * 100)}%`;
  viewer.querySelector(".pv-zoom-out").disabled = zoom <= MIN_ZOOM;
  viewer.querySelector(".pv-zoom-in").disabled = zoom >= MAX_ZOOM;
}

function setZoom(value) {
  zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
  if (zoom === 1) {
    panX = 0;
    panY = 0;
  }
  apply();
}

function show(i) {
  if (!photos.length) return;
  index = (i + photos.length) % photos.length;
  const img = viewer.querySelector(".pv-stage img");
  img.src = photos[index].src;
  img.alt = photos[index].alt || "";
  const many = photos.length > 1;
  const counter = viewer.querySelector(".pv-count");
  counter.textContent = many ? `${index + 1} / ${photos.length}` : "";
  counter.hidden = !many;
  for (const nav of viewer.querySelectorAll(".pv-nav")) nav.hidden = !many;
  setZoom(1);
}

export function openPhotoViewer(list, start = 0) {
  if (!Array.isArray(list) || !list.length) return;
  if (!viewer) build();
  photos = list;
  show(start);
  document.documentElement.classList.add("photo-viewer-open");
  if (typeof viewer.showModal === "function" && !viewer.open) viewer.showModal();
}
