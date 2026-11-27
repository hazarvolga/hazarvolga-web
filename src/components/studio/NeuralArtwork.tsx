"use client";

import { NeuralStill } from "./neural/NeuralStill";
import { useSceneStore } from "@/store/useStore";

export function NeuralArtwork({
  locale = "tr",
}: {
  locale?: "tr" | "en" | "de";
}) {
  const renderer = useSceneStore((state) => state.renderer);
  const paused = useSceneStore((state) => state.paused);
  const togglePaused = useSceneStore((state) => state.togglePaused);

  const ready = renderer === "webgl";
  const active = ready && !paused;

  return (
    <div
      className="neural-artwork"
      data-renderer={renderer}
      data-motion={!ready ? "static" : active ? "running" : "paused"}
    >
      <NeuralStill />
      {ready && (
        <button
          type="button"
          className="neural-toggle"
          onClick={togglePaused}
          aria-pressed={paused}
        >
          <span aria-hidden="true">{paused ? "▷" : "Ⅱ"}</span>
          {paused
            ? locale === "en"
              ? "Play animation"
              : locale === "de"
                ? "Animation abspielen"
                : "Hareketi oynat"
            : locale === "en"
              ? "Pause animation"
              : locale === "de"
                ? "Animation pausieren"
                : "Hareketi duraklat"}
        </button>
      )}
    </div>
  );
}
