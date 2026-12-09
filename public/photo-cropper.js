// Round profile-photo cropper: drag to position, zoom (slider, wheel, pinch), rotate.
// Usage: const file = await cropProfilePhoto(originalFile)  -> cropped JPEG File, or null if cancelled.

const OUTPUT_SIZE = 800;
const MAX_SOURCE_SIDE = 2400;
const MAX_ZOOM = 4;

const STYLES = `
.photo-cropper {
  width: min(94vw, 440px); max-width: none; padding: 0; border: 0; border-radius: 16px;
  background: #fff; color: #142f41; box-shadow: 0 24px 60px #0006;
  font: 1rem/1.4 "DM Sans", Arial, sans-serif;
}
.photo-cropper::backdrop { background: #0b1620c7; }
.photo-cropper .pc-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 10px; }
.photo-cropper .pc-head h2 { margin: 0; font-size: 1.05rem; letter-spacing: -.01em; }
.photo-cropper .pc-stage {
  position: relative; width: 100%; aspect-ratio: 1; overflow: hidden;
  background: #101c25; touch-action: none; cursor: grab;
}
.photo-cropper .pc-stage.pc-dragging { cursor: grabbing; }
.photo-cropper .pc-stage img {
  position: absolute; left: 50%; top: 50%; max-width: none; user-select: none; pointer-events: none;
}
.photo-cropper .pc-mask {
  position: absolute; inset: 8%; border-radius: 50%; pointer-events: none;
  box-shadow: 0 0 0 9999px #101c25b3; outline: 2px solid #ffffffcc;
}
.photo-cropper .pc-tools { display: flex; align-items: center; gap: 10px; padding: 12px 16px 4px; }
.photo-cropper .pc-tools input[type="range"] { flex: 1; min-width: 0; accent-color: #146780; margin: 0; padding: 0; border: 0; }
.photo-cropper .pc-hint { margin: 2px 16px 0; color: #5b7079; font-size: .82rem; }
.photo-cropper .pc-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 14px 16px 16px; }
.photo-cropper button {
  all: unset; box-sizing: border-box; display: inline-grid; place-items: center;
  min-height: 36px; padding: 0 14px; border-radius: 9px; font: inherit; font-size: .92rem;
  font-weight: 700; cursor: pointer; transition: background-color .12s;
}
.photo-cropper .pc-icon { width: 36px; padding: 0; color: #355766; }
.photo-cropper .pc-icon svg { width: 18px; height: 18px; display: block; }
.photo-cropper .pc-icon:hover, .photo-cropper .pc-secondary:hover { background: #eef2f1; }
.photo-cropper .pc-secondary { color: #142f41; }
.photo-cropper .pc-primary { background: #fac522; color: #172e3b; }
.photo-cropper .pc-primary:hover { background: #efb60a; }
.photo-cropper button:focus-visible { outline: 2px solid #146780; outline-offset: 2px; }
`;

const svg = (path) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function iconButton(label, path, onClick) {
  const b = el("button", { type: "button", className: "pc-icon", title: label });
  b.innerHTML = svg(path);
  b.setAttribute("aria-label", label);
  b.addEventListener("click", onClick);
  return b;
}

async function loadSource(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SOURCE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = el("canvas", {
    width: Math.max(1, Math.round(bitmap.width * scale)),
    height: Math.max(1, Math.round(bitmap.height * scale)),
  });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

function rotate90(source) {
  const canvas = el("canvas", { width: source.height, height: source.width });
  const ctx = canvas.getContext("2d");
  ctx.translate(canvas.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(source, 0, 0);
  return canvas;
}

export function cropProfilePhoto(file) {
  return new Promise(async (resolve, reject) => {
    let source;
    try {
      source = await loadSource(file);
    } catch {
      reject(new Error("This photo could not be opened. Please use a JPG, PNG or WebP photo."));
      return;
    }

    if (!document.getElementById("photo-cropper-styles")) {
      document.head.append(el("style", { id: "photo-cropper-styles", textContent: STYLES }));
    }

    const img = el("img", { alt: "", draggable: false });
    const mask = el("div", { className: "pc-mask" });
    const stage = el("div", { className: "pc-stage" }, [img, mask]);
    const zoomInput = el("input", { type: "range", min: "1", max: String(MAX_ZOOM), step: "0.01", value: "1" });
    zoomInput.setAttribute("aria-label", "Zoom");
    const dialog = el("dialog", { className: "photo-cropper" });
    dialog.setAttribute("aria-label", "Crop profile photo");

    let zoom = 1;
    let offX = 0;
    let offY = 0;
    let settled = false;

    const stageSize = () => stage.clientWidth;
    const circle = () => stageSize() * 0.84; // matches the 8% inset of the mask
    const baseScale = () => circle() / Math.min(source.width, source.height);

    function clamp() {
      const s = baseScale() * zoom;
      const maxX = Math.max(0, (source.width * s - circle()) / 2);
      const maxY = Math.max(0, (source.height * s - circle()) / 2);
      offX = Math.max(-maxX, Math.min(maxX, offX));
      offY = Math.max(-maxY, Math.min(maxY, offY));
    }

    function render() {
      clamp();
      const s = baseScale() * zoom;
      img.style.width = `${source.width * s}px`;
      img.style.height = `${source.height * s}px`;
      img.style.transform = `translate(calc(-50% + ${offX}px), calc(-50% + ${offY}px))`;
      zoomInput.value = String(zoom);
    }

    function setZoom(value) {
      const next = Math.max(1, Math.min(MAX_ZOOM, value));
      const ratio = next / zoom;
      offX *= ratio;
      offY *= ratio;
      zoom = next;
      render();
    }

    function showSource() {
      if (img.src) URL.revokeObjectURL(img.src);
      source.toBlob((blob) => {
        img.src = URL.createObjectURL(blob);
        render();
      }, "image/jpeg", 0.92);
    }

    function finish(result) {
      if (settled) return;
      settled = true;
      if (img.src) URL.revokeObjectURL(img.src);
      dialog.close();
      dialog.remove();
      resolve(result);
    }

    async function apply() {
      const s = baseScale() * zoom;
      const size = circle() / s;
      const sx = source.width / 2 - offX / s - size / 2;
      const sy = source.height / 2 - offY / s - size / 2;
      const out = el("canvas", { width: OUTPUT_SIZE, height: OUTPUT_SIZE });
      const ctx = out.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.drawImage(source, sx, sy, size, size, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      const blob = await new Promise((r) => out.toBlob(r, "image/jpeg", 0.9));
      finish(blob ? new File([blob], "profile.jpg", { type: "image/jpeg" }) : null);
    }

    // Drag, pinch and wheel.
    const pointers = new Map();
    let drag = null;
    let pinch = null;
    stage.addEventListener("pointerdown", (e) => {
      stage.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
        drag = null;
      } else {
        drag = { x: e.clientX, y: e.clientY, offX, offY };
        stage.classList.add("pc-dragging");
      }
    });
    stage.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        setZoom((pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.dist);
      } else if (drag) {
        offX = drag.offX + (e.clientX - drag.x);
        offY = drag.offY + (e.clientY - drag.y);
        render();
      }
    });
    const end = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (!pointers.size) {
        drag = null;
        stage.classList.remove("pc-dragging");
      }
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
    stage.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
      },
      { passive: false },
    );
    zoomInput.addEventListener("input", () => setZoom(Number(zoomInput.value)));

    const rotate = iconButton("Rotate", '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', () => {
      source = rotate90(source);
      offX = 0;
      offY = 0;
      showSource();
    });
    const zoomOut = iconButton("Zoom out", '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M20 20l-4-4"/>', () => setZoom(zoom - 0.25));
    const zoomIn = iconButton("Zoom in", '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6M20 20l-4-4"/>', () => setZoom(zoom + 0.25));
    const close = iconButton("Cancel", '<path d="M6 6l12 12M18 6L6 18"/>', () => finish(null));
    const cancel = el("button", { type: "button", className: "pc-secondary", textContent: "Cancel" });
    cancel.addEventListener("click", () => finish(null));
    const done = el("button", { type: "button", className: "pc-primary", textContent: "Use photo" });
    done.addEventListener("click", apply);

    dialog.append(
      el("div", { className: "pc-head" }, [el("h2", { textContent: "Crop profile photo" }), close]),
      stage,
      el("div", { className: "pc-tools" }, [zoomOut, zoomInput, zoomIn, rotate]),
      el("p", { className: "pc-hint", textContent: "Drag to position your face inside the circle." }),
      el("div", { className: "pc-actions" }, [cancel, done]),
    );
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      finish(null);
    });
    document.body.append(dialog);
    dialog.showModal();
    window.addEventListener("resize", render);
    dialog.addEventListener("close", () => window.removeEventListener("resize", render), { once: true });
    showSource();
  });
}
