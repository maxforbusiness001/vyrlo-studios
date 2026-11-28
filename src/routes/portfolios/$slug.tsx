import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Building2, Check, Copy, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PropertyCard } from "@/components/listings/PropertyCard";
import { getPublicBrokerPortfolio } from "@/lib/broker-portfolios.functions";

export const Route = createFileRoute("/portfolios/$slug")({
  loader: async ({ params }) => {
    const result = await getPublicBrokerPortfolio({ data: { slug: params.slug } });
    if (!result.portfolio) throw notFound();
    return result;
  },
  head: ({ loaderData }) => {
    const portfolio = loaderData?.portfolio;
    const title = portfolio ? `${portfolio.name} | Vyrlo Studios` : "Broker Portfolio | Vyrlo Studios";
    const description =
      portfolio?.description.trim() ||
      (portfolio ? `Explore available properties from ${portfolio.name}.` : "Explore a real-estate broker portfolio.");
    const image = [portfolio?.cover_image_url, portfolio?.logo_url].find((url) => url?.startsWith("https://"));
    const meta = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    if (image) {
      meta.push({ property: "og:image", content: image });
      meta.push({ name: "twitter:image", content: image });
    }
    return { meta };
  },
  component: BrokerPortfolioPage,
  errorComponent: ({ error }) => (
    <main className="container-x py-16" role="alert">
      <h1 className="text-2xl font-bold">This portfolio could not load</h1>
      <p className="mt-3 text-muted-foreground">
        {error instanceof Error ? error.message : "Please try again in a moment."}
      </p>
    </main>
  ),
  notFoundComponent: () => (
    <main className="container-x py-16">
      <h1 className="text-2xl font-bold">Portfolio unavailable</h1>
      <p className="mt-2 text-muted-foreground">This broker portfolio is not published or no longer exists.</p>
      <Link to="/listings" search={{ q: "", view: "portfolios" }} className="mt-5 inline-flex text-sm font-semibold text-gold hover:underline">
        Browse broker portfolios
      </Link>
    </main>
  ),
});

function BrokerPortfolioPage() {
  const { portfolio, listings } = Route.useLoaderData();
  const [copied, setCopied] = useState(false);

  async function copyPortfolioLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      try {
        const input = document.createElement("textarea");
        input.value = window.location.href;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        input.select();
        const success = document.execCommand("copy");
        input.remove();
        if (!success) throw new Error("Copy failed");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        setCopied(false);
      }
    }
  }

  const contactHref = portfolio.contact_phone?.replace(/[^\d+]/g, "");

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="container-x flex items-center justify-between gap-4 py-5">
          <Link to="/listings" search={{ q: "", view: "portfolios" }} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Broker Portfolios
          </Link>
          <Button variant="outline" size="sm" onClick={() => void copyPortfolioLink()}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? "Link copied" : "Share Portfolio"}
          </Button>
        </div>
      </header>

      <section className="container-x py-8 md:py-12">
        {portfolio.cover_image_url && (
          <div className="aspect-[16/6] overflow-hidden rounded-xl border border-border/70 bg-surface-elevated">
            <img src={portfolio.cover_image_url} alt={`${portfolio.name} cover`} className="h-full w-full object-cover" fetchPriority="high" />
          </div>
        )}

        <div className={`flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between ${portfolio.cover_image_url ? "mt-7" : ""}`}>
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-elevated sm:h-20 sm:w-20">
              {portfolio.logo_url ? (
                <img src={portfolio.logo_url} alt={`${portfolio.name} logo`} className="h-full w-full object-contain" />
              ) : (
                <Building2 className="h-8 w-8 text-gold" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              {portfolio.location && (
                <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-gold">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {portfolio.location}
                </p>
              )}
              <h1 className="text-3xl font-bold tracking-tight md:text-5xl">{portfolio.name}</h1>
            </div>
          </div>
          {contactHref && (
            <a href={`tel:${contactHref}`} className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-gold hover:underline">
              <Phone className="h-4 w-4" aria-hidden="true" /> {portfolio.contact_phone}
            </a>
          )}
        </div>

        {portfolio.description && <p className="mt-5 max-w-3xl whitespace-pre-line leading-relaxed text-muted-foreground">{portfolio.description}</p>}
        <div className="mt-7 border-y border-border/70 py-4 text-sm text-muted-foreground">
          {listings.length} {listings.length === 1 ? "published property" : "published properties"}
        </div>

        <section className="pt-8" aria-labelledby="portfolio-properties-heading">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 id="portfolio-properties-heading" className="text-2xl font-bold">Available Properties</h2>
          </div>
          {listings.length === 0 ? (
            <div className="border-y border-border/70 py-12 text-center">
              <p className="font-medium">No properties are available in this portfolio yet.</p>
              <p className="mt-2 text-sm text-muted-foreground">Please check back soon.</p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => <PropertyCard key={listing.id} listing={listing} />)}
            </div>
          )}
        </section>
      </section>

      <footer className="mt-12 border-t border-border/60 py-7">
        <div className="container-x text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {portfolio.name}</div>
      </footer>
    </main>
  );
}