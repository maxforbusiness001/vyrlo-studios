import { describe, expect, it } from "bun:test";
import { LISTING_UPLOAD_CONCURRENCY, resolveSignedStorageUrl, runWithConcurrency, validateImageFile } from "../src/lib/admin-utils.ts";

describe("admin image upload rules", () => {
  it("accepts JPEG, JPG, PNG, and WebP files", () => {
    const files = [
      { name: "front.jpeg", type: "image/jpeg", size: 12 },
      { name: "side.jpg", type: "image/jpeg", size: 12 },
      { name: "plan.png", type: "image/png", size: 12 },
      { name: "view.webp", type: "image/webp", size: 12 },
    ];

    for (const file of files) expect(validateImageFile(file)).toBeNull();
  });

  it("supports at least 20 photos while limiting uploads to three at a time", async () => {
    const files = Array.from({ length: 20 }, (_, index) => index);
    let active = 0;
    let peakActive = 0;
    let completed = 0;

    await runWithConcurrency(files, LISTING_UPLOAD_CONCURRENCY, async () => {
      active += 1;
      peakActive = Math.max(peakActive, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active -= 1;
      completed += 1;
    });

    expect(LISTING_UPLOAD_CONCURRENCY).toBe(3);
    expect(completed).toBe(20);
    expect(peakActive).toBeLessThanOrEqual(3);
  });

  it("rejects unsupported image formats and files larger than 30 MB", () => {
    expect(validateImageFile({ name: "animation.gif", type: "image/gif", size: 10 })).toContain("JPEG");
    expect(
      validateImageFile({ name: "oversized.jpg", type: "image/jpeg", size: 30 * 1024 * 1024 + 1 }),
    ).toContain("30 MB");
  });

  it("keeps storage display links under the required storage URL path", () => {
    expect(resolveSignedStorageUrl("https://storage.example", "/object/sign/vyrlo/listings/photo.jpg?token=test"))
      .toBe("https://storage.example/storage/v1/object/sign/vyrlo/listings/photo.jpg?token=test");
  });
});