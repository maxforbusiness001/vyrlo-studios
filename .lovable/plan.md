# Broker Portfolio Upgrade

## Outcome
Turn `/listings` into a broker portfolio directory while retaining access to all existing property listings, individual property URLs, and Vyrlo studio project showcases.

## Build
1. Add a database-backed `portfolios` collection and nullable `listings.portfolio_id` relationship. Restrict portfolio management to admins, show published portfolios publicly, and preserve properties as unassigned if a portfolio is deleted.
2. Add a dedicated Broker Portfolios section in the admin panel for creating, editing, publishing, uploading brand images, assigning or moving listings, and deleting portfolios without deleting properties. Add a searchable portfolio picker to listing forms.
3. Update `/listings` with broker search and an All Properties view. Add shareable `/portfolios/$slug` pages that reuse property cards and link to the existing property detail pages.
4. Preserve current data and styling, add page-specific metadata, and verify database permissions, assignment/deletion behavior, public pages, and mobile layouts.

## Technical details
- Use Lovable Cloud with a unique portfolio slug, admin RLS policies, a public read policy for published portfolios, and a nullable foreign key with `ON DELETE SET NULL`.
- Load public portfolio data through TanStack server functions; keep admin writes under existing authentication and database row policies.
- Keep broker portfolios separate from the existing studio-work portfolio projects.