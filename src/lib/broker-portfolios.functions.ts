import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/integrations/supabase/types";

export type PortfolioPublicCard = Pick<
  Tables<"portfolios">,
  "id" | "name" | "slug" | "description" | "location" | "contact_phone" | "logo_url" | "cover_image_url"
> & { listing_count: number };

export type PortfolioPublicDetail = Pick<
  Tables<"portfolios">,
  "id" | "name" | "slug" | "description" | "location" | "contact_phone" | "logo_url" | "cover_image_url"
>;

export type PropertyCardListing = Pick<
  Tables<"listings">,
  "id" | "business_name" | "property_title" | "price" | "location" | "bhk_type" | "slug"
> & { images: string[] };

function createPublicClient(url: string, key: string) {
  return createClient<Database>(url, key, {
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((value, name) => headers.set(name, value));
        }
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function resolvePublicApiConfig(
  serverUrl: string | undefined,
  serverKey: string | undefined,
  buildUrl: string | undefined,
  buildKey: string | undefined,
) {
  const url = serverUrl || buildUrl;
  const key = serverKey || buildKey;
  return url && key ? { url, key } : null;
}

function toPropertyCardListing(
  row: Pick<
    Tables<"listings">,
    "id" | "business_name" | "property_title" | "price" | "location" | "bhk_type" | "slug" | "images"
  >,
): PropertyCardListing {
  return {
    id: row.id,
    business_name: row.business_name,
    property_title: row.property_title,
    price: row.price,
    location: row.location,
    bhk_type: row.bhk_type,
    slug: row.slug,
    images: Array.isArray(row.images)
      ? row.images.filter((image): image is string => typeof image === "string")
      : [],
  };
}

export const getPublicBrokerDirectory = createServerFn({ method: "GET" }).handler(async () => {
  const config = resolvePublicApiConfig(
    process.env["SUPABASE_URL"],
    process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_ANON_KEY"],
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  );
  if (!config) throw new Error("Public property pages are temporarily unavailable.");

  const client = createPublicClient(config.url, config.key);
  const [portfolioResult, listingResult] = await Promise.all([
    client
      .from("portfolios")
      .select("id,name,slug,description,location,contact_phone,logo_url,cover_image_url")
      .eq("is_published", true)
      .order("name", { ascending: true }),
    client
      .from("listings")
      .select("id,business_name,property_title,price,location,bhk_type,slug,images,portfolio_id,created_at")
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
  ]);

  if (portfolioResult.error || listingResult.error) {
    throw new Error("Could not load broker portfolios and property listings.");
  }

  const listingCounts = new Map<string, number>();
  for (const listing of listingResult.data ?? []) {
    if (listing.portfolio_id) {
      listingCounts.set(listing.portfolio_id, (listingCounts.get(listing.portfolio_id) ?? 0) + 1);
    }
  }

  return {
    portfolios: (portfolioResult.data ?? []).map((portfolio) => ({
      ...portfolio,
      listing_count: listingCounts.get(portfolio.id) ?? 0,
    })),
    listings: (listingResult.data ?? []).map(toPropertyCardListing),
  };
});

export const getPublicBrokerPortfolio = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => {
    if (!input || typeof input.slug !== "string" || !input.slug.trim()) {
      throw new Error("A portfolio URL is required.");
    }
    return { slug: input.slug.trim() };
  })
  .handler(async ({ data }) => {
    const config = resolvePublicApiConfig(
      process.env["SUPABASE_URL"],
      process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_ANON_KEY"],
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    );
    if (!config) throw new Error("This broker portfolio is temporarily unavailable.");

    const client = createPublicClient(config.url, config.key);
    const { data: portfolio, error: portfolioError } = await client
      .from("portfolios")
      .select("id,name,slug,description,location,contact_phone,logo_url,cover_image_url")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();

    if (portfolioError) throw new Error("Could not load this broker portfolio.");
    if (!portfolio) return { portfolio: null, listings: [] };

    const { data: listings, error: listingError } = await client
      .from("listings")
      .select("id,business_name,property_title,price,location,bhk_type,slug,images,created_at")
      .eq("portfolio_id", portfolio.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (listingError) throw new Error("Could not load the properties in this portfolio.");

    return {
      portfolio,
      listings: (listings ?? []).map(toPropertyCardListing),
    };
  });