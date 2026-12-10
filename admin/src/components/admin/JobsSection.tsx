"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  JobApplication,
  JobListing,
} from "@/types/admin";

interface JobsProps {
  onChanged: () => void;
  onOpenApplications: (jobId: string) => void;
}

export function JobListingsSection({ onChanged, onOpenApplications }: JobsProps) {
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [editing, setEditing] = useState<JobListing | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [jobTitle, setJobTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requirementsText, setRequirementsText] = useState("");
  const [employmentType, setEmploymentType] = useState<string>(EMPLOYMENT_TYPES[0]);
  const [location, setLocation] = useState("Chicago & Suburbs");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [status, setStatus] = useState<JobListing["status"]>("open");
  const [isPublished, setIsPublished] = useState(true);
  const [message, setMessage] = useState("");

  const loadJobs = useCallback(async () => {
    const res = await apiRequest<{ jobs: JobListing[] }>("/api/admin/jobs");
    setJobs(res.jobs);
  }, []);

  useEffect(() => {
    loadJobs().catch((err) => setMessage(err.message));
  }, [loadJobs]);

  function resetForm() {
    setEditing(null);
    setShowForm(false);
    setJobTitle("");
    setDescription("");
    setRequirementsText("");
    setEmploymentType(EMPLOYMENT_TYPES[0]);
    setLocation("Chicago & Suburbs");
    setExperienceLevel("");
    setStatus("open");
    setIsPublished(true);
  }

  function startEdit(job: JobListing) {
    setEditing(job);
    setShowForm(true);
    setJobTitle(job.job_title);
    setDescription(job.description);
    setRequirementsText((job.requirements || []).join("\n"));
    // Older jobs may have no employment type saved; start on the first option the dropdown shows.
    setEmploymentType(
      (EMPLOYMENT_TYPES as readonly string[]).includes(job.employment_type)
        ? job.employment_type
        : EMPLOYMENT_TYPES[0],
    );
    setLocation(job.location || "");
    setExperienceLevel(job.experience_level || "");
    setStatus(job.status);
    setIsPublished(job.is_published);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    const payload = {
      job_title: jobTitle,
      description,
      requirements: requirementsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      employment_type: employmentType,
      location,
      experience_level: experienceLevel,
      status,
      is_published: isPublished,
    };
    try {
      if (editing) {
        await apiRequest(`/api/admin/jobs/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/api/admin/jobs", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      resetForm();
      await loadJobs();
      onChanged();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to save job.");
    }
  }

  async function patchJob(id: string, updates: Partial<JobListing>) {
    await apiRequest(`/api/admin/jobs/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    });
    await loadJobs();
    onChanged();
  }

  async function deleteJob(id: string) {
    if (!window.confirm("Delete this job listing?")) return;
    await apiRequest(`/api/admin/jobs/${id}`, { method: "DELETE" });
    await loadJobs();
    onChanged();
  }

  function renderForm() {
    return (
        <form
          className="card"
          onSubmit={handleSubmit}
          style={editing ? { display: "grid", gap: 14, margin: 0, boxShadow: "none", border: 0, padding: 0 } : { display: "grid", gap: 14, marginBottom: 20 }}
        >
          <h3 style={{ margin: 0 }}>{editing ? "Edit Job Listing" : "Add Job Listing"}</h3>
          <div className="form-grid">
            <label>
              Job Title *
              <input
                className="input"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
            </label>
            <label>
              Employment Type
              <select
                className="input"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
              >
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Location
              <input
                className="input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </label>
            <label>
              Status
              <select
                className="input"
                value={status}
                onChange={(e) => setStatus(e.target.value as JobListing["status"])}
              >
                <option value="draft">Draft</option>
                <option value="open">Open</option>
                <option value="filled">Filled</option>
                <option value="closed">Closed</option>
              </select>
            </label>
          </div>
          <label>
            Description *
            <textarea
              className="input"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label>
            Requirements (one per line)
            <textarea
              className="input"
              rows={3}
              value={requirementsText}
              onChange={(e) => setRequirementsText(e.target.value)}
            />
          </label>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            <span>Publish on public Careers page</span>
          </label>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <button type="submit" className="btn">
              Save Job
            </button>
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Cancel
            </button>
          </div>
        </form>
    );
  }

  return (
    <section>
      <div className="toolbar">
        <button
          type="button"
          className="btn"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          + New Job Listing
        </button>
      </div>

      {message && <p role="alert">{message}</p>}

      {showForm && !editing && renderForm()}

      <div style={{ display: "grid", gap: 14 }}>
        {jobs.map((job) => (
          <article key={job.id} className="card" style={editing?.id === job.id ? { outline: "2px solid var(--teal, #146780)" } : undefined}>
            {editing?.id === job.id ? (
              renderForm()
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <strong>{job.job_title}</strong>
                    {[job.employment_type, job.location].filter(Boolean).map((part) => ` · ${part}`).join("")}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <span className={`badge badge-${job.status}`}>{job.status}</span>
                    {job.is_published && <span className="badge badge-approved">Published</span>}
                  </div>
                </div>
                <p>{job.description}</p>
                <div className="toolbar" style={{ marginBottom: 0 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => startEdit(job)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => patchJob(job.id, { is_published: !job.is_published })}
                  >
                    {job.is_published ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onOpenApplications(job.id)}
                  >
                    View Applications
                  </button>
                  <button type="button" className="btn btn-danger" onClick={() => deleteJob(job.id)}>
                    Delete
                  </button>
                </div>
              </>
            )}
          </article>
        ))}
        {jobs.length === 0 && <div className="card">No job listings yet.</div>}
      </div>
    </section>
  );
}

const EMPLOYMENT_LABELS: Record<string, string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  temporary: "Temporary",
  flexible: "Flexible",
};

export function JobApplicationsSection({ initialJobId }: { initialJobId?: string }) {
  const [apps, setApps] = useState<JobApplication[]>([]);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [jobId, setJobId] = useState(initialJobId || "");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (jobId) params.set("job_id", jobId);
    if (statusFilter) params.set("status", statusFilter);
    if (search.trim()) params.set("search", search.trim());

    const [appsRes, jobsRes] = await Promise.all([
      apiRequest<{ applications: JobApplication[] }>(
        `/api/admin/applications?${params.toString()}`,
      ),
      apiRequest<{ jobs: JobListing[] }>("/api/admin/jobs"),
    ]);
    setApps(appsRes.applications);
    setJobs(jobsRes.jobs);
  }, [jobId, statusFilter, search]);

  useEffect(() => {
    loadData().catch((err) => setMessage(err.message));
  }, [loadData]);

  async function updateApp(id: string, status: string, admin_notes?: string) {
    await apiRequest(`/api/admin/applications/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status, ...(admin_notes !== undefined ? { admin_notes } : {}) }),
    });
    await loadData();
  }

  async function downloadResume(id: string) {
    try {
      const res = await apiRequest<{ signed_url: string }>(
        `/api/admin/applications/${id}/resume`,
      );
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not download CV.");
    }
  }

  async function deleteApplication(id: string) {
    if (!window.confirm("Permanently delete this job application?")) return;
    try {
      await apiRequest(`/api/admin/applications/${id}`, { method: "DELETE" });
      await loadData();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not delete application.");
    }
  }

  return (
    <section>
      <div className="toolbar">
        <input
          className="input"
          style={{ maxWidth: 240 }}
          placeholder="Search applicant name, email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input"
          style={{ maxWidth: 220 }}
          value={jobId}
          onChange={(e) => setJobId(e.target.value)}
        >
          <option value="">All positions</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.job_title}
            </option>
          ))}
        </select>
        <select
          className="input"
          style={{ maxWidth: 180 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ")}
            </option>
          ))}
        </select>
      </div>

      {message && <p role="alert">{message}</p>}

      <div style={{ display: "grid", gap: 14 }}>
        {apps.map((app) => {
          const data = (app.application_data || {}) as Record<string, unknown>;
          const val = (key: string) => (typeof data[key] === "string" ? (data[key] as string).trim() : "");
          const jobRef = app.job_id ?? (app as unknown as { position?: string | null }).position ?? null;
          const position = jobRef ? jobs.find((j) => j.id === jobRef)?.job_title ?? "Removed position" : "General application";
          const years = val("years");
          const facts: [string, string][] = [
            ["Position", position],
            ["Location", [val("city"), val("zip")].filter(Boolean).join(" ")],
            ["Employment", EMPLOYMENT_LABELS[val("employment")] ?? val("employment")],
            ["Preferred area", val("location")],
            ["Availability", val("availability")],
            [
              "Cleaning experience",
              [val("experience") === "yes" ? "Yes" : val("experience") === "no" ? "No" : "", years ? `${years} year${years === "1" ? "" : "s"}` : ""]
                .filter(Boolean)
                .join(" · "),
            ],
          ];
          const answers: [string, string][] = [
            ["Brief introduction", val("introduction")],
            ["Why they want to join", val("motivation")],
            ["Additional comments", val("comments")],
          ];
          return (
            <article key={app.id} className="card" style={{ display: "grid", gap: 16 }}>
              <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                <div style={{ display: "grid", gap: 4 }}>
                  <strong style={{ fontSize: "1.15rem" }}>{app.applicant_name}</strong>
                  <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: "0.92rem" }}>
                    <a href={`mailto:${encodeURIComponent(app.email)}`} style={{ color: "var(--teal)" }}>{app.email}</a>
                    {app.phone && (
                      <a href={`tel:${app.phone.replace(/[^+\d]/g, "")}`} style={{ color: "var(--teal)" }}>{app.phone}</a>
                    )}
                  </div>
                </div>
                <div style={{ display: "grid", justifyItems: "end", gap: 6 }}>
                  <span className={`badge badge-${app.status}`}>{app.status.replace("_", " ")}</span>
                  {app.created_at && (
                    <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                      Applied {new Date(app.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  )}
                </div>
              </header>

              <dl
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "12px 20px",
                  margin: 0,
                  padding: 14,
                  borderRadius: 10,
                  background: "var(--tint)",
                }}
              >
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--muted)" }}>
                      {label}
                    </dt>
                    <dd style={{ margin: "2px 0 0", fontWeight: 600 }}>{value || "—"}</dd>
                  </div>
                ))}
              </dl>

              {answers.some(([, v]) => v) && (
                <div style={{ display: "grid", gap: 12 }}>
                  {answers
                    .filter(([, v]) => v)
                    .map(([label, value]) => (
                      <div key={label}>
                        <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--muted)" }}>{label}</div>
                        <p style={{ margin: "2px 0 0", whiteSpace: "pre-line" }}>{value}</p>
                      </div>
                    ))}
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(160px, 220px) minmax(200px, 1fr) auto",
                  gap: 12,
                  alignItems: "end",
                  paddingTop: 14,
                  borderTop: "1px solid var(--border)",
                }}
                className="application-actions"
              >
                <label>
                  Status
                  <select className="input" value={app.status} onChange={(e) => updateApp(app.id, e.target.value)}>
                    {APPLICATION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st.charAt(0).toUpperCase() + st.slice(1).replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Internal notes (only admins see these)
                  <input
                    className="input"
                    placeholder="e.g. Called on Monday, interview Friday 10am"
                    value={notesDraft[app.id] ?? app.admin_notes ?? ""}
                    onChange={(e) => setNotesDraft((prev) => ({ ...prev, [app.id]: e.target.value }))}
                  />
                </label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => updateApp(app.id, app.status, notesDraft[app.id] ?? app.admin_notes)}
                  >
                    Save Notes
                  </button>
                  {app.resume_path && (
                    <button type="button" className="btn" onClick={() => downloadResume(app.id)}>
                      Download CV
                    </button>
                  )}
                  <button type="button" className="btn btn-danger" onClick={() => deleteApplication(app.id)}>
                    Delete
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        {apps.length === 0 && <div className="card">No job applications found.</div>}
      </div>
    </section>
  );
}
