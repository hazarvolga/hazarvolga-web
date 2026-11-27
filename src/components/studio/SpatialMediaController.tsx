"use client";

import { useEffect } from "react";
import { motionConfig } from "@/lib/motion-tokens";

const SPATIAL_SELECTOR =
  ".project-cover, .hero-art-main, .hero-art-secondary, .detail-cover, .detail-gallery figure";

/**
 * Delegated 3D spatial media controller.
 * Applies GPU-only 3D perspective tilt, inner image depth parallax,
 * pointer-tracking specular sheen, and hover Lidar sweep across all
 * portfolio visuals without per-card React re-renders or hydration risk.
 */
export function SpatialMediaController() {
  useEffect(() => {
    const finePointer = window.matchMedia("(pointer: fine)");
    const desktopQuery = window.matchMedia("(min-width: 769px)");
    const motionQuery = window.matchMedia(
      "(prefers-reduced-motion: no-preference)",
    );

    let activeCard: HTMLElement | null = null;
    let rafId = 0;
    let latestX = 0;
    let latestY = 0;

    const isEnabled = () =>
      finePointer.matches &&
      desktopQuery.matches &&
      motionQuery.matches &&
      !motionConfig.isLowEnd();

    const resetCard = (card: HTMLElement) => {
      card.removeAttribute("data-spatial-active");
      card.style.removeProperty("--tilt-x");
      card.style.removeProperty("--tilt-y");
      card.style.removeProperty("--img-x");
      card.style.removeProperty("--img-y");
      card.style.removeProperty("--glare-x");
      card.style.removeProperty("--glare-y");
    };

    const paint = () => {
      rafId = 0;
      if (!activeCard) return;
      const rect = activeCard.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const nx = Math.min(1, Math.max(0, (latestX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (latestY - rect.top) / rect.height));
      const dx = nx - 0.5;
      const dy = ny - 0.5;

      // Subtle architectural 3D tilt (±5.5deg max) + inner depth parallax (±8px)
      const tiltX = (-dy * 11).toFixed(2);
      const tiltY = (dx * 11).toFixed(2);
      const imgX = (-dx * 16).toFixed(2);
      const imgY = (-dy * 16).toFixed(2);

      activeCard.style.setProperty("--tilt-x", `${tiltX}deg`);
      activeCard.style.setProperty("--tilt-y", `${tiltY}deg`);
      activeCard.style.setProperty("--img-x", `${imgX}px`);
      activeCard.style.setProperty("--img-y", `${imgY}px`);
      activeCard.style.setProperty("--glare-x", `${(nx * 100).toFixed(1)}%`);
      activeCard.style.setProperty("--glare-y", `${(ny * 100).toFixed(1)}%`);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!isEnabled()) return;
      const target = event.target as HTMLElement | null;
      const card = target?.closest<HTMLElement>(SPATIAL_SELECTOR) ?? null;

      if (card !== activeCard) {
        if (activeCard) resetCard(activeCard);
        activeCard = card;
        if (activeCard) {
          activeCard.setAttribute("data-spatial-active", "true");
        }
      }

      if (!activeCard) return;
      latestX = event.clientX;
      latestY = event.clientY;
      if (!rafId) {
        rafId = requestAnimationFrame(paint);
      }
    };

    const onPointerLeaveWindow = () => {
      if (activeCard) {
        resetCard(activeCard);
        activeCard = null;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onPreferenceChange = () => {
      if (!isEnabled()) onPointerLeaveWindow();
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeaveWindow);
    window.addEventListener("blur", onPointerLeaveWindow);
    finePointer.addEventListener("change", onPreferenceChange);
    desktopQuery.addEventListener("change", onPreferenceChange);
    motionQuery.addEventListener("change", onPreferenceChange);

    return () => {
      onPointerLeaveWindow();
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeaveWindow);
      window.removeEventListener("blur", onPointerLeaveWindow);
      finePointer.removeEventListener("change", onPreferenceChange);
      desktopQuery.removeEventListener("change", onPreferenceChange);
      motionQuery.removeEventListener("change", onPreferenceChange);
    };
  }, []);

  return null;
}
