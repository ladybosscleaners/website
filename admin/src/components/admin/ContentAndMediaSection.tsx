"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { API_BASE, apiRequest } from "@/lib/api";
import { AdminProfile, MediaFile, WebsiteContentItem } from "@/types/admin";

type ImageFit = "cover" | "contain";

// The fit choice travels with the image link as "#fit=contain" so no extra
// database column is needed; the homepage reads the same marker.
function splitImage(value: string | null | undefined): [string, ImageFit] {
  const m = (value || "").match(/^(.*?)#fit=(cover|contain)$/);
  return m ? [m[1], m[2] as ImageFit] : [value || "", "cover"];
}

function joinImage(url: string, fit: ImageFit): string | null {
  if (!url) return null;
  return fit === "contain" ? `${url}#fit=contain` : url;
}

const BANNER_KEY = "homepage-announcement";

function SitePreview({
  isBanner, title, description, imageUrl, fit, width, imageWidth, phone,
}: {
  isBanner: boolean; title: string; description: string; imageUrl: string;
  fit: ImageFit; width: number; imageWidth: number; phone: boolean;
}) {
  const img = imageUrl ? (
    <img
      src={imageUrl}
      alt=""
      style={{
        display: "block",
        width: isBanner ? imageWidth : "100%",
        flex: "none",
        aspectRatio: "16 / 9",
        objectFit: fit,
        borderRadius: isBanner ? 6 : 10,
        background: isBanner ? "transparent" : "#f4efe2",
      }}
    />
  ) : null;
  const words = description || "Your description will appear here.";
  if (isBanner) {
    return (
      <div
        style={{
          width, maxWidth: phone ? "100%" : undefined, display: "flex", flexWrap: phone ? "wrap" : "nowrap",
          alignItems: "center", gap: 12, padding: "10px 14px",
          borderRadius: 12, background: "#fff6d7", border: "1px solid #c59913", color: "#142f41", fontSize: "0.8rem",
        }}
      >
        {img}
        <p style={{ margin: 0, flex: 1, minWidth: 0 }}>
          <strong>{title ? `${title}: ` : ""}</strong>
          {words}
        </p>
        <span
          style={{
            flex: phone ? "1 0 100%" : "none", padding: "7px 13px", borderRadius: 30, textAlign: "center",
            background: "#fac522", color: "#172e3b", fontWeight: 700, whiteSpace: "nowrap",
          }}
        >
          Book now {"\u2192"}
        </span>
      </div>
    );
  }
  return (
    <div
      style={{
        width, maxWidth: phone ? "100%" : undefined, padding: 14, borderRadius: 16, background: "#fff",
        border: "1px solid #dadbd1", color: "#142f41", fontSize: "0.8rem",
      }}
    >
      {img}
      <strong style={{ display: "block", margin: "10px 0 4px", fontSize: "0.95rem" }}>{title || "Title"}</strong>
      <span style={{ whiteSpace: "pre-line" }}>{words}</span>
    </div>
  );
}

export function WebsiteContentSection() {
  const [items, setItems] = useState<WebsiteContentItem[]>([]);
  const [editing, setEditing] = useState<WebsiteContentItem | null>(null);
  const [sectionKey, setSectionKey] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [imageFit, setImageFit] = useState<ImageFit>("cover");

  async function uploadContentImage(file: File | undefined) {
    if (!file) return;
    setMessage("");
    setImageUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiRequest<{ public_url: string }>("/api/admin/media?bucket=site-media", {
        method: "POST",
        body: fd,
      });
      setImageUrl(res.public_url);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setImageUploading(false);
    }
  }
  const [isPublished, setIsPublished] = useState(false);
  const [previewItem, setPreviewItem] = useState<WebsiteContentItem | null>(null);
  const [message, setMessage] = useState("");

  const loadContent = useCallback(async () => {
    const res = await apiRequest<{ content: WebsiteContentItem[] }>("/api/admin/content");
    setItems(res.content);
  }, []);

  useEffect(() => {
    loadContent().catch((err) => setMessage(err.message));
  }, [loadContent]);

  function resetForm() {
    setEditing(null);
    setSectionKey("");
    setTitle("");
    setDescription("");
    setImageUrl("");
    setImageFit("cover");
    setIsPublished(false);
  }

  function startEdit(item: WebsiteContentItem) {
    setEditing(item);
    setSectionKey(item.section_key);
    setTitle(item.title);
    setDescription(item.description || "");
    const [url, fit] = splitImage(item.image_url);
    setImageUrl(url);
    setImageFit(fit);
    setIsPublished(item.is_published);
    setMessage("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    try {
      if (editing) {
        await apiRequest(`/api/admin/content/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title,
            description,
            image_url: joinImage(imageUrl, imageFit),
            is_published: isPublished,
          }),
        });
        setMessage("Changes saved.");
      } else {
        await apiRequest("/api/admin/content", {
          method: "POST",
          body: JSON.stringify({
            // Cards get a unique, time-based key so any number can exist;
            // the homepage lists them newest first.
            section_key: sectionKey.trim() === BANNER_KEY ? BANNER_KEY : `update-${Date.now()}`,
            title,
            description,
            image_url: joinImage(imageUrl, imageFit),
            is_published: isPublished,
          }),
        });
        setMessage("Saved.");
      }
      resetForm();
      await loadContent();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to save content.");
    }
  }

  async function togglePublish(item: WebsiteContentItem) {
    setMessage("");
    try {
      await apiRequest(`/api/admin/content/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !item.is_published }),
      });
      await loadContent();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to update publish state.");
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this content entry?")) return;
    setMessage("");
    try {
      await apiRequest(`/api/admin/content/${id}`, { method: "DELETE" });
      if (editing?.id === id) resetForm();
      await loadContent();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to delete content.");
    }
  }

  return (
    <section style={{ display: "grid", gap: 18 }}>
      {message && <p role="status">{message}</p>}
      <form className="card" onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
        <h3 style={{ margin: 0 }}>
          {editing
            ? editing.section_key === BANNER_KEY
              ? "Edit Top Banner"
              : "Edit Latest Update"
            : "Add Website Content"}
        </h3>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.9rem" }}>
          Add as many <em>Latest updates</em> cards as you like. The homepage has one top banner; to
          change it, edit the existing banner in the list below.
        </p>
        <div className="form-grid">
          <label>
            Where it appears *
            <select
              className="input"
              disabled={Boolean(editing)}
              value={sectionKey.trim() === BANNER_KEY ? BANNER_KEY : ""}
              onChange={(e) => setSectionKey(e.target.value)}
            >
              <option value="">Latest updates card</option>
              <option
                value={BANNER_KEY}
                disabled={!editing && items.some((i) => i.section_key === BANNER_KEY)}
              >
                {!editing && items.some((i) => i.section_key === BANNER_KEY)
                  ? "Top banner (already added, edit it below)"
                  : "Top banner on the homepage"}
              </option>
            </select>
          </label>
          <label>
            Title *
            <input
              className="input"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <div style={{ display: "grid", gap: 6, alignContent: "start" }}>
            <span>Image (optional)</span>
            <label
              htmlFor="content-image-file"
              onDragOver={(e) => {
                e.preventDefault();
                if (!imageUploading) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (imageUploading) return;
                const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith("image/"));
                if (file) void uploadContentImage(file);
                else setMessage("Drop a JPG, PNG or WebP image.");
              }}
              style={{
                position: "relative",
                display: "grid",
                placeItems: "center",
                aspectRatio: "16 / 9",
                padding: imageUrl && !imageUploading ? 0 : 16,
                border: `2px dashed ${dragging ? "var(--teal)" : "var(--border)"}`,
                borderRadius: 10,
                background: dragging ? "#e1f0ee" : "var(--tint)",
                overflow: "hidden",
                cursor: imageUploading ? "progress" : "pointer",
                transition: "border-color .15s, background-color .15s",
              }}
            >
              <input
                id="content-image-file"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                disabled={imageUploading}
                style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  void uploadContentImage(file);
                }}
              />
              {imageUploading ? (
                <span style={{ color: "var(--muted)", fontWeight: 600 }}>Uploading...</span>
              ) : imageUrl ? (
                <>
                  <img
                    src={imageUrl}
                    alt="Selected content image"
                    style={{
                      display: "block", width: "100%", height: "100%", objectFit: imageFit,
                      background: sectionKey.trim() === BANNER_KEY ? "#fff6d7" : "#f4efe2",
                    }}
                  />
                  <span
                    style={{
                      position: "absolute", bottom: 8, left: 8, padding: "3px 8px", borderRadius: 6,
                      background: "#142f41cc", color: "#fff", fontSize: "0.75rem", fontWeight: 600,
                    }}
                  >
                    Drop or click to replace
                  </span>
                </>
              ) : (
                <span style={{ display: "grid", gap: 4, textAlign: "center", color: "var(--muted)" }}>
                  <strong style={{ color: "var(--navy)" }}>{dragging ? "Drop the image here" : "Drag & drop an image here"}</strong>
                  <span style={{ fontSize: "0.85rem" }}>or click to choose a file</span>
                </span>
              )}
            </label>
            {imageUrl && !imageUploading && (
              <div style={{ display: "grid", gap: 8 }}>
                <div role="group" aria-label="Image fit" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {([
                    ["cover", "Fill frame (crops edges)"],
                    ["contain", "Show whole image"],
                  ] as [ImageFit, string][]).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={imageFit === value}
                      onClick={() => setImageFit(value)}
                      style={{
                        padding: "6px 12px", borderRadius: 999, font: "inherit", fontSize: "0.82rem", fontWeight: 600,
                        cursor: "pointer",
                        border: `1.5px solid ${imageFit === value ? "var(--teal)" : "var(--border)"}`,
                        background: imageFit === value ? "var(--teal)" : "#fff",
                        color: imageFit === value ? "#fff" : "var(--navy)",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div>
                  <button type="button" className="btn btn-secondary" onClick={() => setImageUrl("")}>
                    Remove image
                  </button>
                </div>
              </div>
            )}
            <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
              This box is the exact frame used on the website (16:9 landscape, same on phone and desktop).
              Best size 1600 × 900 px. JPG, PNG or WebP up to 5 MB.
            </span>
          </div>
        </div>
        <label>
          Description
          <textarea
            className="input"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <div style={{ display: "grid", gap: 10, padding: 14, borderRadius: 10, background: "var(--tint)" }}>
          <strong style={{ fontSize: "0.95rem" }}>
            How it will look on the website
            <span style={{ fontWeight: 400, color: "var(--muted)" }}>
              {sectionKey.trim() === BANNER_KEY ? " (banner at the top of the homepage)" : " (card under \u201cLatest updates\u201d)"}
            </span>
          </strong>
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "flex-start" }}>
            {([
              ["Desktop", sectionKey.trim() === BANNER_KEY ? 560 : 400, 160],
              ["Phone", 300, 96],
            ] as [string, number, number][]).map(([label, width, imageWidth]) => (
              <div key={label} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, maxWidth: "100%" }}>
                <span style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--muted)" }}>
                  {label}
                </span>
                <div className={label === "Desktop" ? "desktop-preview" : undefined}>
                <SitePreview
                  isBanner={sectionKey.trim() === BANNER_KEY}
                  title={title}
                  description={description}
                  imageUrl={imageUploading ? "" : imageUrl}
                  fit={imageFit}
                  width={width}
                  imageWidth={imageWidth}
                  phone={label === "Phone"}
                />
                </div>
              </div>
            ))}
          </div>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
          <span>Publish on website</span>
        </label>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <button type="submit" className="btn">
            {editing ? "Update Content" : "Save Content Entry"}
          </button>
          {editing && (
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {previewItem && (
        <div className="card" style={{ borderColor: "var(--teal)" }}>
          <strong>Preview: {previewItem.title}</strong>
          <p>{previewItem.description}</p>
          {previewItem.image_url && (
            <img
              src={previewItem.image_url}
              alt={previewItem.title}
              style={{ maxWidth: 260, borderRadius: 10 }}
            />
          )}
          <div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setPreviewItem(null)}
            >
              Close Preview
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gap: 12 }}>
        {items.map((item) => (
          <article key={item.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <div>
                <strong>{item.title}</strong>{" "}
                <span style={{ color: "var(--muted)" }}>
                  ({item.section_key === BANNER_KEY ? "Top banner" : "Latest updates card"})
                </span>
              </div>
              <span className={`badge ${item.is_published ? "badge-approved" : ""}`}>
                {item.is_published ? "Published" : "Draft"}
              </span>
            </div>
            <p>{item.description}</p>
            <div className="toolbar" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => startEdit(item)}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPreviewItem(item)}
              >
                Preview
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => togglePublish(item)}
              >
                {item.is_published ? "Unpublish" : "Publish"}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => remove(item.id)}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
        {items.length === 0 && <div className="card">No dynamic content entries yet.</div>}
      </div>
    </section>
  );
}

export function MediaSection() {
  const [bucket, setBucket] = useState<"site-media" | "testimonial-photos">("site-media");
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  const loadFiles = useCallback(async () => {
    const res = await apiRequest<{ files: MediaFile[] }>(`/api/admin/media?bucket=${bucket}`);
    setFiles(res.files);
  }, [bucket]);

  useEffect(() => {
    loadFiles().catch((err) => setMessage(err.message));
  }, [loadFiles]);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setMessage("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      await apiRequest(`/api/admin/media?bucket=${bucket}`, {
        method: "POST",
        body: fd,
      });
      await loadFiles();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function removeFile(path: string) {
    if (!window.confirm(`Delete ${path}?`)) return;
    setMessage("");
    try {
      await apiRequest(
        `/api/admin/media?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(path)}`,
        { method: "DELETE" },
      );
      await loadFiles();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <section>
      {message && <p role="alert">{message}</p>}
      <div className="toolbar">
        <select
          className="input"
          style={{ maxWidth: 220 }}
          value={bucket}
          onChange={(e) => setBucket(e.target.value as "site-media" | "testimonial-photos")}
        >
          <option value="site-media">site-media</option>
          <option value="testimonial-photos">testimonial-photos</option>
        </select>
        <input
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={(e) => handleUpload(e.target.files?.[0])}
        />
        {uploading && <span>Uploading...</span>}
      </div>
      <div className="stats-grid">
        {files.map((f) => (
          <article key={f.name} className="card">
            <img
              src={f.public_url}
              alt={f.name}
              style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 10 }}
            />
            <p style={{ fontSize: "0.85rem", wordBreak: "break-all" }}>{f.name}</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => navigator.clipboard?.writeText(f.public_url)}
              >
                Copy URL
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => removeFile(f.name)}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
        {files.length === 0 && <div className="card">No files in {bucket}.</div>}
      </div>
    </section>
  );
}

export function SettingsSection({ admin }: { admin: AdminProfile }) {
  return (
    <section className="card" style={{ display: "grid", gap: 10 }}>
      <h3 style={{ margin: 0 }}>Administrator Account</h3>
      <p style={{ margin: 0 }}>
        <strong>Name:</strong> {admin.full_name || "Administrator"}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Email:</strong> {admin.email}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Role:</strong> {admin.role}
      </p>
      <p style={{ margin: 0 }}>
        <strong>Data source:</strong> <code>{API_BASE}</code>
      </p>
    </section>
  );
}
