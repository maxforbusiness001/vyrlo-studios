import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BrokerPortfoliosTab } from "@/components/admin/BrokerPortfoliosTab";
import { toast } from "sonner";
import {
  LogOut,
  Plus,
  Trash2,
  Pencil,
  Copy,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  Check,
  X,
  Loader2,
  Upload,
  RotateCcw,
} from "lucide-react";
import { VYRLO_LOGO_URL } from "@/lib/brand";
import {
  deleteUploadedImages,
  LISTING_UPLOAD_CONCURRENCY,
  runWithConcurrency,
  slugify,
  uploadImage,
  uploadImageWithProgress,
  validateImageFile,
} from "@/lib/admin-utils";
import { cn } from "@/lib/utils";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard | Vyrlo Studios" },
      { name: "description", content: "Manage Vyrlo Studios property listings, broker portfolios, and studio projects." },
      { property: "og:title", content: "Admin Dashboard | Vyrlo Studios" },
      { property: "og:description", content: "Manage Vyrlo Studios property listings, broker portfolios, and studio projects." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminDashboard,
});

type PortfolioOption = Pick<Tables<"portfolios">, "id" | "name" | "slug" | "is_published">;

type Portfolio = {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  live_link: string | null;
  display_order: number;
};

type Listing = {
  id: string;
  business_name: string;
  property_title: string;
  description: string;
  price: string | null;
  location: string | null;
  location_link: string | null;
  amenities: string[];
  nearby_landmarks: string[];
  highlights: string[];
  bhk_type: string | null;
  baths: string | null;
  area_sqft: string | null;
  price_per_sqft: string | null;
  images: string[];
  whatsapp_number: string;
  slug: string;
  is_active: boolean;
  created_at: string;
  portfolio_id: string | null;
};

type ListingImageStatus = "existing" | "selected" | "uploading" | "uploaded" | "failed";

type ListingImage = {
  id: string;
  url: string | null;
  previewUrl: string;
  file?: File;
  fingerprint?: string;
  status: ListingImageStatus;
  progress?: number | null;
  error?: string;
};

function AdminDashboard() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<"portfolio" | "listings" | "broker-portfolios">("portfolio");

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        navigate({ to: "/admin/login" });
        return;
      }
      // Verify admin role

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", data.session.user.id)
        .eq("role", "admin");
      if (!roles || roles.length === 0) {
        toast.error("You are not an admin.");
        await supabase.auth.signOut();
        navigate({ to: "/admin/login" });
        return;
      }
      setChecking(false);
    })();
  }, [navigate]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/admin/login" });
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border/60">
        <div className="container-x flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2.5">
            <img src={VYRLO_LOGO_URL} alt="" className="h-8 w-8 rounded" />
            <span className="font-bold tracking-tight">Vyrlo Admin</span>
          </Link>
          <button
            onClick={signOut}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </header>

      <div className="container-x py-8">
        <div className="flex gap-2 border-b border-border mb-8">
          {(["portfolio", "listings", "broker-portfolios"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors capitalize",
                tab === t
                  ? "border-gold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t === "broker-portfolios" ? "Broker Portfolios" : t}
            </button>
          ))}
        </div>

        {tab === "portfolio" ? (
          <PortfolioTab />
        ) : tab === "listings" ? (
          <ListingsTab />
        ) : (
          <BrokerPortfoliosTab />
        )}
      </div>
    </main>
  );
}

// -------- Portfolio Tab --------
function PortfolioTab() {
  const [items, setItems] = useState<Portfolio[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Portfolio | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("portfolio_projects")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setItems((data as Portfolio[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function del(id: string) {
    if (!confirm("Delete this project?")) return;
    const { error } = await supabase.from("portfolio_projects").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Deleted");
      load();
    }
  }

  async function move(id: string, dir: -1 | 1) {
    const idx = items.findIndex((i) => i.id === id);
    const swap = items[idx + dir];
    if (!swap) return;
    const cur = items[idx];
    await supabase
      .from("portfolio_projects")
      .update({ display_order: swap.display_order })
      .eq("id", cur.id);
    await supabase
      .from("portfolio_projects")
      .update({ display_order: cur.display_order })
      .eq("id", swap.id);
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold">Portfolio Projects</h2>
        <button
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-gold-foreground"
        >
          <Plus className="h-4 w-4" /> Add Project
        </button>
      </div>

      {showForm && (
        <PortfolioForm
          initial={editing}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            load();
          }}
        />
      )}

      <div className="rounded-xl border border-border/70 bg-surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-elevated text-left">
            <tr>
              <th className="p-3 font-medium w-20">Order</th>
              <th className="p-3 font-medium">Title</th>
              <th className="p-3 font-medium">Live Link</th>
              <th className="p-3 font-medium w-32 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-muted-foreground">
                  No projects yet.
                </td>
              </tr>
            )}
            {items.map((p, i) => (
              <tr key={p.id} className="border-t border-border/60">
                <td className="p-3">
                  <div className="flex items-center gap-1">
                    <button
                      disabled={i === 0}
                      onClick={() => move(p.id, -1)}
                      className="p-1 rounded hover:bg-surface-elevated disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      disabled={i === items.length - 1}
                      onClick={() => move(p.id, 1)}
                      className="p-1 rounded hover:bg-surface-elevated disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    {p.image_url && (
                      <img src={p.image_url} alt="" className="h-10 w-16 object-cover rounded" />
                    )}
                    <div>
                      <div className="font-medium">{p.title}</div>
                      <div className="text-xs text-muted-foreground line-clamp-1">
                        {p.description}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="p-3">
                  {p.live_link && (
                    <a
                      href={p.live_link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-gold text-xs"
                    >
                      Visit <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </td>
                <td className="p-3 text-right">
                  <button
                    onClick={() => {
                      setEditing(p);
                      setShowForm(true);
                    }}
                    className="p-2 rounded hover:bg-surface-elevated"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => del(p.id)}
                    className="p-2 rounded hover:bg-surface-elevated text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PortfolioForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: Portfolio | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [liveLink, setLiveLink] = useState(initial?.live_link ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? "");
  const [displayOrder, setDisplayOrder] = useState(initial?.display_order ?? 0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file, "portfolio");
      setImageUrl(url);
      toast.success("Image uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title,
      description,
      live_link: liveLink ? (/^https?:\/\//i.test(liveLink.trim()) ? liveLink.trim() : `https://${liveLink.trim()}`) : null,
      image_url: imageUrl || null,
      display_order: displayOrder,
    };
    const { error } = initial
      ? await supabase.from("portfolio_projects").update(payload).eq("id", initial.id)
      : await supabase.from("portfolio_projects").insert(payload);
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      toast.success(initial ? "Updated" : "Created");
      onSaved();
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mb-6 rounded-xl border border-border/70 bg-surface p-6 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="font-bold">{initial ? "Edit Project" : "New Project"}</h3>
        <button type="button" onClick={onClose} className="text-muted-foreground">
          <X className="h-5 w-5" />
        </button>
      </div>
      <Field label="Title">
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputCls}
        />
      </Field>
      <Field label="Description">
        <textarea
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className={inputCls}
        />
      </Field>
      <Field label="Live Link">
        <input
          type="text"
          inputMode="url"
          value={liveLink}
          onChange={(e) => setLiveLink(e.target.value)}
          className={inputCls}
          placeholder="https://…"
        />
      </Field>
      <Field label="Display Order (lower = first)">
        <input
          type="number"
          value={displayOrder}
          onChange={(e) => setDisplayOrder(Number(e.target.value))}
          className={inputCls}
        />
      </Field>
      <Field label="Image">
        <div className="flex items-center gap-3">
          <input type="file" accept="image/*" onChange={onFile} className="text-sm" />
          {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
        </div>
        {imageUrl && (
          <img src={imageUrl} alt="" className="mt-2 h-24 rounded object-cover" />
        )}
      </Field>
      <div className="flex gap-2 justify-end pt-2">
        <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-border">
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || uploading}
          className="px-4 py-2 text-sm rounded-lg bg-gold text-gold-foreground font-semibold disabled:opacity-60"
        >
          {uploading ? "Uploading image…" : saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

// -------- Listings Tab --------
function ListingsTab() {
  const [items, setItems] = useState<Listing[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Listing | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("listings")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setItems((data as Listing[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function del(id: string) {
    if (!confirm("Delete this listing? This cannot be undone.")) return;
    const { error } = await supabase.from("listings").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Deleted");
      load();
    }
  }

  async function toggleActive(l: Listing) {
    const { error } = await supabase
      .from("listings")
      .update({ is_active: !l.is_active })
      .eq("id", l.id);
    if (error) toast.error(error.message);
    else load();
  }

  function copyLink(slug: string) {
    const url = `${window.location.origin}/listing/${slug}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied");
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold">Real Estate Listings</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Private client landing pages. Not shown anywhere on the public site.
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-gold-foreground"
        >
          <Plus className="h-4 w-4" /> Add Listing
        </button>
      </div>

      {showForm && (
        <ListingForm
          initial={editing}
          onClose={() => setShowForm(false)}
          onSaved={async () => {
            await load();
            setShowForm(false);
          }}
        />
      )}

      <div className="rounded-xl border border-border/70 bg-surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-surface-elevated text-left">
            <tr>
              <th className="p-3 font-medium">Business</th>
              <th className="p-3 font-medium">Property</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 font-medium text-right w-64">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-muted-foreground">
                  No listings yet.
                </td>
              </tr>
            )}
            {items.map((l) => (
              <tr key={l.id} className="border-t border-border/60">
                <td className="p-3 font-medium">{l.business_name}</td>
                <td className="p-3">
                  <div>{l.property_title}</div>
                  <div className="text-xs text-muted-foreground">/{l.slug}</div>
                </td>
                <td className="p-3">
                  <button
                    onClick={() => toggleActive(l)}
                    className={cn(
                      "px-2 py-1 rounded text-xs font-medium",
                      l.is_active
                        ? "bg-whatsapp/20 text-whatsapp"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {l.is_active ? "Active" : "Inactive"}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button
                    onClick={() => copyLink(l.slug)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-surface-elevated"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Link
                  </button>
                  <a
                    href={`/listing/${l.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-surface-elevated"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> View
                  </a>
                  <button
                    onClick={() => {
                      setEditing(l);
                      setShowForm(true);
                    }}
                    className="p-2 rounded hover:bg-surface-elevated"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => del(l.id)}
                    className="p-2 rounded hover:bg-surface-elevated text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ListingForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: Listing | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [businessName, setBusinessName] = useState(initial?.business_name ?? "");
  const [propertyTitle, setPropertyTitle] = useState(initial?.property_title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial?.price ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [portfolioId, setPortfolioId] = useState(initial?.portfolio_id ?? "");
  const [portfolioOptions, setPortfolioOptions] = useState<PortfolioOption[]>([]);
  const [locationLink, setLocationLink] = useState(initial?.location_link ?? "");
  const [amenities, setAmenities] = useState<string[]>(initial?.amenities ?? []);
  const [nearbyLandmarks, setNearbyLandmarks] = useState<string[]>(initial?.nearby_landmarks ?? []);
  const [highlights, setHighlights] = useState<string[]>(initial?.highlights ?? []);
  const [bhkType, setBhkType] = useState(initial?.bhk_type ?? "");
  const [baths, setBaths] = useState(initial?.baths ?? "");
  const [areaSqft, setAreaSqft] = useState(initial?.area_sqft ?? "");
  const [pricePerSqft, setPricePerSqft] = useState(initial?.price_per_sqft ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(initial?.whatsapp_number ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [images, setImages] = useState<ListingImage[]>(() =>
    (initial?.images ?? []).map((url, index) => ({
      id: `saved-${index}-${url}`,
      url,
      previewUrl: url,
      status: "existing",
    })),
  );
  const [removedImages, setRemovedImages] = useState<string[]>([]);
  const [newUploadedImages, setNewUploadedImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  useEffect(
    () => () => {
      for (const image of imagesRef.current) {
        if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
      }
    },
    [],
  );

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(propertyTitle));
  }, [propertyTitle, slugTouched]);

  useEffect(() => {
    supabase
      .from("portfolios")
      .select("id,name,slug,is_published")
      .order("name", { ascending: true })
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        else setPortfolioOptions(data ?? []);
      });
  }, []);

  function onFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    if (files.length === 0) return;

    const rejected: string[] = [];
    const selected: ListingImage[] = [];
    for (const file of files) {
      const validationError = validateImageFile(file);
      if (validationError) {
        rejected.push(`${file.name}: ${validationError}`);
        continue;
      }
      const fingerprint = `${file.name}:${file.size}:${file.lastModified}`;
      if (images.some((image) => image.fingerprint === fingerprint) || selected.some((image) => image.fingerprint === fingerprint)) {
        rejected.push(`${file.name}: This photo is already in the gallery.`);
        continue;
      }
      selected.push({
        id: crypto.randomUUID(),
        url: null,
        previewUrl: URL.createObjectURL(file),
        file,
        fingerprint,
        status: "selected",
      });
    }

    if (selected.length > 0) setImages((current) => [...current, ...selected]);
    if (rejected.length > 0) toast.error(rejected.join("\n"));
    event.currentTarget.value = "";
  }

  async function uploadPhotos(statuses: ListingImageStatus[]) {
    const queue = images.filter((image) => image.file && statuses.includes(image.status));
    if (queue.length === 0) return;
    setUploadingImages(true);
    let uploadedCount = 0;
    let failedCount = 0;

    try {
      await runWithConcurrency(queue, LISTING_UPLOAD_CONCURRENCY, async (image) => {
        const file = image.file;
        if (!file) return;
        setImages((current) => current.map((item) => item.id === image.id
          ? { ...item, status: "uploading", progress: null, error: undefined }
          : item));
        try {
          const uploaded = await uploadImageWithProgress(file, "listings", (progress) => {
            setImages((current) => current.map((item) => item.id === image.id ? { ...item, progress } : item));
          });
          if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
          setNewUploadedImages((current) => current.includes(uploaded.url) ? current : [...current, uploaded.url]);
          setImages((current) => current.map((item) => item.id === image.id
            ? { ...item, url: uploaded.url, previewUrl: uploaded.url, file: undefined, status: "uploaded", progress: 100 }
            : item));
          uploadedCount += 1;
        } catch (error) {
          const message = error instanceof Error ? error.message : "Upload failed. Retry this photo.";
          setImages((current) => current.map((item) => item.id === image.id
            ? { ...item, status: "failed", error: message }
            : item));
          failedCount += 1;
        }
      });
    } finally {
      setUploadingImages(false);
    }

    if (uploadedCount > 0) toast.success(`${uploadedCount} photo${uploadedCount === 1 ? "" : "s"} uploaded. Save the listing to keep them.`);
    if (failedCount > 0) toast.error(`${failedCount} photo${failedCount === 1 ? "" : "s"} failed. Retry only the failed photos.`);
  }

  function removeImage(i: number) {
    const image = images[i];
    if (!image) return;
    const imageUrl = image.url;
    if (imageUrl) setRemovedImages((current) => current.includes(imageUrl) ? current : [...current, imageUrl]);
    if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
    setImages((prev) => prev.filter((_, idx) => idx !== i));
  }

  function moveImage(i: number, dir: -1 | 1) {
    setImages((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      const currentImage = next[i];
      const targetImage = next[j];
      if (!currentImage || !targetImage) return prev;
      next[i] = targetImage;
      next[j] = currentImage;
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const incompleteImages = images.filter((image) => image.fingerprint && image.status !== "uploaded");
    if (incompleteImages.length > 0) {
      const hasFailures = incompleteImages.some((image) => image.status === "failed");
      toast.error(hasFailures ? "Retry or remove failed photos before saving the listing." : "Upload or remove selected photos before saving the listing.");
      return;
    }
    if (!slug.trim()) {
      toast.error("Slug is required");
      return;
    }
    setSaving(true);
    const normalizeUrl = (v: string) => {
      const t = v.trim();
      if (!t) return null;
      return /^https?:\/\//i.test(t) ? t : `https://${t}`;
    };
    const payload = {
      business_name: businessName,
      property_title: propertyTitle,
      description,
      price: price || null,
      location: location || null,
      location_link: normalizeUrl(locationLink),
      amenities: amenities.map((a) => a.trim()).filter(Boolean),
      nearby_landmarks: nearbyLandmarks.map((a) => a.trim()).filter(Boolean),
      highlights: highlights.map((a) => a.trim()).filter(Boolean),
      bhk_type: bhkType || null,
      baths: baths || null,
      area_sqft: areaSqft || null,
      price_per_sqft: pricePerSqft || null,
      images: [...new Set(images.flatMap((image) => image.url ? [image.url] : []))],
      whatsapp_number: whatsappNumber,
      slug: slug.trim(),
      is_active: isActive,
      portfolio_id: portfolioId || null,
    };
    const { error } = initial
      ? await supabase.from("listings").update(payload).eq("id", initial.id)
      : await supabase.from("listings").insert(payload);
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      let cleanupFailed = false;
      if (removedImages.length > 0) {
        try {
          await deleteUploadedImages(removedImages);
        } catch {
          cleanupFailed = true;
        }
      }
      toast.success(initial ? "Updated" : "Created");
      if (cleanupFailed) toast.error("The listing was saved, but one or more removed photo files could not be deleted.");
      await onSaved();
    }
  }

  async function cancelForm() {
    for (const image of images) {
      if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
    }
    if (newUploadedImages.length > 0) {
      try {
        await deleteUploadedImages(newUploadedImages);
      } catch {
        toast.error("The form was closed, but some unsaved photo files could not be deleted.");
      }
    }
    onClose();
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-xl border border-border/70 bg-surface p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">{initial ? "Edit Listing" : "New Listing"}</h3>
        <button type="button" onClick={() => void cancelForm()} disabled={saving || uploadingImages} className="text-muted-foreground disabled:opacity-50">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Business Name">
          <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Property Title">
          <input required value={propertyTitle} onChange={(e) => setPropertyTitle(e.target.value)} className={inputCls} />
        </Field>
      </div>

      <Field label="Description">
        <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
      </Field>

      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Price">
          <input value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} placeholder="₹1.2 Cr" />
        </Field>
        <Field label="Location">
          <input value={location} onChange={(e) => setLocation(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Broker Portfolio">
          <PortfolioPicker options={portfolioOptions} value={portfolioId} onChange={setPortfolioId} />
        </Field>
        <Field label="BHK Type">
          <input value={bhkType} onChange={(e) => setBhkType(e.target.value)} className={inputCls} placeholder="3 BHK" />
        </Field>
        <Field label="Baths">
          <input value={baths} onChange={(e) => setBaths(e.target.value)} className={inputCls} placeholder="2" />
        </Field>
        <Field label="Area (sqft)">
          <input value={areaSqft} onChange={(e) => setAreaSqft(e.target.value)} className={inputCls} placeholder="1080" />
        </Field>
        <Field label="Price per Sq. Ft.">
          <input value={pricePerSqft} onChange={(e) => setPricePerSqft(e.target.value)} className={inputCls} placeholder="5882" />
        </Field>
      </div>

      <Field label="Location Link (Google Maps URL)">
        <input
          type="text"
          inputMode="url"
          value={locationLink}
          onChange={(e) => setLocationLink(e.target.value)}
          className={inputCls}
          placeholder="https://maps.google.com/…"
        />
      </Field>

      <StringListField
        label="Amenities"
        placeholder="e.g. Airport, Mall, Gym"
        values={amenities}
        onChange={setAmenities}
      />

      <EditableListField
        label="Property Highlights"
        placeholder="e.g. Ready to Move, East Facing, RERA Approved"
        values={highlights}
        onChange={setHighlights}
      />


      <StringListField
        label="Nearby Landmarks"
        placeholder="e.g. City Hospital, Central Park"
        values={nearbyLandmarks}
        onChange={setNearbyLandmarks}
      />

      <Field label="Client WhatsApp Number (with country code, digits only)">
        <input required value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} className={inputCls} placeholder="919876543210" />
      </Field>

      <Field label="Slug (URL)">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">/listing/</span>
          <input
            required
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugTouched(true);
            }}
            className={inputCls}
          />
        </div>
      </Field>

      <Field label="Image Gallery">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            multiple
            onChange={onFiles}
            disabled={uploadingImages || saving}
            className="max-w-full text-sm"
          />
          {images.some((image) => image.fingerprint && image.status === "selected") && (
            <Button
              type="button"
              onClick={() => void uploadPhotos(["selected"])}
              disabled={uploadingImages || saving}
              size="sm"
            >
              {uploadingImages ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
              Upload selected ({images.filter((image) => image.fingerprint && image.status === "selected").length})
            </Button>
          )}
          {images.some((image) => image.status === "failed") && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void uploadPhotos(["failed"])}
              disabled={uploadingImages || saving}
              size="sm"
            >
              <RotateCcw aria-hidden="true" /> Retry failed ({images.filter((image) => image.status === "failed").length})
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">JPEG, JPG, PNG, or WebP · up to 30 MB before optimization · 20+ photos supported</p>
        {images.some((image) => image.fingerprint) && (
          <p aria-live="polite" className="mt-2 text-xs text-muted-foreground">
            {images.filter((image) => image.fingerprint).length} selected · {images.filter((image) => image.fingerprint && image.status === "uploaded").length} uploaded · {images.filter((image) => image.status === "uploading").length} uploading · {images.filter((image) => image.status === "failed").length} failed
          </p>
        )}
        {images.length > 0 && (
          <>
          <p className="mt-3 text-xs text-muted-foreground">Photo #1 is the cover.</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {images.map((image, i) => (
              <div
                key={image.id}
                draggable={!uploadingImages}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = Number(e.dataTransfer.getData("text/plain"));
                  if (uploadingImages || Number.isNaN(from) || from === i) return;
                  setImages((prev) => {
                    const next = [...prev];
                    const [m] = next.splice(from, 1);
                    if (!m) return prev;
                    next.splice(i, 0, m);
                    return next;
                  });
                }}
                className="overflow-hidden rounded-md border border-border bg-surface"
              >
                <div className="relative">
                  <img src={image.previewUrl} alt={`Property photo ${i + 1}`} className="aspect-square w-full object-cover" />
                  <span className="absolute left-1 top-1 rounded bg-gold px-1.5 py-0.5 text-[10px] font-semibold text-gold-foreground">
                    #{i + 1}{i === 0 ? " Cover" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    disabled={uploadingImages || saving}
                    className="absolute right-1 top-1 rounded bg-background/90 p-1 disabled:opacity-40"
                    aria-label={`Remove photo ${i + 1}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="space-y-1.5 p-2">
                  <p className={cn("min-h-8 text-xs", image.status === "failed" ? "text-destructive" : image.status === "uploaded" ? "text-whatsapp" : "text-muted-foreground")}>
                    {image.status === "existing" ? "Saved" : image.status === "selected" ? "Ready to upload" : image.status === "uploading" ? image.progress === null ? "Preparing image…" : `Uploading ${image.progress ?? 0}%` : image.status === "uploaded" ? "Uploaded · not yet saved" : "Upload failed"}
                  </p>
                  {image.status === "uploading" && <progress aria-label={`Photo ${i + 1} upload progress`} max={100} value={image.progress ?? 0} className="h-1 w-full accent-[var(--gold)]" />}
                  {image.error && <p role="alert" className="break-words text-[11px] text-destructive">{image.error}</p>}
                  <div className="flex items-center justify-between border-t border-border/70 pt-1">
                    <button
                      type="button"
                      disabled={i === 0 || uploadingImages}
                      onClick={() => moveImage(i, -1)}
                      className="rounded p-1 hover:bg-surface-elevated disabled:opacity-30"
                      aria-label={`Move photo ${i + 1} earlier`}
                    >
                      <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      disabled={i === images.length - 1 || uploadingImages}
                      onClick={() => moveImage(i, 1)}
                      className="rounded p-1 hover:bg-surface-elevated disabled:opacity-30"
                      aria-label={`Move photo ${i + 1} later`}
                    >
                      <ArrowUp className="h-3.5 w-3.5 rotate-90" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          </>
        )}
      </Field>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        <span>Active (visible at /listing/{slug || "…"})</span>
      </label>

      <div className="flex gap-2 justify-end pt-2">
        <button type="button" onClick={() => void cancelForm()} disabled={saving || uploadingImages} className="px-4 py-2 text-sm rounded-lg border border-border disabled:opacity-50">
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || uploadingImages}
          className="px-4 py-2 text-sm rounded-lg bg-gold text-gold-foreground font-semibold disabled:opacity-60 inline-flex items-center gap-2"
        >
          {saving ? "Saving…" : <><Check className="h-4 w-4" /> Save Listing</>}
        </button>
      </div>
    </form>
  );
}

// ---- shared UI ----
const inputCls =
  "w-full rounded-lg border border-border bg-input px-3 py-2 text-sm outline-none focus:border-gold";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function PortfolioPicker({
  options,
  value,
  onChange,
}: {
  options: PortfolioOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.id === value);
  const filtered = options.filter((option) =>
    `${option.name} ${option.slug}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  return (
    <div className="relative">
      <input
        value={open ? search : selected ? `${selected.name} · ${selected.slug}` : value ? "Loading portfolios…" : "Not assigned"}
        onFocus={() => {
          setSearch(selected?.name ?? "");
          setOpen(true);
        }}
        onChange={(event) => {
          setSearch(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
        aria-label="Search broker portfolios"
        aria-expanded={open}
        aria-controls="listing-portfolio-options"
        className={inputCls}
        placeholder="Search portfolios"
      />
      {open && (
        <div id="listing-portfolio-options" className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-background p-1 shadow-lg">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-auto w-full justify-start whitespace-normal py-2 text-left"
            onClick={() => {
              onChange("");
              setSearch("");
              setOpen(false);
            }}
          >
            Not assigned — available in All Properties
          </Button>
          {filtered.map((option) => (
            <Button
              key={option.id}
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto w-full justify-start py-2 text-left"
              onClick={() => {
                onChange(option.id);
                setSearch("");
                setOpen(false);
              }}
            >
              <span className="min-w-0 flex-1 truncate">{option.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{option.is_published ? "Published" : "Draft"}</span>
            </Button>
          ))}
          {filtered.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">No portfolios found.</p>}
        </div>
      )}
    </div>
  );
}

function StringListField({
  label,
  placeholder,
  values,
  onChange,
}: {
  label: string;
  placeholder?: string;
  values: string[];
  onChange: (v: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    const t = draft.trim();
    if (!t) return;
    onChange([...values, t]);
    setDraft("");
  }
  function remove(i: number) {
    onChange(values.filter((_, idx) => idx !== i));
  }

  return (
    <Field label={label}>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          className={inputCls}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={add}
          className="shrink-0 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-elevated inline-flex items-center gap-1"
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>
      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((v, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-full bg-surface-elevated border border-border px-2.5 py-1 text-xs"
            >
              {v}
              <button
                type="button"
                onClick={() => remove(i)}
                className="text-muted-foreground hover:text-destructive"
                aria-label={`Remove ${v}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </Field>
  );
}

function EditableListField({
  label,
  placeholder,
  values,
  onChange,
}: {
  label: string;
  placeholder?: string;
  values: string[];
  onChange: (v: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    const t = draft.trim();
    if (!t) return;
    onChange([...values, t]);
    setDraft("");
  }
  function update(i: number, v: string) {
    onChange(values.map((old, idx) => (idx === i ? v : old)));
  }
  function remove(i: number) {
    onChange(values.filter((_, idx) => idx !== i));
  }
  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= values.length) return;
    const next = [...values];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }

  return (
    <Field label={label}>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          className={inputCls}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={add}
          className="shrink-0 px-3 py-2 text-sm rounded-lg border border-border hover:bg-surface-elevated inline-flex items-center gap-1"
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>
      {values.length > 0 && (
        <div className="mt-2 space-y-2">
          {values.map((v, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                value={v}
                onChange={(e) => update(i, e.target.value)}
                className={inputCls}
              />
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="p-2 rounded-lg border border-border hover:bg-surface-elevated disabled:opacity-40"
                  aria-label="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === values.length - 1}
                  className="p-2 rounded-lg border border-border hover:bg-surface-elevated disabled:opacity-40"
                  aria-label="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="p-2 rounded-lg border border-border text-muted-foreground hover:text-destructive"
                  aria-label="Remove"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Field>
  );
}
