"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motionConfig } from "@/lib/motion-tokens";
import { useSceneStore } from "@/store/useStore";
import {
  webglTelemetry,
  type WebGLProjectItem,
} from "./webglTelemetry";

gsap.registerPlugin(ScrollTrigger);

const PortfolioCanvas = dynamic(() => import("./PortfolioCanvas"), {
  ssr: false,
});

export type WebGLLocale = "tr" | "en" | "de";
type DisciplineFilter = "all" | "art" | "digital";
type StudioAct = "hero" | "gallery" | "capabilities" | "contact";

export interface WebGLServiceItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
}

const STUDIO_COPY: Record<
  WebGLLocale,
  {
    eyebrow: string;
    duoBadge: string;
    headlineLine1: string;
    headlineAccent1: string;
    headlineLine2: string;
    headlineAccent2: string;
    desc: string;
    ctaWork: string;
    ctaContact: string;
    scrollCue: string;
    galleryLabel: string;
    filterAll: string;
    filterArt: string;
    filterDigital: string;
    inspectProject: string;
    clickHint: string;
    servicesEyebrow: string;
    servicesTitle: string;
    duoTitle: string;
    hulyaRole: string;
    hazarRole: string;
    aboutLink: string;
    contactEyebrow: string;
    contactTitle: string;
    contactCta: string;
    classicToggle: string;
    webglToggle: string;
  }
> = {
  tr: {
    eyebrow: "Bağımsız kreatif & dijital stüdyo",
    duoBadge: "Hülya Ekiz · Art Direction × Hazar Volga Ekiz · Web & AI",
    headlineLine1: "Markanız için",
    headlineAccent1: "tasarım.",
    headlineLine2: "İşiniz için",
    headlineAccent2: "teknoloji.",
    desc: "Sanat yönetimini dijital üretimle buluşturuyoruz. Markalar, web deneyimleri ve çalışan dijital ürünler tasarlıyoruz.",
    ctaWork: "Çalışmalarımızı keşfedin",
    ctaContact: "Bir proje konuşalım",
    scrollCue: "Kaydırarak 3B vitrini keşfedin",
    galleryLabel: "Seçilmiş İşler · 3B Vitrin",
    filterAll: "Tümü",
    filterArt: "Sanat Yönetimi",
    filterDigital: "Dijital Sistemler",
    inspectProject: "Projeyi İncele",
    clickHint: "Detay için 3B sahneye tıklayın",
    servicesEyebrow: "Kapasite & Ekip",
    servicesTitle: "Birlikte neler yapabiliriz?",
    duoTitle: "İki isim. Ortak bir yaklaşım.",
    hulyaRole: "Art Director · Kampanya, Kimlik & Basılı İşler",
    hazarRole: "Dijital Üretim · Kurumsal Web & AI Sistemleri",
    aboutLink: "Bizi biraz daha tanıyın",
    contactEyebrow: "Yeni bir proje mi var?",
    contactTitle: "Birlikte başlayalım",
    contactCta: "İletişim sayfası",
    classicToggle: "2B Görünüm",
    webglToggle: "3B Stüdyo",
  },
  en: {
    eyebrow: "An independent creative & digital studio",
    duoBadge: "Hülya Ekiz · Art Direction × Hazar Volga Ekiz · Web & AI",
    headlineLine1: "Design for your",
    headlineAccent1: "brand.",
    headlineLine2: "Technology for your",
    headlineAccent2: "business.",
    desc: "We bring art direction and digital production together. We design brands, web experiences and working digital products.",
    ctaWork: "Explore our work",
    ctaContact: "Discuss a project",
    scrollCue: "Scroll to fly through the 3D showcase",
    galleryLabel: "Selected Work · 3D Showcase",
    filterAll: "All",
    filterArt: "Art Direction",
    filterDigital: "Digital Systems",
    inspectProject: "Inspect Project",
    clickHint: "Click any 3D plate to open",
    servicesEyebrow: "Capabilities & Duo",
    servicesTitle: "What we can do together",
    duoTitle: "Two names. One shared approach.",
    hulyaRole: "Art Director · Campaigns, Identity & Print",
    hazarRole: "Digital Production · Corporate Web & AI Systems",
    aboutLink: "About us",
    contactEyebrow: "Have a project in mind?",
    contactTitle: "Let’s start together",
    contactCta: "Contact page",
    classicToggle: "Classic View",
    webglToggle: "3D Studio",
  },
  de: {
    eyebrow: "Unabhängiges Kreativ- & Digitalstudio",
    duoBadge: "Hülya Ekiz · Art Direction × Hazar Volga Ekiz · Web & KI",
    headlineLine1: "Design für Ihre",
    headlineAccent1: "Marke.",
    headlineLine2: "Technologie für Ihr",
    headlineAccent2: "Unternehmen.",
    desc: "Wir verbinden Art Direction und digitale Umsetzung. Wir gestalten Marken, Web-Erlebnisse und funktionierende digitale Produkte.",
    ctaWork: "Arbeiten entdecken",
    ctaContact: "Projekt besprechen",
    scrollCue: "Scrollen für die 3D-Galerie",
    galleryLabel: "Ausgewählte Arbeiten · 3D-Vitrine",
    filterAll: "Alle",
    filterArt: "Art Direction",
    filterDigital: "Digitale Systeme",
    inspectProject: "Projekt ansehen",
    clickHint: "3D-Tafel zum Öffnen anklicken",
    servicesEyebrow: "Leistungen & Studio",
    servicesTitle: "Was wir gemeinsam umsetzen können",
    duoTitle: "Zwei Namen. Ein gemeinsamer Ansatz.",
    hulyaRole: "Art Director · Kampagnen, Identität & Print",
    hazarRole: "Digitale Umsetzung · Web & KI-Systeme",
    aboutLink: "Über uns",
    contactEyebrow: "Ein Projekt im Sinn?",
    contactTitle: "Gemeinsam starten",
    contactCta: "Kontaktseite",
    classicToggle: "Klassische Ansicht",
    webglToggle: "3D-Studio",
  },
};

function resolveAct(progress: number): StudioAct {
  if (progress < 0.16) return "hero";
  if (progress <= 0.76) return "gallery";
  if (progress <= 0.9) return "capabilities";
  return "contact";
}

export function DesktopWebGLPortfolio({
  locale = "tr",
  projects,
  services,
}: {
  locale?: WebGLLocale;
  projects: WebGLProjectItem[];
  services: readonly WebGLServiceItem[];
}) {
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const actRef = useRef<StudioAct>("hero");

  const [eligible, setEligible] = useState(false);
  const [classicMode, setClassicMode] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [discipline, setDiscipline] = useState<DisciplineFilter>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [act, setAct] = useState<StudioAct>("hero");

  const copy = STUDIO_COPY[locale];
  const prefix = locale === "tr" ? "" : `/${locale}`;

  const filteredProjects = useMemo(() => {
    if (discipline === "all") return projects;
    return projects.filter((item) => item.discipline === discipline);
  }, [projects, discipline]);

  const safeIndex = Math.min(
    Math.max(0, activeIndex),
    Math.max(0, filteredProjects.length - 1),
  );
  const activeProject = filteredProjects[safeIndex] ?? projects[0];

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 769px)");
    const motionQuery = window.matchMedia(
      "(prefers-reduced-motion: no-preference)",
    );

    const sync = () => {
      const canRun =
        desktopQuery.matches &&
        motionQuery.matches &&
        !motionConfig.isLowEnd();
      setEligible(canRun);
      if (!canRun) {
        setReady(false);
      }
    };

    sync();
    desktopQuery.addEventListener("change", sync);
    motionQuery.addEventListener("change", sync);
    return () => {
      desktopQuery.removeEventListener("change", sync);
      motionQuery.removeEventListener("change", sync);
    };
  }, []);

  const webglMounted = eligible && !failed && !classicMode;
  const webglActive = webglMounted && ready;

  // Toggle global single-WebGL-context state + pause background Lidar
  useEffect(() => {
    if (webglActive) {
      document.documentElement.dataset.webglStudio = "active";
      useSceneStore.getState().setPaused(true);
    } else {
      delete document.documentElement.dataset.webglStudio;
      useSceneStore.getState().setPaused(false);
    }

    return () => {
      delete document.documentElement.dataset.webglStudio;
      useSceneStore.getState().setPaused(false);
    };
  }, [webglActive]);

  // Pointer telemetry for WebGL specular & parallax
  useEffect(() => {
    if (!webglMounted) return;

    const onPointerMove = (event: PointerEvent) => {
      if (window.innerWidth === 0 || window.innerHeight === 0) return;
      webglTelemetry.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      webglTelemetry.pointerY = -(
        (event.clientY / window.innerHeight) * 2 -
        1
      );
    };
    const onPointerLeave = () => {
      webglTelemetry.pointerX = 0;
      webglTelemetry.pointerY = 0;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [webglMounted]);

  // GSAP ScrollTrigger driving telemetry + smooth velocity
  useEffect(() => {
    if (!webglActive || !trackRef.current) return;

    let smoothedVelocity = 0;
    let velocityRaf = 0;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: trackRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          webglTelemetry.progress = p;
          const gp = Math.min(1, Math.max(0, (p - 0.16) / (0.74 - 0.16)));
          webglTelemetry.galleryProgress = gp;

          const rawV = gsap.utils.clamp(-1.8, 1.8, self.getVelocity() / 2400);
          smoothedVelocity += (rawV - smoothedVelocity) * 0.35;
          webglTelemetry.velocity = smoothedVelocity;

          const nextAct = resolveAct(p);
          if (nextAct !== actRef.current) {
            actRef.current = nextAct;
            setAct(nextAct);
          }
        },
      });
    }, trackRef);

    const decayVelocity = () => {
      smoothedVelocity *= 0.9;
      if (Math.abs(smoothedVelocity) < 0.0005) smoothedVelocity = 0;
      webglTelemetry.velocity = smoothedVelocity;
      velocityRaf = requestAnimationFrame(decayVelocity);
    };
    velocityRaf = requestAnimationFrame(decayVelocity);

    ScrollTrigger.refresh();

    return () => {
      cancelAnimationFrame(velocityRaf);
      ctx.revert();
      webglTelemetry.progress = 0;
      webglTelemetry.galleryProgress = 0;
      webglTelemetry.velocity = 0;
      webglTelemetry.activeIndex = 0;
    };
  }, [webglActive]);

  // GSAP micro-entrance when active act changes
  useEffect(() => {
    if (!webglActive || !hudRef.current) return;
    const panel = hudRef.current.querySelector<HTMLElement>(
      `[data-act-panel="${act}"]`,
    );
    if (!panel) return;
    const tween = gsap.fromTo(
      panel,
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 0.55, ease: "power3.out", overwrite: true },
    );
    return () => {
      tween.kill();
    };
  }, [act, webglActive]);

  const handleReady = useCallback(() => {
    setReady(true);
  }, []);

  const handleFailure = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);

  const handleSelectProject = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router],
  );

  const handleActiveIndexChange = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  const handleFilterChange = useCallback((next: DisciplineFilter) => {
    setDiscipline(next);
    setActiveIndex(0);
    webglTelemetry.activeIndex = 0;
    webglTelemetry.galleryProgress = 0;

    const track = trackRef.current;
    if (track) {
      const trackTop = track.offsetTop;
      const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
      window.scrollTo({
        top: trackTop + 0.18 * maxScroll,
        behavior: "smooth",
      });
    }
  }, []);

  const scrollToProjectIndex = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track) return;
      const count = Math.max(1, filteredProjects.length);
      const fraction = count === 1 ? 0.5 : index / (count - 1);
      const targetProgress = 0.17 + fraction * (0.73 - 0.17);
      const trackTop = track.offsetTop;
      const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
      window.scrollTo({
        top: trackTop + targetProgress * maxScroll,
        behavior: "smooth",
      });
    },
    [filteredProjects.length],
  );

  const scrollToGalleryStart = useCallback(() => {
    scrollToProjectIndex(0);
  }, [scrollToProjectIndex]);

  if (!eligible || failed) return null;

  if (classicMode) {
    return (
      <button
        type="button"
        className="webgl-view-toggle is-classic"
        onClick={() => {
          setClassicMode(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      >
        {copy.webglToggle} ↗
      </button>
    );
  }

  const formattedIndex = String(safeIndex + 1).padStart(2, "0");
  const formattedTotal = String(filteredProjects.length).padStart(2, "0");

  return (
    <div
      className={`webgl-studio-root ${webglActive ? "is-active" : ""}`}
      data-act={act}
    >
      {/* Fixed 3D WebGL Canvas */}
      <div className="webgl-stage-fixed">
        <PortfolioCanvas
          projects={filteredProjects}
          onSelectProject={handleSelectProject}
          onActiveIndexChange={handleActiveIndexChange}
          onReady={handleReady}
          onFailure={handleFailure}
        />
      </div>

      {/* Multi-Act GSAP ScrollTrigger Track */}
      <div ref={trackRef} className="webgl-scroll-track" aria-hidden="true" />

      {/* Fixed Interactive HUD Layer (pointer-events pass-through except controls) */}
      {webglActive && (
        <div ref={hudRef} className="webgl-hud-viewport">
          {/* ACT I: HERO HUD */}
          {act === "hero" && (
            <section
              className="webgl-act-hero"
              data-act-panel="hero"
              aria-label={copy.eyebrow}
            >
              <div className="webgl-hero-inner">
                <p className="webgl-eyebrow">{copy.eyebrow}</p>
                <p className="webgl-duo-badge">{copy.duoBadge}</p>
                <h2 className="webgl-hero-title">
                  {copy.headlineLine1}{" "}
                  <span>{copy.headlineAccent1}</span>
                  <br />
                  {copy.headlineLine2}{" "}
                  <span>{copy.headlineAccent2}</span>
                </h2>
                <p className="webgl-hero-desc">{copy.desc}</p>
                <div className="webgl-hero-actions">
                  <Link
                    className="button-primary"
                    href={`${prefix}/calismalar`}
                  >
                    {copy.ctaWork} <span aria-hidden="true">↗</span>
                  </Link>
                  <Link className="text-link" href={`${prefix}/iletisim`}>
                    {copy.ctaContact} ↗
                  </Link>
                </div>
              </div>
              <button
                type="button"
                className="webgl-scroll-cue"
                onClick={scrollToGalleryStart}
              >
                <span>{copy.scrollCue}</span>
                <span aria-hidden="true">↓</span>
              </button>
            </section>
          )}

          {/* ACT II: 3D GALLERY HUD */}
          {act === "gallery" && activeProject && (
            <section
              className="webgl-act-gallery"
              data-act-panel="gallery"
              aria-label={copy.galleryLabel}
            >
              <div className="webgl-gallery-top">
                <span className="webgl-gallery-kicker">
                  {copy.galleryLabel}
                </span>
                <span className="webgl-gallery-counter">
                  <strong>{formattedIndex}</strong> / {formattedTotal}
                </span>
              </div>

              <div className="webgl-gallery-bottom">
                {/* Discipline Filter Pills */}
                <div
                  className="webgl-lens-bar"
                  role="group"
                  aria-label={copy.galleryLabel}
                >
                  {(
                    [
                      { id: "all", label: copy.filterAll },
                      { id: "art", label: copy.filterArt },
                      { id: "digital", label: copy.filterDigital },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={discipline === item.id ? "is-active" : undefined}
                      aria-pressed={discipline === item.id}
                      onClick={() => handleFilterChange(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Active Project Editorial HUD Card */}
                <div className="webgl-hud-card" data-tone={activeProject.tone}>
                  <div className="webgl-hud-card-meta">
                    <span>{activeProject.category}</span>
                    {activeProject.status && (
                      <span className="webgl-hud-status">
                        {activeProject.status}
                      </span>
                    )}
                  </div>
                  <h3>{activeProject.title}</h3>
                  <p>{activeProject.subtitle}</p>
                  <div className="webgl-hud-card-footer">
                    <span className="webgl-hud-credit">
                      {activeProject.credit}
                    </span>
                    <Link
                      className="webgl-hud-inspect"
                      href={activeProject.href}
                    >
                      {copy.inspectProject} <span aria-hidden="true">↗</span>
                    </Link>
                  </div>
                </div>

                {/* Quick-Jump Index Rail */}
                <div className="webgl-index-rail" aria-label={copy.clickHint}>
                  {filteredProjects.map((project, idx) => (
                    <button
                      key={project.slug}
                      type="button"
                      className={idx === safeIndex ? "is-active" : undefined}
                      aria-current={idx === safeIndex ? "true" : undefined}
                      title={project.title}
                      onClick={() => scrollToProjectIndex(idx)}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* ACT III: CAPABILITIES & DUO OVERLAY */}
          {act === "capabilities" && (
            <section
              className="webgl-act-capabilities"
              data-act-panel="capabilities"
              aria-label={copy.servicesTitle}
            >
              <div className="webgl-cap-shell">
                <div className="webgl-cap-header">
                  <span className="webgl-eyebrow">{copy.servicesEyebrow}</span>
                  <h2>{copy.servicesTitle}</h2>
                </div>
                <div className="webgl-cap-grid">
                  {services.map((service, index) => (
                    <Link
                      key={service.id}
                      href={service.href}
                      className="webgl-cap-card"
                    >
                      <span className="webgl-cap-num">0{index + 1}</span>
                      <h3>{service.title}</h3>
                      <p>{service.description}</p>
                      <span className="webgl-cap-arrow" aria-hidden="true">
                        ↗
                      </span>
                    </Link>
                  ))}
                </div>
                <div className="webgl-duo-strip">
                  <div>
                    <span className="webgl-eyebrow">{copy.duoTitle}</span>
                    <div className="webgl-duo-people">
                      <div>
                        <strong>Hülya Ekiz</strong>
                        <span>{copy.hulyaRole}</span>
                      </div>
                      <div>
                        <strong>Hazar Volga Ekiz</strong>
                        <span>{copy.hazarRole}</span>
                      </div>
                    </div>
                  </div>
                  <Link className="text-link" href={`${prefix}/hakkimizda`}>
                    {copy.aboutLink} ↗
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* ACT IV: CONTACT FINALE */}
          {act === "contact" && (
            <section
              className="webgl-act-contact"
              data-act-panel="contact"
              aria-label={copy.contactTitle}
            >
              <div className="webgl-contact-shell">
                <span className="webgl-eyebrow">{copy.contactEyebrow}</span>
                <a
                  className="webgl-contact-hero-link"
                  href="mailto:info@hazarvolga.com.tr"
                >
                  {copy.contactTitle} <span aria-hidden="true">↗</span>
                </a>
                <p className="webgl-contact-mail">info@hazarvolga.com.tr</p>
                <div className="webgl-contact-links">
                  <Link className="button-primary" href={`${prefix}/iletisim`}>
                    {copy.contactCta} ↗
                  </Link>
                  <Link className="text-link" href={`${prefix}/calismalar`}>
                    {copy.ctaWork} ↗
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* Persistent Classic View Toggle */}
          <button
            type="button"
            className="webgl-view-toggle"
            onClick={() => {
              setClassicMode(true);
              window.scrollTo({ top: 0 });
            }}
          >
            {copy.classicToggle}
          </button>
        </div>
      )}
    </div>
  );
}
