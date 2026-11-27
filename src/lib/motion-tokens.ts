export const motionTokens = {
  duration: {
    instant: 0.08,
    fast: 0.18,
    normal: 0.38,
    slow: 0.6,
    crawl: 0.9,
  },
  easing: {
    architectural: [0.16, 1, 0.3, 1] as const,
    smooth: [0.22, 1, 0.36, 1] as const,
    sharp: [0.4, 0, 0.2, 1] as const,
  },
  distance: {
    xs: 4,
    sm: 10,
    md: 18,
    lg: 22,
  },
  scale: {
    subtle: 0.985,
    press: 0.97,
  },
  stagger: {
    editorial: 0.06,
    hero: 0.12,
  },
} as const;

export const springs = {
  snappy: { type: "spring" as const, stiffness: 300, damping: 30 },
  gentle: { type: "spring" as const, stiffness: 120, damping: 18 },
  release: {
    type: "spring" as const,
    stiffness: 200,
    damping: 22,
    restDelta: 0.001,
  },
} as const;

export const motionConfig = {
  isLowEnd(): boolean {
    if (typeof navigator === "undefined") return false;
    return (
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency <= 4
    );
  },

  isMobileViewport(): boolean {
    if (typeof window === "undefined") return true;
    return window.matchMedia("(max-width: 768px)").matches;
  },

  prefersReduced(): boolean {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  },

  shouldRunWebGL(): boolean {
    if (typeof window === "undefined") return false;
    if (this.prefersReduced()) return false;
    if (this.isMobileViewport()) return false;
    if (this.isLowEnd()) return false;
    return true;
  },

  shouldAnimate({ essential = false } = {}): boolean {
    if (this.prefersReduced()) return false;
    if (!essential && this.isLowEnd()) return false;
    return true;
  },
};
