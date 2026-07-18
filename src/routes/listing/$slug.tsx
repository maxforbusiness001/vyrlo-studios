import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { waLink } from "@/lib/wa";

type Listing = {
  id: string;
  business_name: string;
  property_title: string;
  description: string;
  overview: string | null;
  price: string | null;
  location: string | null;
  bhk_type: string | null;
  baths: string | null;
  area_sqft: string | null;
  images: string[];
  whatsapp_number: string;
  slug: string;
  is_active: boolean;
};

export const Route = createFileRoute("/listing/$slug")({
  loader: async ({ params }) => {
    const { data, error } = await supabase
      .from("listings")
      .select("*")
      .eq("slug", params.slug)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw notFound();
    const row = data as unknown as Listing;
    const listing: Listing = {
      ...row,
      images: Array.isArray(row.images) ? (row.images as string[]) : [],
    };
    return { listing };
  },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { name: "googlebot", content: "noindex, nofollow" },
    ],
  }),
  component: ListingPage,
  notFoundComponent: () => (
    <UnavailableShell message="This listing is no longer available." />
  ),
  errorComponent: () => (
    <UnavailableShell message="This listing is no longer available." />
  ),
});

function ListingPage() {
  const { listing } = Route.useLoaderData();
  const [idx, setIdx] = useState(0);

  if (!listing.is_active) {
    return <UnavailableShell message="This listing is no longer available." />;
  }

  const waHref = waLink(
    listing.whatsapp_number,
    `Hi, I'm interested in ${listing.property_title}`,
  );

  const images: string[] = listing.images.length ? listing.images : [];
  const cur = images[idx];

  const stats: { label: string; value: string }[] = [];
  if (listing.bhk_type) stats.push({ label: "BHK", value: extractLead(listing.bhk_type) });
  if (listing.baths) stats.push({ label: "BATHS", value: listing.baths });
  if (listing.area_sqft)
    stats.push({ label: "AREA", value: `${formatArea(listing.area_sqft)} sft` });

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-5 md:px-8 py-8 md:py-14">
        {/* Gallery */}
        {cur ? (
          <div className="rounded-2xl overflow-hidden border border-border/70 bg-surface mb-10">
            <div className="relative aspect-[16/10] bg-surface-elevated">
              <img src={cur} alt={listing.property_title} className="w-full h-full object-cover" />
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setIdx((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 backdrop-blur"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => setIdx((i) => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 backdrop-blur"
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setIdx(i)}
                        aria-label={`Go to image ${i + 1}`}
                        className={
                          "h-1.5 w-6 rounded-full " +
                          (i === idx ? "bg-gold" : "bg-black/30")
                        }
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}

        {/* Title */}
        <h1 className="font-serif text-[2.25rem] leading-[1.1] md:text-6xl md:leading-[1.05] tracking-tight">
          {listing.property_title}
        </h1>

        {/* Price */}
        {listing.price && (
          <div className="mt-5 text-2xl md:text-3xl font-semibold tracking-tight">
            {listing.price}
          </div>
        )}

        {/* Stats */}
        {stats.length > 0 && (
          <>
            <div className="mt-8 border-t border-border/70" />
            <div className="grid grid-cols-3 gap-4 py-8">
              {stats.map((s) => (
                <div key={s.label} className="text-center">
                  <div className="text-3xl md:text-4xl font-semibold tracking-tight">
                    {s.value}
                  </div>
                  <div className="mt-2 text-xs md:text-sm tracking-[0.2em] text-muted-foreground">
                    {s.label}
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-border/70" />
          </>
        )}

        {/* CTA */}
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 flex items-center justify-center gap-2 w-full rounded-md bg-gold py-5 text-base font-semibold tracking-[0.15em] text-gold-foreground hover:opacity-95 transition-opacity"
        >
          <MessageCircle className="h-5 w-5" />
          ENQUIRE NOW
        </a>

        {/* Overview */}
        {(listing.overview || listing.description) && (
          <section className="mt-16">
            <h2 className="font-serif text-3xl md:text-5xl tracking-tight">Overview</h2>
            <div className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {listing.overview?.trim() ? listing.overview : listing.description}
            </div>
          </section>
        )}

        {/* Location */}
        {listing.location && (
          <div className="mt-10 text-sm text-muted-foreground">
            <span className="tracking-[0.2em] uppercase text-xs">Location</span>
            <div className="mt-1 text-base text-foreground">{listing.location}</div>
          </div>
        )}
      </div>

      <footer className="border-t border-border/60 mt-8 py-8">
        <div className="container-x text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {listing.business_name}
        </div>
      </footer>
    </main>
  );
}

function extractLead(s: string): string {
  const m = s.match(/\d+(\.\d+)?/);
  return m ? m[0] : s;
}

function formatArea(s: string): string {
  const n = Number(s.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n === 0) return s;
  return n.toLocaleString("en-IN");
}

function UnavailableShell({ message }: { message: string }) {
  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-bold">{message}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Please check with the agent or try a different link.
        </p>
      </div>
    </main>
  );
}
