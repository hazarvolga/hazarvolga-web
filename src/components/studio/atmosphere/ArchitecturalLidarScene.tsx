"use client";

import { useFrame, type ThreeElements } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  sceneTelemetry,
  useSceneStore,
  type SceneRoute,
} from "@/store/useStore";

const lidarVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uAmplitude;
  uniform float uScroll;

  varying vec3 vWorldPos;
  varying float vElevation;
  varying float vDist;

  // Compact 2D Ashima simplex noise for smooth architectural topography
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,
      0.366025403784439,
     -0.577350269189626,
      0.024390243902439
    );
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  void main() {
    vec3 pos = position;

    // Gentle layered topography that breathes slowly
    vec2 p1 = pos.xz * 0.085 + vec2(uTime * 0.022, uScroll * 0.65);
    vec2 p2 = pos.xz * 0.19 - vec2(uTime * 0.015, uTime * 0.012);
    float n1 = snoise(p1);
    float n2 = snoise(p2) * 0.35;
    float elevation = (n1 + n2) * uAmplitude;

    // Flatten slightly near center corridor to keep hero typography calm
    float corridor = smoothstep(1.5, 9.5, abs(pos.x));
    elevation *= mix(0.58, 1.0, corridor);

    pos.y += elevation;

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    vElevation = elevation;

    vec4 mvPosition = viewMatrix * worldPosition;
    vDist = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const lidarFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSweepSpeed;
  uniform vec3 uGridColor;
  uniform vec3 uAccentColor;
  uniform vec3 uBaseColor;

  varying vec3 vWorldPos;
  varying float vElevation;
  varying float vDist;

  float gridLine(vec2 coord, float scale, float width) {
    vec2 scaled = coord * scale;
    vec2 deriv = fwidth(scaled);
    vec2 grid = abs(fract(scaled - 0.5) - 0.5) / max(deriv, vec2(0.0001));
    float line = min(grid.x, grid.y);
    return 1.0 - min(line / width, 1.0);
  }

  void main() {
    // Dual architectural grid (minor + major coordinates)
    float minorGrid = gridLine(vWorldPos.xz, 0.55, 1.05);
    float majorGrid = gridLine(vWorldPos.xz, 0.1375, 1.35);

    // Subtle elevation contour lines (topographic Lidar rings)
    float contourCoord = vElevation * 3.2;
    float contourDeriv = max(fwidth(contourCoord), 0.0001);
    float contour = 1.0 - min(abs(fract(contourCoord - 0.5) - 0.5) / (contourDeriv * 1.25), 1.0);

    // Slow architectural light sweep across Z depth
    float sweepCycle = mod(uTime * uSweepSpeed, 34.0) - 17.0;
    float sweepBand = exp(-pow((vWorldPos.z - sweepCycle) * 0.24, 2.0));

    // Combine line intensities with architectural clarity
    float lineMask = max(minorGrid * 0.42, majorGrid * 0.86);
    lineMask = max(lineMask, contour * 0.58);

    // Subtle elevation brightness and sweep highlight
    float elevLift = smoothstep(-0.8, 1.1, vElevation) * 0.34;
    vec3 lineCol = mix(uGridColor, uAccentColor, sweepBand * 0.72);
    vec3 color = mix(uBaseColor, lineCol, clamp(lineMask + sweepBand * 0.18 + elevLift * 0.2, 0.0, 1.0));

    // Distance and radial atmospheric fog fade
    float radialFade = 1.0 - smoothstep(9.0, 23.0, length(vWorldPos.xz));
    float depthFade = smoothstep(28.0, 6.0, vDist) * smoothstep(1.2, 4.0, vDist);
    float alpha = (lineMask * 0.95 + sweepBand * lineMask * 0.75 + sweepBand * 0.07) * radialFade * depthFade * uOpacity;

    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
  }
`;

interface TargetPose {
  camX: number;
  camY: number;
  camZ: number;
  lookY: number;
  lookZ: number;
  opacity: number;
  amplitude: number;
  sweepSpeed: number;
}

function getTargetPose(route: SceneRoute, scroll: number): TargetPose {
  if (route !== "home") {
    switch (route) {
      case "case-study":
        return {
          camX: 0.4,
          camY: 5.0,
          camZ: 8.6,
          lookY: -1.1,
          lookZ: -4.0,
          opacity: 0.22,
          amplitude: 0.28,
          sweepSpeed: 0.75,
        };
      case "services":
        return {
          camX: -0.5,
          camY: 4.8,
          camZ: 8.0,
          lookY: -0.9,
          lookZ: -3.6,
          opacity: 0.28,
          amplitude: 0.38,
          sweepSpeed: 1.0,
        };
      case "contact":
        return {
          camX: 0.0,
          camY: 5.4,
          camZ: 9.2,
          lookY: -1.2,
          lookZ: -4.5,
          opacity: 0.18,
          amplitude: 0.2,
          sweepSpeed: 0.6,
        };
      default:
        return {
          camX: 0.0,
          camY: 4.6,
          camZ: 8.4,
          lookY: -0.9,
          lookZ: -3.8,
          opacity: 0.24,
          amplitude: 0.34,
          sweepSpeed: 0.85,
        };
    }
  }

  // Home page 5-chapter scroll choreography
  if (scroll < 0.22) {
    // 1. Hero (0.00 -> 0.22): highest allowed intensity, wide architectural horizon glide
    const t = scroll / 0.22;
    return {
      camX: THREE.MathUtils.lerp(0.0, 0.35, t),
      camY: THREE.MathUtils.lerp(3.15, 4.1, t),
      camZ: THREE.MathUtils.lerp(8.9, 8.2, t),
      lookY: THREE.MathUtils.lerp(-0.45, -0.85, t),
      lookZ: THREE.MathUtils.lerp(-5.2, -4.4, t),
      opacity: THREE.MathUtils.lerp(0.44, 0.32, t),
      amplitude: THREE.MathUtils.lerp(0.95, 0.62, t),
      sweepSpeed: 1.25,
    };
  }

  if (scroll < 0.48) {
    // 2. Selected Work (0.22 -> 0.48): calmer contrast so project photography leads
    const t = (scroll - 0.22) / 0.26;
    return {
      camX: THREE.MathUtils.lerp(0.35, -0.45, t),
      camY: THREE.MathUtils.lerp(4.1, 5.1, t),
      camZ: THREE.MathUtils.lerp(8.2, 7.6, t),
      lookY: THREE.MathUtils.lerp(-0.85, -1.15, t),
      lookZ: THREE.MathUtils.lerp(-4.4, -3.5, t),
      opacity: THREE.MathUtils.lerp(0.32, 0.24, t),
      amplitude: THREE.MathUtils.lerp(0.62, 0.42, t),
      sweepSpeed: 0.95,
    };
  }

  if (scroll < 0.78) {
    // 3. Services / Capabilities (0.48 -> 0.78): elevated isometric sweep
    const t = (scroll - 0.48) / 0.3;
    return {
      camX: THREE.MathUtils.lerp(-0.45, 0.25, t),
      camY: THREE.MathUtils.lerp(5.1, 5.45, t),
      camZ: THREE.MathUtils.lerp(7.6, 7.9, t),
      lookY: THREE.MathUtils.lerp(-1.15, -1.2, t),
      lookZ: THREE.MathUtils.lerp(-3.5, -3.9, t),
      opacity: THREE.MathUtils.lerp(0.24, 0.28, t),
      amplitude: THREE.MathUtils.lerp(0.42, 0.38, t),
      sweepSpeed: 1.1,
    };
  }

  if (scroll < 0.9) {
    // 4. Duo / Process (0.78 -> 0.90): rhythmic horizontal scan
    const t = (scroll - 0.78) / 0.12;
    return {
      camX: THREE.MathUtils.lerp(0.25, 0.0, t),
      camY: THREE.MathUtils.lerp(5.45, 5.2, t),
      camZ: THREE.MathUtils.lerp(7.9, 8.6, t),
      lookY: THREE.MathUtils.lerp(-1.2, -1.1, t),
      lookZ: THREE.MathUtils.lerp(-3.9, -4.3, t),
      opacity: THREE.MathUtils.lerp(0.28, 0.22, t),
      amplitude: THREE.MathUtils.lerp(0.38, 0.28, t),
      sweepSpeed: 1.35,
    };
  }

  // 5. Contact (0.90 -> 1.00): calmest high-negative-space charcoal atmosphere
  const t = Math.min(1, (scroll - 0.9) / 0.1);
  return {
    camX: 0.0,
    camY: THREE.MathUtils.lerp(5.2, 5.5, t),
    camZ: THREE.MathUtils.lerp(8.6, 9.4, t),
    lookY: THREE.MathUtils.lerp(-1.1, -1.25, t),
    lookZ: THREE.MathUtils.lerp(-4.3, -4.8, t),
    opacity: THREE.MathUtils.lerp(0.22, 0.16, t),
    amplitude: THREE.MathUtils.lerp(0.28, 0.2, t),
    sweepSpeed: 0.7,
  };
}

export default function ArchitecturalLidarScene({ active }: { active: boolean }) {
  const route = useSceneStore((state) => state.route);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const elapsedRef = useRef(0);
  const lookTargetRef = useRef(new THREE.Vector3(0, -0.5, -5.0));

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(46, 46, 88, 88);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAmplitude: { value: 0.85 },
      uScroll: { value: 0 },
      uOpacity: { value: 0.26 },
      uSweepSpeed: { value: 1.15 },
      uGridColor: { value: new THREE.Color("#cbd5e1") },
      uAccentColor: { value: new THREE.Color("#d5ad88") },
      uBaseColor: { value: new THREE.Color("#191a17") },
    }),
    [],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state, delta) => {
    if (!active) return;

    const clampedDelta = Math.min(delta, 1 / 20);
    elapsedRef.current += clampedDelta;

    const scroll = sceneTelemetry.scrollProgress;
    const pose = getTargetPose(route, scroll);
    const parallaxScale = route === "home" && scroll < 0.25 ? 0.18 : 0.06;

    const targetCamX = pose.camX + sceneTelemetry.pointerX * parallaxScale;
    const targetCamY = pose.camY + sceneTelemetry.pointerY * (parallaxScale * 0.6);

    const damp = 1 - Math.exp(-3.4 * clampedDelta);
    state.camera.position.x = THREE.MathUtils.lerp(
      state.camera.position.x,
      targetCamX,
      damp,
    );
    state.camera.position.y = THREE.MathUtils.lerp(
      state.camera.position.y,
      targetCamY,
      damp,
    );
    state.camera.position.z = THREE.MathUtils.lerp(
      state.camera.position.z,
      pose.camZ,
      damp,
    );

    lookTargetRef.current.x = THREE.MathUtils.lerp(
      lookTargetRef.current.x,
      sceneTelemetry.pointerX * (parallaxScale * 0.45),
      damp,
    );
    lookTargetRef.current.y = THREE.MathUtils.lerp(
      lookTargetRef.current.y,
      pose.lookY,
      damp,
    );
    lookTargetRef.current.z = THREE.MathUtils.lerp(
      lookTargetRef.current.z,
      pose.lookZ,
      damp,
    );
    state.camera.lookAt(
      lookTargetRef.current.x,
      lookTargetRef.current.y,
      lookTargetRef.current.z,
    );

    const mat = materialRef.current;
    if (mat) {
      mat.uniforms.uTime.value = elapsedRef.current;
      mat.uniforms.uScroll.value = THREE.MathUtils.lerp(
        mat.uniforms.uScroll.value,
        scroll,
        damp,
      );
      mat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
        mat.uniforms.uOpacity.value,
        pose.opacity,
        damp,
      );
      mat.uniforms.uAmplitude.value = THREE.MathUtils.lerp(
        mat.uniforms.uAmplitude.value,
        pose.amplitude,
        damp,
      );
      mat.uniforms.uSweepSpeed.value = THREE.MathUtils.lerp(
        mat.uniforms.uSweepSpeed.value,
        pose.sweepSpeed,
        damp,
      );
    }
  });

  return (
    <group position={[0, -1.65, -2.5]}>
      <mesh
        geometry={
          geometry as unknown as NonNullable<ThreeElements["mesh"]["geometry"]>
        }
        frustumCulled={false}
      >
        <shaderMaterial
          ref={materialRef}
          vertexShader={lidarVertexShader}
          fragmentShader={lidarFragmentShader}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
