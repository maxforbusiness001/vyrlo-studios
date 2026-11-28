import { Link } from "@tanstack/react-router";
import { ArrowRight, Building2, MapPin } from "lucide-react";
import type { PortfolioPublicCard } from "@/lib/broker-portfolios.functions";

export function BrokerPortfolioCard({ portfolio }: { portfolio: PortfolioPublicCard }) {
  return (
    <article className="group overflow-hidden rounded-xl border border-border/70 bg-surface transition-colors hover:border-gold/60">
      <Link to="/portfolios/$slug" params={{ slug: portfolio.slug }} className="block">
        <div className="relative aspect-[16/8] overflow-hidden bg-surface-elevated">
          {portfolio.cover_image_url ? (
            <img
              src={portfolio.cover_image_url}
              alt={`${portfolio.name} portfolio cover`}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : portfolio.logo_url ? (
            <div className="flex h-full items-center justify-center p-8">
              <img src={portfolio.logo_url} alt={`${portfolio.name} logo`} className="h-full max-w-[70%] object-contain" />
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <Building2 className="h-12 w-12" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="p-5">
          <h2 className="text-xl font-bold leading-snug">{portfolio.name}</h2>
          {portfolio.location && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 text-gold" aria-hidden="true" /> {portfolio.location}
            </p>
          )}
          {portfolio.description && (
            <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
              {portfolio.description}
            </p>
          )}
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/70 pt-4">
            <span className="text-sm text-muted-foreground">
              {portfolio.listing_count} {portfolio.listing_count === 1 ? "property" : "properties"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold">
              View Portfolio <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}