"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import {
  resolveSceneRoute,
  sceneTelemetry,
  useSceneStore,
} from "@/store/useStore";

function readNativeScrollProgress(): number {
  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - window.innerHeight,
  );
  return Math.min(1, Math.max(0, window.scrollY / maxScroll));
}

export default function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    useSceneStore.getState().setRoute(resolveSceneRoute(pathname));
    sceneTelemetry.scrollProgress = readNativeScrollProgress();
    sceneTelemetry.scrollVelocity = 0;
  }, [pathname]);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 769px)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const finePointerQuery = window.matchMedia("(pointer: fine)");

    let lenis: Lenis | null = null;
    let rafId = 0;

    const onNativeScroll = () => {
      sceneTelemetry.scrollProgress = readNativeScrollProgress();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (window.innerWidth === 0 || window.innerHeight === 0) return;
      sceneTelemetry.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      sceneTelemetry.pointerY = -((event.clientY / window.innerHeight) * 2 - 1);
    };

    const onPointerLeave = () => {
      sceneTelemetry.pointerX = 0;
      sceneTelemetry.pointerY = 0;
    };

    const onAnchorClick = (event: MouseEvent) => {
      if (!lenis) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;
      const destination = document.querySelector(href);
      if (!destination) return;
      event.preventDefault();
      lenis.scrollTo(href, { offset: 0 });
    };

    const teardownLenis = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (lenis) {
        lenis.destroy();
        lenis = null;
      }
    };

    const syncScrollEngine = () => {
      teardownLenis();
      const enableLenis = desktopQuery.matches && motionQuery.matches;
      sceneTelemetry.scrollProgress = readNativeScrollProgress();

      if (!enableLenis) return;

      lenis = new Lenis({
        duration: 1.15,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: "vertical",
        gestureOrientation: "vertical",
        smoothWheel: true,
        touchMultiplier: 1.5,
      });

      lenis.on("scroll", ({ progress, velocity }: { progress: number; velocity: number }) => {
        if (Number.isFinite(progress)) {
          sceneTelemetry.scrollProgress = Math.min(1, Math.max(0, progress));
        }
        if (Number.isFinite(velocity)) {
          sceneTelemetry.scrollVelocity = velocity;
        }
      });

      const raf = (time: number) => {
        if (!lenis) return;
        if (!document.hidden) {
          lenis.raf(time);
        }
        rafId = requestAnimationFrame(raf);
      };
      rafId = requestAnimationFrame(raf);
    };

    syncScrollEngine();

    window.addEventListener("scroll", onNativeScroll, { passive: true });
    document.addEventListener("click", onAnchorClick);
    if (finePointerQuery.matches) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.addEventListener("pointerleave", onPointerLeave);
    }
    desktopQuery.addEventListener("change", syncScrollEngine);
    motionQuery.addEventListener("change", syncScrollEngine);

    return () => {
      teardownLenis();
      window.removeEventListener("scroll", onNativeScroll);
      document.removeEventListener("click", onAnchorClick);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      desktopQuery.removeEventListener("change", syncScrollEngine);
      motionQuery.removeEventListener("change", syncScrollEngine);
    };
  }, []);

  return null;
}
