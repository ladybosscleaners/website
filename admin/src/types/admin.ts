export const CLEANING_SERVICES = [
  "Residential Cleaning",
  "Commercial Cleaning",
  "Standard Cleaning",
  "Deep Cleaning",
  "Move-In Cleaning",
  "Move-Out Cleaning",
  "Post-Construction Cleaning",
  "Other",
] as const;

export const APPLICATION_STATUSES = [
  "new",
  "under_review",
  "shortlisted",
  "interview",
  "selected",
  "rejected",
] as const;

export const EMPLOYMENT_TYPES = [
  "Full-time",
  "Part-time",
  "Contract",
  "Seasonal",
] as const;

export interface AdminProfile {
  user_id: string;
  email: string;
  username: string;
  full_name: string;
  role: string;
}

export interface DashboardStats {
  total_testimonials: number;
  pending_reviews: number;
  approved_reviews: number;
  rejected_reviews: number;
  published_reviews: number;
  total_job_applications: number;
  active_job_listings: number;
  new_booking_requests: number;
  total_booking_requests: number;
}

export const BOOKING_STATUSES = ["new", "contacted", "booked", "completed", "cancelled"] as const;

export interface BookingRequest {
  id: string;
  service: string;
  customer_name: string;
  email: string;
  phone: string;
  address: string;
  area_sqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  notes: string | null;
  status: (typeof BOOKING_STATUSES)[number];
  admin_notes: string | null;
  created_at: string;
}

export interface Testimonial {
  id: string;
  customer_name: string;
  display_name: string;
  customer_email: string;
  customer_location: string;
  service_type: string;
  rating: number;
  review: string;
  image_url: string | null;
  image_path: string | null;
  photo_consent: boolean;
  status: "pending" | "approved" | "rejected" | "draft";
  is_published: boolean;
  source: "customer" | "admin";
  review_date: string;
  created_at: string;
  submitted_photos: string[];
  photos: string[];
  /** Short-lived links to the customer's private uploads (added by the admin client). */
  submitted_photo_urls?: string[];
  submitted_profile_photo?: string | null;
  /** Short-lived link to the customer's private profile photo (added by the admin client). */
  submitted_profile_url?: string | null;
  /** Public links of photos shown on the website. */
  photo_urls?: string[];
}

export interface JobListing {
  id: string;
  slug: string;
  job_title: string;
  description: string;
  requirements: string[];
  employment_type: string;
  location: string;
  experience_level: string;
  status: "draft" | "open" | "closed" | "filled";
  is_published: boolean;
  created_at: string;
}

export interface JobApplication {
  id: string;
  job_id: string | null;
  applicant_name: string;
  email: string;
  phone: string;
  application_data: Record<string, unknown>;
  resume_path: string | null;
  status: string;
  admin_notes: string;
  created_at: string;
}

export interface WebsiteContentItem {
  id: string;
  section_key: string;
  title: string;
  description: string;
  body: Record<string, unknown>;
  image_url: string | null;
  is_published: boolean;
  updated_at: string;
}

export interface MediaFile {
  name: string;
  bucket: string;
  public_url: string;
  metadata: { size?: number };
}
