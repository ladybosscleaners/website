"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { BOOKING_STATUSES, BookingRequest } from "@/types/admin";

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  booked: "Booked",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_BADGE: Record<string, string> = {
  new: "badge-new",
  contacted: "badge-under_review",
  booked: "badge-shortlisted",
  completed: "badge-approved",
  cancelled: "badge-rejected",
};

const label = { fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--muted)" } as const;

export function BookingRequestsSection({ onChanged }: { onChanged?: () => void }) {
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);
    const res = await apiRequest<{ bookings: BookingRequest[] }>(`/api/admin/bookings?${params}`);
    setBookings(res.bookings);
    setLoaded(true);
  }, [search, status]);

  useEffect(() => {
    load().catch((err) => setMessage(err instanceof Error ? err.message : "Could not load booking requests."));
  }, [load]);

  async function update(id: string, body: Partial<Pick<BookingRequest, "status" | "admin_notes">>, done?: string) {
    setMessage("");
    try {
      await apiRequest(`/api/admin/bookings/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      if (done) setMessage(done);
      await load();
      onChanged?.();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function remove(b: BookingRequest) {
    if (!window.confirm(`Delete the booking request from ${b.customer_name}? This cannot be undone.`)) return;
    setMessage("");
    try {
      await apiRequest(`/api/admin/bookings/${b.id}`, { method: "DELETE" });
      await load();
      onChanged?.();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <section style={{ display: "grid", gap: 16 }}>
      <p style={{ margin: 0, color: "var(--muted)" }}>
        Requests from the &ldquo;Book a cleaning&rdquo; form on the website. Each one is also emailed to
        ladybosscleaners300@gmail.com.
      </p>
      <div className="toolbar">
        <input
          className="input"
          placeholder="Search name, email, phone or address"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      {message && <p role="status">{message}</p>}

      {bookings.map((b) => {
        const facts: [string, string][] = [
          ["Service", b.service],
          ["Address", b.address],
          ["Area", b.area_sqft ? `${b.area_sqft.toLocaleString()} sq ft` : ""],
          ["Bedrooms", b.bedrooms != null ? String(b.bedrooms) : ""],
          ["Bathrooms", b.bathrooms != null ? String(b.bathrooms) : ""],
        ];
        return (
          <article key={b.id} className="card" style={{ display: "grid", gap: 14 }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
              <div style={{ display: "grid", gap: 4 }}>
                <strong style={{ fontSize: "1.15rem" }}>{b.customer_name}</strong>
                <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: "0.92rem" }}>
                  <a href={`mailto:${encodeURIComponent(b.email)}`} style={{ color: "var(--teal)" }}>{b.email}</a>
                  <a href={`tel:${b.phone.replace(/[^+\d]/g, "")}`} style={{ color: "var(--teal)" }}>{b.phone}</a>
                </div>
              </div>
              <div style={{ display: "grid", justifyItems: "end", gap: 6 }}>
                <span className={`badge ${STATUS_BADGE[b.status] ?? ""}`}>{STATUS_LABELS[b.status] ?? b.status}</span>
                <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                  Received{" "}
                  {new Date(b.created_at).toLocaleString(undefined, {
                    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
                  })}
                </span>
              </div>
            </header>

            <dl
              style={{
                display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "12px 20px",
                margin: 0, padding: 14, borderRadius: 10, background: "var(--tint)",
              }}
            >
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt style={label}>{k}</dt>
                  <dd style={{ margin: "2px 0 0", fontWeight: 600 }}>{v || "—"}</dd>
                </div>
              ))}
            </dl>

            {b.notes && (
              <div>
                <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--muted)" }}>Visit notes</div>
                <p style={{ margin: "2px 0 0", whiteSpace: "pre-line" }}>{b.notes}</p>
              </div>
            )}

            <div
              className="application-actions"
              style={{
                display: "grid", gridTemplateColumns: "minmax(160px, 220px) minmax(200px, 1fr) auto", gap: 12,
                alignItems: "end", paddingTop: 14, borderTop: "1px solid var(--border)",
              }}
            >
              <label>
                Status
                <select className="input" value={b.status} onChange={(e) => update(b.id, { status: e.target.value as BookingRequest["status"] })}>
                  {BOOKING_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Internal notes (only admins see these)
                <input
                  className="input"
                  placeholder="e.g. Quoted $180, booked for Friday 10am"
                  value={notesDraft[b.id] ?? b.admin_notes ?? ""}
                  onChange={(e) => setNotesDraft((prev) => ({ ...prev, [b.id]: e.target.value }))}
                />
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => update(b.id, { admin_notes: notesDraft[b.id] ?? b.admin_notes }, "Notes saved.")}
                >
                  Save Notes
                </button>
                <button type="button" className="btn btn-danger" onClick={() => remove(b)}>
                  Delete
                </button>
              </div>
            </div>
          </article>
        );
      })}

      {loaded && bookings.length === 0 && (
        <article className="card">
          <p style={{ margin: 0 }}>No booking requests {status || search ? "match these filters" : "yet"}.</p>
        </article>
      )}
    </section>
  );
}
