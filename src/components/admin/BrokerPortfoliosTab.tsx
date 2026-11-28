import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Check, ExternalLink, ImagePlus, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { uploadImage, slugify } from "@/lib/admin-utils";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";

type Portfolio = Tables<"portfolios">;
type ListingRow = Pick<
  Tables<"listings">,
  "id" | "business_name" | "property_title" | "location" | "price" | "images" | "is_active" | "portfolio_id"
>;
type ManagedListing = Omit<ListingRow, "images"> & { images: string[] };

const inputClass =
  "w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-gold";

export function BrokerPortfoliosTab() {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [listings, setListings] = useState<ManagedListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Portfolio | null>(null);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [portfolioResult, listingResult] = await Promise.all([
      supabase.from("portfolios").select("*").order("created_at", { ascending: false }),
      supabase
        .from("listings")
        .select("id,business_name,property_title,location,price,images,is_active,portfolio_id")
        .order("created_at", { ascending: false }),
    ]);

    if (portfolioResult.error) toast.error(portfolioResult.error.message);
    else setPortfolios(portfolioResult.data ?? []);

    if (listingResult.error) toast.error(listingResult.error.message);
    else {
      setListings(
        (listingResult.data ?? []).map((listing) => ({
          ...listing,
          images: Array.isArray(listing.images)
            ? listing.images.filter((image): image is string => typeof image === "string")
            : [],
        })),
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredPortfolios = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return portfolios;
    return portfolios.filter((portfolio) =>
      `${portfolio.name} ${portfolio.location ?? ""}`.toLocaleLowerCase().includes(query),
    );
  }, [portfolios, search]);

  function openCreate() {
    setEditing(null);
    setShowForm(true);
  }

  async function deletePortfolio(portfolio: Portfolio) {
    const assignedCount = listings.filter((listing) => listing.portfolio_id === portfolio.id).length;
    const propertyMessage = assignedCount
      ? `${assignedCount} assigned ${assignedCount === 1 ? "property will" : "properties will"} be kept and moved to All Properties without a portfolio.`
      : "No property listings will be deleted.";
    if (!window.confirm(`Delete “${portfolio.name}”? ${propertyMessage}`)) return;

    setDeletingId(portfolio.id);
    try {
      const { error } = await supabase.from("portfolios").delete().eq("id", portfolio.id);
      if (error) toast.error(error.message);
      else {
        toast.success("Portfolio deleted; its property listings were kept.");
        await load();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete this portfolio.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section aria-labelledby="broker-portfolios-heading">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="broker-portfolios-heading" className="text-xl font-bold">Broker Portfolios</h2>
          <p className="mt-1 text-sm text-muted-foreground">Organize existing properties into shareable broker pages.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus aria-hidden="true" /> Add Portfolio
        </Button>
      </div>

      {showForm && (
        <BrokerPortfolioForm
          key={editing?.id ?? "new-broker-portfolio"}
          initial={editing}
          listings={listings}
          listingsLoading={loading}
          onClose={() => setShowForm(false)}
          onSaved={(keepOpen) => {
            void load();
            if (!keepOpen) setShowForm(false);
          }}
        />
      )}

      <div className="mb-5 max-w-md">
        <label htmlFor="broker-portfolio-search" className="sr-only">Search portfolios</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            id="broker-portfolio-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={`${inputClass} pl-9`}
            placeholder="Search broker portfolios"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading portfolios…
        </div>
      ) : filteredPortfolios.length === 0 ? (
        <div className="border-y border-border/70 py-12 text-center">
          <Building2 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm text-muted-foreground">
            {portfolios.length ? "No portfolios match your search." : "No broker portfolios yet."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredPortfolios.map((portfolio) => {
            const propertyCount = listings.filter((listing) => listing.portfolio_id === portfolio.id).length;
            return (
              <article key={portfolio.id} className="overflow-hidden rounded-lg border border-border/70 bg-surface">
                <div className="flex items-start gap-4 p-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-elevated">
                    {portfolio.logo_url ? (
                      <img src={portfolio.logo_url} alt={`${portfolio.name} logo`} className="h-full w-full object-contain" />
                    ) : (
                      <Building2 className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold">{portfolio.name}</h3>
                    <p className="mt-1 truncate text-xs text-muted-foreground">/portfolios/{portfolio.slug}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className={portfolio.is_published ? "text-whatsapp" : "text-muted-foreground"}>
                        {portfolio.is_published ? "Published" : "Unpublished"}
                      </span>
                      <span className="text-muted-foreground">·</span>
                      <span className="text-muted-foreground">{propertyCount} {propertyCount === 1 ? "property" : "properties"}</span>
                    </div>
                  </div>
                </div>
                {portfolio.location && <p className="px-4 pb-3 text-sm text-muted-foreground">{portfolio.location}</p>}
                <div className="flex items-center justify-between border-t border-border/70 px-3 py-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(portfolio);
                      setShowForm(true);
                    }}
                  >
                    <Pencil aria-hidden="true" /> Edit & manage listings
                  </Button>
                  <div className="flex items-center gap-1">
                    {portfolio.is_published && (
                      <Button asChild variant="ghost" size="icon" aria-label={`View ${portfolio.name} portfolio`}>
                        <a href={`/portfolios/${portfolio.slug}`} target="_blank" rel="noreferrer">
                          <ExternalLink aria-hidden="true" />
                        </a>
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={deletingId === portfolio.id}
                      onClick={() => void deletePortfolio(portfolio)}
                      aria-label={`Delete ${portfolio.name}`}
                    >
                      {deletingId === portfolio.id ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="text-destructive" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function BrokerPortfolioForm({
  initial,
  listings,
  listingsLoading,
  onClose,
  onSaved,
}: {
  initial: Portfolio | null;
  listings: ManagedListing[];
  listingsLoading: boolean;
  onClose: () => void;
  onSaved: (keepOpen?: boolean) => void;
}) {
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [description, setDescription] = useState(initial?.description ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [contactPhone, setContactPhone] = useState(initial?.contact_phone ?? "");
  const [logoUrl, setLogoUrl] = useState(initial?.logo_url ?? "");
  const [coverUrl, setCoverUrl] = useState(initial?.cover_image_url ?? "");
  const [isPublished, setIsPublished] = useState(initial?.is_published ?? false);
  const [selectedListingIds, setSelectedListingIds] = useState<string[]>(() =>
    initial ? listings.filter((listing) => listing.portfolio_id === initial.id).map((listing) => listing.id) : [],
  );
  const [listingSearch, setListingSearch] = useState("");
  const [uploading, setUploading] = useState<"logo" | "cover" | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(name));
  }, [name, slugTouched]);

  useEffect(() => {
    if (!listingsLoading && initial) {
      setSelectedListingIds(listings.filter((listing) => listing.portfolio_id === initial.id).map((listing) => listing.id));
    }
  }, [initial, listings, listingsLoading]);

  const filteredListings = useMemo(() => {
    const query = listingSearch.trim().toLocaleLowerCase();
    if (!query) return listings;
    return listings.filter((listing) =>
      `${listing.property_title} ${listing.business_name} ${listing.location ?? ""}`
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [listingSearch, listings]);

  async function uploadAsset(file: File | undefined, target: "logo" | "cover") {
    if (!file) return;
    setUploading(target);
    try {
      const url = await uploadImage(file, "broker-portfolios");
      if (target === "logo") setLogoUrl(url);
      else setCoverUrl(url);
      toast.success(`${target === "logo" ? "Logo" : "Cover image"} uploaded`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed");
    } finally {
      setUploading(null);
    }
  }

  function toggleListing(id: string) {
    setSelectedListingIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanSlug = slugify(slug);
    if (!cleanSlug) {
      toast.error("Enter a portfolio name to create its URL.");
      return;
    }

    setSaving(true);
    const payload = {
      name: name.trim(),
      slug: cleanSlug,
      description: description.trim(),
      location: location.trim() || null,
      contact_phone: contactPhone.trim() || null,
      logo_url: logoUrl || null,
      cover_image_url: coverUrl || null,
      is_published: isPublished,
    };
    let portfolioId = initial?.id ?? createdId;

    if (portfolioId) {
      const { error } = await supabase.from("portfolios").update(payload).eq("id", portfolioId);
      if (error) {
        setSaving(false);
        toast.error(error.message);
        return;
      }
    } else {
      const { data, error } = await supabase.from("portfolios").insert(payload).select("id").single();
      if (error || !data) {
        setSaving(false);
        toast.error(error?.message ?? "Could not create the portfolio.");
        return;
      }
      portfolioId = data.id;
      setCreatedId(data.id);
    }

    const { error: assignmentError } = await supabase.rpc("set_portfolio_listings", {
      _portfolio_id: portfolioId,
      _listing_ids: selectedListingIds,
    });
    setSaving(false);

    if (assignmentError) {
      toast.error("Portfolio details were saved, but property assignments could not be updated. Please retry.");
      onSaved(true);
      return;
    }

    toast.success(initial || createdId ? "Portfolio and property assignments saved." : "Portfolio created.");
    onSaved();
  }

  return (
    <form onSubmit={submit} className="mb-7 rounded-lg border border-border/70 bg-surface p-4 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-bold">{initial || createdId ? "Edit Broker Portfolio" : "New Broker Portfolio"}</h3>
          <p className="mt-1 text-sm text-muted-foreground">Set up the broker page and choose which existing properties belong to it.</p>
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close portfolio form">
          <X aria-hidden="true" />
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Broker or agency name">
          <input required value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />
        </Field>
        <Field label="Portfolio URL">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground">/portfolios/</span>
            <input
              required
              value={slug}
              onChange={(event) => {
                setSlug(event.target.value);
                setSlugTouched(true);
              }}
              className={inputClass}
            />
          </div>
        </Field>
        <Field label="Location or service area">
          <input value={location} onChange={(event) => setLocation(event.target.value)} className={inputClass} />
        </Field>
        <Field label="Contact phone (optional)">
          <input type="tel" value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} className={inputClass} />
        </Field>
      </div>

      <div className="mt-4">
        <Field label="Short professional description">
          <textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className={inputClass} />
        </Field>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <ImageField label="Broker or agency logo" value={logoUrl} onChange={setLogoUrl} onUpload={(file) => void uploadAsset(file, "logo")} uploading={uploading === "logo"} />
        <ImageField label="Portfolio cover image" value={coverUrl} onChange={setCoverUrl} onUpload={(file) => void uploadAsset(file, "cover")} uploading={uploading === "cover"} />
      </div>

      <section className="mt-6 border-t border-border/70 pt-5" aria-labelledby="manage-portfolio-listings-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h4 id="manage-portfolio-listings-heading" className="font-semibold">Manage Listings</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              {selectedListingIds.length} selected · selecting a property here moves it from any other portfolio.
            </p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <span className="sr-only">Search properties</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input value={listingSearch} onChange={(event) => setListingSearch(event.target.value)} className={`${inputClass} pl-9`} placeholder="Search properties" />
          </label>
        </div>

        {listingsLoading ? (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-md bg-surface-elevated px-4 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading existing property listings…
          </div>
        ) : listings.length === 0 ? (
          <p className="mt-4 rounded-md bg-surface-elevated px-4 py-6 text-center text-sm text-muted-foreground">Add a property listing first, then assign it here.</p>
        ) : filteredListings.length === 0 ? (
          <p className="mt-4 py-6 text-center text-sm text-muted-foreground">No properties match your search.</p>
        ) : (
          <div className="mt-4 max-h-[28rem] divide-y divide-border/70 overflow-y-auto rounded-md border border-border/70">
            {filteredListings.map((listing) => {
              const checked = selectedListingIds.includes(listing.id);
              const image = listing.images[0];
              return (
                <label key={listing.id} className="flex cursor-pointer items-center gap-3 p-3 transition-colors hover:bg-surface-elevated">
                  <input type="checkbox" checked={checked} onChange={() => toggleListing(listing.id)} className="h-4 w-4 accent-[var(--gold)]" />
                  <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-surface-elevated">
                    {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <Building2 className="h-5 w-5 text-muted-foreground" aria-hidden="true" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{listing.property_title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[listing.business_name, listing.location, listing.price].filter(Boolean).join(" · ") || "Property listing"}
                    </p>
                  </div>
                  <span className={listing.is_active ? "shrink-0 text-xs text-whatsapp" : "shrink-0 text-xs text-muted-foreground"}>
                    {listing.is_active ? "Published" : "Unpublished"}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </section>

      <label className="mt-5 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isPublished} onChange={(event) => setIsPublished(event.target.checked)} className="h-4 w-4 accent-[var(--gold)]" />
        <span>Published — visible in the public broker directory</span>
      </label>

      <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border/70 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={saving || uploading !== null || listingsLoading}>
          {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
          {saving ? "Saving…" : "Save Portfolio"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function ImageField({
  label,
  value,
  onChange,
  onUpload,
  uploading,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onUpload: (file: File | undefined) => void;
  uploading: boolean;
}) {
  return (
    <Field label={label}>
      <div className="flex flex-col gap-2">
        <input type="file" accept="image/*" onChange={(event) => onUpload(event.target.files?.[0])} className="text-sm" />
        {uploading && <span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Uploading image…</span>}
        {value && (
          <div className="flex items-center gap-3">
            <img src={value} alt="Portfolio image preview" className="h-16 w-24 rounded border border-border object-cover" />
            <Button type="button" variant="outline" size="sm" onClick={() => onChange("")}>
              <X aria-hidden="true" /> Remove image
            </Button>
          </div>
        )}
        {!value && !uploading && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><ImagePlus className="h-3.5 w-3.5" aria-hidden="true" /> Optional</span>}
      </div>
    </Field>
  );
}