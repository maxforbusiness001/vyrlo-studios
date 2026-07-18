import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { waLink } from "@/lib/wa";

type Listing = {
  id: string;
  business_name: string;
  property_title: string;
  description: string;
  price: string | null;
  location: string | null;
  bhk_type: string | null;
  baths: string | null;
  area_sqft: string | null;
  overview: string;
  amenities: string[];
  video_tour_url: string | null;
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
    const raw = data as Record<string, unknown>;
    const listing: Listing = {
      ...(raw as unknown as Listing),
      images: Array.isArray(raw.images) ? (raw.images as string[]) : [],
      amenities: Array.isArray(raw.amenities) ? (raw.amenities as string[]) : [],
      overview: typeof raw.overview === "string" ? (raw.overview as string) : "",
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

  const stats: Array<{ value: string; label: string }> = [];
  if (listing.bhk_type) stats.push({ value: listing.bhk_type, label: "BHK" });
  if (listing.baths) stats.push({ value: listing.baths, label: "BATHS" });
  if (listing.area_sqft) stats.push({ value: `${listing.area_sqft} sft`, label: "AREA" });

  return (
    <main className="min-h-screen bg-white text-black">
      {/* Gallery */}
      {cur && (
        <div className="w-full bg-neutral-100">
          <div className="mx-auto max-w-4xl">
            <div className="relative aspect-[4/3] md:aspect-[16/10] bg-neutral-200">
              <img
                src={cur}
                alt={listing.property_title}
                className="w-full h-full object-cover"
              />
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setIdx((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 shadow"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => setIdx((i) => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 shadow"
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
                          (i === idx ? "bg-gold" : "bg-black/25")
                        }
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-3xl px-5 md:px-6 py-10 md:py-14">
        {/* Title */}
        <h1 className="font-serif text-4xl md:text-5xl leading-[1.1] tracking-tight">
          {listing.property_title}
        </h1>

        {/* Price */}
        {listing.price && (
          <div className="mt-5 text-2xl md:text-3xl font-semibold tracking-tight">
            {listing.price}
          </div>
        )}

        {/* Location */}
        {listing.location && (
          <div className="mt-2 text-sm text-neutral-500 uppercase tracking-wider">
            {listing.location}
          </div>
        )}

        {/* Divider */}
        <div className="my-8 h-px bg-neutral-200" />

        {/* Stats */}
        {stats.length > 0 && (
          <div
            className="grid text-center"
            style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
          >
            {stats.map((s) => (
              <div key={s.label} className="py-2">
                <div className="text-3xl md:text-4xl font-semibold tracking-tight">
                  {s.value}
                </div>
                <div className="mt-2 text-xs tracking-[0.2em] text-neutral-500">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="my-8 h-px bg-neutral-200" />

        {/* Enquire */}
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full text-center rounded-md bg-gold hover:opacity-90 transition-opacity text-white font-semibold tracking-[0.2em] uppercase py-5 text-sm md:text-base"
        >
          Enquire Now
        </a>

        {/* Overview */}
        {(listing.overview || listing.description) && (
          <section className="mt-14">
            <h2 className="font-serif text-3xl md:text-4xl tracking-tight">
              Overview
            </h2>
            <div className="mt-6 text-base md:text-lg text-neutral-700 leading-relaxed whitespace-pre-wrap">
              {listing.overview || listing.description}
            </div>
          </section>
        )}

        {/* Amenities */}
        {listing.amenities.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif text-3xl md:text-4xl tracking-tight">
              Amenities
            </h2>
            <ul className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
              {listing.amenities.map((a: string, i: number) => (
                <li key={i} className="flex items-start gap-3 text-base md:text-lg">
                  <span className="mt-2.5 h-1.5 w-1.5 rounded-full bg-gold shrink-0" />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Video Tour */}
        {listing.video_tour_url && (
          <section className="mt-14">
            <h2 className="font-serif text-3xl md:text-4xl tracking-tight">
              Video Tour
            </h2>
            <a
              href={listing.video_tour_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block text-gold underline underline-offset-4 break-all"
            >
              {listing.video_tour_url}
            </a>
          </section>
        )}

        {/* Bottom CTA */}
        <div className="mt-16">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full text-center rounded-md bg-gold hover:opacity-90 transition-opacity text-white font-semibold tracking-[0.2em] uppercase py-5 text-sm md:text-base"
          >
            Enquire Now
          </a>
        </div>
      </div>

      <footer className="mt-8 bg-black text-white">
        <div className="mx-auto max-w-3xl px-5 md:px-6 py-8 text-center text-xs text-white/70">
          © {new Date().getFullYear()} {listing.business_name}
        </div>
      </footer>
    </main>
  );
}

function UnavailableShell({ message }: { message: string }) {
  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-white text-black">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-bold">{message}</h1>
        <p className="mt-3 text-sm text-neutral-500">
          Please check with the agent or try a different link.
        </p>
      </div>
    </main>
  );
}
