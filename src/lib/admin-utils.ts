// Storage upload helper: uploads a file and returns a long-lived signed URL.
import { supabase } from "@/integrations/supabase/client";

export async function uploadImage(file: File, folder: string): Promise<string> {
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("vyrlo")
    .upload(path, file, { cacheControl: "3600", upsert: false });
  if (upErr) throw upErr;
  // 10 years
  const { data, error } = await supabase.storage
    .from("vyrlo")
    .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (error || !data) throw error ?? new Error("Failed to create URL");
  return data.signedUrl;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}
