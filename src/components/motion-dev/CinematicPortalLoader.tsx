"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Terminal, Cpu, Radio, Shield, Zap, Lock, Compass } from "lucide-react";

const CIPHER_GLYPHS = "01$#@%&*+=~!?§ΔЖΨΩ";

const PHASES = [
  "INITIALIZING NEURAL RUNTIME...",
  "SYNCING ANIME.JS V4 TIMELINE ENGINE...",
  "CALIBRATING WATERMELON UI 3D STAGE...",
  "SYNTHESIZING ARCHITECTURAL SHADERS...",
  "QUANTUM BUFFER VERIFIED — ACCESS GRANTED",
];

export interface CinematicPortalLoaderProps {
  onComplete?: () => void;
  durationMs?: number;
}

export default function CinematicPortalLoader({
  onComplete,
  durationMs = 2800,
}: CinematicPortalLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [cipherText, setCipherText] = useState(PHASES[0]);
  const [isDone, setIsDone] = useState(false);
  const [audioBars, setAudioBars] = useState<number[]>([40, 75, 90, 50, 85, 60, 95, 30]);

  // Audio bar visualizer simulation
  useEffect(() => {
    const interval = setInterval(() => {
      setAudioBars(Array.from({ length: 8 }, () => Math.floor(Math.random() * 85) + 15));
    }, 110);
    return () => clearInterval(interval);
  }, []);

  // Matrix / Cipher Text Decryption Effect
  useEffect(() => {
    let iteration = 0;
    const targetText = PHASES[phaseIndex] || PHASES[0];
    const interval = setInterval(() => {
      setCipherText(
        targetText
          .split("")
          .map((char, index) => {
            if (char === " ") return " ";
            if (index < iteration) {
              return targetText[index];
            }
            return CIPHER_GLYPHS[Math.floor(Math.random() * CIPHER_GLYPHS.length)];
          })
          .join("")
      );

      if (iteration >= targetText.length) {
        clearInterval(interval);
      }
      iteration += 1 / 1.5;
    }, 28);

    return () => clearInterval(interval);
  }, [phaseIndex]);

  // High-precision smooth progress driver
  useEffect(() => {
    const start = performance.now();
    let rafId: number;

    const tick = (now: number) => {
      const elapsed = now - start;
      const rawProg = Math.min(1, elapsed / durationMs);

      // Smooth hyper-exponential curve
      const eased = Math.pow(rawProg, 1.6);
      const currentPercent = Math.min(100, Math.floor(eased * 100));
      setProgress(currentPercent);

      const targetPhase = Math.min(
        PHASES.length - 1,
        Math.floor(rawProg * PHASES.length)
      );
      setPhaseIndex(targetPhase);

      if (rawProg < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setProgress(100);
        setTimeout(() => {
          setIsDone(true);
          onComplete?.();
        }, 400);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, onComplete]);

  return (
    <AnimatePresence>
      {!isDone && (
        <motion.div
          key="cinematic-portal-loader"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.08,
            filter: "blur(20px)",
            transition: {
              duration: 0.9,
              ease: [0.87, 0, 0.13, 1], // Cinematic hyper-curve
            },
          }}
          className="fixed inset-0 z-[99999] flex flex-col justify-between overflow-hidden bg-[#060508] p-6 sm:p-10 text-white select-none font-mono"
        >
          {/* Cyber scanline overlay */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.5)_50%)] bg-[length:100%_4px] opacity-35 z-20" />

          {/* Holographic Laser Horizon Grid */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(255,42,109,0.22),rgba(5,255,161,0.06),rgba(0,0,0,0.95))]" />

          {/* TOP HUD: Telemetry & Status */}
          <div className="relative z-30 flex items-center justify-between text-[11px] text-stone-400 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-2.5 w-2.5 items-center justify-center rounded-full bg-emerald-400">
                <span className="h-full w-full rounded-full bg-emerald-400 animate-ping" />
              </span>
              <span className="font-bold tracking-widest text-emerald-400">
                SECURE://NEO_RUNTIME_V4.5
              </span>
              <span className="hidden sm:inline text-stone-500">|</span>
              <span className="hidden sm:inline text-stone-400">
                FRAME: <span className="text-white">60 FPS LOCKED</span>
              </span>
            </div>

            <div className="flex items-center gap-4 text-stone-400">
              <span className="hidden md:inline font-mono text-[10px] text-stone-500">
                LAT: 28.6139° N / LON: 77.2090° E
              </span>
              <div className="flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-0.5 text-[10px] text-rose-400">
                <Radio size={10} className="animate-pulse" />
                <span>ONLINE</span>
              </div>
            </div>
          </div>

          {/* CENTER STAGE: Concentric Gyro Reactor + Giant Matrix Counter */}
          <div className="relative z-30 flex flex-col items-center justify-center my-auto">
            
            {/* Multi-Ring Rotating Gyro Reactor */}
            <div className="relative flex items-center justify-center">
              
              {/* Outer Neon Watermelon Ring */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
                className="h-56 w-56 sm:h-72 sm:w-72 rounded-full border border-dashed border-rose-500/40 p-4 shadow-[0_0_50px_rgba(255,42,109,0.2)]"
              >
                <div className="h-full w-full rounded-full border border-dotted border-emerald-400/30" />
              </motion.div>

              {/* Middle Counter-Rotating Emerald Ring */}
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                className="absolute h-40 w-40 sm:h-52 sm:w-52 rounded-full border-2 border-emerald-400/50 border-t-transparent border-b-transparent shadow-[0_0_35px_rgba(5,255,161,0.25)]"
              />

              {/* Inner Sacred Hexagon Path SVG */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <svg width="110" height="110" viewBox="0 0 100 100" fill="none">
                  <motion.polygon
                    points="50,5 90,27.5 90,72.5 50,95 10,72.5 10,27.5"
                    stroke="#ff2a6d"
                    strokeWidth="2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: [0, 1, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  />
                  <motion.circle
                    cx="50"
                    cy="50"
                    r="8"
                    fill="#05ffa1"
                    animate={{ scale: [1, 1.4, 1], opacity: [0.6, 1, 0.6] }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
                    className="filter drop-shadow-[0_0_12px_#05ffa1]"
                  />
                </svg>
              </div>

              {/* Plasma Glow Core */}
              <div className="pointer-events-none absolute h-32 w-32 rounded-full bg-gradient-to-tr from-rose-500/30 to-emerald-400/30 blur-2xl animate-pulse" />
            </div>

            {/* GIANT DIGITAL MATRIX NUMBER */}
            <div className="mt-8 flex items-baseline gap-2">
              <span className="text-6xl sm:text-8xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white via-stone-100 to-stone-400 filter drop-shadow-[0_0_30px_rgba(255,255,255,0.4)]">
                {String(progress).padStart(2, "0")}
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-rose-500 animate-pulse">
                %
              </span>
            </div>

            {/* CIPHER TEXT DECRYPTION DISPLAY */}
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-4 py-2 backdrop-blur-md">
              <Terminal size={14} className="text-emerald-400 animate-pulse shrink-0" />
              <span className="font-mono text-xs font-semibold tracking-wider text-stone-200">
                {cipherText}
              </span>
            </div>

            {/* LIVE AUDIO EQUALIZER BARS */}
            <div className="mt-6 flex items-end gap-1.5 h-6">
              {audioBars.map((height, idx) => (
                <div
                  key={idx}
                  className="w-1 rounded-full bg-gradient-to-t from-emerald-500 to-rose-500 transition-all duration-100"
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
          </div>

          {/* BOTTOM STATUS BAR: Progress Bar & Brand Mark */}
          <div className="relative z-30 border-t border-white/10 pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
            <div className="flex items-center gap-3">
              <span className="font-serif font-bold text-sm tracking-widest text-white">
                BHATIA LUXURY
              </span>
              <span className="text-stone-600">/</span>
              <span className="text-[11px] text-stone-400">
                WATERMELON UI × ANIME.JS V4
              </span>
            </div>

            {/* Holographic Progress Track */}
            <div className="w-full sm:w-64 h-2 rounded-full bg-white/10 overflow-hidden p-0.5 border border-white/15">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 shadow-[0_0_15px_rgba(5,255,161,0.8)]"
                style={{ width: `${progress}%` }}
                transition={{ ease: "easeOut" }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
