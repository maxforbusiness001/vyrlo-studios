<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Application Architecture
- Keep broker portfolio pages and management separate from the existing studio-work portfolio projects because they represent different data domains.
- Store broker metadata in `public.portfolios` and associate properties through nullable `public.listings.portfolio_id` with `ON DELETE SET NULL`, so removing a portfolio never removes properties.
- Reuse one property-card component across the all-properties directory and broker portfolio pages to keep listing presentation consistent.
- Keep listing photos in the ordered `listings.images` field and route admin uploads through the shared browser helper with current-user permissions, bounded concurrency, progress, and per-file retries; this preserves public gallery ordering without bypassing admin-only storage policies.
