// Supabase Storage: where the original files live (not in the database).
// Uses the service_role key, so it must only ever run on the server.
import { createClient } from "@supabase/supabase-js";
import { env } from "../env.ts";

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const bucket = () => supabase.storage.from(env.STORAGE_BUCKET);

export async function uploadFile(path: string, body: Buffer, contentType: string): Promise<void> {
  const { error } = await bucket().upload(path, body, { contentType, upsert: false });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
}

export async function downloadFile(path: string): Promise<Buffer> {
  const { data, error } = await bucket().download(path);
  if (error) throw new Error(`Storage download failed: ${error.message}`);
  return Buffer.from(await data.arrayBuffer());
}

export async function deleteFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await bucket().remove(paths);
  if (error) throw new Error(`Storage delete failed: ${error.message}`);
}

/** A temporary download link, so the browser never needs Storage keys. */
export async function createDownloadUrl(path: string, expiresInSeconds = 60): Promise<string> {
  const { data, error } = await bucket().createSignedUrl(path, expiresInSeconds);
  if (error) throw new Error(`Storage link failed: ${error.message}`);
  return data.signedUrl;
}
