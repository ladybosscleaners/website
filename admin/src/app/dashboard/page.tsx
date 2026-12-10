"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminApiError, LOGIN_PATH, apiRequest } from "@/lib/api";
import { AdminProfile, DashboardStats } from "@/types/admin";
import { TestimonialsSection } from "@/components/admin/TestimonialsSection";
import {
  JobApplicationsSection,
  JobListingsSection,
} from "@/components/admin/JobsSection";
import { WebsiteContentSection } from "@/components/admin/ContentAndMediaSection";
import { BookingRequestsSection } from "@/components/admin/BookingRequestsSection";

type SectionKey =
  | "dashboard"
  | "bookings"
  | "testimonials"
  | "add-testimonial"
  | "jobs"
  | "applications"
  | "content";

const NAV_ITEMS: { key: SectionKey; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "bookings", label: "Booking Requests" },
  { key: "testimonials", label: "Testimonials" },
  { key: "add-testimonial", label: "Add Testimonial" },
  { key: "jobs", label: "Job Listings" },
  { key: "applications", label: "Job Applications" },
  { key: "content", label: "Website Content" },
];

export default function AdminDashboardPage() {
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [section, setSection] = useState<SectionKey>("dashboard");
  const [selectedJobId, setSelectedJobId] = useState<string | undefined>(undefined);
  const [loadError, setLoadError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const loadStats = useCallback(async () => {
    const s = await apiRequest<DashboardStats>("/api/admin/stats");
    setStats(s);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoadError("");
    try {
      const [profile] = await Promise.all([
        apiRequest<AdminProfile>("/api/admin/auth/me"),
        loadStats(),
      ]);
      setAdmin(profile);
    } catch (err) {
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        window.location.replace(LOGIN_PATH);
        return;
      }
      setLoadError("The dashboard data could not be loaded. Try again.");
    }
  }, [loadStats]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleLogout() {
    try {
      await apiRequest("/api/admin/auth/logout", { method: "POST" });
      window.location.replace(LOGIN_PATH);
    } catch {
      window.alert("Sign-out could not be confirmed. Try again.");
    }
  }

  if (!admin) {
    return (
      <main className="login-shell">
        {loadError ? (
          <section className="card login-card">
            <p role="alert">{loadError}</p>
            <button type="button" className="btn" onClick={loadDashboard}>Try again</button>
          </section>
        ) : <p role="status">Verifying administrator session...</p>}
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar" aria-label="Admin navigation">
        <div className="admin-brand">
          <h1>Ladyboss Cleaners</h1>
          <small>Private Admin Portal</small>
        </div>

        <button
          type="button"
          className="admin-menu-button"
          aria-expanded={menuOpen}
          aria-controls="admin-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>

        <nav id="admin-nav" className={`admin-nav ${menuOpen ? "open" : ""}`}>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`nav-item ${section === item.key ? "active" : ""}`}
            onClick={() => {
              if (item.key !== "applications") setSelectedJobId(undefined);
              setSection(item.key);
              setMenuOpen(false);
              window.scrollTo(0, 0);
            }}
          >
            {item.label}
          </button>
        ))}

        <button
          type="button"
          className="nav-item nav-logout"
          onClick={handleLogout}
        >
          Logout
        </button>
        </nav>
      </aside>

      <main className="admin-main">
        <header style={{ marginBottom: 22 }}>
          <h2 style={{ margin: 0, fontSize: "1.75rem" }}>
            {NAV_ITEMS.find((i) => i.key === section)?.label}
          </h2>
          <p style={{ margin: "4px 0 0", color: "var(--muted)" }}>
            Signed in as {admin.full_name || admin.email} ({admin.role})
          </p>
        </header>

        {section === "dashboard" && stats && (
          <section className="stats-grid" aria-label="Dashboard overview">
            <article className="card" style={{ cursor: "pointer" }} onClick={() => setSection("bookings")}>
              <span>New Booking Requests</span>
              <p className="stat-value">{stats.new_booking_requests ?? 0}</p>
            </article>
            <article className="card">
              <span>Total Testimonials</span>
              <p className="stat-value">{stats.total_testimonials}</p>
            </article>
            <article className="card">
              <span>Pending Reviews</span>
              <p className="stat-value">{stats.pending_reviews}</p>
            </article>
            <article className="card">
              <span>Approved Reviews</span>
              <p className="stat-value">{stats.approved_reviews}</p>
            </article>
            <article className="card">
              <span>Rejected Reviews</span>
              <p className="stat-value">{stats.rejected_reviews}</p>
            </article>
            <article className="card">
              <span>Total Job Applications</span>
              <p className="stat-value">{stats.total_job_applications}</p>
            </article>
            <article className="card">
              <span>Active Job Listings</span>
              <p className="stat-value">{stats.active_job_listings}</p>
            </article>
          </section>
        )}

        {(section === "testimonials" || section === "add-testimonial") && (
          <TestimonialsSection
            mode={section === "add-testimonial" ? "add" : "list"}
            onDoneAdd={() => setSection("testimonials")}
            onChanged={loadStats}
          />
        )}

        {section === "jobs" && (
          <JobListingsSection
            onChanged={loadStats}
            onOpenApplications={(jobId) => {
              setSelectedJobId(jobId);
              setSection("applications");
            }}
          />
        )}

        {section === "bookings" && <BookingRequestsSection onChanged={loadStats} />}

        {section === "applications" && (
          <JobApplicationsSection initialJobId={selectedJobId} />
        )}

        {section === "content" && <WebsiteContentSection />}

      </main>
    </div>
  );
}
