"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles } from "lucide-react";
import { MotionWaveSpinner } from "./MotionLoaders";

export interface MotionPageLoaderProps {
  onComplete?: () => void;
  brandName?: string;
  subtitle?: string;
  durationMs?: number;
  isSimulated?: boolean;
}

export default function MotionPageLoader({
  onComplete,
  brandName = "BHATIA STORES",
  subtitle = "Curating Luxury Tiles & Bathware",
  durationMs = 2000,
  isSimulated = true,
}: MotionPageLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    if (!isSimulated) return;

    const startTime = performance.now();
    let rafId: number;

    const updateCounter = (now: number) => {
      const elapsed = now - startTime;
      const rawProgress = Math.min(1, elapsed / durationMs);

      // Smooth easeOutCubic curve
      const eased = 1 - Math.pow(1 - rawProgress, 3);
      const percent = Math.floor(eased * 100);
      setProgress(percent);

      if (rawProgress < 1) {
        rafId = requestAnimationFrame(updateCounter);
      } else {
        setProgress(100);
        setTimeout(() => {
          setIsFinished(true);
          onComplete?.();
        }, 300);
      }
    };

    rafId = requestAnimationFrame(updateCounter);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, isSimulated, onComplete]);

  return (
    <AnimatePresence>
      {!isFinished && (
        <motion.div
          key="motion-loading-curtain"
          initial={{ y: 0 }}
          exit={{
            y: "-100%",
            transition: {
              duration: 0.85,
              ease: [0.76, 0, 0.24, 1], // Signature motion.dev cubic-bezier curve
            },
          }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-between bg-[#110f13] text-stone-100 p-8 select-none font-sans"
        >
          {/* Subtle ambient background glow */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(180,150,99,0.12),transparent_70%)]" />

          {/* Top Bar */}
          <div className="relative z-10 flex w-full max-w-5xl items-center justify-between text-xs text-stone-400">
            <span className="flex items-center gap-2 font-mono text-[11px] tracking-widest text-[#b49663] uppercase">
              <Sparkles size={13} className="text-[#b49663]" />
              Architectural Living
            </span>
            <span className="font-mono text-xs text-stone-500">
              EST. 1998
            </span>
          </div>

          {/* Center Stage: SVG Path Drawing + Monogram + Progress */}
          <div className="relative z-10 flex flex-col items-center text-center my-auto">
            
            {/* SVG Geometric Path Drawing Monogram */}
            <div className="relative flex items-center justify-center mb-8">
              <svg
                width="120"
                height="120"
                viewBox="0 0 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="filter drop-shadow-[0_0_24px_rgba(180,150,99,0.35)]"
              >
                {/* Outer Diamond Tracing Path */}
                <motion.polygon
                  points="50,6 94,50 50,94 6,50"
                  stroke="#b49663"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0.2 }}
                  animate={{
                    pathLength: [0, 1, 1],
                    opacity: [0.2, 1, 0.6],
                  }}
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />

                {/* Inner Hexagon Path */}
                <motion.polygon
                  points="50,22 78,50 50,78 22,50"
                  stroke="#e2c792"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, rotate: 0 }}
                  animate={{
                    pathLength: [0, 1, 0],
                    rotate: [0, 180, 360],
                  }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  style={{ originX: "50px", originY: "50px" }}
                />

                {/* Central Emblem Core */}
                <motion.circle
                  cx="50"
                  cy="50"
                  r="5"
                  fill="#b49663"
                  animate={{
                    scale: [1, 1.4, 1],
                    opacity: [0.7, 1, 0.7],
                  }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              </svg>

              {/* Orbiting Segmented Wave Spinner */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <MotionWaveSpinner size={92} count={12} color="#b49663" />
              </div>
            </div>

            {/* Staggered Brand Typography */}
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="font-serif text-2xl sm:text-3xl font-bold tracking-[0.25em] text-white"
            >
              {brandName}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-2 text-xs sm:text-sm font-medium tracking-wider text-stone-400"
            >
              {subtitle}
            </motion.p>

            {/* Smooth Spring Counter */}
            <div className="mt-8 flex items-baseline gap-1 font-mono">
              <span className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white drop-shadow-md">
                {progress}
              </span>
              <span className="text-lg font-bold text-[#b49663]">%</span>
            </div>

            {/* Minimal Progress Line */}
            <div className="mt-4 h-1 w-48 overflow-hidden rounded-full bg-stone-800">
              <motion.div
                className="h-full bg-gradient-to-r from-[#745624] via-[#b49663] to-[#e2c792]"
                style={{ width: `${progress}%` }}
                transition={{ ease: "easeOut" }}
              />
            </div>
          </div>

          {/* Bottom Footer Note */}
          <div className="relative z-10 flex w-full max-w-5xl items-center justify-between text-xs text-stone-500">
            <span className="font-mono text-[11px]">
              LOADING ASSETS & CATALOG
            </span>
            <span className="font-mono text-[11px]">
              MOTION.DEV × NEXT.JS
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
