"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import ArchitecturalLidarScene from "./ArchitecturalLidarScene";

type Props = {
  active: boolean;
  onReady: () => void;
  onFailure: () => void;
};

function RendererLifecycle({ onReady, onFailure }: Omit<Props, "active">) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    let failed = false;
    const fail = () => {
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

export default function ArchitecturalCanvas({
  active,
  onReady,
  onFailure,
}: Props) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 3.15, 8.9], fov: 42, near: 0.1, far: 60 }}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      frameloop={active ? "always" : "demand"}
    >
      <RendererLifecycle onReady={onReady} onFailure={onFailure} />
      <ArchitecturalLidarScene active={active} />
    </Canvas>
  );
}
