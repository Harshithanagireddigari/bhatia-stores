"use client";

import React, { useState } from "react";
import { 
  MotionPathLoader, 
  MotionWaveSpinner, 
  MotionMorphBlob, 
  MotionPulseBars 
} from "./MotionLoaders";
import MotionPageLoader from "./MotionPageLoader";
import { Play, Sparkles, RefreshCw, Code2, Layers } from "lucide-react";
import { toast } from "sonner";

export default function MotionLoaderShowcase() {
  const [showFullScreenLoader, setShowFullScreenLoader] = useState(false);
  const [activeCodeTab, setActiveCodeTab] = useState<"path" | "wave" | "curtain">("curtain");

  return (
    <div className="w-full space-y-8 font-sans">
      
      {/* FULL SCREEN LOADER TRIGGER BANNER */}
      <div className="relative overflow-hidden rounded-3xl border border-stone-800 bg-gradient-to-r from-stone-900 via-[#181614] to-stone-900 p-6 sm:p-8 text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#b49663]/40 bg-[#b49663]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#e2c792]">
              <Sparkles size={12} /> Next.js App Router & motion.dev
            </span>
            <h3 className="mt-2 font-serif text-2xl font-bold tracking-tight text-white">
              Full-Page Curtain Loading Screen
            </h3>
            <p className="mt-1 text-xs text-stone-400 max-w-lg">
              Features SVG path tracing, live percentage interpolation (0% → 100%), and a signature motion.dev cubic-bezier curtain reveal upward.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowFullScreenLoader(true);
              toast.info("Simulating page load with motion.dev curtain exit...");
            }}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#745624] via-[#b49663] to-[#967b4b] px-6 py-3.5 text-xs font-bold text-white shadow-lg transition hover:scale-105 active:scale-95 shrink-0"
          >
            <Play size={15} />
            <span>Test Fullscreen Loader</span>
          </button>
        </div>

        {/* Decorative background glow */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#b49663]/10 blur-3xl" />
      </div>

      {/* 4 MOTION.DEV LOADER PRIMITIVES GRID */}
      <div>
        <div className="mb-4">
          <h4 className="text-sm font-bold text-stone-900 dark:text-white uppercase tracking-wider font-mono">
            Motion.dev Loader Primitives
          </h4>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Modular loading components ready to drop into cards, buttons, or section boundaries.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          
          {/* 1. SVG Path Tracing */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-stone-200/90 bg-white p-6 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-mono font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              pathLength: [0, 1]
            </span>
            <div className="my-6">
              <MotionPathLoader size={64} color="#b49663" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-stone-900 dark:text-white">SVG Path Drawing</h5>
              <p className="mt-0.5 text-[11px] text-stone-500">Infinite stroke-dash loop</p>
            </div>
          </div>

          {/* 2. Wave Spinner (stagger) */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-stone-200/90 bg-white p-6 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-mono font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              stagger(negativeDelay)
            </span>
            <div className="my-6">
              <MotionWaveSpinner size={56} count={12} color="#b49663" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-stone-900 dark:text-white">Segmented Wave</h5>
              <p className="mt-0.5 text-[11px] text-stone-500">Smooth circular wave</p>
            </div>
          </div>

          {/* 3. Morphing Liquid Blob */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-stone-200/90 bg-white p-6 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-mono font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              borderRadius: [...]
            </span>
            <div className="my-6">
              <MotionMorphBlob size={64} />
            </div>
            <div>
              <h5 className="text-xs font-bold text-stone-900 dark:text-white">Organic Morph Blob</h5>
              <p className="mt-0.5 text-[11px] text-stone-500">Organic fluid rotation</p>
            </div>
          </div>

          {/* 4. Pulse Equalizer Bars */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-stone-200/90 bg-white p-6 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-mono font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              staggered height
            </span>
            <div className="my-6 flex items-center justify-center h-16">
              <MotionPulseBars height={42} color="#b49663" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-stone-900 dark:text-white">Equalizer Pulse</h5>
              <p className="mt-0.5 text-[11px] text-stone-500">Wave audio-style bars</p>
            </div>
          </div>

        </div>
      </div>

      {/* CODE RECIPE VIEWER */}
      <div className="rounded-2xl border border-stone-800 bg-[#121215] p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Code2 size={16} className="text-[#b49663]" />
            <span className="font-mono text-xs font-bold text-stone-200">
              Motion.dev Code Recipes
            </span>
          </div>
          
          <div className="flex gap-1">
            <button
              onClick={() => setActiveCodeTab("curtain")}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-mono font-semibold transition ${
                activeCodeTab === "curtain"
                  ? "bg-[#b49663] text-stone-950 font-bold"
                  : "text-stone-400 hover:text-white"
              }`}
            >
              Curtain Exit
            </button>
            <button
              onClick={() => setActiveCodeTab("path")}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-mono font-semibold transition ${
                activeCodeTab === "path"
                  ? "bg-[#b49663] text-stone-950 font-bold"
                  : "text-stone-400 hover:text-white"
              }`}
            >
              SVG pathLength
            </button>
            <button
              onClick={() => setActiveCodeTab("wave")}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-mono font-semibold transition ${
                activeCodeTab === "wave"
                  ? "bg-[#b49663] text-stone-950 font-bold"
                  : "text-stone-400 hover:text-white"
              }`}
            >
              Wave stagger()
            </button>
          </div>
        </div>

        <pre className="mt-4 overflow-x-auto rounded-xl bg-stone-950 p-4 font-mono text-xs leading-relaxed text-stone-300">
          {activeCodeTab === "curtain" &&
`// Motion.dev Signature Curtain Exit Transition
<motion.div
  initial={{ y: 0 }}
  exit={{
    y: "-100%",
    transition: {
      duration: 0.85,
      ease: [0.76, 0, 0.24, 1], // motion.dev signature easing curve
    },
  }}
  className="fixed inset-0 z-50 bg-[#110f13]"
>
  {/* Loading Content */}
</motion.div>`}

          {activeCodeTab === "path" &&
`// Motion.dev Infinite Path Drawing
<motion.circle
  cx="50" cy="50" r="38"
  stroke="#b49663" strokeWidth="6" strokeLinecap="round"
  initial={{ pathLength: 0, rotate: 0 }}
  animate={{
    pathLength: [0.1, 0.85, 0.1],
    rotate: [0, 360, 720],
  }}
  transition={{
    duration: 2.2,
    repeat: Infinity,
    ease: "easeInOut",
  }}
/>`}

          {activeCodeTab === "wave" &&
`// Motion.dev Segmented Wave Spinner with negative startDelay
{Array.from({ length: 12 }).map((_, i) => (
  <motion.div
    key={i}
    animate={{ opacity: [0.15, 1, 0.15], scaleY: [0.6, 1.2, 0.6] }}
    transition={{
      duration: 1.2,
      delay: (i / 12) * 1.2 - 1.2, // starts mid-motion immediately
      repeat: Infinity,
      ease: "easeInOut",
    }}
  />
))}`}
        </pre>
      </div>

      {/* RENDER FULL SCREEN LOADER WHEN ACTIVE */}
      {showFullScreenLoader && (
        <MotionPageLoader
          onComplete={() => setShowFullScreenLoader(false)}
          durationMs={2200}
        />
      )}
    </div>
  );
}
