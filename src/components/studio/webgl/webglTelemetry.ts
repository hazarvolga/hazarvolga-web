export interface WebGLProjectItem {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  discipline: "art" | "digital";
  tone: "light" | "dark";
  cover: string;
  href: string;
  credit: string;
  status?: string;
}

export const webglTelemetry = {
  progress: 0,        // 0..1 overall GSAP ScrollTrigger progress
  galleryProgress: 0, // 0..1 progress through Act II (3D gallery flight)
  velocity: 0,        // smoothed scroll velocity for GLSL bend
  pointerX: 0,        // -1..1
  pointerY: 0,        // -1..1
  activeIndex: 0,     // active project index in filtered list
};
