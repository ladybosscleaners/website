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

function button(label, text, className, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  b.textContent = text;
  b.setAttribute("aria-label", label);
  b.title = label;
  b.addEventListener("click", onClick);
  return b;
}

function build() {
  viewer = document.createElement("dialog");
  viewer.className = "photo-viewer";
  viewer.setAttribute("aria-label", "Customer photos");

  const top = document.createElement("div");
  top.className = "photo-viewer-bar";
  const counter = document.createElement("span");
  counter.className = "photo-viewer-count";
  counter.setAttribute("aria-live", "polite");
  const zoomGroup = document.createElement("div");
  zoomGroup.className = "photo-viewer-zoom";
  zoomGroup.append(
    button("Zoom out", "−", "pv-zoom-out", () => setZoom(zoom - ZOOM_STEP)),
    button("Reset zoom", "100%", "pv-zoom-reset", () => setZoom(1)),
    button("Zoom in", "+", "pv-zoom-in", () => setZoom(zoom + ZOOM_STEP)),
  );
  top.append(counter, zoomGroup, button("Close photo", "✕", "pv-close", () => viewer.close()));

  const stage = document.createElement("div");
  stage.className = "photo-viewer-stage";
  const img = document.createElement("img");
  img.draggable = false;
  stage.append(img);

  const prev = button("Previous photo", "‹", "pv-nav pv-prev", () => show(index - 1));
  const next = button("Next photo", "›", "pv-nav pv-next", () => show(index + 1));
  stage.append(prev, next);

  viewer.append(top, stage);
  document.body.append(viewer);

  viewer.addEventListener("click", (e) => {
    if (e.target === viewer) viewer.close();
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
      viewer.querySelector(".photo-viewer-stage img").style.transition = "";
      dragStart = null;
      swipeStart = null;
    }
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
}

function clampPan() {
  const img = viewer.querySelector(".photo-viewer-stage img");
  const maxX = (img.offsetWidth * (zoom - 1)) / 2;
  const maxY = (img.offsetHeight * (zoom - 1)) / 2;
  panX = Math.max(-maxX, Math.min(maxX, panX));
  panY = Math.max(-maxY, Math.min(maxY, panY));
}

function apply() {
  clampPan();
  const img = viewer.querySelector(".photo-viewer-stage img");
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
  const img = viewer.querySelector(".photo-viewer-stage img");
  img.src = photos[index].src;
  img.alt = photos[index].alt || "";
  const many = photos.length > 1;
  viewer.querySelector(".photo-viewer-count").textContent = many ? `${index + 1} / ${photos.length}` : "";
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
