import { Link } from "@tanstack/react-router";
import { Building2, Home, MapPin, ArrowRight } from "lucide-react";
import { formatIndianPrice } from "@/lib/utils";
import type { PropertyCardListing } from "@/lib/broker-portfolios.functions";

export function PropertyCard({ listing }: { listing: PropertyCardListing }) {
  const coverImage = listing.images[0];

  return (
    <Link
      to="/listing/$slug"
      params={{ slug: listing.slug }}
      className="group block overflow-hidden rounded-xl border border-border/70 bg-surface transition-colors hover:border-gold/60"
    >
      <div className="aspect-[16/10] overflow-hidden bg-surface-elevated">
        {coverImage ? (
          <img
            src={coverImage}
            alt={listing.property_title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <Building2 className="h-10 w-10" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="p-5">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">{listing.business_name}</p>
        <h2 className="mt-1 line-clamp-2 text-lg font-semibold leading-snug text-foreground">
          {listing.property_title}
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {listing.price && (
            <span className="text-sm font-semibold text-gold">₹ {formatIndianPrice(listing.price)}</span>
          )}
          {listing.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {listing.location}
            </span>
          )}
          {listing.bhk_type && (
            <span className="inline-flex items-center gap-1">
              <Home className="h-3.5 w-3.5" aria-hidden="true" /> {listing.bhk_type}
            </span>
          )}
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-gold">
          View property <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}