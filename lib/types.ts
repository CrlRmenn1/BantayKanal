// Row types that mirror supabase/migrations/20261205000000_init.sql.

export type Role = "resident" | "official" | "admin";
export type Category = "clogged_drain" | "illegal_dumping" | "overflowing_bin" | "waterway_trash" | "other";
export type ReportStatus = "submitted" | "verified" | "scheduled" | "cleared" | "rejected";
export type Blockage = "none" | "partial" | "full";
export type PileSize = "small" | "medium" | "large";
export type FloodRisk = "low" | "medium" | "high";
export type AiStatus = "pending" | "done" | "failed";
export type Language = "en" | "fil";

export type Profile = {
  id: string;
  full_name: string;
  role: Role;
  purok: string | null;
  contact_number: string | null;
  is_active: boolean;
  created_at: string;
};

export type Report = {
  id: string;
  tracking_code: string;
  reporter_id: string;
  photo_path: string;
  latitude: number | null;
  longitude: number | null;
  landmark: string | null;
  purok: string;
  note: string;
  reported_category: Category;
  blockage: Blockage;
  water_pooling: boolean;
  pile_size: PileSize;
  near_waterway: boolean;
  privacy_flag: boolean;
  ai_category: Category | null;
  ai_is_waste: boolean | null;
  ai_confidence: number | null;
  ai_scores: Record<string, number> | null;
  ai_model: string | null;
  ai_status: AiStatus;
  ai_checked_at: string | null;
  auto_urgency: number | null;
  flood_risk: FloodRisk | null;
  triage_reason: string | null;
  category: Category | null;
  urgency: number | null;
  draft_report: string | null;
  report_language: Language;
  verified_by: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
  status: ReportStatus;
  created_at: string;
  updated_at: string;
};

export type StatusHistory = {
  id: string;
  report_id: string;
  status: ReportStatus;
  changed_by: string | null;
  note: string | null;
  created_at: string;
};

export type Cleanup = {
  id: string;
  report_id: string;
  scheduled_date: string;
  crew: string;
  after_photo_path: string | null;
  cleared_at: string | null;
  assigned_by: string | null;
  created_at: string;
};

export type Rating = {
  id: string;
  report_id: string;
  resident_id: string;
  score: number;
  comment: string | null;
  created_at: string;
};

export type WeeklySummary = {
  id: string;
  week_start: string;
  week_end: string;
  content: string;
  stats: Record<string, unknown>;
  generated_by: string | null;
  created_at: string;
};

/** Shape returned by the public track_report(code) function. */
export type TrackResult = {
  tracking_code: string;
  status: ReportStatus;
  category: Category;
  purok: string;
  created_at: string;
  scheduled_date: string | null;
  cleared_at: string | null;
  history: { status: ReportStatus; created_at: string }[];
};
