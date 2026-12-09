"use client";

import { useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";

const ASPECTS = [
  { label: "Square", value: 1 },
  { label: "Portrait 4:5", value: 4 / 5 },
  { label: "Landscape 4:3", value: 4 / 3 },
  { label: "Original", value: 0 },
] as const;

interface Props {
  file: File;
  onCancel: () => void;
  onApply: (cropped: File) => void;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image could not be opened."));
    img.src = src;
  });
}

// Draws the rotated image, then cuts out the selected area at full resolution.
async function cropImage(src: string, area: Area, rotation: number, name: string): Promise<File> {
  const image = await loadImage(src);
  const rad = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const boxW = image.naturalWidth * cos + image.naturalHeight * sin;
  const boxH = image.naturalWidth * sin + image.naturalHeight * cos;

  const rotated = document.createElement("canvas");
  rotated.width = Math.round(boxW);
  rotated.height = Math.round(boxH);
  const rctx = rotated.getContext("2d");
  if (!rctx) throw new Error("This browser could not edit the image.");
  rctx.translate(boxW / 2, boxH / 2);
  rctx.rotate(rad);
  rctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(area.width));
  out.height = Math.max(1, Math.round(area.height));
  const octx = out.getContext("2d");
  if (!octx) throw new Error("This browser could not edit the image.");
  octx.fillStyle = "#ffffff";
  octx.fillRect(0, 0, out.width, out.height);
  octx.drawImage(rotated, -Math.round(area.x), -Math.round(area.y));

  const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("This browser could not edit the image.");
  return new File([blob], name.replace(/\.[^.]*$/, "") + ".jpg", { type: "image/jpeg" });
}

export function PhotoCropper({ file, onCancel, onApply }: Props) {
  const [src, setSrc] = useState("");
  const [naturalAspect, setNaturalAspect] = useState(1);
  const [aspect, setAspect] = useState<number>(1);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const url = URL.createObjectURL(file);
    setSrc(url);
    setError("");
    loadImage(url)
      .then((img) => active && setNaturalAspect(img.naturalWidth / img.naturalHeight || 1))
      .catch(() => active && setError("This image could not be opened. Try a JPG, PNG or WebP file."));
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const effectiveAspect = aspect === 0
    ? (rotation % 180 === 0 ? naturalAspect : 1 / naturalAspect)
    : aspect;

  async function apply() {
    if (!area) return;
    setBusy(true);
    setError("");
    try {
      onApply(await cropImage(src, area, rotation, file.name));
    } catch (err) {
      setError(err instanceof Error ? err.message : "The photo could not be cropped.");
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-heading"
      style={{
        position: "fixed", inset: 0, zIndex: 1000, background: "rgba(10, 20, 30, 0.7)",
        display: "grid", placeItems: "center", padding: 16,
      }}
    >
      <div className="card" style={{ width: "min(720px, 100%)", display: "grid", gap: 14 }}>
        <h3 id="crop-heading" style={{ margin: 0 }}>Crop photo</h3>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.9rem" }}>
          Drag to position, use the slider to zoom. The website shows review photos in a circle,
          so Square works best.
        </p>

        <div style={{ position: "relative", height: "min(420px, 55vh)", background: "#111", borderRadius: 10, overflow: "hidden" }}>
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={effectiveAspect}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, pixels) => setArea(pixels)}
            />
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} role="group" aria-label="Crop shape">
          {ASPECTS.map((a) => (
            <button
              key={a.label}
              type="button"
              className={aspect === a.value ? "btn" : "btn btn-secondary"}
              aria-pressed={aspect === a.value}
              onClick={() => setAspect(a.value)}
            >
              {a.label}
            </button>
          ))}
          <button type="button" className="btn btn-secondary" onClick={() => setRotation((r) => (r + 90) % 360)}>
            Rotate 90°
          </button>
        </div>

        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontWeight: 700 }}>Zoom</span>
          <input
            type="range"
            min={1}
            max={4}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>

        {error && <p role="alert" style={{ margin: 0, color: "var(--danger)" }}>{error}</p>}

        <div className="toolbar" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={apply} disabled={busy || !area}>
            {busy ? "Saving..." : "Use this crop"}
          </button>
        </div>
      </div>
    </div>
  );
}
