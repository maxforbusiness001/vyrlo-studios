// Shared, browser-side image uploader; Storage policies still validate the signed-in admin.
import { supabase } from "@/integrations/supabase/client";

const STORAGE_BUCKET = "vyrlo";
const MAX_SOURCE_IMAGE_BYTES = 30 * 1024 * 1024;
const MAX_STORED_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_IMAGE_EDGE = 2560;
const IMAGE_UPLOAD_TIMEOUT_MS = 90_000;
const REQUEST_TIMEOUT_MS = 15_000;
const SIGNED_URL_EXPIRY_SECONDS = 60 * 60 * 24 * 365 * 10;

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export const LISTING_UPLOAD_CONCURRENCY = 3;

export type UploadedImage = { url: string; path: string };

type StorageContext = {
  baseUrl: string;
  apiKey: string;
  accessToken: string;
};

type StorageResponse = { signedURL?: unknown; message?: unknown; error?: unknown } | null;

export function validateImageFile(file: Pick<File, "name" | "size" | "type">): string | null {
  if (file.size <= 0) return "This file is empty. Choose another image.";
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    return "This image is larger than 30 MB before optimization. Choose a smaller image.";
  }
  if (!getImageMime(file)) return "Use a JPEG, JPG, PNG, or WebP image.";
  return null;
}

export async function runWithConcurrency<T>(
  items: readonly T[],
  concurrency: number,
  task: (item: T, index: number) => Promise<void>,
): Promise<void> {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("Upload concurrency must be a positive whole number.");
  }

  let nextIndex = 0;
  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex;
        nextIndex += 1;
        const item = items[index];
        if (item === undefined) continue;
        await task(item, index);
      }
    }),
  );
}

export async function uploadImageWithProgress(
  file: File,
  folder: string,
  onProgress?: (percent: number | null) => void,
): Promise<UploadedImage> {
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(`${file.name}: ${validationError}`);

  const context = await getStorageContext();
  onProgress?.(null);
  const mimeType = getImageMime(file);
  if (!mimeType) throw new Error(`${file.name}: Use a JPEG, JPG, PNG, or WebP image.`);

  const prepared = await prepareImage(file, mimeType);
  if (prepared.blob.size > MAX_STORED_IMAGE_BYTES) {
    throw new Error(`${file.name} is still larger than 20 MB after optimization. Choose a smaller image.`);
  }

  const extension = extensionForMime(prepared.mimeType);
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const uploadUrl = `${context.baseUrl}/storage/v1/object/${STORAGE_BUCKET}/${encodedPath}`;

  await storageRequest({
    context,
    url: uploadUrl,
    method: "POST",
    body: prepared.blob,
    contentType: prepared.mimeType,
    action: `uploading ${file.name}`,
    timeoutMs: IMAGE_UPLOAD_TIMEOUT_MS,
    onProgress,
  });

  try {
    const signUrl = `${context.baseUrl}/storage/v1/object/sign/${STORAGE_BUCKET}/${encodedPath}`;
    const response = await storageRequest({
      context,
      url: signUrl,
      method: "POST",
      body: JSON.stringify({ expiresIn: SIGNED_URL_EXPIRY_SECONDS }),
      contentType: "application/json",
      action: `creating a display link for ${file.name}`,
      timeoutMs: REQUEST_TIMEOUT_MS,
    });
    if (typeof response?.signedURL !== "string") {
      throw new Error("Storage did not return an image link. Please retry this photo.");
    }
    return { url: resolveSignedStorageUrl(context.baseUrl, response.signedURL), path };
  } catch (error) {
    try {
      await deleteStoragePaths([path], context);
    } catch {
      // Keep the original display-link error; the storage policy remains unchanged.
    }
    throw error;
  }
}

export async function uploadImage(file: File, folder: string): Promise<string> {
  const uploaded = await uploadImageWithProgress(file, folder);
  return uploaded.url;
}

export async function deleteUploadedImages(imageUrls: string[]): Promise<void> {
  const paths = [...new Set(imageUrls.map(getStoredImagePath).filter((path): path is string => Boolean(path)))];
  if (paths.length === 0) return;
  const context = await getStorageContext();
  await deleteStoragePaths(paths, context);
}

export function resolveSignedStorageUrl(baseUrl: string, signedUrl: string): string {
  if (/^https?:\/\//i.test(signedUrl)) return new URL(signedUrl).toString();
  const normalizedPath = signedUrl.startsWith("/") ? signedUrl : `/${signedUrl}`;
  return `${baseUrl.replace(/\/$/, "")}/storage/v1${normalizedPath}`;
}

async function prepareImage(file: File, sourceMime: string): Promise<{ blob: Blob; mimeType: string }> {
  if (typeof createImageBitmap !== "function") {
    if (file.size > MAX_STORED_IMAGE_BYTES) {
      throw new Error("This browser cannot optimize the image. Choose a file smaller than 20 MB.");
    }
    return { blob: file, mimeType: sourceMime };
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await withTimeout(
      createImageBitmap(file),
      30_000,
      "Preparing this image took too long. Choose another image and retry.",
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes("took too long")) throw error;
    throw new Error("This file could not be read as an image. Use a JPEG, PNG, or WebP file.");
  }

  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  const needsOptimization = file.size > 2 * 1024 * 1024 || scale < 1;
  if (!needsOptimization) {
    bitmap.close();
    return { blob: file, mimeType: sourceMime };
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("This browser could not prepare the image. Choose a smaller image and retry.");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let compressed: Blob;
  try {
    compressed = await withTimeout(
      new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Image optimization failed."))),
          "image/webp",
          0.86,
        );
      }),
      30_000,
      "Preparing this image took too long. Choose another image and retry.",
    );
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }

  const compressedMime = getImageMime({ name: "optimized.webp", type: compressed.type, size: compressed.size });
  if (!compressedMime) return { blob: file, mimeType: sourceMime };
  if (scale === 1 && compressed.size >= file.size) return { blob: file, mimeType: sourceMime };
  return { blob: compressed, mimeType: compressedMime };
}

function getImageMime(file: Pick<File, "name" | "type"> & { size?: number }): string | null {
  const normalizedType = file.type.toLowerCase();
  if (Object.values(MIME_BY_EXTENSION).includes(normalizedType)) return normalizedType;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[extension] ?? null;
}

function extensionForMime(mimeType: string): string {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/png") return "png";
  return "webp";
}

async function getStorageContext(): Promise<StorageContext> {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
  const apiKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!baseUrl || !apiKey) throw new Error("Image storage is not configured. Please reconnect the project storage.");

  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new Error("Your admin session has expired. Sign in again before uploading photos.");
  }
  return { baseUrl, apiKey, accessToken: data.session.access_token };
}

async function storageRequest({
  context,
  url,
  method,
  body,
  contentType,
  action,
  timeoutMs,
  onProgress,
}: {
  context: StorageContext;
  url: string;
  method: "POST" | "DELETE";
  body: Blob | string;
  contentType: string;
  action: string;
  timeoutMs: number;
  onProgress?: (percent: number | null) => void;
}): Promise<StorageResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader("apikey", context.apiKey);
    xhr.setRequestHeader("Authorization", `Bearer ${context.accessToken}`);
    xhr.setRequestHeader("Content-Type", contentType);
    if (body instanceof Blob) {
      xhr.setRequestHeader("Cache-Control", "max-age=3600");
      xhr.setRequestHeader("X-Upsert", "false");
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new Error(`Network connection failed while ${action}. Check your connection and retry.`));
    xhr.ontimeout = () => reject(new Error(`${action} timed out. Check your connection and retry.`));
    xhr.onabort = () => reject(new Error(`${action} was interrupted. Retry this photo.`));
    xhr.onload = () => {
      let response: StorageResponse = null;
      try {
        response = xhr.responseText ? (JSON.parse(xhr.responseText) as StorageResponse) : null;
      } catch {
        response = null;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(storageError(xhr.status, response, action));
        return;
      }
      resolve(response);
    };
    xhr.send(body);
  });
}

function storageError(status: number, response: StorageResponse, action: string): Error {
  if (status === 401 || status === 403) {
    return new Error("Storage permission denied. Sign in again with an administrator account and retry.");
  }
  if (status === 413) {
    return new Error("The image exceeds the 20 MB storage limit after optimization. Choose a smaller image.");
  }
  if (status === 415) return new Error("Only JPEG, PNG, and WebP images are accepted.");
  const detail = typeof response?.message === "string" ? response.message : typeof response?.error === "string" ? response.error : null;
  return new Error(detail ? `Storage could not finish ${action}: ${detail}` : `Storage could not finish ${action} (HTTP ${status}). Retry.`);
}

async function deleteStoragePaths(paths: string[], context: StorageContext): Promise<void> {
  await storageRequest({
    context,
    url: `${context.baseUrl}/storage/v1/object/${STORAGE_BUCKET}`,
    method: "DELETE",
    body: JSON.stringify({ prefixes: paths }),
    contentType: "application/json",
    action: "removing saved photos",
    timeoutMs: REQUEST_TIMEOUT_MS,
  });
}

function getStoredImagePath(imageUrl: string): string | null {
  try {
    const url = new URL(imageUrl);
    const baseUrl = import.meta.env.VITE_SUPABASE_URL;
    if (!baseUrl || url.origin !== new URL(baseUrl).origin) return null;
    const prefixes = [
      `/storage/v1/object/sign/${STORAGE_BUCKET}/`,
      `/storage/v1/object/public/${STORAGE_BUCKET}/`,
      `/storage/v1/object/authenticated/${STORAGE_BUCKET}/`,
      `/object/sign/${STORAGE_BUCKET}/`,
      `/object/public/${STORAGE_BUCKET}/`,
      `/object/authenticated/${STORAGE_BUCKET}/`,
    ];
    const prefix = prefixes.find((candidate) => url.pathname.includes(candidate));
    if (!prefix) return null;
    const start = url.pathname.indexOf(prefix) + prefix.length;
    return url.pathname.slice(start).split("/").map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(resolve, reject).finally(() => clearTimeout(timeout));
  });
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
