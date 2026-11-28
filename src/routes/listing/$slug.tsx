import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle, MapPin, ChevronLeft, ChevronRight, ChevronDown, X, Check, Share2 } from "lucide-react";
import { waLink } from "@/lib/wa";
import { formatIndianPrice } from "@/lib/utils";

type Listing = {
  id: string;
  business_name: string;
  property_title: string;
  description: string;
  price: string | null;
  location: string | null;
  location_link: string | null;
  amenities: string[];
  highlights: string[];
  nearby_landmarks: string[];
  bhk_type: string | null;
  baths: string | null;
  area_sqft: string | null;
  price_per_sqft: string | null;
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
    const asArray = (v: unknown): string[] =>
      Array.isArray(v) ? (v as unknown[]).filter((x): x is string => typeof x === "string") : [];
    const listing: Listing = {
      ...(data as unknown as Listing),
      images: asArray(raw.images),
      amenities: asArray(raw.amenities),
      nearby_landmarks: asArray(raw.nearby_landmarks),
      highlights: asArray(raw.highlights),
    };
    return { listing };
  },
  head: ({ loaderData }) => {
    const listing = loaderData?.listing;
    const title = listing
      ? `${listing.property_title} | ${listing.business_name} | Vyrlo Studios`
      : "Property Listing | Vyrlo Studios";
    const description = listing?.description.trim() ||
      (listing ? `View photos, pricing, and details for ${listing.property_title}.` : "View property photos, pricing, and details.");
    const image = listing?.images[0];

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "noindex, nofollow" },
        { name: "googlebot", content: "noindex, nofollow" },
        ...(image?.startsWith("https://")
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
    };
  },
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
  const [lightbox, setLightbox] = useState(false);

  const images: string[] = Array.isArray(listing.images) && listing.images.length ? listing.images : [];
  const cur = images[idx];

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(false);
      if (e.key === "ArrowLeft") setIdx((i) => (i - 1 + images.length) % images.length);
      if (e.key === "ArrowRight") setIdx((i) => (i + 1) % images.length);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [lightbox, images.length]);

  if (!listing.is_active) {
    return <UnavailableShell message="This listing is no longer available." />;
  }

  const waHref = waLink(
    listing.whatsapp_number,
    `Hi, I'm interested in ${listing.property_title}`,
  );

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
        <SwipeGallery
          images={images}
          currentIndex={idx}
          onIndexChange={setIdx}
          onOpenLightbox={() => setLightbox(true)}
          alt={listing.property_title}
        />

        <div className="mt-8">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              {listing.property_title}
            </h2>
            <ShareButton title={listing.property_title} />
          </div>

          {listing.location && (
            <div className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" /> {listing.location}
            </div>
          )}

          {listing.description && (
            <ExpandableDescription text={listing.description} />
          )}

          {/* Premium detail card */}
          <div className="mt-8 rounded-2xl border border-border/70 bg-surface p-6 md:p-8">
            {listing.price && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                  <div className="flex min-w-0 items-baseline gap-2">
                    <span className="text-2xl md:text-3xl font-bold text-gold leading-none">₹</span>
                    <span className="truncate text-2xl md:text-3xl font-bold tracking-tight">
                      {formatIndianPrice(listing.price)}
                    </span>
                  </div>
                  {listing.price_per_sqft && (
                    <span className="shrink-0 inline-flex items-center rounded-full border border-gold/30 bg-gold/10 px-3.5 py-1.5 text-xs md:text-sm font-semibold tracking-wide text-gold shadow-sm">
                      ₹{formatIndianPrice(listing.price_per_sqft)}/SFT
                    </span>
                  )}
                </div>
                <div className="mt-6 h-px bg-border/70" />
              </>
            )}

            {(listing.bhk_type || listing.baths || listing.area_sqft) && (
              <>
                <div className="grid grid-cols-3 py-6 divide-x divide-border/70">
                  {[
                    { value: listing.bhk_type, label: "BHK" },
                    { value: listing.baths, label: "BATHS" },
                    { value: listing.area_sqft ? `${listing.area_sqft} SFT` : null, label: "AREA" },
                  ].map((s, i) => (
                    <div key={i} className="flex flex-col items-center justify-center px-2 text-center">
                      <div className="text-xl md:text-2xl font-bold text-foreground">
                        {s.value || "—"}
                      </div>
                      <div className="mt-1 text-[11px] tracking-[0.15em] text-muted-foreground">
                        {s.label}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="h-px bg-border/70" />
              </>
            )}

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 flex w-full items-center justify-center rounded-md bg-gold px-6 py-4 text-sm font-semibold tracking-[0.2em] text-background hover:opacity-90 transition-opacity"
            >
              <MessageCircle className="h-4 w-4 mr-2" />
              ENQUIRE NOW
            </a>
          </div>

          {listing.highlights.length > 0 && (
            <div className="mt-8">
              <InfoSection title="Property Highlights">
                <div className="flex flex-wrap gap-2.5">
                  {listing.highlights.map((h: string, i: number) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-4 py-2 text-sm font-medium text-foreground shadow-sm"
                    >
                      <Check className="h-4 w-4 text-gold shrink-0" />
                      {h}
                    </span>
                  ))}
                </div>
              </InfoSection>
            </div>
          )}

          {(listing.location_link ||
            listing.amenities.length > 0 ||
            listing.nearby_landmarks.length > 0) && (
            <div className="mt-8 grid gap-6">
              {listing.location_link && (
                <InfoSection title="Location">
                  <a
                    href={listing.location_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-gold hover:underline break-all"
                  >
                    <MapPin className="h-4 w-4 shrink-0" />
                    <span className="text-sm">{listing.location_link}</span>
                  </a>
                </InfoSection>
              )}

              {listing.amenities.length > 0 && (
                <InfoSection title="Amenities">
                  <div className="flex flex-wrap gap-2.5">
                    {listing.amenities.map((a: string, i: number) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-3.5 py-1.5 text-sm font-medium text-foreground shadow-sm"
                      >
                        <Check className="h-3.5 w-3.5 text-gold shrink-0" />
                        {a}
                      </span>
                    ))}
                  </div>
                </InfoSection>
              )}

              {listing.nearby_landmarks.length > 0 && (
                <InfoSection title="Nearby Landmarks">
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {listing.nearby_landmarks.map((n: string, i: number) => (
                      <li
                        key={i}
                        className="flex items-center gap-2 rounded-lg border border-border/70 bg-surface px-3 py-2 text-sm"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                        {n}
                      </li>
                    ))}
                  </ul>
                </InfoSection>
              )}
            </div>
          )}
        </div>
      </div>



      <footer className="border-t border-border/60 mt-16 py-8">
        <div className="container-x text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {listing.business_name}
        </div>
      </footer>

      {lightbox && cur && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center"
          onClick={() => setLightbox(false)}
        >
          <button
            onClick={(e) => { e.stopPropagation(); setLightbox(false); }}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white z-10"
            aria-label="Close"
          >
            <X className="h-6 w-6" />
          </button>
          {images.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); setIdx((i) => (i - 1 + images.length) % images.length); }}
                className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white z-10"
                aria-label="Previous"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setIdx((i) => (i + 1) % images.length); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white z-10"
                aria-label="Next"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/80 text-sm tabular-nums">
                {idx + 1} / {images.length}
              </div>
            </>
          )}
          <img
            src={cur}
            alt={listing.property_title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-[95vw] max-h-[90vh] object-contain"
          />
        </div>
      )}
    </main>
  );
}

function SwipeGallery({
  images,
  currentIndex,
  onIndexChange,
  onOpenLightbox,
  alt,
}: {
  images: string[];
  currentIndex: number;
  onIndexChange: (index: number) => void;
  onOpenLightbox: () => void;
  alt: string;
}) {
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const isSwiping = useRef(false);

  const cur = images[currentIndex];


  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchStartY.current = e.touches[0]?.clientY ?? null;
    isSwiping.current = false;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchStartX.current == null || touchStartY.current == null || images.length <= 1) return;
    const x = e.touches[0]?.clientX ?? 0;
    const y = e.touches[0]?.clientY ?? 0;
    const dx = Math.abs(x - touchStartX.current);
    const dy = Math.abs(y - touchStartY.current);
    if (dx > dy && dx > 10) {
      isSwiping.current = true;
    }
  }, [images.length]);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartX.current == null || images.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    const threshold = 50;
    if (Math.abs(diff) > threshold) {
      if (diff < 0) {
        onIndexChange((currentIndex + 1) % images.length);
      } else {
        onIndexChange((currentIndex - 1 + images.length) % images.length);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
    isSwiping.current = false;
  }, [currentIndex, images.length, onIndexChange]);

  // Preload neighbours immediately, then the rest of the gallery when idle,
  // so swiping shows the next photo without a network wait.
  useEffect(() => {
    if (typeof window === "undefined" || images.length === 0) return;
    const loaded = new Set<string>();
    const preload = (src?: string) => {
      if (!src || loaded.has(src)) return;
      loaded.add(src);
      const img = new Image();
      img.decoding = "async";
      img.src = src;
    };

    preload(images[(currentIndex + 1) % images.length]);
    preload(images[(currentIndex - 1 + images.length) % images.length]);

    const rest = () => images.forEach(preload);
    const ric = (window as any).requestIdleCallback as
      | ((cb: () => void, opts?: { timeout: number }) => number)
      | undefined;
    const id = ric ? ric(rest, { timeout: 2000 }) : window.setTimeout(rest, 1200);
    return () => {
      if (ric && (window as any).cancelIdleCallback) (window as any).cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, [currentIndex, images]);

  if (!cur) return null;



  return (
    <div className="rounded-2xl overflow-hidden border border-border/70 bg-surface">
      <div
        className="relative aspect-[16/10] bg-surface-elevated touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <button
          type="button"
          onClick={() => onOpenLightbox()}
          className="absolute inset-0 w-full h-full cursor-zoom-in"
          aria-label="View full screen"
        >
          <img
            src={cur}
            alt={alt}
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover select-none"
            draggable={false}
          />
        </button>
        {images.length > 1 && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); onIndexChange((currentIndex - 1 + images.length) % images.length); }}
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 backdrop-blur z-10"
              aria-label="Previous image"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onIndexChange((currentIndex + 1) % images.length); }}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 backdrop-blur z-10"
              aria-label="Next image"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => onIndexChange(i)}
                  className={
                    "h-1.5 w-6 rounded-full " +
                    (i === currentIndex ? "bg-gold" : "bg-black/30")
                  }
                  aria-label={`Go to image ${i + 1}`}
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
              onClick={() => onIndexChange(i)}
              className={
                "shrink-0 h-16 w-24 rounded overflow-hidden border-2 " +
                (i === currentIndex ? "border-gold" : "border-transparent")
              }
              aria-label={`Select image ${i + 1}`}
            >
              <img src={img} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.href;
    // Custom share message: property name, intro line and the link together,
    // so every app in the share sheet shows the same text.
    const message = [
      `🏠 ${title}`,
      "",
      "Explore complete details of the property, including photos, specifications, location, pricing and other information.",
      "",
      `🔗 View property details :- ${url}`,
    ].join("\n");

    // On mobile this opens the native share sheet with all apps
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: message });
      } catch (err) {
        // AbortError = user closed the sheet; ignore it, don't copy
        if ((err as Error)?.name !== "AbortError") {
          await copyMessage(message);
        }
      }
      return;
    }
    // Desktop browsers without share support: copy the message
    await copyMessage(message);
  };

  const copyMessage = async (message: string) => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label="Share this property"
      className="shrink-0 inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-2 text-sm font-semibold text-gold transition-all duration-300 hover:bg-gold/20 hover:border-gold/60 active:scale-95"
    >
      {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
      {copied ? "Link Copied" : "Share"}
    </button>
  );
}

function ExpandableDescription({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clampable, setClampable] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight || "0");
      if (!lineHeight) return;
      setClampable(el.scrollHeight > lineHeight * 5 + 1);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [text]);

  return (
    <div className="mt-6">
      <p
        ref={ref}
        style={
          clampable && !expanded
            ? {
                display: "-webkit-box",
                WebkitLineClamp: 5,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }
            : undefined
        }
        className="text-base md:text-lg text-muted-foreground leading-relaxed whitespace-pre-wrap transition-all duration-300 ease-out"
      >
        {text}
      </p>
      {clampable && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-sm font-medium text-gold transition-all duration-300 hover:bg-gold/20 hover:border-gold/60"
        >
          {expanded ? "Show less" : "Show more"}
          <ChevronDown
            className={
              "h-4 w-4 transition-transform duration-300 " +
              (expanded ? "rotate-180" : "")
            }
          />
        </button>
      )}
    </div>
  );
}

function InfoSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-lg md:text-xl font-bold tracking-tight text-foreground">
        {title}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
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
