"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { motionConfig } from "@/lib/motion-tokens";

/**
 * Progressive-enhancement editorial reveal controller.
 * All content renders visible at opacity: 1 from SSR (0.0s LCP);
 * below-the-fold cards/rows receive a one-shot architectural settle on desktop.
 */
export function ScrollChoreography() {
  const pathname = usePathname();

  useEffect(() => {
    if (!motionConfig.shouldAnimate()) return;

    const targets = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".work-section .project-card-new, .services-section .service-row, .service-list .service-row, .duo-section .duo-copy, .contact-band",
      ),
    );
    if (targets.length === 0) return;

    const viewportH = window.innerHeight || 900;
    const pending: HTMLElement[] = [];

    targets.forEach((el, index) => {
      const rect = el.getBoundingClientRect();
      // Never hide elements already in or above the initial viewport
      if (rect.top < viewportH * 0.92) {
        el.setAttribute("data-choreo", "visible");
        return;
      }
      el.style.setProperty("--choreo-delay", `${(index % 4) * 60}ms`);
      el.setAttribute("data-choreo", "pending");
      pending.push(el);
    });

    if (pending.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const node = entry.target as HTMLElement;
          node.setAttribute("data-choreo", "visible");
          observer.unobserve(node);
        }
      },
      { rootMargin: "0px 0px -60px 0px", threshold: 0.08 },
    );

    pending.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      targets.forEach((el) => {
        el.removeAttribute("data-choreo");
        el.style.removeProperty("--choreo-delay");
      });
    };
  }, [pathname]);

  return null;
}
