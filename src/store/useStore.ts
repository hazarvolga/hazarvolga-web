import { create } from "zustand";

export type SceneRoute =
  | "home"
  | "work"
  | "case-study"
  | "services"
  | "about"
  | "contact"
  | "other";

export type SceneRenderer = "static" | "webgl";

/**
 * High-frequency mutable telemetry read inside R3F `useFrame` with zero React re-renders.
 */
export const sceneTelemetry = {
  scrollProgress: 0,
  scrollVelocity: 0,
  pointerX: 0,
  pointerY: 0,
};

export function resolveSceneRoute(pathname: string | null): SceneRoute {
  if (!pathname) return "home";
  const normalized = pathname.replace(/^\/(en|de)(?=\/|$)/, "") || "/";
  if (normalized === "/") return "home";
  if (normalized.startsWith("/calismalar/")) return "case-study";
  if (normalized === "/calismalar") return "work";
  if (
    normalized === "/hizmetler" ||
    normalized === "/freelance-web-tasarimci" ||
    normalized === "/freelance-grafik-tasarimci" ||
    normalized === "/ai-otomasyon-ozel-yazilim"
  ) {
    return "services";
  }
  if (normalized === "/hakkimizda") return "about";
  if (normalized === "/iletisim") return "contact";
  return "other";
}

interface SceneState {
  route: SceneRoute;
  paused: boolean;
  renderer: SceneRenderer;
  setRoute: (route: SceneRoute) => void;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setRenderer: (renderer: SceneRenderer) => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  route: "home",
  paused: false,
  renderer: "static",
  setRoute: (route) => set({ route }),
  setPaused: (paused) => set({ paused }),
  togglePaused: () => set((state) => ({ paused: !state.paused })),
  setRenderer: (renderer) => set({ renderer }),
}));

interface BackgroundState {
  intensity: "low" | "medium" | "high";
  setIntensity: (intensity: "low" | "medium" | "high") => void;
}

export const useStore = create<BackgroundState>((set) => ({
  intensity: "medium",
  setIntensity: (intensity) => set({ intensity }),
}));
