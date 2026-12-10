// In-browser replacement for the FastAPI admin routes (ladyboss-api/app/routes_admin.py).
// Screens keep calling apiRequest("/api/admin/...") exactly as before; each route is
// carried out here with supabase-js under the signed-in admin's session. Access is
// enforced by the database rules in supabase/migrations/003_admin_rls.sql.

import type { PostgrestError } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { PhotoError, normalizePhoto, randomHex } from "./photo";

export const API_BASE = "Supabase (direct, protected by database rules)";
export const LOGIN_PATH = "/admin/login/";

export class AdminApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const SERVICES = [
  "Residential Cleaning", "Commercial Cleaning", "Standard Cleaning", "Deep Cleaning",
  "Move-In Cleaning", "Move-Out Cleaning", "Post-Construction Cleaning", "Other",
];
const TESTIMONIAL_STATUSES = ["pending", "approved", "rejected", "draft"];
const JOB_STATUSES = ["draft", "open", "closed", "filled"];
const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Seasonal"];
const APPLICATION_STATUSES = ["new", "under_review", "shortlisted", "interview", "selected", "rejected"];
const MEDIA_BUCKETS = ["site-media", "testimonial-photos"];
const BOOKING_STATUSES = ["new", "contacted", "booked", "completed", "cancelled"];

type Json = Record<string, unknown>;
type Route = { method: string; segments: string[]; query: URLSearchParams; body: unknown };

const fail = (status: number, message: string): never => {
  throw new AdminApiError(status, message);
};

function check<T>(result: { data: T; error: PostgrestError | null }): T {
  if (result.error) {
    // 42501 = insufficient privilege (RLS / grants); PGRST301 = bad JWT.
    if (result.error.code === "42501" || result.error.code === "PGRST301") {
      fail(403, "Administrator access is not authorized for this account.");
    }
    if (result.error.code === "23505") fail(409, "An entry with that key already exists.");
    if (result.error.message.includes("customer_email")) {
      fail(400, "Enter a valid customer email address, or leave it blank.");
    }
    if (result.error.code?.startsWith("23")) {
      fail(400, "Some details are not valid. Check the form and try again.");
    }
    fail(500, "The database request failed. Try again.");
  }
  return result.data;
}

export function formatDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Verified Customer";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function checkEmail(v: unknown) {
  const email = str(v).trim();
  if (email && (email.length > 254 || !EMAIL_RE.test(email))) {
    fail(400, "Enter a valid customer email address, or leave it blank.");
  }
}
const today = () => new Date().toISOString().slice(0, 10);

async function requireAdmin() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) fail(401, "Administrator sign-in required.");
  const rows = check(
    await supabase
      .from("admin_profiles")
      .select("user_id, email, username, full_name, role, is_active")
      .eq("user_id", data.session!.user.id)
      .limit(1),
  );
  if (!rows?.length || !rows[0].is_active) {
    fail(403, "Administrator access is not authorized for this account.");
  }
  return rows![0];
}

// ---------- Auth ----------

async function login(body: Json) {
  const identifier = str(body.identifier).trim();
  const password = str(body.password);
  if (!identifier || !password) fail(401, "Invalid admin credentials.");
  if (!identifier.includes("@")) fail(401, "Sign in with your administrator email address.");
  const email = identifier;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) fail(401, "Invalid admin credentials.");
  try {
    return { admin: await requireAdmin() };
  } catch (err) {
    await supabase.auth.signOut();
    if (err instanceof AdminApiError && err.status === 403) {
      fail(403, "This account does not have active administrator access.");
    }
    throw err;
  }
}

async function forgotPassword(body: Json) {
  await supabase.auth
    .resetPasswordForEmail(str(body.email).trim(), {
      redirectTo: new URL(LOGIN_PATH, window.location.origin).href,
    })
    .catch(() => undefined);
  return { message: "If an administrator account matches that email, a reset link has been sent." };
}

// ---------- Stats ----------

async function stats() {
  const [t, j, a, bk] = await Promise.all([
    supabase.from("testimonials").select("status, is_published"),
    supabase.from("job_listings").select("status, is_published"),
    supabase.from("job_applications").select("status"),
    supabase.from("booking_requests").select("status"),
  ]);
  // Booking counts are optional so the dashboard still loads if that table is unavailable.
  const bRows = (bk.error ? [] : bk.data ?? []) as { status: string }[];
  const tRows = check(t) ?? [];
  const jRows = check(j) ?? [];
  const aRows = check(a) ?? [];
  return {
    total_testimonials: tRows.length,
    pending_reviews: tRows.filter((r) => r.status === "pending").length,
    approved_reviews: tRows.filter((r) => r.status === "approved").length,
    rejected_reviews: tRows.filter((r) => r.status === "rejected").length,
    published_reviews: tRows.filter((r) => r.is_published === true).length,
    total_job_applications: aRows.length,
    active_job_listings: jRows.filter((r) => r.status === "open" && r.is_published).length,
    new_booking_requests: bRows.filter((r) => r.status === "new").length,
    total_booking_requests: bRows.length,
  };
}

// ---------- Testimonials ----------

const TESTIMONIAL_FIELDS = [
  "customer_name", "display_name", "customer_email", "customer_location", "service_type",
  "rating", "review", "image_url", "image_path", "photo_consent", "status", "is_published",
  "review_date", "photos",
];

function pick(body: Json, fields: string[]) {
  const out: Json = {};
  for (const f of fields) if (f in body) out[f] = body[f];
  return out;
}

async function listTestimonials(query: URLSearchParams) {
  let q = supabase.from("testimonials").select("*").order("created_at", { ascending: false });
  const status = query.get("status");
  if (status && TESTIMONIAL_STATUSES.includes(status)) q = q.eq("status", status);
  let rows = (check(await q) ?? []) as Json[];
  const search = query.get("search")?.trim().toLowerCase();
  if (search) {
    rows = rows.filter((r) =>
      ["customer_name", "customer_location", "service_type", "review"].some((k) =>
        str(r[k]).toLowerCase().includes(search),
      ),
    );
  }
  await attachPhotoUrls(rows);
  return { testimonials: rows };
}

const SUBMITTED_BUCKET = "review-submissions";
const PUBLIC_PHOTO_BUCKET = "testimonial-photos";
const asPaths = (v: unknown) => (Array.isArray(v) ? v.filter((p): p is string => typeof p === "string") : []);

// Adds signed links (1 hour) for private customer uploads and public links for shown photos.
async function attachPhotoUrls(rows: Json[]) {
  const allSubmitted = rows.flatMap((r) => [
    ...asPaths(r.submitted_photos),
    ...(typeof r.submitted_profile_photo === "string" ? [r.submitted_profile_photo] : []),
  ]);
  const signed = new Map<string, string>();
  if (allSubmitted.length) {
    const { data } = await supabase.storage.from(SUBMITTED_BUCKET).createSignedUrls(allSubmitted, 3600);
    for (const item of data ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
  }
  for (const r of rows) {
    r.submitted_photo_urls = asPaths(r.submitted_photos).map((p) => signed.get(p)).filter(Boolean);
    r.submitted_profile_url =
      typeof r.submitted_profile_photo === "string" ? signed.get(r.submitted_profile_photo) ?? null : null;
    r.photo_urls = asPaths(r.photos).map(
      (p) => supabase.storage.from(PUBLIC_PHOTO_BUCKET).getPublicUrl(p).data.publicUrl,
    );
  }
}

async function getTestimonialPhotos(id: string) {
  const rows = check(
    await supabase
      .from("testimonials")
      .select("id, submitted_photos, photos, submitted_profile_photo, image_path")
      .eq("id", id)
      .limit(1),
  );
  if (!rows?.length) fail(404, "Testimonial not found.");
  const row = rows![0];
  return {
    submitted: asPaths(row.submitted_photos),
    shown: asPaths(row.photos),
    profile: typeof row.submitted_profile_photo === "string" ? row.submitted_profile_photo : null,
    imagePath: typeof row.image_path === "string" ? row.image_path : null,
  };
}

// Only files the admin portal uploaded live in storage; /testimonials/photos/... are site files.
const storedImage = (path: string | null) => (path && !path.startsWith("/") ? path : null);

async function copyToPublic(path: string, target: string) {
  const { data, error } = await supabase.storage.from(SUBMITTED_BUCKET).download(path);
  if (error || !data) fail(500, "A customer photo could not be read. Try again.");
  const up = await supabase.storage
    .from(PUBLIC_PHOTO_BUCKET)
    .upload(target, data!, { contentType: "image/jpeg", upsert: false });
  if (up.error) fail(500, "A photo could not be published. Try again.");
}

// Copies the customer's private photos (cleaning photos and profile photo) into the
// public bucket and attaches them to the review.
async function showPhotos(id: string) {
  const { submitted, shown, profile, imagePath } = await getTestimonialPhotos(id);
  if (!submitted.length && !profile) fail(400, "This review has no customer photos.");
  const published: string[] = [];
  const updates: Json = {};
  try {
    if (submitted.length) {
      for (const path of submitted) {
        const target = `customer/${randomHex()}.jpg`;
        await copyToPublic(path, target);
        published.push(target);
      }
      updates.photos = [...published];
    }
    if (profile) {
      const target = `admin/${randomHex()}.jpg`;
      await copyToPublic(profile, target);
      published.push(target);
      updates.image_path = target;
      updates.image_url = supabase.storage.from(PUBLIC_PHOTO_BUCKET).getPublicUrl(target).data.publicUrl;
      updates.photo_consent = true;
    }
    const rows = check(await supabase.from("testimonials").update(updates).eq("id", id).select());
    if (!rows?.length) fail(404, "Testimonial not found.");
  } catch (err) {
    if (published.length) await supabase.storage.from(PUBLIC_PHOTO_BUCKET).remove(published);
    throw err;
  }
  const old = [...(submitted.length ? shown : []), ...(profile && storedImage(imagePath) ? [imagePath!] : [])];
  if (old.length) await supabase.storage.from(PUBLIC_PHOTO_BUCKET).remove(old);
  return { shown: true };
}

async function hidePhotos(id: string) {
  const { shown, profile, imagePath } = await getTestimonialPhotos(id);
  const updates: Json = { photos: [] };
  const old = [...shown];
  if (profile) {
    updates.image_path = null;
    updates.image_url = null;
    updates.photo_consent = false;
    if (storedImage(imagePath)) old.push(imagePath!);
  }
  check(await supabase.from("testimonials").update(updates).eq("id", id));
  if (old.length) await supabase.storage.from(PUBLIC_PHOTO_BUCKET).remove(old);
  return { shown: false };
}

async function createTestimonial(body: Json) {
  const status = str(body.status) || "draft";
  if (!SERVICES.includes(str(body.service_type))) fail(400, "Invalid cleaning service.");
  if (!TESTIMONIAL_STATUSES.includes(status)) fail(400, "Invalid status.");
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, "Rating must be 1–5.");
  const customerName = str(body.customer_name).trim();
  const review = str(body.review).trim();
  if (!customerName || !review) fail(400, "Customer name and review are required.");
  checkEmail(body.customer_email);
  const record = {
    customer_name: customerName,
    display_name: str(body.display_name).trim() || formatDisplayName(customerName),
    customer_email: str(body.customer_email).trim(),
    customer_location: str(body.customer_location).trim(),
    service_type: body.service_type,
    rating,
    review,
    image_url: body.image_url ?? null,
    image_path: body.image_path ?? null,
    photo_consent: body.photo_consent ?? true,
    review_consent: true,
    status,
    is_published: Boolean(body.is_published) && status === "approved",
    source: "admin",
    review_date: str(body.review_date) || today(),
    photos: checkShownPhotos(body.photos ?? []),
  };
  const rows = check(await supabase.from("testimonials").insert(record).select());
  return { testimonial: rows?.[0] ?? record };
}

const SHOWN_PHOTO_RE = /^customer\/[0-9a-f]{32}\.jpg$/;

function checkShownPhotos(value: unknown): string[] {
  const paths = asPaths(value);
  if (!Array.isArray(value) || paths.length !== value.length || paths.some((p) => !SHOWN_PHOTO_RE.test(p))) {
    fail(400, "Some cleaning photos are not valid. Remove them and upload again.");
  }
  if (paths.length > 6) fail(400, "You can add up to 6 cleaning photos.");
  return paths;
}

async function updateTestimonial(id: string, body: Json) {
  const updates = pick(body, TESTIMONIAL_FIELDS);
  let removedPhotos: string[] = [];
  if ("photos" in updates) {
    updates.photos = checkShownPhotos(updates.photos);
    const { shown } = await getTestimonialPhotos(id);
    removedPhotos = shown.filter((p) => !(updates.photos as string[]).includes(p));
  }
  if ("service_type" in updates && !SERVICES.includes(str(updates.service_type))) {
    fail(400, "Invalid cleaning service.");
  }
  if ("status" in updates && !TESTIMONIAL_STATUSES.includes(str(updates.status))) {
    fail(400, "Invalid status.");
  }
  if (updates.is_published === true && updates.status != null && updates.status !== "approved") {
    fail(400, "Only approved testimonials can be published.");
  }
  if ("customer_email" in updates) {
    checkEmail(updates.customer_email);
    updates.customer_email = str(updates.customer_email).trim();
  }
  if (["pending", "rejected", "draft"].includes(str(updates.status))) updates.is_published = false;
  if (updates.status === "approved" && !str(updates.display_name).trim()) {
    const existing = check(
      await supabase.from("testimonials").select("customer_name, display_name").eq("id", id).limit(1),
    );
    if (!existing?.length) fail(404, "Testimonial not found.");
    if (!str(existing![0].display_name).trim()) {
      updates.display_name = formatDisplayName(
        str(updates.customer_name) || str(existing![0].customer_name),
      );
    }
  }
  const rows = check(await supabase.from("testimonials").update(updates).eq("id", id).select());
  if (!rows?.length) fail(404, "Testimonial not found.");
  if (removedPhotos.length) {
    await supabase.storage.from(PUBLIC_PHOTO_BUCKET).remove(removedPhotos).catch(() => undefined);
  }
  return { testimonial: rows![0] };
}

async function deleteTestimonial(id: string) {
  const existing = check(
    await supabase.from("testimonials").select("id, image_path").eq("id", id).limit(1),
  );
  if (!existing?.length) fail(404, "Testimonial not found.");
  const imagePath = existing![0].image_path as string | null;
  // Only uploaded files live in storage; /testimonials/photos/... are site files.
  if (imagePath && !imagePath.startsWith("/")) {
    await supabase.storage.from("testimonial-photos").remove([imagePath]).catch(() => undefined);
  }
  const { submitted, shown, profile } = await getTestimonialPhotos(id);
  check(await supabase.from("testimonials").delete().eq("id", id));
  const privateFiles = profile ? [...submitted, profile] : submitted;
  if (privateFiles.length) await supabase.storage.from(SUBMITTED_BUCKET).remove(privateFiles).catch(() => undefined);
  if (shown.length) await supabase.storage.from(PUBLIC_PHOTO_BUCKET).remove(shown).catch(() => undefined);
  return { deleted: true, id };
}

async function uploadImage(bucket: string, path: string, file: unknown) {
  if (!(file instanceof File)) fail(400, "Choose an image to upload.");
  let jpeg: Blob;
  try {
    jpeg = await normalizePhoto(file as File);
  } catch (err) {
    fail(400, err instanceof PhotoError ? err.message : "Choose a readable JPG, PNG, or WebP image.");
  }
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, jpeg!, { contentType: "image/jpeg", upsert: false });
  if (error) fail(error.message.toLowerCase().includes("row-level") ? 403 : 500, "Upload failed. Try again.");
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

async function uploadTestimonialPhoto(body: unknown) {
  const path = `admin/${randomHex()}.jpg`;
  const url = await uploadImage("testimonial-photos", path, (body as FormData).get("file"));
  return { image_path: path, image_url: url };
}

// A cleaning photo added by an admin goes straight to the public folder; it only
// appears on the website once the testimonial is saved with it and published.
async function uploadCleaningPhoto(body: unknown) {
  const path = `customer/${randomHex()}.jpg`;
  const url = await uploadImage("testimonial-photos", path, (body as FormData).get("file"));
  return { path, url };
}

// ---------- Jobs ----------

const JOB_FIELDS = [
  "job_title", "description", "requirements", "employment_type", "location",
  "experience_level", "status", "is_published",
];

const cleanRequirements = (v: unknown) =>
  Array.isArray(v) ? v.map((r) => str(r).trim()).filter(Boolean) : [];

async function listJobs() {
  const rows = check(
    await supabase.from("job_listings").select("*").order("created_at", { ascending: false }),
  );
  return { jobs: rows ?? [] };
}

async function createJob(body: Json) {
  const employment = str(body.employment_type) || "Full-time";
  const status = str(body.status) || "draft";
  if (!EMPLOYMENT_TYPES.includes(employment)) fail(400, "Invalid employment type.");
  if (!JOB_STATUSES.includes(status)) fail(400, "Invalid job status.");
  const title = str(body.job_title).trim();
  const description = str(body.description).trim();
  if (!title || !description) fail(400, "Job title and description are required.");
  const record = {
    slug: `${slugify(title)}-${randomHex(3)}`,
    job_title: title,
    description,
    requirements: cleanRequirements(body.requirements),
    employment_type: employment,
    location: str(body.location).trim() || "Chicago & Suburbs",
    experience_level: str(body.experience_level).trim(),
    status,
    is_published: Boolean(body.is_published),
  };
  const rows = check(await supabase.from("job_listings").insert(record).select());
  return { job: rows?.[0] ?? record };
}

async function updateJob(id: string, body: Json) {
  const updates = pick(body, JOB_FIELDS);
  if ("employment_type" in updates && !EMPLOYMENT_TYPES.includes(str(updates.employment_type))) {
    fail(400, "Invalid employment type.");
  }
  if ("status" in updates && !JOB_STATUSES.includes(str(updates.status))) fail(400, "Invalid job status.");
  if ("requirements" in updates) updates.requirements = cleanRequirements(updates.requirements);
  const rows = check(await supabase.from("job_listings").update(updates).eq("id", id).select());
  if (!rows?.length) fail(404, "Job listing not found.");
  return { job: rows![0] };
}

async function deleteJob(id: string) {
  const existing = check(await supabase.from("job_listings").select("id").eq("id", id).limit(1));
  if (!existing?.length) fail(404, "Job listing not found.");
  await supabase.from("job_applications").update({ position: null }).eq("position", id);
  check(await supabase.from("job_listings").delete().eq("id", id));
  return { deleted: true, id };
}

// ---------- Booking requests ----------

async function listBookings(query: URLSearchParams) {
  let q = supabase.from("booking_requests").select("*").order("created_at", { ascending: false });
  const status = query.get("status");
  if (status && BOOKING_STATUSES.includes(status)) q = q.eq("status", status);
  let rows = (check(await q) ?? []) as Json[];
  const search = query.get("search")?.trim().toLowerCase();
  if (search) {
    rows = rows.filter((r) =>
      ["customer_name", "email", "phone", "address"].some((k) => str(r[k]).toLowerCase().includes(search)),
    );
  }
  return { bookings: rows };
}

async function updateBooking(id: string, body: Json) {
  const updates = pick(body, ["status", "admin_notes"]);
  if ("status" in updates && !BOOKING_STATUSES.includes(str(updates.status))) {
    fail(400, "Invalid booking status.");
  }
  const rows = check(await supabase.from("booking_requests").update(updates).eq("id", id).select());
  if (!rows?.length) fail(404, "Booking request not found.");
  return { booking: rows![0] };
}

async function deleteBooking(id: string) {
  const rows = check(await supabase.from("booking_requests").delete().eq("id", id).select("id"));
  if (!rows?.length) fail(404, "Booking request not found.");
  return { deleted: true, id };
}

// ---------- Applications ----------

async function listApplications(query: URLSearchParams) {
  let q = supabase.from("job_applications").select("*").order("created_at", { ascending: false });
  const jobId = query.get("job_id");
  const status = query.get("status");
  if (jobId) q = q.eq("job_id", jobId);
  if (status && APPLICATION_STATUSES.includes(status)) q = q.eq("status", status);
  let rows = (check(await q) ?? []) as Json[];
  const search = query.get("search")?.trim().toLowerCase();
  if (search) {
    rows = rows.filter((r) =>
      ["applicant_name", "email", "phone"].some((k) => str(r[k]).toLowerCase().includes(search)),
    );
  }
  return { applications: rows };
}

async function updateApplication(id: string, body: Json) {
  const updates = pick(body, ["status", "admin_notes"]);
  if ("status" in updates && !APPLICATION_STATUSES.includes(str(updates.status))) {
    fail(400, "Invalid application status.");
  }
  const rows = check(await supabase.from("job_applications").update(updates).eq("id", id).select());
  if (!rows?.length) fail(404, "Application not found.");
  return { application: rows![0] };
}

async function resumeUrl(id: string) {
  const rows = check(
    await supabase.from("job_applications").select("resume_path").eq("id", id).limit(1),
  );
  const path = rows?.[0]?.resume_path as string | undefined;
  if (!path) fail(404, "Resume not found.");
  const { data, error } = await supabase.storage.from("job-resumes").createSignedUrl(path!, 120);
  if (error || !data?.signedUrl) fail(500, "Could not generate signed URL.");
  return { signed_url: data!.signedUrl, expires_in: 120 };
}

async function deleteApplication(id: string) {
  const existing = check(
    await supabase.from("job_applications").select("id, resume_path").eq("id", id).limit(1),
  );
  if (!existing?.length) fail(404, "Application not found.");
  const resumePath = existing![0].resume_path as string | null;
  if (resumePath) {
    await supabase.storage.from("job-resumes").remove([resumePath]).catch(() => undefined);
  }
  check(await supabase.from("job_applications").delete().eq("id", id));
  return { deleted: true, id };
}

// ---------- Website content ----------

async function listContent() {
  const rows = check(await supabase.from("website_content").select("*").order("section_key", { ascending: false }));
  return { content: rows ?? [] };
}

async function createContent(body: Json) {
  const title = str(body.title).trim();
  if (!str(body.section_key).trim() || !title) fail(400, "Section key and title are required.");
  const record = {
    section_key: slugify(str(body.section_key)),
    title,
    description: str(body.description).trim(),
    body: body.body && typeof body.body === "object" ? body.body : {},
    image_url: body.image_url ?? null,
    is_published: Boolean(body.is_published),
  };
  const rows = check(await supabase.from("website_content").insert(record).select());
  return { item: rows?.[0] ?? record };
}

async function updateContent(id: string, body: Json) {
  const updates = pick(body, ["title", "description", "body", "image_url", "is_published"]);
  const rows = check(await supabase.from("website_content").update(updates).eq("id", id).select());
  if (!rows?.length) fail(404, "Content entry not found.");
  return { item: rows![0] };
}

async function deleteContent(id: string) {
  check(await supabase.from("website_content").delete().eq("id", id));
  return { deleted: true, id };
}

// ---------- Media ----------

function mediaBucket(query: URLSearchParams) {
  const bucket = query.get("bucket") || "site-media";
  if (!MEDIA_BUCKETS.includes(bucket)) fail(400, "Unsupported media bucket.");
  return bucket;
}

async function listMedia(query: URLSearchParams) {
  const bucket = mediaBucket(query);
  const prefixes = bucket === "testimonial-photos" ? ["", "admin", "submissions"] : [""];
  const files: Json[] = [];
  const seen = new Set<string>();
  for (const prefix of prefixes) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit: 1000 });
    if (error) fail(500, "Could not list files.");
    for (const entry of data ?? []) {
      const name = entry.name;
      if (!name || name.startsWith(".") || (entry.id == null && !entry.metadata)) continue;
      const fullPath = prefix ? `${prefix}/${name}` : name;
      if (seen.has(fullPath)) continue;
      seen.add(fullPath);
      files.push({
        name: fullPath,
        bucket,
        public_url: supabase.storage.from(bucket).getPublicUrl(fullPath).data.publicUrl,
        metadata: entry.metadata ?? {},
      });
    }
  }
  return { files };
}

async function uploadMedia(query: URLSearchParams, body: unknown) {
  const bucket = mediaBucket(query);
  const file = (body as FormData).get("file");
  const base = file instanceof File ? file.name.replace(/\.[^.]*$/, "") : "image";
  const path = `${randomHex()}-${slugify(base)}.jpg`;
  const url = await uploadImage(bucket, path, file);
  return { name: path, bucket, public_url: url };
}

async function deleteMedia(query: URLSearchParams) {
  const bucket = mediaBucket(query);
  const path = query.get("path");
  if (!path) fail(400, "Missing file path.");
  const { error } = await supabase.storage.from(bucket).remove([path!]);
  if (error) fail(500, "Delete failed.");
  return { deleted: true, bucket, path };
}

// ---------- Router ----------

async function route({ method, segments, query, body }: Route): Promise<unknown> {
  const [a, b, c] = segments;
  const json = (body ?? {}) as Json;
  const key = `${method} ${segments.length}`;

  if (a === "auth") {
    if (method === "POST" && b === "login") return login(json);
    if (method === "POST" && b === "forgot-password") return forgotPassword(json);
    if (method === "POST" && b === "logout") {
      await supabase.auth.signOut();
      return { signedOut: true };
    }
    if (method === "GET" && b === "me") return requireAdmin();
  }

  await requireAdmin();

  switch (a) {
    case "stats":
      if (key === "GET 1") return stats();
      break;
    case "testimonials":
      if (key === "GET 1") return listTestimonials(query);
      if (key === "POST 1") return createTestimonial(json);
      if (key === "POST 2" && b === "upload-photo") return uploadTestimonialPhoto(body);
      if (key === "POST 2" && b === "upload-cleaning-photo") return uploadCleaningPhoto(body);
      if (key === "PATCH 2") return updateTestimonial(b, json);
      if (key === "DELETE 2") return deleteTestimonial(b);
      if (key === "POST 3" && c === "show-photos") return showPhotos(b);
      if (key === "POST 3" && c === "hide-photos") return hidePhotos(b);
      break;
    case "jobs":
      if (key === "GET 1") return listJobs();
      if (key === "POST 1") return createJob(json);
      if (key === "PATCH 2") return updateJob(b, json);
      if (key === "DELETE 2") return deleteJob(b);
      break;
    case "bookings":
      if (key === "GET 1") return listBookings(query);
      if (key === "PATCH 2") return updateBooking(b, json);
      if (key === "DELETE 2") return deleteBooking(b);
      break;
    case "applications":
      if (key === "GET 1") return listApplications(query);
      if (key === "PATCH 2") return updateApplication(b, json);
      if (key === "GET 3" && c === "resume") return resumeUrl(b);
      if (key === "DELETE 2") return deleteApplication(b);
      break;
    case "content":
      if (key === "GET 1") return listContent();
      if (key === "POST 1") return createContent(json);
      if (key === "PATCH 2") return updateContent(b, json);
      if (key === "DELETE 2") return deleteContent(b);
      break;
    case "media":
      if (key === "GET 1") return listMedia(query);
      if (key === "POST 1") return uploadMedia(query, body);
      if (key === "DELETE 1") return deleteMedia(query);
      break;
  }
  return fail(404, "Not found.");
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!path.startsWith("/api/admin/")) throw new Error("Invalid admin API path.");
  const url = new URL(path, "https://admin.invalid");
  const segments = url.pathname.replace("/api/admin/", "").split("/").filter(Boolean).map(decodeURIComponent);
  let body: unknown = options.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      throw new AdminApiError(400, "Invalid request body.");
    }
  }
  try {
    return (await route({
      method: (options.method || "GET").toUpperCase(),
      segments,
      query: url.searchParams,
      body,
    })) as T;
  } catch (err) {
    if (err instanceof AdminApiError) {
      const onLogin = window.location.pathname.startsWith(LOGIN_PATH);
      if (err.status === 401 && !onLogin) window.location.href = LOGIN_PATH;
      throw err;
    }
    throw new AdminApiError(503, "The admin service could not be reached. Try again.");
  }
}
