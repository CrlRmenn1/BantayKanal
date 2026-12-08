import type { Blockage, Category, FloodRisk, PileSize, ReportStatus } from "./types";

export const CATEGORIES: Category[] = ["clogged_drain", "illegal_dumping", "overflowing_bin", "waterway_trash", "other"];

export const CATEGORY_LABELS: Record<Category, string> = {
  clogged_drain: "Clogged drain",
  illegal_dumping: "Illegal dumping",
  overflowing_bin: "Overflowing bin",
  waterway_trash: "Trash in waterway",
  other: "Other",
};

export const CATEGORY_LABELS_FIL: Record<Category, string> = {
  clogged_drain: "Baradong kanal",
  illegal_dumping: "Ilegal na pagtatapon ng basura",
  overflowing_bin: "Umaapaw na basurahan",
  waterway_trash: "Basura sa ilog o sapa",
  other: "Iba pa",
};

export const STATUSES: ReportStatus[] = ["submitted", "verified", "scheduled", "cleared", "rejected"];

export const STATUS_LABELS: Record<ReportStatus, string> = {
  submitted: "Submitted",
  verified: "Verified",
  scheduled: "Cleanup scheduled",
  cleared: "Cleared",
  rejected: "Rejected",
};

export const BLOCKAGE_LABELS: Record<Blockage, string> = {
  none: "No drain blocked",
  partial: "Partly blocked",
  full: "Fully blocked",
};

export const PILE_LABELS: Record<PileSize, string> = {
  small: "Small (a few pieces)",
  medium: "Medium (a few sacks)",
  large: "Large (a truckload)",
};

export const FLOOD_RISK_LABELS: Record<FloodRisk, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

/** Puroks of the partner barangay. Edit to match your barangay. */
export const PUROKS = ["Purok 1", "Purok 2", "Purok 3", "Purok 4", "Purok 5", "Purok 6", "Purok 7"];

export const BARANGAY_NAME = process.env.NEXT_PUBLIC_BARANGAY_NAME || "Barangay";

export const PHOTO_BUCKET = "report-photos";
export const MAX_REPORTS_PER_DAY = 5;
