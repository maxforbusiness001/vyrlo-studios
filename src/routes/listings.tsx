import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrokerPortfolioCard } from "@/components/listings/BrokerPortfolioCard";
import { PropertyCard } from "@/components/listings/PropertyCard";
import { getPublicBrokerDirectory } from "@/lib/broker-portfolios.functions";

export const Route = createFileRoute("/listings")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search.q === "string" ? search.q : "",
    view: search.view === "properties" ? ("properties" as const) : ("portfolios" as const),
  }),
  loaderDeps: () => ({}),
  loader: () => getPublicBrokerDirectory(),
  head: () => ({
    meta: [
      { title: "Browse Broker Portfolios | Vyrlo Studios" },
      {
        name: "description",
        content: "Explore published property portfolios from brokers, agencies, and real-estate professionals.",
      },
      { property: "og:title", content: "Browse Broker Portfolios | Vyrlo Studios" },
      {
        property: "og:description",
        content: "Explore published property portfolios from brokers, agencies, and real-estate professionals.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ListingsPage,
  errorComponent: ({ error }) => (
    <main className="container-x py-16" role="alert">
      <h1 className="text-2xl font-bold">Broker portfolios could not load</h1>
      <p className="mt-3 text-muted-foreground">
        {error instanceof Error ? error.message : "Please try again in a moment."}
      </p>
    </main>
  ),
  notFoundComponent: () => <main className="container-x py-16">No broker portfolios are available.</main>,
});

function ListingsPage() {
  const { portfolios, listings } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/listings" });
  const query = search.q.trim().toLocaleLowerCase();
  const visiblePortfolios = portfolios.filter((portfolio) =>
    `${portfolio.name} ${portfolio.location ?? ""}`.toLocaleLowerCase().includes(query),
  );
  const showingProperties = search.view === "properties";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="container-x flex items-center justify-between py-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back home
          </Link>
          <span className="text-xs font-semibold uppercase tracking-widest text-gold">Property Directory</span>
        </div>
      </header>

      <section className="container-x py-10 md:py-14">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight md:text-5xl">Browse Broker Portfolios</h1>
            <p className="mt-3 text-muted-foreground">Explore properties from different real-estate professionals.</p>
          </div>
          {!showingProperties && (
            <label className="relative block w-full lg:max-w-sm">
              <span className="sr-only">Search portfolios</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                value={search.q}
                onChange={(event) => {
                  void navigate({ search: (previous) => ({ ...previous, q: event.target.value }) });
                }}
                placeholder="Search brokers or agencies"
                className="w-full rounded-md border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-gold"
              />
            </label>
          )}
        </div>

        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Property directory views">
          <Button
            role="tab"
            aria-selected={!showingProperties}
            variant={showingProperties ? "outline" : "default"}
            onClick={() => void navigate({ search: (previous) => ({ ...previous, view: "portfolios" }) })}
          >
            Broker Portfolios
          </Button>
          <Button
            role="tab"
            aria-selected={showingProperties}
            variant={showingProperties ? "default" : "outline"}
            onClick={() => void navigate({ search: (previous) => ({ ...previous, view: "properties" }) })}
          >
            All Properties
          </Button>
        </div>

        {showingProperties ? (
          listings.length === 0 ? (
            <p className="mt-10 border-y border-border/70 py-10 text-sm text-muted-foreground">No active property listings are available right now.</p>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => <PropertyCard key={listing.id} listing={listing} />)}
            </div>
          )
        ) : visiblePortfolios.length === 0 ? (
          <div className="mt-10 border-y border-border/70 py-12 text-center">
            <p className="font-medium">{portfolios.length ? "No portfolios match that search." : "No broker portfolios have been published yet."}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {portfolios.length ? "Try a different broker or service area." : "Browse all current property listings instead."}
            </p>
            {portfolios.length === 0 && (
              <Button className="mt-5" variant="outline" onClick={() => void navigate({ search: (previous) => ({ ...previous, view: "properties" }) })}>
                All Properties
              </Button>
            )}
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePortfolios.map((portfolio) => <BrokerPortfolioCard key={portfolio.id} portfolio={portfolio} />)}
          </div>
        )}
      </section>
    </main>
  );
}