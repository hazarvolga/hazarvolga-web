"use client";

import { useFrame, type ThreeElements, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  floorFragmentShader,
  floorVertexShader,
  monolithFragmentShader,
  monolithVertexShader,
} from "./portfolioShaders";
import { webglTelemetry, type WebGLProjectItem } from "./webglTelemetry";

const PLANE_WIDTH = 4.6;
const PLANE_HEIGHT = 3.2;
const PLANE_ASPECT = PLANE_WIDTH / PLANE_HEIGHT;
const CORRIDOR_SPACING = 13.5;

function getMonolithTransform(index: number) {
  const z = -index * CORRIDOR_SPACING;
  const x = Math.sin(index * 0.72) * 3.1;
  const y = Math.cos(index * 0.55) * 0.26 + 0.12;
  const rotY = -Math.sin(index * 0.72) * 0.22;
  return { x, y, z, rotY };
}

// Shared texture cache so filtering disciplines never re-downloads images
const textureCache = new Map<
  string,
  { texture: THREE.Texture; aspect: number }
>();

interface MonolithProps {
  project: WebGLProjectItem;
  index: number;
  geometry: THREE.PlaneGeometry;
  onSelectProject: (href: string) => void;
}

function PortfolioMonolith({
  project,
  index,
  geometry,
  onSelectProject,
}: MonolithProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const hoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);

  const initial = useMemo(() => getMonolithTransform(index), [index]);

  const material = useMemo(() => {
    const cached = textureCache.get(project.cover);
    return new THREE.ShaderMaterial({
      vertexShader: monolithVertexShader,
      fragmentShader: monolithFragmentShader,
      uniforms: {
        uTexture: { value: cached?.texture ?? null },
        uHasTexture: { value: cached ? 1.0 : 0.0 },
        uTime: { value: 0 },
        uVelocity: { value: 0 },
        uHover: { value: 0 },
        uFocus: { value: index === 0 ? 1.0 : 0.0 },
        uPhase: { value: index * 1.17 },
        uTone: { value: project.tone === "light" ? 1.0 : 0.0 },
        uImageAspect: { value: cached?.aspect ?? PLANE_ASPECT },
        uPlaneAspect: { value: PLANE_ASPECT },
        uPointer: { value: new THREE.Vector2(0, 0) },
      },
      toneMapped: false,
    });
    // Intentionally keyed on project.cover & project.tone; index changes lerp smoothly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.cover, project.tone]);

  useEffect(() => {
    materialRef.current = material;
    return () => {
      materialRef.current = null;
      material.dispose();
    };
  }, [material]);

  useEffect(() => {
    let active = true;
    const mat = materialRef.current;
    if (!mat) return;

    const existing = textureCache.get(project.cover);
    if (existing) {
      mat.uniforms.uTexture.value = existing.texture;
      mat.uniforms.uImageAspect.value = existing.aspect;
      mat.uniforms.uHasTexture.value = 1.0;
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.load(
      project.cover,
      (loaded) => {
        if (!active) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.minFilter = THREE.LinearMipmapLinearFilter;
        loaded.magFilter = THREE.LinearFilter;
        loaded.anisotropy = 4;
        loaded.needsUpdate = true;

        const img = loaded.image as
          | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
          | undefined;
        const w = img?.naturalWidth || img?.width || PLANE_WIDTH;
        const h = img?.naturalHeight || img?.height || PLANE_HEIGHT;
        const aspect = h > 0 ? w / h : PLANE_ASPECT;

        textureCache.set(project.cover, { texture: loaded, aspect });
        const currentMat = materialRef.current;
        if (currentMat) {
          currentMat.uniforms.uTexture.value = loaded;
          currentMat.uniforms.uImageAspect.value = aspect;
          currentMat.uniforms.uHasTexture.value = 1.0;
        }
      },
      undefined,
      () => {
        // Keep graceful fallback surface if a texture fails to load
        const currentMat = materialRef.current;
        if (active && currentMat) {
          currentMat.uniforms.uHasTexture.value = 0.0;
        }
      },
    );

    return () => {
      active = false;
    };
  }, [project.cover, material]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = "pointer";
    }
    return () => {
      if (hovered) {
        document.body.style.cursor = "";
      }
    };
  }, [hovered]);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    const mat = materialRef.current;
    if (!mesh || !mat) return;

    const dt = Math.min(delta, 0.05);
    const lerpFactor = 1 - Math.exp(-5.5 * dt);
    const target = getMonolithTransform(index);

    // Smoothly lerp spatial position when discipline filter re-indexes list,
    // snapping cleanly if a large filter jump would otherwise fly through the camera lens
    if (Math.abs(target.z - mesh.position.z) > CORRIDOR_SPACING * 1.6) {
      mesh.position.set(target.x, target.y, target.z);
      mesh.rotation.y = target.rotY;
    } else {
      mesh.position.x += (target.x - mesh.position.x) * lerpFactor;
      mesh.position.y += (target.y - mesh.position.y) * lerpFactor;
      mesh.position.z += (target.z - mesh.position.z) * lerpFactor;
      mesh.rotation.y += (target.rotY - mesh.rotation.y) * lerpFactor;
    }

    // Optical focus weight: 1.0 when camera is centered on this monolith
    const distFromActive = Math.abs(webglTelemetry.activeIndex - index);
    const targetFocus =
      webglTelemetry.progress > 0.76
        ? 0.28
        : Math.max(0, 1 - distFromActive * 0.65);

    const targetHover = hoveredRef.current ? 1.0 : 0.0;

    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uVelocity.value +=
      (webglTelemetry.velocity - mat.uniforms.uVelocity.value) * lerpFactor;
    mat.uniforms.uHover.value +=
      (targetHover - mat.uniforms.uHover.value) * (1 - Math.exp(-9 * dt));
    mat.uniforms.uFocus.value +=
      (targetFocus - mat.uniforms.uFocus.value) * lerpFactor;
    mat.uniforms.uPhase.value = index * 1.17;

    const pointerVec = mat.uniforms.uPointer.value as THREE.Vector2;
    pointerVec.x += (webglTelemetry.pointerX - pointerVec.x) * lerpFactor;
    pointerVec.y += (webglTelemetry.pointerY - pointerVec.y) * lerpFactor;
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelectProject(project.href);
  };

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    hoveredRef.current = true;
    setHovered(true);
  };

  const handlePointerOut = () => {
    hoveredRef.current = false;
    setHovered(false);
  };

  return (
    <mesh
      ref={meshRef}
      position={[initial.x, initial.y, initial.z]}
      rotation={[0, initial.rotY, 0]}
      geometry={geometry as unknown as NonNullable<ThreeElements["mesh"]["geometry"]>}
      material={material as unknown as NonNullable<ThreeElements["mesh"]["material"]>}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    />
  );
}

function ArchitecturalFloor() {
  const floorMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const geometry = useMemo(() => new THREE.PlaneGeometry(110, 240, 1, 1), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: floorVertexShader,
        fragmentShader: floorFragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uFogColor: { value: new THREE.Color("#121310") },
          uGridColor: { value: new THREE.Color("#3b3c35") },
          uAccentColor: { value: new THREE.Color("#d5ad88") },
        },
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    floorMatRef.current = material;
    return () => {
      floorMatRef.current = null;
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state) => {
    if (floorMatRef.current) {
      floorMatRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <mesh
      position={[0, -2.35, -75]}
      rotation={[-Math.PI / 2, 0, 0]}
      geometry={geometry as unknown as NonNullable<ThreeElements["mesh"]["geometry"]>}
      material={material as unknown as NonNullable<ThreeElements["mesh"]["material"]>}
    />
  );
}

function AtmosphericDust() {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, material } = useMemo(() => {
    const count = 180;
    const positions = new Float32Array(count * 3);
    // Deterministic architectural distribution (no Math.random SSR/lint issues)
    for (let i = 0; i < count; i++) {
      const s1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
      const s2 = Math.sin(i * 78.233 + 4.56) * 43758.5453;
      const s3 = Math.sin(i * 39.425 + 7.89) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const r2 = s2 - Math.floor(s2);
      const r3 = s3 - Math.floor(s3);

      positions[i * 3] = (r1 - 0.5) * 26;
      positions[i * 3 + 1] = r2 * 9.5 - 1.8;
      positions[i * 3 + 2] = 10 - r3 * 160;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: new THREE.Color("#d5ad88"),
      size: 0.055,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });

    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state) => {
    if (!pointsRef.current) return;
    pointsRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.22) * 0.22;
  });

  return (
    <points
      ref={pointsRef}
      geometry={geometry as unknown as NonNullable<ThreeElements["points"]["geometry"]>}
      material={material as unknown as NonNullable<ThreeElements["points"]["material"]>}
    />
  );
}

export interface PortfolioGallerySceneProps {
  projects: WebGLProjectItem[];
  onSelectProject: (href: string) => void;
  onActiveIndexChange: (index: number) => void;
}

export default function PortfolioGalleryScene({
  projects,
  onSelectProject,
  onActiveIndexChange,
}: PortfolioGallerySceneProps) {
  const sharedGeometry = useMemo(
    () => new THREE.PlaneGeometry(PLANE_WIDTH, PLANE_HEIGHT, 32, 24),
    [],
  );

  const lastReportedIndexRef = useRef(-1);
  const lookTargetRef = useRef({ x: 0, y: 0.2, z: -4 });

  useEffect(() => {
    return () => {
      sharedGeometry.dispose();
      document.body.style.cursor = "";
    };
  }, [sharedGeometry]);

  // Reset reported index cleanly if filtered project count shrinks
  useEffect(() => {
    const maxIdx = Math.max(0, projects.length - 1);
    if (lastReportedIndexRef.current > maxIdx) {
      lastReportedIndexRef.current = 0;
      webglTelemetry.activeIndex = 0;
      onActiveIndexChange(0);
    }
  }, [projects.length, onActiveIndexChange]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const camLerp = 1 - Math.exp(-4.6 * dt);
    const count = Math.max(1, projects.length);
    const maxIndex = count - 1;

    const progress = Math.min(1, Math.max(0, webglTelemetry.progress));
    const galleryProgress = Math.min(
      1,
      Math.max(0, webglTelemetry.galleryProgress),
    );
    const px = webglTelemetry.pointerX;
    const py = webglTelemetry.pointerY;

    const aspect =
      state.size.height > 0 ? state.size.width / state.size.height : 16 / 9;
    const fovDeg =
      "fov" in state.camera && typeof state.camera.fov === "number"
        ? state.camera.fov
        : 45;
    const vFov = (fovDeg * Math.PI) / 180;
    const halfTan = Math.tan(vFov / 2);
    const fitH = PLANE_HEIGHT / 0.44 / (2 * halfTan);
    const fitW = PLANE_WIDTH / 0.58 / (2 * halfTan * aspect);
    const viewDist = Math.min(CORRIDOR_SPACING - 2.8, Math.max(8.6, fitH, fitW));

    let desiredCamX = 0;
    let desiredCamY = 0.5;
    let desiredCamZ = viewDist + 1.8;
    let desiredLookX = 0;
    let desiredLookY = 0.15;
    let desiredLookZ = -3.5;

    if (progress < 0.16) {
      // Act I: Dramatic wide opening vantage framing lead 3D cluster
      const t = progress / 0.16;
      const ease = t * t * (3 - 2 * t);
      const first = getMonolithTransform(0);
      const openingZ = Math.max(10.8, viewDist + 1.8);

      desiredCamX = -1.65 * (1 - ease) + first.x * ease + px * 0.55;
      desiredCamY = 0.85 * (1 - ease) + (first.y - 0.15) * ease - py * 0.24;
      desiredCamZ = openingZ * (1 - ease) + (first.z + viewDist) * ease;

      desiredLookX = 0.45 * (1 - ease) + first.x * ease;
      desiredLookY = 0.15 * (1 - ease) + (first.y - 0.38) * ease;
      desiredLookZ = -4.2 * (1 - ease) + first.z * ease;

      webglTelemetry.activeIndex = 0;
      if (lastReportedIndexRef.current !== 0) {
        lastReportedIndexRef.current = 0;
        onActiveIndexChange(0);
      }
    } else if (progress <= 0.74) {
      // Act II: Smooth flight along curved 3D corridor with responsive optical framing
      const floatIndex = galleryProgress * maxIndex;
      const activeIdx = Math.min(maxIndex, Math.max(0, Math.round(floatIndex)));

      const curZ = -floatIndex * CORRIDOR_SPACING;
      const curX = Math.sin(floatIndex * 0.72) * 3.1;
      const curY = Math.cos(floatIndex * 0.55) * 0.26 + 0.12;

      desiredCamX = curX + Math.sin(floatIndex * 0.72) * 0.65 + px * 0.42;
      desiredCamY = curY - 0.15 - py * 0.2;
      desiredCamZ = curZ + viewDist;

      desiredLookX = curX;
      desiredLookY = curY - 0.38;
      desiredLookZ = curZ;

      webglTelemetry.activeIndex = activeIdx;
      if (lastReportedIndexRef.current !== activeIdx) {
        lastReportedIndexRef.current = activeIdx;
        onActiveIndexChange(activeIdx);
      }
    } else {
      // Act III–IV: Pull upward & wide over the serene 3D constellation
      const t = Math.min(1, (progress - 0.74) / 0.26);
      const ease = t * t * (3 - 2 * t);
      const last = getMonolithTransform(maxIndex);

      desiredCamX = last.x * (1 - ease) + px * 0.6;
      desiredCamY = (last.y - 0.15) * (1 - ease) + 6.4 * ease - py * 0.25;
      desiredCamZ =
        (last.z + viewDist) * (1 - ease) + (last.z + viewDist + 8.0) * ease;

      desiredLookX = last.x * (1 - ease);
      desiredLookY = (last.y - 0.38) * (1 - ease) - 1.2 * ease;
      desiredLookZ = last.z * (1 - ease) + (last.z - 8.0) * ease;
    }

    state.camera.position.x += (desiredCamX - state.camera.position.x) * camLerp;
    state.camera.position.y += (desiredCamY - state.camera.position.y) * camLerp;
    state.camera.position.z += (desiredCamZ - state.camera.position.z) * camLerp;

    const lt = lookTargetRef.current;
    lt.x += (desiredLookX - lt.x) * camLerp;
    lt.y += (desiredLookY - lt.y) * camLerp;
    lt.z += (desiredLookZ - lt.z) * camLerp;

    // Scalar lookAt avoids @types/three duplicate Vector3 type issues
    state.camera.lookAt(lt.x, lt.y, lt.z);
  });

  return (
    <>
      <color attach="background" args={["#121310"]} />
      <fog attach="fog" args={["#121310", 16, 56]} />
      <ArchitecturalFloor />
      <AtmosphericDust />
      <group>
        {projects.map((project, index) => (
          <PortfolioMonolith
            key={project.slug}
            project={project}
            index={index}
            geometry={sharedGeometry}
            onSelectProject={onSelectProject}
          />
        ))}
      </group>
    </>
  );
}
