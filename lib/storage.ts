import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTO_BUCKET } from "@/lib/constants";

/** Signed URLs (valid 1 hour) for private photos. Missing files map to null. */
export async function signedUrls(supabase: SupabaseClient, paths: (string | null | undefined)[]) {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  const map = new Map<string, string | null>();
  if (!unique.length) return map;
  const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(unique, 3600);
  for (const item of data ?? []) {
    if (item.path) map.set(item.path, item.error ? null : item.signedUrl);
  }
  return map;
}

/** Deletes every photo stored for a report: {owner}/{reportId}/... */
export async function removeReportPhotos(supabase: SupabaseClient, ownerId: string, reportId: string) {
  const folder = `${ownerId}/${reportId}`;
  const { data } = await supabase.storage.from(PHOTO_BUCKET).list(folder);
  const files = (data ?? []).map((f) => `${folder}/${f.name}`);
  if (files.length) await supabase.storage.from(PHOTO_BUCKET).remove(files);
}
