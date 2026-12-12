"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Copy, 
  Check, 
  SlidersHorizontal, 
  ChevronLeft, 
  ChevronRight,
  Sparkles,
  ArrowLeftRight,
  Zap,
  Radio,
  Cpu,
  ShieldCheck,
  Flame
} from "lucide-react";
import { toast } from "sonner";
import { createTimeline, AnimeTimeline } from "@/lib/anime-timeline";

export interface HyperCard {
  id: string;
  title: string;
  value: string;
  color: string;
  glowColor: string;
  accentBorder: string;
  icon: React.ComponentType<{ className?: string; size?: number | string }> | React.FC<any>;
  subtitle?: string;
  address?: string;
  tier?: string;
  description?: string;
}

export interface HyperWatermelonCarouselProps {
  cards: HyperCard[];
  initialActiveId?: string;
  onCopyClick?: (card: HyperCard) => void;
  onCustomizeClick?: (card: HyperCard) => void;
}

export default function HyperWatermelonCarousel({
  cards,
  initialActiveId,
  onCopyClick,
  onCustomizeClick,
}: HyperWatermelonCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(() => {
    if (initialActiveId) {
      const idx = cards.findIndex((c) => c.id === initialActiveId);
      return idx !== -1 ? idx : 0;
    }
    return 0;
  });

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isAlternating, setIsAlternating] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [cipherValue, setCipherValue] = useState("");
  const [particles, setParticles] = useState<{ id: number; x: number; y: number }[]>([]);

  const cardRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<AnimeTimeline | null>(null);

  const activeCard = cards[activeIndex] || cards[0];

  // Anime.js Timeline: Alternate levitation & chromatic breathing
  useEffect(() => {
    if (!cardRef.current) return;

    const tl = createTimeline({
      loop: true,
      direction: "alternate",
      autoplay: isAlternating,
    })
      .add(cardRef.current, {
        y: -12,
        rotate: 1.2,
        scale: 1.02,
        duration: 2400,
        easing: "easeInOutQuad",
      })
      .add(".laser-scanline", {
        y: 200,
        opacity: 0.9,
        duration: 1800,
        easing: "linear",
      }, 0);

    timelineRef.current = tl;

    return () => {
      tl.pause();
    };
  }, [activeIndex, isAlternating]);

  // Matrix / Cipher Number Decryption when active card changes
  useEffect(() => {
    let iteration = 0;
    const target = activeCard.value;
    const glyphs = "01$#@%&*+=~!?§ΔЖΨΩ";

    const interval = setInterval(() => {
      setCipherValue(
        target
          .split("")
          .map((char, index) => {
            if (char === " " || char === "." || char === ",") return char;
            if (index < iteration) return target[index];
            return glyphs[Math.floor(Math.random() * glyphs.length)];
          })
          .join("")
      );

      if (iteration >= target.length) {
        clearInterval(interval);
      }
      iteration += 1 / 1.5;
    }, 25);

    return () => clearInterval(interval);
  }, [activeCard]);

  // Pointer movement 3D stereoscopic tilt
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    // Enhanced dynamic range for dramatic 3D feeling
    setTilt({
      x: -(y / (rect.height / 2)) * 14,
      y: (x / (rect.width / 2)) * 14,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const handleSelectCard = useCallback(
    (index: number) => {
      setActiveIndex(index);
    },
    []
  );

  const handlePrev = useCallback(() => {
    const nextIdx = activeIndex === 0 ? cards.length - 1 : activeIndex - 1;
    handleSelectCard(nextIdx);
  }, [activeIndex, cards.length, handleSelectCard]);

  const handleNext = useCallback(() => {
    const nextIdx = activeIndex === cards.length - 1 ? 0 : activeIndex + 1;
    handleSelectCard(nextIdx);
  }, [activeIndex, cards.length, handleSelectCard]);

  // Toggle Anime.js Alternate timeline
  const toggleAlternate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (timelineRef.current) {
      timelineRef.current.alternate();
      setIsAlternating(!isAlternating);
      toast.info(`Anime.js timeline.alternate() ${!isAlternating ? "Active" : "Paused"}`);
    }
  };

  // Copy with neon particle explosion
  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const val = activeCard.address || activeCard.value || activeCard.id;
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(val);
    }
    setCopiedId(activeCard.id);

    // Spawn 12 neon burst particles
    const newParticles = Array.from({ length: 12 }).map((_, i) => ({
      id: Date.now() + i,
      x: (Math.random() - 0.5) * 120,
      y: (Math.random() - 0.5) * 120,
    }));
    setParticles(newParticles);
    setTimeout(() => setParticles([]), 700);

    toast.success(`Holographic address verified & copied: ${val}`);
    onCopyClick?.(activeCard);
    setTimeout(() => setCopiedId(null), 2400);
  };

  const handleCustomize = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCustomizeClick?.(activeCard);
  };

  const IconComponent = activeCard.icon;

  return (
    <div className="relative mx-auto flex w-full max-w-lg flex-col items-center select-none font-sans">
      
      {/* CYBER TELEMETRY HEADER DOCK */}
      <div className="mb-4 flex w-full items-center justify-between px-2 text-xs font-mono">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-rose-500 animate-ping" />
          <span className="text-[11px] font-bold uppercase tracking-widest text-stone-300">
            NEO-WATERMELON <span className="text-emerald-400">V4.5</span>
          </span>
        </div>

        {/* Anime.js Alternate Mode Pill */}
        <button
          type="button"
          onClick={toggleAlternate}
          className="group flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-[10px] font-bold text-rose-300 backdrop-blur-md transition hover:bg-rose-500/20 active:scale-95"
        >
          <ArrowLeftRight size={11} className={`transition-transform duration-500 ${isAlternating ? "rotate-180 text-emerald-400" : ""}`} />
          <span>anime.alternate()</span>
        </button>
      </div>

      {/* 3D HOLOGRAPHIC CARD VIEWPORT */}
      <div
        className="relative h-[260px] w-full perspective-[1400px]"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeCard.id}
            ref={cardRef}
            initial={{ opacity: 0, scale: 0.88, rotateY: 30 }}
            animate={{
              opacity: 1,
              scale: 1,
              rotateX: tilt.x,
              rotateY: tilt.y,
            }}
            exit={{ opacity: 0, scale: 0.88, rotateY: -30 }}
            transition={{
              type: "spring",
              stiffness: 400,
              damping: 30,
            }}
            onClick={() => setIsExpanded(!isExpanded)}
            style={{ transformStyle: "preserve-3d" }}
            className={`group relative flex h-full w-full cursor-pointer flex-col justify-between overflow-hidden rounded-[32px] p-7 text-white shadow-2xl ${activeCard.color} border ${activeCard.accentBorder}`}
          >
            {/* Spinning Iridescent Border Aura */}
            <div className="pointer-events-none absolute -inset-0.5 rounded-[34px] bg-gradient-to-r from-rose-500/40 via-emerald-400/40 to-cyan-500/40 opacity-40 blur-sm group-hover:opacity-100 transition-opacity duration-500" />

            {/* Laser Scanline Beam Sweeping Across the Card */}
            <div className="laser-scanline pointer-events-none absolute left-0 right-0 top-0 h-1 bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_15px_#00f0ff] opacity-75 z-20" />

            {/* Ambient Holographic Radial Mesh */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.22),transparent_60%)]" />

            {/* Ambient Watermark Icon (Deep Z-plane: translateZ -20px) */}
            {IconComponent && (
              <div 
                className="pointer-events-none absolute -bottom-10 -right-10 text-white/[0.07] transition-transform duration-700 group-hover:scale-125"
                style={{ transform: "translateZ(-20px)" }}
              >
                <IconComponent size={200} />
              </div>
            )}

            {/* LAYER 1: CARD HEADER (translateZ: 35px) */}
            <div className="relative z-10 flex items-center justify-between" style={{ transform: "translateZ(35px)" }}>
              
              {/* Brand Monogram & Metallic Smart Chip */}
              <div className="flex items-center gap-3">
                
                {/* Genuine Metallic 3D EMV Smart Chip */}
                <div className="relative h-9 w-12 rounded-lg bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-500 p-1 shadow-md border border-amber-300/60 flex items-center justify-center">
                  <div className="h-full w-full rounded border border-amber-600/40 grid grid-cols-2 gap-0.5 opacity-60">
                    <div className="border-r border-b border-amber-800/40" />
                    <div className="border-b border-amber-800/40" />
                    <div className="border-r border-amber-800/40" />
                    <div />
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-lg font-bold tracking-tight text-white drop-shadow-md">
                      {activeCard.title}
                    </h3>
                    <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-300 ring-1 ring-emerald-400/40">
                      {activeCard.tier || "VIP TIER"}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/70">
                    {activeCard.subtitle || "Watermelon UI Cryptographic Pass"}
                  </p>
                </div>
              </div>

              {/* ACTION BUTTONS (translateZ: 50px with spring feedback) */}
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()} style={{ transform: "translateZ(50px)" }}>
                
                {/* Copy Button */}
                <button
                  type="button"
                  aria-label="Copy Card"
                  onClick={handleCopy}
                  className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xl text-white ring-1 ring-white/30 transition-all hover:bg-white/30 hover:scale-115 active:scale-90 shadow-lg"
                >
                  <AnimatePresence mode="wait">
                    {copiedId === activeCard.id ? (
                      <motion.span
                        key="check"
                        initial={{ scale: 0.2, rotate: -45 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0.2 }}
                        className="text-emerald-300"
                      >
                        <Check size={18} />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={{ scale: 0.2 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0.2 }}
                      >
                        <Copy size={18} />
                      </motion.span>
                    )}
                  </AnimatePresence>

                  {/* Particle burst container on copy */}
                  {particles.map((p) => (
                    <motion.span
                      key={p.id}
                      initial={{ scale: 1, x: 0, y: 0, opacity: 1 }}
                      animate={{ scale: 0, x: p.x, y: p.y, opacity: 0 }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                      className="pointer-events-none absolute h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#05ffa1]"
                    />
                  ))}
                </button>

                {/* Customize Button */}
                <button
                  type="button"
                  aria-label="Customize"
                  onClick={handleCustomize}
                  className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xl text-white ring-1 ring-white/30 transition-all hover:bg-white/30 hover:scale-115 active:scale-90 shadow-lg"
                >
                  <SlidersHorizontal size={18} />
                </button>
              </div>
            </div>

            {/* LAYER 2: GIANT CIPHER / MATRIX VALUATION (translateZ: 65px) */}
            <div className="relative z-10 my-auto pt-3" style={{ transform: "translateZ(65px)" }}>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300/80">
                  REAL-TIME SETTLEMENT
                </span>
                <Flame size={12} className="text-rose-400 animate-pulse" />
              </div>
              <div className="mt-1 font-mono text-4xl sm:text-5xl font-black tracking-tight text-white drop-shadow-[0_4px_25px_rgba(0,0,0,0.5)]">
                {cipherValue || activeCard.value}
              </div>
            </div>

            {/* LAYER 3: CARD FOOTER (translateZ: 30px) */}
            <div className="relative z-10 flex items-center justify-between text-xs text-white/90" style={{ transform: "translateZ(30px)" }}>
              <div className="flex items-center gap-2 font-mono text-[11px] bg-black/30 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{activeCard.address || `HASH: 0x${activeCard.id.toUpperCase()}F82`}</span>
              </div>

              <span className="font-mono text-xs font-bold text-white/70">
                {String(activeIndex + 1).padStart(2, "0")} / {String(cards.length).padStart(2, "0")}
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* CONTROLS DOCK (Watermelon UI Pill Switcher) */}
      <div className="mt-6 flex w-full items-center justify-between gap-3 px-1">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#16151a] text-stone-200 shadow-xl transition hover:bg-stone-800 hover:text-white hover:scale-105 active:scale-90"
        >
          <ChevronLeft size={20} />
        </button>

        {/* Holographic Card Pills */}
        <div className="flex flex-1 items-center justify-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#141318]/90 p-1.5 backdrop-blur-xl">
          {cards.map((card, idx) => {
            const isActive = idx === activeIndex;
            const CardIcon = card.icon;

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleSelectCard(idx)}
                className={`relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-mono font-bold transition-all ${
                  isActive
                    ? "text-white"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="hyper-active-pill"
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-rose-500/30 via-emerald-500/20 to-cyan-500/30 border border-white/20 shadow-md backdrop-blur-md"
                    transition={{ type: "spring", stiffness: 450, damping: 30 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {CardIcon && <CardIcon size={14} className={isActive ? "text-rose-400" : "text-stone-500"} />}
                  <span>{card.title}</span>
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Next"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#16151a] text-stone-200 shadow-xl transition hover:bg-stone-800 hover:text-white hover:scale-105 active:scale-90"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* EXPANDABLE WATERMELON DRAWER */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            transition={{ type: "spring", stiffness: 350, damping: 28 }}
            className="mt-4 w-full overflow-hidden rounded-3xl border border-white/10 bg-[#141318]/95 p-6 shadow-2xl backdrop-blur-2xl text-stone-300 font-mono text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="font-bold text-white flex items-center gap-2">
                <Sparkles size={15} className="text-rose-400" />
                CARD SPECIFICATION // {activeCard.title.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="text-stone-500 hover:text-white"
              >
                [CLOSE]
              </button>
            </div>

            <p className="mt-3 text-stone-400 leading-relaxed">
              {activeCard.description ||
                `Decentralized cryptographic credential deployed across Bhatia Stores Neo-Watermelon ledger. Cryptographic ID: ${activeCard.address || activeCard.id}.`}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 px-4 py-2.5 font-bold text-white shadow-lg transition hover:scale-102 active:scale-98"
              >
                COPY ADDRESS
              </button>
              <button
                type="button"
                onClick={handleCustomize}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 font-bold text-stone-200 hover:bg-white/10 transition"
              >
                CONFIG LIMITS
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
