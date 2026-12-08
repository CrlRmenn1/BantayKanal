import { BARANGAY_NAME, CATEGORY_LABELS, CATEGORY_LABELS_FIL } from "@/lib/constants";
import { formatDate, locationText } from "@/lib/format";
import type { Category, FloodRisk, Language, Report } from "@/lib/types";
import { fillTemplate } from "./fill";

/**
 * Formal report templates. The system fills the {placeholders} with facts from the
 * database when an official verifies a report. Officials can edit the text before
 * printing or sending it. No facts are added that are not in the database.
 */
export const FORMAL_REPORT_TEMPLATES: Record<Language, string> = {
  en: `Republic of the Philippines
Barangay {barangay}
Barangay Environment Committee

INCIDENT REPORT No. {code}
Date: {today}

TO: The Chairperson, Barangay Environment Committee
SUBJECT: Request for inspection and cleanup — {category}

On {date}, a resident reported a {category_lower} at {location}. The report was verified by the barangay and rated urgency {urgency} out of 5, with {flood_risk} flood risk.

Resident's description: "{note}"

Assessment: {reason}

In view of the above, we respectfully request an inspection and cleanup of the site at the earliest possible time to prevent flooding and health risks in the community.

Prepared by:
{official}
Barangay {barangay}
(Generated through the Bantay Kanal reporting system)`,

  fil: `Republika ng Pilipinas
Barangay {barangay}
Komite sa Kapaligiran ng Barangay

ULAT NG INSIDENTE Blg. {code}
Petsa: {today}

PARA SA: Tagapangulo, Komite sa Kapaligiran ng Barangay
PAKSA: Kahilingan para sa inspeksyon at paglilinis — {category}

Noong {date}, isang residente ang nag-ulat ng {category_lower} sa {location}. Ang ulat ay napatunayan ng barangay at binigyan ng antas ng pagkaapurahan na {urgency} sa 5, na may {flood_risk} na panganib ng pagbaha.

Paglalarawan ng residente: "{note}"

Pagtatasa: {reason}

Dahil dito, magalang naming hinihiling ang agarang inspeksyon at paglilinis ng lugar upang maiwasan ang pagbaha at panganib sa kalusugan ng komunidad.

Inihanda ni:
{official}
Barangay {barangay}
(Ginawa sa pamamagitan ng Bantay Kanal reporting system)`,
};

const FLOOD_RISK_TEXT: Record<Language, Record<FloodRisk, string>> = {
  en: { low: "low", medium: "medium", high: "high" },
  fil: { low: "mababang", medium: "katamtamang", high: "mataas" },
};

export function buildFormalReport(
  report: Pick<Report, "tracking_code" | "created_at" | "landmark" | "purok" | "latitude" | "longitude" | "note" | "triage_reason" | "flood_risk" | "report_language">,
  verified: { category: Category; urgency: number; officialName: string },
): string {
  const lang = report.report_language;
  const label = lang === "fil" ? CATEGORY_LABELS_FIL[verified.category] : CATEGORY_LABELS[verified.category];
  return fillTemplate(FORMAL_REPORT_TEMPLATES[lang], {
    barangay: BARANGAY_NAME.replace(/^Barangay\s+/i, ""),
    code: report.tracking_code,
    today: formatDate(new Date()),
    date: formatDate(report.created_at),
    category: label,
    category_lower: label.toLowerCase(),
    location: locationText(report),
    urgency: verified.urgency,
    flood_risk: FLOOD_RISK_TEXT[lang][report.flood_risk ?? "low"],
    note: report.note || (lang === "fil" ? "Walang dagdag na paglalarawan." : "No additional description."),
    reason: report.triage_reason ?? "—",
    official: verified.officialName,
  });
}
