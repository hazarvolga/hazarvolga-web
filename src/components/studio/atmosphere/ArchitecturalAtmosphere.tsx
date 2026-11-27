"use client";

import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { motionConfig } from "@/lib/motion-tokens";
import { useSceneStore } from "@/store/useStore";

const ArchitecturalCanvas = dynamic(() => import("./ArchitecturalCanvas"), {
  ssr: false,
});

class AtmosphereBoundary extends Component<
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

export function ArchitecturalAtmosphere() {
  const paused = useSceneStore((state) => state.paused);
  const route = useSceneStore((state) => state.route);
  const setRenderer = useSceneStore((state) => state.setRenderer);

  const [eligible, setEligible] = useState(false);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const onReady = useCallback(() => {
    setReady(true);
    setRenderer("webgl");
  }, [setRenderer]);

  const onFailure = useCallback(() => {
    setFailed(true);
    setReady(false);
    setRenderer("static");
  }, [setRenderer]);

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 768px)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = () => {
      const canRun = motionConfig.shouldRunWebGL();
      setEligible(canRun);
      setVisible(!document.hidden);
      if (!canRun) {
        setReady(false);
        setRenderer("static");
      }
    };

    sync();
    mobileQuery.addEventListener("change", sync);
    motionQuery.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);

    return () => {
      mobileQuery.removeEventListener("change", sync);
      motionQuery.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [setRenderer]);

  const mounted = eligible && !failed;
  const active = mounted && visible && !paused;

  return (
    <div
      className="studio-atmosphere"
      aria-hidden="true"
      data-renderer={ready ? "webgl" : "static"}
      data-route={route}
      data-motion={!ready ? "static" : active ? "running" : "paused"}
    >
      <div className="studio-atmosphere-shield" />
      <div className="studio-atmosphere-grain" />
      {mounted && (
        <div
          className={`studio-atmosphere-canvas ${ready ? "is-ready" : ""}`}
        >
          <AtmosphereBoundary onFailure={onFailure}>
            <ArchitecturalCanvas
              active={active}
              onReady={onReady}
              onFailure={onFailure}
            />
          </AtmosphereBoundary>
        </div>
      )}
    </div>
  );
}
