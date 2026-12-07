# Broker Portfolio Upgrade

- [x] Add database-backed portfolios with admin-only management and safe listing assignment.
- [x] Build the public portfolio directory and shareable portfolio pages.
- [x] Preserve all-property browsing, individual listing URLs, and existing studio projects.
- [x] Verify create, edit, publish, assign, move, remove, delete, and responsive public flows.

# Admin Photo Upload Reliability

- [x] Replace unbounded all-or-nothing listing uploads with a three-at-a-time queue, previews, progress, clear per-file errors, and retry.
- [x] Compress supported images before upload; keep ordered images in the existing listing field and preserve admin-only storage access.
- [x] Verify upload, retry, save, refresh, and public listing display with one, five, twenty, and additional images; clean up temporary test data.