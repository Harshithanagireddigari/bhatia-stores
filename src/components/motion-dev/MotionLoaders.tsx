"use client";

import React from "react";
import { motion, Transition } from "framer-motion";

// 1. Motion.dev SVG Path Drawing Loader (Infinite pathLength stroke animation)
export function MotionPathLoader({
  size = 64,
  color = "#b49663",
  className = "",
}: {
  size?: number;
  color?: string;
  className?: string;
}) {
  const transition: Transition = {
    duration: 2.2,
    repeat: Infinity,
    ease: "easeInOut",
  };

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="filter drop-shadow-[0_0_12px_rgba(180,150,99,0.3)]"
      >
        {/* Subtle background track */}
        <circle
          cx="50"
          cy="50"
          r="38"
          stroke="currentColor"
          strokeWidth="6"
          className="text-stone-200/40 dark:text-stone-800/80"
        />
        {/* Animated tracing stroke */}
        <motion.circle
          cx="50"
          cy="50"
          r="38"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          initial={{ pathLength: 0, rotate: 0 }}
          animate={{
            pathLength: [0.1, 0.85, 0.1],
            rotate: [0, 360, 720],
          }}
          transition={transition}
          style={{ originX: "50px", originY: "50px" }}
        />
      </svg>
    </div>
  );
}

// 2. Motion.dev Segmented Wave Spinner (stagger offset with negative startDelay)
export function MotionWaveSpinner({
  size = 48,
  count = 12,
  color = "#b49663",
  className = "",
}: {
  size?: number;
  count?: number;
  color?: string;
  className?: string;
}) {
  const duration = 1.2;

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {Array.from({ length: count }).map((_, i) => {
        const angle = (360 / count) * i;
        const delay = (i / count) * duration - duration; // Negative startDelay trick from motion.dev

        return (
          <div
            key={i}
            className="absolute inset-0 flex items-start justify-center"
            style={{ transform: `rotate(${angle}deg)` }}
          >
            <motion.div
              className="rounded-full will-change-transform"
              style={{
                width: size * 0.08,
                height: size * 0.22,
                backgroundColor: color,
              }}
              animate={{
                opacity: [0.15, 1, 0.15],
                scaleY: [0.6, 1.2, 0.6],
              }}
              transition={{
                duration,
                delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

// 3. Motion.dev Morphing Organic Blob Loader
export function MotionMorphBlob({
  size = 72,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={`flex items-center justify-center bg-gradient-to-tr from-[#745624] via-[#b49663] to-[#e2c792] shadow-xl ${className}`}
      style={{ width: size, height: size }}
      animate={{
        borderRadius: [
          "60% 40% 30% 70% / 60% 30% 70% 40%",
          "30% 60% 70% 40% / 50% 60% 30% 60%",
          "60% 40% 60% 40% / 70% 30% 50% 60%",
          "40% 60% 30% 70% / 40% 50% 60% 50%",
          "60% 40% 30% 70% / 60% 30% 70% 40%",
        ],
        rotate: [0, 90, 180, 270, 360],
        scale: [1, 1.06, 0.95, 1.04, 1],
      }}
      transition={{
        duration: 8,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    >
      <div className="h-3 w-3 rounded-full bg-white/80 shadow-md" />
    </motion.div>
  );
}

// 4. Motion.dev Equalizer Pulse Bar Loader
export function MotionPulseBars({
  height = 36,
  color = "#b49663",
  className = "",
}: {
  height?: number;
  color?: string;
  className?: string;
}) {
  const bars = [0.4, 0.8, 1, 0.6, 0.9, 0.3];

  return (
    <div className={`flex items-end gap-1.5 ${className}`} style={{ height }}>
      {bars.map((scale, i) => (
        <motion.div
          key={i}
          className="w-1.5 rounded-full"
          style={{ backgroundColor: color }}
          animate={{
            height: ["20%", `${scale * 100}%`, "20%"],
          }}
          transition={{
            duration: 0.9,
            repeat: Infinity,
            delay: i * 0.12 - 0.9,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}
