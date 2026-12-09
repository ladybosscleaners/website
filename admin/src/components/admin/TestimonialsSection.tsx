"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
import { apiRequest } from "@/lib/api";
import { CLEANING_SERVICES, Testimonial } from "@/types/admin";
import { PhotoCropper } from "./PhotoCropper";

interface Props {
  mode: "list" | "add";
  onDoneAdd: () => void;
  onChanged: () => void;
}

export function TestimonialsSection({ mode, onDoneAdd, onChanged }: Props) {
  const [items, setItems] = useState<Testimonial[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Testimonial | null>(null);

  // Add / Edit form state
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const emailInput = useRef<HTMLInputElement>(null);
  const [customerLocation, setCustomerLocation] = useState("");
  const [serviceType, setServiceType] = useState<string>(CLEANING_SERVICES[0]);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [reviewDate, setReviewDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [originalPhoto, setOriginalPhoto] = useState<File | null>(null);
  const [cleaningPhotos, setCleaningPhotos] = useState<{ path: string; url: string }[]>([]);
  const [uploadingCleaning, setUploadingCleaning] = useState("");

  useEffect(() => {
    setMessage("");
  }, [mode]);

  const loadTestimonials = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await apiRequest<{ testimonials: Testimonial[] }>(
        `/api/admin/testimonials?${params.toString()}`,
      );
      setItems(res.testimonials);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to load testimonials.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    if (mode === "list") {
      loadTestimonials();
    }
  }, [mode, loadTestimonials]);

  function resetForm() {
    setEditing(null);
    setCustomerName("");
    setCustomerEmail("");
    setEmailError("");
    setCustomerLocation("");
    setServiceType(CLEANING_SERVICES[0]);
    setRating(5);
    setReview("");
    setReviewDate(new Date().toISOString().slice(0, 10));
    setImageUrl(null);
    setImagePath(null);
    setOriginalPhoto(null);
    setCropFile(null);
    setCleaningPhotos([]);
  }

  function startEdit(item: Testimonial) {
    setEditing(item);
    setCustomerName(item.customer_name);
    setCustomerEmail(item.customer_email || "");
    setCustomerLocation(item.customer_location || "");
    setServiceType(item.service_type);
    setRating(item.rating);
    setReview(item.review);
    setReviewDate(item.review_date || new Date().toISOString().slice(0, 10));
    setImageUrl(item.image_url);
    setImagePath(item.image_path);
    setOriginalPhoto(null);
    setCleaningPhotos(
      (item.photos ?? []).map((path, i) => ({ path, url: item.photo_urls?.[i] ?? "" })),
    );
  }

  async function addCleaningPhotos(files: File[]) {
    setMessage("");
    const room = 6 - cleaningPhotos.length;
    if (room <= 0) {
      setMessage("You can add up to 6 cleaning photos.");
      return;
    }
    const chosen = files.slice(0, room);
    const added: { path: string; url: string }[] = [];
    try {
      for (const [i, file] of chosen.entries()) {
        setUploadingCleaning(`Uploading photo ${i + 1} of ${chosen.length}...`);
        const fd = new FormData();
        fd.append("file", file);
        added.push(
          await apiRequest<{ path: string; url: string }>(
            "/api/admin/testimonials/upload-cleaning-photo",
            { method: "POST", body: fd },
          ),
        );
      }
      if (files.length > room) setMessage(`Only ${room} more photo${room === 1 ? "" : "s"} could be added (6 maximum).`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      if (added.length) setCleaningPhotos((prev) => [...prev, ...added].slice(0, 6));
      setUploadingCleaning("");
    }
  }

  function choosePhoto(file: File | undefined) {
    if (!file) return;
    setMessage("");
    setOriginalPhoto(file);
    setCropFile(file);
  }

  async function recropPhoto() {
    setMessage("");
    if (originalPhoto) {
      setCropFile(originalPhoto);
      return;
    }
    if (!imageUrl) return;
    try {
      const res = await fetch(imageUrl);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const file = new File([blob], "photo.jpg", { type: blob.type || "image/jpeg" });
      setOriginalPhoto(file);
      setCropFile(file);
    } catch {
      setMessage("This photo could not be opened for cropping. Choose the file again.");
    }
  }

  async function handlePhotoUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setMessage("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiRequest<{ image_url: string; image_path: string }>(
        "/api/admin/testimonials/upload-photo",
        { method: "POST", body: fd },
      );
      setImageUrl(res.image_url);
      setImagePath(res.image_path);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function submitForm(e: FormEvent, publishNow: boolean) {
    e.preventDefault();
    setMessage("");
    const email = customerEmail.trim();
    if (email && (email.length > 254 || !EMAIL_RE.test(email))) {
      setEmailError("This email address isn't complete (for example name@gmail.com). Fix it or leave the box empty.");
      emailInput.current?.focus();
      return;
    }
    setEmailError("");
    const payload = {
      customer_name: customerName,
      customer_email: customerEmail,
      customer_location: customerLocation,
      service_type: serviceType,
      rating,
      review,
      review_date: reviewDate,
      image_url: imageUrl,
      image_path: imagePath,
      photo_consent: Boolean(imageUrl),
      photos: cleaningPhotos.map((p) => p.path),
      status: publishNow ? "approved" : "draft",
      is_published: publishNow,
    };

    try {
      if (editing) {
        await apiRequest(`/api/admin/testimonials/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setMessage("Testimonial updated.");
        resetForm();
        await loadTestimonials();
      } else {
        await apiRequest("/api/admin/testimonials", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        resetForm();
        onChanged();
        onDoneAdd();
      }
      onChanged();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Save failed.");
    }
  }

  async function updateStatus(
    item: Testimonial,
    status: Testimonial["status"],
    is_published: boolean,
  ) {
    setMessage("");
    try {
      await apiRequest(`/api/admin/testimonials/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, is_published }),
      });
      const photoCount = customerPhotoCount(item);
      if (
        is_published &&
        photoCount > 0 &&
        !customerPhotosShown(item) &&
        window.confirm(
          `This review is now published. Also show the customer's ${photoCount} photo${photoCount === 1 ? "" : "s"} on the website?`,
        )
      ) {
        await apiRequest(`/api/admin/testimonials/${item.id}/show-photos`, { method: "POST" });
        setMessage("Review and photos are now on the website.");
      }
      await loadTestimonials();
      onChanged();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Update failed.");
    }
  }

  const customerPhotoCount = (item: Testimonial) =>
    (item.submitted_photos?.length ?? 0) + (item.submitted_profile_photo ? 1 : 0);
  const customerPhotosShown = (item: Testimonial) =>
    (item.photos?.length ?? 0) > 0 || Boolean(item.submitted_profile_photo && item.image_url);

  async function setPhotosShown(item: Testimonial, show: boolean) {
    setMessage(show ? "Publishing photos..." : "Hiding photos...");
    try {
      await apiRequest(`/api/admin/testimonials/${item.id}/${show ? "show-photos" : "hide-photos"}`, {
        method: "POST",
      });
      setMessage(show ? "Photos are now shown on the website." : "Photos are hidden from the website.");
      await loadTestimonials();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not update the photos.");
    }
  }

  async function deleteItem(id: string) {
    if (!window.confirm("Permanently delete this testimonial?")) return;
    try {
      await apiRequest(`/api/admin/testimonials/${id}`, { method: "DELETE" });
      await loadTestimonials();
      onChanged();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  if (mode === "add" || editing) {
    return (
      <section className="card">
        <h2>{editing ? "Edit Testimonial" : "Add Testimonial"}</h2>
        {message && <p role="alert">{message}</p>}
        <form onSubmit={(e) => submitForm(e, true)} style={{ display: "grid", gap: 14 }}>
          <div className="form-grid">
            <label>
              Customer Name *
              <input
                className="input"
                required
                maxLength={100}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </label>
            <label>
              Customer Email (private)
              <input
                ref={emailInput}
                className="input"
                type="email"
                maxLength={254}
                value={customerEmail}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? "customer-email-error" : undefined}
                style={emailError ? { borderColor: "var(--danger)", boxShadow: "0 0 0 1px var(--danger)" } : undefined}
                onChange={(e) => {
                  setCustomerEmail(e.target.value);
                  if (emailError) setEmailError("");
                }}
              />
              {emailError && (
                <span id="customer-email-error" role="alert" style={{ color: "var(--danger)", fontSize: "0.85rem", fontWeight: 600 }}>
                  {emailError}
                </span>
              )}
            </label>
            <label>
              Customer Location
              <input
                className="input"
                maxLength={100}
                value={customerLocation}
                onChange={(e) => setCustomerLocation(e.target.value)}
                placeholder="Chicago, IL"
              />
            </label>
            <label>
              Cleaning Service *
              <select
                className="input"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
              >
                {CLEANING_SERVICES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Star Rating (1–5) *
              <select
                className="input"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "Star" : "Stars"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Review Date *
              <input
                className="input"
                type="date"
                required
                value={reviewDate}
                onChange={(e) => setReviewDate(e.target.value)}
              />
            </label>
          </div>

          <label>
            Customer Review *
            <textarea
              className="input"
              rows={4}
              required
              maxLength={1500}
              value={review}
              onChange={(e) => setReview(e.target.value)}
            />
          </label>

          <div>
            <label>
              Customer Profile Photo (optional)
              <input
                className="input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  choosePhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {uploading && <p>Uploading photo...</p>}
            {imageUrl && (
              <div style={{ marginTop: 10, display: "flex", gap: 12, alignItems: "center" }}>
                <img
                  src={imageUrl}
                  alt="Customer preview"
                  style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 10 }}
                />
                <button type="button" className="btn btn-secondary" onClick={recropPhoto}>
                  Crop Photo
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setImageUrl(null);
                    setImagePath(null);
                    setOriginalPhoto(null);
                  }}
                >
                  Remove Photo
                </button>
              </div>
            )}
            {cropFile && (
              <PhotoCropper
                file={cropFile}
                onCancel={() => setCropFile(null)}
                onApply={(cropped) => {
                  setCropFile(null);
                  void handlePhotoUpload(cropped);
                }}
              />
            )}
          </div>

          <div>
            <label>
              Cleaning Photos (optional, up to 6)
              <input
                className="input"
                type="file"
                multiple
                disabled={Boolean(uploadingCleaning) || cleaningPhotos.length >= 6}
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length) void addCleaningPhotos(files);
                }}
              />
            </label>
            <p style={{ margin: "6px 0 0", fontSize: "0.85rem", color: "var(--muted)" }}>
              Select several photos at once (hold Ctrl or Shift). They appear under the review on the
              website once it is published.
            </p>
            {uploadingCleaning && <p>{uploadingCleaning}</p>}
            {cleaningPhotos.length > 0 && (
              <div style={{ marginTop: 10, display: "flex", gap: 12, flexWrap: "wrap" }}>
                {cleaningPhotos.map((photo, i) => (
                  <div key={photo.path} style={{ position: "relative" }}>
                    <img
                      src={photo.url}
                      alt={`Cleaning photo ${i + 1}`}
                      style={{ width: 88, height: 88, objectFit: "cover", borderRadius: 10, display: "block" }}
                    />
                    <button
                      type="button"
                      aria-label={`Remove cleaning photo ${i + 1}`}
                      title="Remove"
                      onClick={() => setCleaningPhotos((prev) => prev.filter((p) => p.path !== photo.path))}
                      style={{
                        position: "absolute", top: -8, right: -8, width: 26, height: 26, padding: 0,
                        borderRadius: "50%", border: "2px solid #fff", background: "#142f41",
                        color: "#fff", cursor: "pointer", lineHeight: 1, fontSize: 14,
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="toolbar">
            <button type="submit" className="btn" disabled={Boolean(uploadingCleaning) || uploading}>
              Publish
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={Boolean(uploadingCleaning) || uploading}
              onClick={(e) => submitForm(e, false)}
            >
              Save as Draft
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                resetForm();
                if (mode === "add") onDoneAdd();
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section>
      <div className="toolbar">
        <input
          className="input"
          style={{ maxWidth: 280 }}
          placeholder="Search customer, service, review..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input"
          style={{ maxWidth: 180 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="draft">Draft</option>
        </select>
        <button type="button" className="btn btn-secondary" onClick={loadTestimonials}>
          Refresh
        </button>
      </div>

      {message && <p role="status">{message}</p>}
      {loading ? (
        <p>Loading testimonials...</p>
      ) : items.length === 0 ? (
        <div className="card">No testimonials found.</div>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {items.map((item) => (
            <article key={item.id} className="card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <div>
                  <strong>{item.customer_name}</strong>{" "}
                  <span style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                    ({item.display_name}) · {item.customer_email || "No email"} ·{" "}
                    {item.customer_location || "No location"}
                  </span>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className={`badge badge-${item.status}`}>{item.status}</span>
                  {item.is_published && <span className="badge badge-approved">Published</span>}
                </div>
              </div>

              <p style={{ margin: "8px 0", color: "var(--teal)", fontWeight: 700 }}>
                {item.service_type} · {"★".repeat(item.rating)}
                {"☆".repeat(5 - item.rating)} · {item.review_date}
              </p>

              <p style={{ margin: "8px 0", whiteSpace: "pre-line" }}>{item.review}</p>

              {item.image_url && (
                <div style={{ margin: "10px 0" }}>
                  <img
                    src={item.image_url}
                    alt={`Photo from ${item.customer_name}`}
                    style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 10 }}
                  />
                  <span style={{ display: "block", fontSize: "0.8rem", color: "var(--muted)" }}>
                    Photo consent: {item.photo_consent ? "Yes" : "No"}
                  </span>
                </div>
              )}

              {customerPhotoCount(item) > 0 && (
                <div style={{ margin: "12px 0", display: "grid", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: "0.95rem" }}>
                      Customer photos ({customerPhotoCount(item)})
                    </strong>
                    {customerPhotosShown(item) ? (
                      <span className="badge badge-approved">Shown on website</span>
                    ) : (
                      <span className="badge badge-draft">Hidden</span>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    {item.submitted_profile_url && (
                      <a href={item.submitted_profile_url} target="_blank" rel="noopener noreferrer" title="Profile photo">
                        <img
                          src={item.submitted_profile_url}
                          alt={`Profile photo from ${item.customer_name}`}
                          style={{ width: 72, height: 72, objectFit: "cover", borderRadius: "50%", display: "block" }}
                        />
                      </a>
                    )}
                    {(item.submitted_photo_urls ?? []).map((url, i) => (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                        <img
                          src={url}
                          alt={`Customer photo ${i + 1} from ${item.customer_name}`}
                          style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 10, display: "block" }}
                        />
                      </a>
                    ))}
                  </div>
                  <div>
                    {customerPhotosShown(item) ? (
                      <button type="button" className="btn btn-secondary" onClick={() => setPhotosShown(item, false)}>
                        Hide photos from website
                      </button>
                    ) : (
                      <button type="button" className="btn btn-secondary" onClick={() => setPhotosShown(item, true)}>
                        Show photos on website
                      </button>
                    )}
                  </div>
                  {!item.is_published && customerPhotosShown(item) && (
                    <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                      Photos appear once the review itself is published.
                    </span>
                  )}
                </div>
              )}

              {!(item.submitted_photos?.length) && (item.photo_urls?.length ?? 0) > 0 && (
                <div style={{ margin: "12px 0", display: "grid", gap: 8 }}>
                  <strong style={{ fontSize: "0.95rem" }}>Cleaning photos ({item.photo_urls!.length})</strong>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {item.photo_urls!.map((url, i) => (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                        <img
                          src={url}
                          alt={`Cleaning photo ${i + 1} for ${item.customer_name}`}
                          style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 10, display: "block" }}
                        />
                      </a>
                    ))}
                  </div>
                  <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                    Shown with the review when it is published. Use Edit to add or remove photos.
                  </span>
                </div>
              )}

              <div className="toolbar" style={{ marginTop: 12, marginBottom: 0 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => updateStatus(item, "approved", true)}
                >
                  Approve & Publish
                </button>
                {item.is_published && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => updateStatus(item, "approved", false)}
                  >
                    Unpublish
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => updateStatus(item, "rejected", false)}
                >
                  Reject
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => startEdit(item)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => deleteItem(item.id)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
