"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Component, useEffect, type ReactNode } from "react";
import PortfolioGalleryScene from "./PortfolioGalleryScene";
import type { WebGLProjectItem } from "./webglTelemetry";

interface Props {
  projects: WebGLProjectItem[];
  onSelectProject: (href: string) => void;
  onActiveIndexChange: (index: number) => void;
  onReady: () => void;
  onFailure: () => void;
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function RendererLifecycle({
  onReady,
  onFailure,
}: {
  onReady: () => void;
  onFailure: () => void;
}) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    let failed = false;
    const fail = () => {
      if (failed) return;
      failed = true;
      onFailure();
    };

    const previous = gl.debug.onShaderError;
    // eslint-disable-next-line react-hooks/immutability
    gl.debug.onShaderError = fail;
    canvas.addEventListener("webglcontextlost", fail);

    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        if (!failed) onReady();
      });
    });

    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      gl.debug.onShaderError = previous;
      canvas.removeEventListener("webglcontextlost", fail);
    };
  }, [gl, onReady, onFailure]);

  return null;
}

export default function PortfolioCanvas({
  projects,
  onSelectProject,
  onActiveIndexChange,
  onReady,
  onFailure,
}: Props) {
  return (
    <CanvasErrorBoundary onFailure={onFailure}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.3, 9.2], fov: 42, near: 0.1, far: 120 }}
        gl={{
          alpha: false,
          antialias: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.setClearColor("#111210", 1);
        }}
      >
        <RendererLifecycle onReady={onReady} onFailure={onFailure} />
        <PortfolioGalleryScene
          projects={projects}
          onSelectProject={onSelectProject}
          onActiveIndexChange={onActiveIndexChange}
        />
      </Canvas>
    </CanvasErrorBoundary>
  );
}
