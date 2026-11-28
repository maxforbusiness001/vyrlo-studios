import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageCircle,
  Monitor,
  Menu,
  X,
  Sparkles,
  Zap,
  Rocket,
  Instagram,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { VYRLO_WA } from "@/lib/wa";
import { VYRLO_LOGO_URL } from "@/lib/brand";
import { cn } from "@/lib/utils";
import heroBg from "@/assets/hero-bg.jpg";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Vyrlo Studios | Shareable Property Listings" },
      {
        name: "description",
        content: "Professional property listing links. Showcase photos, pricing, and property details in one shareable link.",
      },
      { property: "og:title", content: "Vyrlo Studios | Shareable Property Listings" },
      {
        property: "og:description",
        content: "Professional property listing links. Showcase photos, pricing, and property details in one shareable link.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preload", as: "image", href: heroBg, fetchpriority: "high" },
    ],
  }),
});

type PortfolioProject = {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  live_link: string | null;
};

function Landing() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const projectsScrollRef = useRef<HTMLDivElement>(null);

  const scrollProjects = (dir: "left" | "right") => {
    const el = projectsScrollRef.current;
    if (!el) return;
    const amount = el.clientWidth * 0.9;
    el.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  };

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setScrolled(window.scrollY > 20);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    supabase
      .from("portfolio_projects")
      .select("id,title,description,image_url,live_link")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setProjects(data as PortfolioProject[]);
      });
  }, []);

  const navLinks = [
    { href: "#home", label: "Home" },
    { href: "#services", label: "Services" },
    { href: "#work", label: "Work" },
    { href: "#contact", label: "Contact" },
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* FLOATING NAV */}
      <header
        className={cn(
          "fixed top-4 md:top-6 inset-x-0 z-50 transition-all duration-300 px-4",
        )}
      >
        <div
          className={cn(
            "mx-auto max-w-5xl flex items-center justify-between h-14 md:h-16 px-4 md:px-8 rounded-full border transition-all duration-300",
            scrolled
              ? "bg-background/85 backdrop-blur-lg border-border/70 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.15)]"
              : "bg-background/60 backdrop-blur-md border-border/50 shadow-[0_8px_30px_-15px_rgba(0,0,0,0.1)]",
          )}
        >
          <a href="#home" className="font-bold tracking-tight text-base md:text-lg">Vyrlo Studios</a>
          <nav className="hidden md:flex items-center gap-7">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <a
            href={VYRLO_WA.general}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-gold-foreground hover:opacity-90 transition-opacity"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </a>
          <button
            className="md:hidden p-2 -mr-1"
            onClick={() => setMobileOpen((s) => !s)}
            aria-label="Menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {mobileOpen && (
          <div className="md:hidden mx-auto max-w-5xl mt-2 rounded-2xl border border-border/60 bg-background/95 backdrop-blur-lg shadow-lg">
            <div className="px-5 py-4 flex flex-col gap-4">
              {navLinks.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileOpen(false)}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  {l.label}
                </a>
              ))}
              <a
                href={VYRLO_WA.general}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gold px-4 py-2.5 text-sm font-semibold text-gold-foreground"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
            </div>
          </div>
        )}
      </header>

      {/* HERO */}
      <section id="home" className="relative pt-32 md:pt-44 pb-20 md:pb-32 overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none bg-cover bg-center"
          style={{ backgroundImage: `url(${heroBg})` }}
        />
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-background/90 via-background/70 to-transparent" />
        <div className="container-x relative">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-elevated/80 backdrop-blur border border-border/60 text-xs font-medium text-muted-foreground mb-6">
              <span className="h-1.5 w-1.5 rounded-full bg-gold animate-pulse" />
              Now taking projects for Q3
            </span>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05]">
              We Build Websites That{" "}
              <span className="text-gold-gradient">Bring You Customers</span>
            </h1>
            <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
              Vyrlo Studios helps businesses go online with custom websites — and gives
              real estate agents a way to connect with buyers instantly, even without a
              website.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a
                href="#work"
                className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3.5 text-sm font-semibold text-gold-foreground hover:opacity-90 transition-opacity shadow-[var(--shadow-glow)]"
              >
                View Our Work <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href={VYRLO_WA.general}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 backdrop-blur px-6 py-3.5 text-sm font-semibold text-foreground hover:bg-surface-elevated transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-whatsapp" />
                Chat on WhatsApp
              </a>
              <a
                href="https://instagram.com/vyrlo.studios"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Vyrlo Studios on Instagram"
                className="inline-flex items-center justify-center h-12 w-12 rounded-full text-white shadow-[var(--shadow-glow)] hover:opacity-90 transition-opacity"
                style={{
                  background:
                    "linear-gradient(135deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)",
                }}
              >
                <Instagram className="h-5 w-5" />
              </a>
            </div>
            <div className="mt-14 flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-gold" /> Custom design
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-gold" /> Delivered in days
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-gold" /> WhatsApp-first leads
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section id="services" className="py-20 md:py-28 border-t border-border/60">
        <div className="container-x">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-gold">
              Services
            </p>
            <h2 className="mt-3 text-3xl md:text-5xl font-bold tracking-tight">
              Two ways to get your business online
            </h2>
            <p className="mt-4 text-muted-foreground text-lg">
              Whether you need a full website or just a smart link that turns clicks into
              conversations — we build it.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <ServiceCard
              icon={<Monitor className="h-6 w-6" />}
              title="Full Websites"
              subtitle="FOR BUSINESSES"
              description="Custom-built websites for real estate, dealerships, retail, and service businesses. Designed to convert visitors into customers."
              bullets={[
                "Modern, on-brand design",
                "Mobile-first & lightning fast",
                "Delivered in days, not months",
                "Ongoing support & updates",
              ]}
            />
            <ServiceCard
              icon={<MessageCircle className="h-6 w-6" />}
              title="Instant WhatsApp Links"
              subtitle="For real estate agents"
              description="A simple, branded landing page showcasing your listings & contact — clicks open a pre-filled WhatsApp chat instantly."
              bullets={[
                "No website required",
                "Instant lead capture on tap",
                "Shareable on Instagram, Facebook, Whatsapp",
                "Live in under 5 minutes",
              ]}
              accent
            />
          </div>
        </div>
      </section>

      {/* PORTFOLIO */}
      <section id="work" className="py-20 md:py-28 border-t border-border/60 bg-surface/40">
        <div className="container-x">
          <div className="flex items-end justify-between flex-wrap gap-4 mb-12">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-widest text-gold">
                Selected Work
              </p>
              <h2 className="mt-3 text-3xl md:text-5xl font-bold tracking-tight">
                Recent projects
              </h2>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollProjects("left")}
                aria-label="Scroll left"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-surface hover:bg-surface-elevated hover:border-gold/50 transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollProjects("right")}
                aria-label="Scroll right"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-surface hover:bg-surface-elevated hover:border-gold/50 transition-colors"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="relative">
            <div
              ref={projectsScrollRef}
              className="flex gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-4 -mx-4 px-4 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {(projects.length ? projects : FALLBACK_PROJECTS).map((p) => (
                <div
                  key={p.id}
                  className="snap-start shrink-0 w-[85%] sm:w-[70%] md:w-[calc(50%-12px)]"
                >
                  <ProjectCard project={p} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-20 md:py-28 border-t border-border/60">
        <div className="container-x">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-gold">
              Process
            </p>
            <h2 className="mt-3 text-3xl md:text-5xl font-bold tracking-tight">
              How it works
            </h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <Step
              n={1}
              icon={<Sparkles className="h-5 w-5" />}
              title="Tell us about your business"
              text="Send a quick WhatsApp message. We understand your goals, audience, and what you need — a full site or a WhatsApp link."
            />
            <Step
              n={2}
              icon={<Zap className="h-5 w-5" />}
              title="We design and build"
              text="A custom design tailored to your brand. Fast turnaround, clear communication, revisions included."
            />
            <Step
              n={3}
              icon={<Rocket className="h-5 w-5" />}
              title="Go live and get leads"
              text="Your site or WhatsApp link goes live. Share it on Instagram, business cards, ads — start capturing leads immediately."
            />
          </div>
        </div>
      </section>

      {/* WHATSAPP CTA BANNER */}
      <section className="py-16 md:py-20 border-t border-border/60">
        <div className="container-x">
          <div className="relative overflow-hidden rounded-3xl bg-surface-elevated border border-border/60 p-8 md:p-16">
            <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-gold/15 blur-3xl" />
            <div className="relative max-w-2xl">
              <h3 className="text-3xl md:text-5xl font-bold tracking-tight">
                Not ready for a full website?
              </h3>
              <p className="mt-4 text-lg text-muted-foreground">
                Get a custom WhatsApp link for your real estate business in{" "}
                <span className="text-foreground font-semibold">24 hours</span>.
              </p>
              <a
                href={VYRLO_WA.realEstateLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-8 inline-flex items-center gap-2 rounded-full bg-gold px-7 py-4 text-sm font-semibold text-gold-foreground hover:opacity-90 transition-opacity shadow-[var(--shadow-glow)]"
              >
                Get Your Link <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section id="contact" className="py-20 md:py-28 border-t border-border/60">
        <div className="container-x">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-gold">
              Contact
            </p>
            <h2 className="mt-3 text-3xl md:text-5xl font-bold tracking-tight">
              Let's build something that brings you customers.
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Send us a WhatsApp message — we usually reply within a couple of hours.
            </p>
            <a
              href={VYRLO_WA.contact}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3.5 text-sm font-semibold text-gold-foreground hover:opacity-90 transition-opacity"
            >
              <MessageCircle className="h-4 w-4" />
              Message us on WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border/60 py-10">
        <div className="container-x flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <img src={VYRLO_LOGO_URL} alt="Vyrlo Studios" width={32} height={32} loading="lazy" decoding="async" className="h-8 w-8 rounded" />
            <div>
              <div className="font-bold tracking-tight">Vyrlo Studios</div>
              <div className="text-xs text-muted-foreground">
                Websites & WhatsApp links for local businesses
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-gold/60 hover:bg-surface-elevated transition-colors"
            >
              Admin
            </Link>
            <Link
              to="/listings"
              search={{ q: "", view: "portfolios" }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:border-gold/60 hover:bg-surface-elevated transition-colors"
            >
              View all listings <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Vyrlo Studios. All rights reserved.
          </div>

        </div>
      </footer>
    </main>
  );
}

function ServiceCard({
  icon,
  title,
  subtitle,
  description,
  bullets,
  accent,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  description: string;
  bullets: string[];
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "group relative rounded-2xl border p-8 md:p-10 transition-all",
        accent
          ? "border-gold/40 bg-surface-elevated hover:border-gold/70"
          : "border-border/70 bg-surface hover:border-border",
      )}
    >
      <div
        className={cn(
          "inline-flex h-12 w-12 items-center justify-center rounded-xl",
          accent ? "bg-gold text-gold-foreground" : "bg-surface-elevated text-gold",
        )}
      >
        {icon}
      </div>
      <div className="mt-6">
        <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {subtitle}
        </div>
        <h3 className="mt-1 text-2xl md:text-3xl font-bold tracking-tight">{title}</h3>
        <p className="mt-3 text-muted-foreground leading-relaxed">{description}</p>
      </div>
      <ul className="mt-6 space-y-3">
        {bullets.map((b) => (
          <li key={b} className="flex items-start gap-3 text-sm">
            <Check className="h-4 w-4 mt-0.5 text-gold shrink-0" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProjectCard({ project }: { project: PortfolioProject }) {
  return (
    <article className="group rounded-2xl border border-border/70 bg-surface overflow-hidden hover:border-gold/40 transition-colors">
      <div className="aspect-[16/10] bg-surface-elevated relative overflow-hidden">
        {project.image_url ? (
          <img
            src={project.image_url}
            alt={project.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
            <Monitor className="h-12 w-12" />
          </div>
        )}
      </div>
      <div className="p-6 md:p-8">
        <h3 className="text-xl md:text-2xl font-bold tracking-tight">{project.title}</h3>
        <p className="mt-2 text-muted-foreground text-sm">{project.description}</p>
        {project.live_link && (
          <a
            href={project.live_link}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-gold hover:opacity-80 transition-opacity"
          >
            View Live Site <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </article>
  );
}

function Step({
  n,
  icon,
  title,
  text,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="relative rounded-2xl border border-border/70 bg-surface p-8">
      <div className="flex items-center gap-3">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold text-gold-foreground font-bold">
          {n}
        </div>
        <div className="text-gold">{icon}</div>
      </div>
      <h3 className="mt-6 text-xl font-bold tracking-tight">{title}</h3>
      <p className="mt-2 text-muted-foreground text-sm leading-relaxed">{text}</p>
    </div>
  );
}

const FALLBACK_PROJECTS: PortfolioProject[] = [
  {
    id: "kbm",
    title: "KBM Vistara",
    description: "Real estate website showcasing premium residential listings.",
    image_url: null,
    live_link: "#",
  },
  {
    id: "cwb",
    title: "Car Wholesale Bazar",
    description: "Pre-owned luxury car dealership website with inventory showcase.",
    image_url: null,
    live_link: "#",
  },
];
