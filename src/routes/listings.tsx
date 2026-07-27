import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MapPin, Home, ArrowRight, ArrowLeft } from "lucide-react";
import { formatIndianPrice } from "@/lib/utils";

type Listing = {
  id: string;
  business_name: string;
  property_title: string;
  price: string | null;
  location: string | null;
  bhk_type: string | null;
  images: string[];
  slug: string;
};

export const Route = createFileRoute("/listings")({
  component: ListingsPage,
  head: () => ({
    meta: [
      { title: "All Listings — Vyrlo Studios" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function ListingsPage() {
  const [listings, setListings] = useState<Listing[] | null>(null);

  useEffect(() => {
    supabase
      .from("listings")
      .select("id,business_name,property_title,price,location,bhk_type,images,slug")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setListings(
          ((data as unknown as Listing[]) ?? []).map((l) => ({
            ...l,
            images: Array.isArray(l.images) ? l.images : [],
          })),
        );
      });
  }, []);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="container-x py-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back home
          </Link>
          <div className="text-xs uppercase tracking-widest text-gold font-semibold">
            All Listings
          </div>
        </div>
      </header>

      <section className="container-x py-12 md:py-16">
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight">
          Browse all listings
        </h1>
        <p className="mt-3 text-muted-foreground">
          Every property currently live on Vyrlo.
        </p>

        {listings === null ? (
          <div className="mt-12 text-muted-foreground text-sm">Loading…</div>
        ) : listings.length === 0 ? (
          <div className="mt-12 text-muted-foreground text-sm">
            No listings available right now.
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((l) => (
              <Link
                key={l.id}
                to="/listing/$slug"
                params={{ slug: l.slug }}
                className="group rounded-2xl overflow-hidden border border-border/70 bg-surface hover:border-gold/60 transition-colors"
              >
                <div className="aspect-[16/10] bg-surface-elevated overflow-hidden">
                  {l.images[0] ? (
                    <img
                      src={l.images[0]}
                      alt={l.property_title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : null}
                </div>
                <div className="p-5">
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">
                    {l.business_name}
                  </div>
                  <h3 className="mt-1 font-semibold text-lg leading-snug line-clamp-2">
                    {l.property_title}
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                    {l.price && (
                      <span className="text-gold-gradient font-semibold text-sm">
                        ₹ {formatIndianPrice(l.price)}
                      </span>
                    )}
                    {l.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {l.location}
                      </span>
                    )}
                    {l.bhk_type && (
                      <span className="inline-flex items-center gap-1">
                        <Home className="h-3.5 w-3.5" /> {l.bhk_type}
                      </span>
                    )}
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-gold">
                    View details <ArrowRight className="h-4 w-4" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
