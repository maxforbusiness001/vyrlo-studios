import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle, MapPin, Home, Ruler, ChevronLeft, ChevronRight } from "lucide-react";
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
    const listing: Listing = {
      ...(data as unknown as Listing),
      images: Array.isArray((data as { images: unknown }).images)
        ? ((data as { images: unknown }).images as string[])
        : [],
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

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="container-x py-5">
          <div className="text-xs uppercase tracking-widest text-gold font-semibold">
            {listing.location || "Real Estate"}
          </div>
          <h1 className="mt-1 text-2xl md:text-4xl font-extrabold tracking-tight">
            {listing.business_name}
          </h1>
        </div>
      </header>

      <div className="container-x py-8 md:py-12 max-w-4xl">
        {/* Gallery */}
        {cur ? (
          <div className="rounded-2xl overflow-hidden border border-border/70 bg-surface">
            <div className="relative aspect-[16/10] bg-surface-elevated">
              <img src={cur} alt={listing.property_title} className="w-full h-full object-cover" />
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setIdx((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 backdrop-blur"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => setIdx((i) => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 backdrop-blur"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setIdx(i)}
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
            {images.length > 1 && (
              <div className="p-3 flex gap-2 overflow-x-auto">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setIdx(i)}
                    className={
                      "shrink-0 h-16 w-24 rounded overflow-hidden border-2 " +
                      (i === idx ? "border-gold" : "border-transparent")
                    }
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-8">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
            {listing.property_title}
          </h2>

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            {listing.price && (
              <div className="text-xl md:text-2xl font-bold text-gold-gradient">
                {listing.price}
              </div>
            )}
            {listing.location && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <MapPin className="h-4 w-4" /> {listing.location}
              </div>
            )}
            {listing.bhk_type && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Home className="h-4 w-4" /> {listing.bhk_type}
              </div>
            )}
            {listing.area_sqft && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Ruler className="h-4 w-4" /> {listing.area_sqft} sqft
              </div>
            )}
          </div>

          <p className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed whitespace-pre-wrap">
            {listing.description}
          </p>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-whatsapp px-7 py-4 text-base font-semibold text-whatsapp-foreground hover:opacity-90 transition-opacity"
          >
            <MessageCircle className="h-5 w-5" />
            Enquire on WhatsApp
          </a>
        </div>
      </div>

      <footer className="border-t border-border/60 mt-16 py-8">
        <div className="container-x text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {listing.business_name}
        </div>
      </footer>
    </main>
  );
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
