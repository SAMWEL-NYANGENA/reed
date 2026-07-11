export type UserRole = "worker" | "employer" | "admin" | null;

export type VerificationStatus = "pending" | "verified" | "rejected";

export type LiveArrangement = "live-in" | "live-out";

// ---------- Types mirroring the Supabase schema ----------

export interface Profile {
  id: string;
  role: Exclude<UserRole, null>;
  full_name: string;
  created_at: string;
}

/** Lives in its own table with tighter RLS than `profiles` — see migration 0002. */
export interface ContactInfo {
  id: string;
  phone: string | null;
  updated_at: string;
}

/** What AuthContext exposes as `profile` — the signed-in user's own row, phone flattened in. */
export interface ProfileWithContact extends Profile {
  phone: string | null;
}

export interface WorkerProfileRow {
  id: string;
  photo_url: string | null;
  bio: string | null;
  skills: string[];
  experience_years: number;
  salary_ksh: number;
  county: string;
  sub_county: string;
  languages: string[];
  live_arrangement: LiveArrangement | null;
  verification_status: VerificationStatus;
  is_available: boolean;
  rating: number | null;
  reviews_count: number;
  updated_at: string;
  /** How many times this worker has shown up in an employer's Browse results. See migration 0004. */
  impressions_count: number;
  /** How many times an employer has clicked "Hire" for this worker. See migration 0004. */
  clicks_count: number;
}

export interface DocumentRow {
  id: string;
  worker_id: string;
  doc_type: "national_id" | "reference_letter";
  storage_path: string;
  status: "uploaded" | "verified" | "rejected";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface HireRow {
  id: string;
  employer_id: string;
  worker_id: string;
  // requested          — employer clicked Hire; sitting in the admin queue
  // worker_confirmed   — admin called the worker, they're available; employer can now pay
  // worker_declined    — admin called the worker, they said no; hire is dead
  // active             — employer paid; chat is open
  // ended              — closed out (manually, by admin)
  status: "requested" | "worker_confirmed" | "worker_declined" | "active" | "ended";
  payment_status: "unpaid" | "paid";
  unlock_fee_ksh: number;
  admin_notes: string | null;
  created_at: string;
  /** When payment_status last became 'paid' — null once unpaid. Drives the 24h chat-access expiry (migration 0007). */
  paid_at: string | null;
}

export interface PaymentRow {
  id: string;
  hire_id: string;
  employer_id: string;
  amount_ksh: number;
  provider: string;
  provider_reference: string | null;
  status: "pending" | "completed" | "failed";
  created_at: string;
}

export interface EmployerDocumentRow {
  id: string;
  employer_id: string;
  storage_path: string;
  status: "uploaded" | "verified" | "rejected";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

/** Singleton row (id is always 1) — see migration 0003. */
export interface AppSettingsRow {
  id: 1;
  payments_enabled: boolean;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  hire_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

/** worker_profiles joined with profiles.full_name — the shape returned by browse/admin queries. */
export interface WorkerDirectoryEntry extends WorkerProfileRow {
  full_name: string;
}

export const KENYAN_COUNTIES = [
  "Nairobi",
  "Mombasa",
  "Kisumu",
  "Nakuru",
  "Kiambu",
  "Machakos",
  "Uasin Gishu",
  "Kajiado",
  "Kilifi",
  "Nyeri",
] as const;

export const COMMON_SKILLS = [
  "Househelps",
  "Nanny / Childcare",
  "House Cleaning",
  "Cooking",
  "Elderly Care",
  "Laundry & Ironing",
  "Gardening",
  "Driving",
  "Pet Care",
  "Plumbing",
  "Electrical Work",
  "Carpentry",
  "Painting",
  "Mechanic",
  "Watchman / Watchwoman",
  "Movers",
  "Appliance repair",
  "General handymen",
] as const;

export const COMMON_LANGUAGES = [
  "Swahili",
  "English",
  "Kikuyu",
  "Luo",
  "Kamba",
  "Luhya",
  "Kalenjin",
] as const;
