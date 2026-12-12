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
  RotateCcw,
  Layers,
  ExternalLink,
  ShieldCheck,
  Zap
} from "lucide-react";
import { toast } from "sonner";
import { createTimeline, AnimeTimeline } from "@/lib/anime-timeline";

export interface WatermelonCard {
  id: string;
  title: string;
  value: string;
  numericValue?: number;
  suffix?: string;
  color: string;
  accentColor?: string;
  icon: React.ComponentType<{ className?: string; size?: number | string }> | React.FC<any>;
  subtitle?: string;
  badge?: string;
  address?: string;
  description?: string;
}

export interface WatermelonMinimalCarouselProps {
  cards: WatermelonCard[];
  initialActiveId?: string;
  onCopyClick?: (card: WatermelonCard) => void;
  onCustomizeClick?: (card: WatermelonCard) => void;
  onCardChange?: (card: WatermelonCard) => void;
  className?: string;
}

export default function WatermelonMinimalCarousel({
  cards,
  initialActiveId,
  onCopyClick,
  onCustomizeClick,
  onCardChange,
  className = "",
}: WatermelonMinimalCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(() => {
    if (initialActiveId) {
      const idx = cards.findIndex((c) => c.id === initialActiveId);
      return idx !== -1 ? idx : 0;
    }
    return 0;
  });

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isAlternating, setIsAlternating] = useState(true);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [displayNumber, setDisplayNumber] = useState<string>("");

  const cardRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<AnimeTimeline | null>(null);

  const activeCard = cards[activeIndex] || cards[0];

  // Anime.js Timeline: Alternate floating & specular breath
  useEffect(() => {
    if (!cardRef.current) return;

    // Anime.js timeline with alternate() loop
    const tl = createTimeline({
      loop: true,
      direction: "alternate",
      autoplay: isAlternating,
    })
      .add(cardRef.current, {
        y: -8,
        rotate: 0.8,
        duration: 2200,
        easing: "easeInOutQuad",
      })
      .add(".watermelon-ambient-glow", {
        opacity: 0.85,
        scale: 1.15,
        duration: 2200,
        easing: "easeInOutQuad",
      }, 0);

    timelineRef.current = tl;

    return () => {
      tl.pause();
    };
  }, [activeIndex, isAlternating]);

  // Anime.js Number Counter Scrub Animation when active card changes
  useEffect(() => {
    const rawVal = activeCard.value;
    const match = rawVal.match(/([0-9.,]+)/);
    if (!match) {
      setDisplayNumber(rawVal);
      return;
    }

    const targetNum = parseFloat(match[1].replace(/,/g, ""));
    const prefix = rawVal.slice(0, match.index);
    const suffix = rawVal.slice((match.index || 0) + match[1].length);

    let currentVal = 0;
    const duration = 750;
    const startTime = performance.now();

    const animateNumber = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutExpo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const val = (targetNum * eased).toFixed(targetNum % 1 !== 0 ? 2 : 0);
      setDisplayNumber(`${prefix}${val}${suffix}`);

      if (progress < 1) {
        requestAnimationFrame(animateNumber);
      }
    };

    requestAnimationFrame(animateNumber);
  }, [activeCard]);

  // Handle Card Change
  const handleSelectCard = useCallback(
    (index: number) => {
      setActiveIndex(index);
      if (cards[index]) {
        onCardChange?.(cards[index]);
      }
    },
    [cards, onCardChange]
  );

  const handlePrev = useCallback(() => {
    const nextIdx = activeIndex === 0 ? cards.length - 1 : activeIndex - 1;
    handleSelectCard(nextIdx);
  }, [activeIndex, cards.length, handleSelectCard]);

  const handleNext = useCallback(() => {
    const nextIdx = activeIndex === cards.length - 1 ? 0 : activeIndex + 1;
    handleSelectCard(nextIdx);
  }, [activeIndex, cards.length, handleSelectCard]);

  // Alternate timeline toggle
  const toggleAlternate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (timelineRef.current) {
      timelineRef.current.alternate();
      setIsAlternating(!isAlternating);
      toast.info(`Anime.js Timeline: alternate() ${!isAlternating ? "active" : "paused"}`);
    }
  };

  // Pointer tilt physics (3D perspective)
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const tiltX = -(y / (rect.height / 2)) * 8;
    const tiltY = (x / (rect.width / 2)) * 8;
    setTilt({ x: tiltX, y: tiltY });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  // Copy handler
  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const val = activeCard.address || activeCard.value || activeCard.id;
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(val);
    }
    setCopiedId(activeCard.id);
    toast.success(`Copied ${activeCard.title} (${val})!`);
    onCopyClick?.(activeCard);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Customize handler
  const handleCustomize = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCustomizeClick?.(activeCard);
  };

  const IconComponent = activeCard?.icon;

  return (
    <div className={`relative mx-auto flex w-full max-w-md flex-col items-center select-none font-sans ${className}`}>
      
      {/* WATERMELON UI TOP META STRIP */}
      <div className="mb-3 flex w-full items-center justify-between px-2 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="font-mono text-[11px] font-semibold tracking-wider uppercase text-stone-500 dark:text-stone-400">
            Watermelon UI × Anime.js
          </span>
        </div>
        <button
          type="button"
          onClick={toggleAlternate}
          title="Toggle Anime.js alternate() animation"
          className="flex items-center gap-1 rounded-full border border-stone-200/80 bg-white/80 px-2.5 py-1 text-[10px] font-bold text-stone-700 shadow-sm backdrop-blur transition hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900/80 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          <ArrowLeftRight size={11} className={isAlternating ? "text-rose-500 animate-spin" : "text-stone-400"} />
          <span>tl.alternate()</span>
        </button>
      </div>

      {/* 3D PERSPECTIVE CAROUSEL STAGE */}
      <div 
        className="relative h-[230px] w-full perspective-[1200px]"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeCard.id}
            ref={cardRef}
            initial={{ opacity: 0, scale: 0.9, y: 16 }}
            animate={{ 
              opacity: 1, 
              scale: 1, 
              y: 0,
              rotateX: tilt.x,
              rotateY: tilt.y,
            }}
            exit={{ opacity: 0, scale: 0.9, y: -16 }}
            transition={{
              type: "spring",
              stiffness: 350,
              damping: 28,
            }}
            onClick={() => setIsExpanded(!isExpanded)}
            style={{ transformStyle: "preserve-3d" }}
            className={`group relative flex h-full w-full cursor-pointer flex-col justify-between overflow-hidden rounded-[30px] p-6 text-white shadow-2xl transition-shadow duration-300 ${activeCard.color} border border-white/20`}
          >
            {/* Watermelon Specular Sheen & Holographic Gradient */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/30 via-transparent to-white/20" />
            
            {/* Anime.js Ambient Glow Element */}
            <div className="watermelon-ambient-glow pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/15 blur-3xl transition-opacity will-change-transform" />

            {/* Ambient Watermark Icon */}
            {IconComponent && (
              <div className="pointer-events-none absolute -bottom-8 -right-8 text-white/[0.08] transition-transform duration-700 group-hover:scale-125">
                <IconComponent size={160} />
              </div>
            )}

            {/* CARD HEADER */}
            <div className="relative z-10 flex items-center justify-between" style={{ transform: "translateZ(20px)" }}>
              {/* Badge & Title */}
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-xl ring-1 ring-white/30 shadow-inner">
                  {IconComponent && <IconComponent size={22} className="text-white" />}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base font-bold tracking-tight text-white drop-shadow-sm">
                      {activeCard.title}
                    </h3>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider text-white">
                      Live
                    </span>
                  </div>
                  <p className="text-[11px] text-white/70">
                    {activeCard.subtitle || "Watermelon UI Smart Card"}
                  </p>
                </div>
              </div>

              {/* ACTION PILLS (Copy & Customize) */}
              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                {/* Copy Button */}
                <button
                  type="button"
                  aria-label="Copy Card Address"
                  title="Copy"
                  onClick={handleCopy}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur-xl text-white ring-1 ring-white/30 transition hover:bg-white/35 hover:scale-110 active:scale-90"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {copiedId === activeCard.id ? (
                      <motion.span
                        key="check"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        className="text-emerald-300"
                      >
                        <Check size={16} />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                      >
                        <Copy size={16} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>

                {/* Customize Button */}
                <button
                  type="button"
                  aria-label="Customize Card"
                  title="Customize"
                  onClick={handleCustomize}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur-xl text-white ring-1 ring-white/30 transition hover:bg-white/35 hover:scale-110 active:scale-90"
                >
                  <SlidersHorizontal size={16} />
                </button>
              </div>
            </div>

            {/* CARD VALUE & ANIMATED NUMERIC SCRUB */}
            <div className="relative z-10 my-auto pt-2" style={{ transform: "translateZ(30px)" }}>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-white/60">
                Current Valuation
              </span>
              <div className="mt-0.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-white drop-shadow-md">
                {displayNumber || activeCard.value}
              </div>
            </div>

            {/* CARD FOOTER */}
            <div className="relative z-10 flex items-center justify-between text-xs text-white/80" style={{ transform: "translateZ(15px)" }}>
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>{activeCard.address || `ID: ${activeCard.id.toUpperCase()}`}</span>
              </div>
              <span className="font-mono text-[11px] text-white/60">
                {String(activeIndex + 1).padStart(2, "0")} / {String(cards.length).padStart(2, "0")}
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* WATERMELON UI CONTROLS & DOCK */}
      <div className="mt-4 flex w-full items-center justify-between gap-3 px-1">
        <button
          type="button"
          aria-label="Previous card"
          onClick={handlePrev}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200/90 bg-white text-stone-700 shadow-sm transition hover:bg-stone-50 hover:text-stone-900 active:scale-90 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          <ChevronLeft size={18} />
        </button>

        {/* Card Pill Switcher Dock */}
        <div className="flex flex-1 items-center justify-center gap-1.5 overflow-x-auto rounded-full border border-stone-200/90 bg-stone-100/90 p-1 backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/90">
          {cards.map((card, idx) => {
            const isActive = idx === activeIndex;
            const CardIcon = card.icon;

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleSelectCard(idx)}
                className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "text-stone-900 dark:text-white"
                    : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="watermelon-active-pill"
                    className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-stone-800"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {CardIcon && <CardIcon size={13} />}
                  <span className="capitalize">{card.title}</span>
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Next card"
          onClick={handleNext}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200/90 bg-white text-stone-700 shadow-sm transition hover:bg-stone-50 hover:text-stone-900 active:scale-90 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* EXPANDED DETAIL VIEW (Watermelon UI Minimal Card Expand) */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            transition={{ type: "spring", stiffness: 350, damping: 28 }}
            className="mt-4 w-full overflow-hidden rounded-2xl border border-stone-200/90 bg-white/95 p-5 shadow-lg backdrop-blur-xl dark:border-stone-800 dark:bg-stone-900/95"
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-rose-500" />
                <span className="font-bold text-sm text-stone-900 dark:text-white">
                  {activeCard.title} Details
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="text-xs font-semibold text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                Collapse
              </button>
            </div>
            
            <p className="mt-3 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
              {activeCard.description ||
                `Managed through Watermelon UI with Anime.js physics. Card address: ${activeCard.address || activeCard.id}.`}
            </p>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
              >
                Copy Address
              </button>
              <button
                type="button"
                onClick={handleCustomize}
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Customize
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
