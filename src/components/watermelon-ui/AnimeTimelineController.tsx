"use client";

import React, { useEffect, useRef, useState } from "react";
import { createTimeline, AnimeTimeline } from "@/lib/anime-timeline";
import { Play, Pause, RotateCw, ArrowLeftRight, Sparkles, Code2 } from "lucide-react";

export default function AnimeTimelineController({
  onTimelineChange,
}: {
  onTimelineChange?: (state: { isPlaying: boolean; direction: string; progress: number }) => void;
}) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [direction, setDirection] = useState<"normal" | "reverse">("normal");
  const [progress, setProgress] = useState(0);
  const timelineRef = useRef<AnimeTimeline | null>(null);

  useEffect(() => {
    // Instantiate Anime.js timeline exactly as shown in Anime.js v4 documentation
    const tl = createTimeline({
      loop: true,
      direction: "alternate",
      autoplay: true,
      onUpdate: (prog) => {
        setProgress(prog);
        onTimelineChange?.({
          isPlaying: tl.getIsPlaying(),
          direction: tl.getDirection(),
          progress: prog,
        });
      },
    })
      .add(".anime-circle", { x: "10rem", rotate: 180, scale: 1.15, duration: 800, easing: "easeOutElastic" })
      .add(".anime-triangle", { x: "10rem", rotate: -180, scale: 1.15, duration: 800, easing: "easeOutElastic" }, 300)
      .add(".anime-square", { x: "10rem", rotate: 90, scale: 1.2, duration: 800, easing: "easeOutElastic" }, 600);

    timelineRef.current = tl;
    setIsPlaying(true);

    return () => {
      tl.pause();
    };
  }, [onTimelineChange]);

  const handlePlay = () => {
    timelineRef.current?.play();
    setIsPlaying(true);
  };

  const handlePause = () => {
    timelineRef.current?.pause();
    setIsPlaying(false);
  };

  const handleAlternate = () => {
    timelineRef.current?.alternate();
    setDirection(timelineRef.current?.getDirection() || "normal");
    setIsPlaying(true);
  };

  const handleRestart = () => {
    timelineRef.current?.restart();
    setIsPlaying(true);
  };

  return (
    <div className="w-full rounded-3xl border border-stone-800 bg-[#121214] p-5 text-stone-200 shadow-2xl font-sans">
      {/* Anime.js Header / Breadcrumb badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 pb-4">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400 font-mono text-xs font-bold ring-1 ring-rose-500/20">
            A
          </div>
          <div>
            <h4 className="text-xs font-mono font-bold tracking-wider uppercase text-stone-300">
              Anime.js v4 Timeline: <span className="text-amber-400">alternate()</span>
            </h4>
            <p className="text-[11px] text-stone-500">Chained SVG & CSS animation with alternate playback</p>
          </div>
        </div>

        {/* Live Playback Badge */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              isPlaying
                ? "bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30"
                : "bg-amber-500/10 text-amber-400 ring-1 ring-amber-500/30"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isPlaying ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
            {isPlaying ? (direction === "normal" ? "Playing Forward" : "Alternating Reverse") : "Paused"}
          </span>
          <span className="font-mono text-xs text-stone-400">{Math.round(progress * 100)}%</span>
        </div>
      </div>

      {/* Visual Canvas of the Timeline methods (Circle, Triangle, Square) */}
      <div className="relative my-6 overflow-hidden rounded-2xl border border-stone-800/60 bg-stone-950/70 p-6">
        <div className="absolute inset-0 bg-[radial-gradient(#333_1px,transparent_1px)] [background-size:16px_16px] opacity-25" />

        <div className="relative space-y-4">
          {/* Circle */}
          <div className="flex items-center gap-4">
            <span className="w-16 font-mono text-[11px] uppercase tracking-wider text-stone-500">
              CIRCLE
            </span>
            <div className="anime-circle h-9 w-9 rounded-full bg-gradient-to-tr from-rose-500 to-pink-400 shadow-lg shadow-rose-500/20 ring-1 ring-white/20 will-change-transform" />
          </div>

          {/* Triangle */}
          <div className="flex items-center gap-4">
            <span className="w-16 font-mono text-[11px] uppercase tracking-wider text-stone-500">
              TRIANGLE
            </span>
            <div className="anime-triangle h-0 w-0 border-x-[18px] border-x-transparent border-b-[32px] border-b-amber-400 filter drop-shadow-[0_4px_10px_rgba(251,191,36,0.3)] will-change-transform" />
          </div>

          {/* Square */}
          <div className="flex items-center gap-4">
            <span className="w-16 font-mono text-[11px] uppercase tracking-wider text-stone-500">
              SQUARE
            </span>
            <div className="anime-square h-9 w-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-500 shadow-lg shadow-cyan-500/20 ring-1 ring-white/20 will-change-transform" />
          </div>
        </div>
      </div>

      {/* Timeline Controls (matching the documentation UI) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5">
          {/* ALTERNATE BUTTON (Primary) */}
          <button
            type="button"
            onClick={handleAlternate}
            className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-stone-950 shadow-md transition hover:bg-amber-400 active:scale-95"
          >
            <ArrowLeftRight size={14} />
            <span>alternate()</span>
          </button>

          {/* PLAY / PAUSE */}
          {isPlaying ? (
            <button
              type="button"
              onClick={handlePause}
              className="flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800/80 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:bg-stone-700 active:scale-95"
            >
              <Pause size={13} />
              <span>pause()</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePlay}
              className="flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800/80 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:bg-stone-700 active:scale-95"
            >
              <Play size={13} />
              <span>play()</span>
            </button>
          )}

          {/* RESTART */}
          <button
            type="button"
            onClick={handleRestart}
            className="flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800/80 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:bg-stone-700 active:scale-95"
          >
            <RotateCw size={13} />
            <span>restart()</span>
          </button>
        </div>

        {/* Timeline progress scrub bar */}
        <div className="flex min-w-[140px] flex-1 items-center gap-2 sm:max-w-[200px]">
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-stone-800">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400 transition-[width] duration-75"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
