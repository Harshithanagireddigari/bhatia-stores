"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Copy, 
  Check, 
  SlidersHorizontal, 
  ChevronLeft, 
  ChevronRight,
  Sparkles,
  ExternalLink,
  ShieldCheck
} from "lucide-react";
import { toast } from "sonner";

export interface CarouselCard {
  id: string;
  title: string;
  value: string;
  color: string; // Tailwind background or color class, e.g. "bg-[#AD46FF]"
  icon: React.ComponentType<{ className?: string; size?: number | string }> | React.FC<any>;
  subtitle?: string;
  badge?: string;
  address?: string;
  description?: string;
}

export interface MinimalCarouselProps {
  cards: CarouselCard[];
  initialActiveId?: string;
  onCopyClick?: (card: CarouselCard) => void;
  onCustomizeClick?: (card: CarouselCard) => void;
  onCardChange?: (card: CarouselCard) => void;
  className?: string;
  autoPlay?: boolean;
  autoPlayInterval?: number;
  showIndicators?: boolean;
  showNavigation?: boolean;
}

export function MinimalCarousel({
  cards,
  initialActiveId,
  onCopyClick,
  onCustomizeClick,
  onCardChange,
  className = "",
  autoPlay = false,
  autoPlayInterval = 5000,
  showIndicators = true,
  showNavigation = true,
}: MinimalCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(() => {
    if (initialActiveId) {
      const idx = cards.findIndex((c) => c.id === initialActiveId);
      return idx !== -1 ? idx : 0;
    }
    return 0;
  });

  const [direction, setDirection] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeCard = cards[activeIndex] || cards[0];

  const handleSelectCard = useCallback(
    (index: number, newDirection?: number) => {
      const dir = newDirection !== undefined ? newDirection : index > activeIndex ? 1 : -1;
      setDirection(dir);
      setActiveIndex(index);
      if (cards[index]) {
        onCardChange?.(cards[index]);
      }
    },
    [activeIndex, cards, onCardChange]
  );

  const handlePrev = useCallback(() => {
    const nextIdx = activeIndex === 0 ? cards.length - 1 : activeIndex - 1;
    handleSelectCard(nextIdx, -1);
  }, [activeIndex, cards.length, handleSelectCard]);

  const handleNext = useCallback(() => {
    const nextIdx = activeIndex === cards.length - 1 ? 0 : activeIndex + 1;
    handleSelectCard(nextIdx, 1);
  }, [activeIndex, cards.length, handleSelectCard]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handlePrev, handleNext]);

  // Autoplay if enabled
  useEffect(() => {
    if (!autoPlay || cards.length <= 1) return;
    const timer = setInterval(handleNext, autoPlayInterval);
    return () => clearInterval(timer);
  }, [autoPlay, autoPlayInterval, cards.length, handleNext]);

  // Copy handler
  const handleCopy = (card: CarouselCard, e: React.MouseEvent) => {
    e.stopPropagation();
    const copyValue = card.address || card.value || card.id;
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(copyValue).catch(() => {});
    }
    setCopiedId(card.id);
    toast.success(`Copied ${card.title} (${copyValue})`);
    onCopyClick?.(card);
    setTimeout(() => setCopiedId(null), 2200);
  };

  // Customize handler
  const handleCustomize = (card: CarouselCard, e: React.MouseEvent) => {
    e.stopPropagation();
    onCustomizeClick?.(card);
  };

  if (!cards || cards.length === 0) {
    return null;
  }

  // Animation variants
  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 120 : -120,
      opacity: 0,
      scale: 0.94,
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
      transition: {
        x: { type: "spring" as const, stiffness: 380, damping: 30 },
        opacity: { duration: 0.25 },
        scale: { duration: 0.25 },
      },
    },
    exit: (dir: number) => ({
      x: dir < 0 ? 120 : -120,
      opacity: 0,
      scale: 0.94,
      transition: {
        x: { type: "spring" as const, stiffness: 380, damping: 30 },
        opacity: { duration: 0.2 },
        scale: { duration: 0.2 },
      },
    }),
  };

  const IconComponent = activeCard?.icon;

  return (
    <div
      ref={containerRef}
      className={`relative mx-auto flex w-full max-w-md flex-col items-center select-none font-sans ${className}`}
    >
      {/* CARD CONTAINER */}
      <div className="relative h-[220px] w-full perspective-1000">
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={activeCard.id}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.x > 50) handlePrev();
              else if (info.offset.x < -50) handleNext();
            }}
            onClick={() => setIsExpanded(!isExpanded)}
            className={`group relative flex h-full w-full cursor-pointer flex-col justify-between overflow-hidden rounded-[28px] p-6 text-white shadow-2xl transition-shadow duration-300 hover:shadow-black/25 ${activeCard.color} border border-white/15`}
          >
            {/* Subtle gloss highlights and specular gradient */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/15" />
            <div className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-white/10 blur-2xl" />

            {/* Ambient Background Watermark Icon */}
            {IconComponent && (
              <div className="pointer-events-none absolute -bottom-6 -right-6 text-white/10 transition-transform duration-500 group-hover:scale-110">
                <IconComponent size={140} />
              </div>
            )}

            {/* CARD HEADER */}
            <div className="relative z-10 flex items-center justify-between">
              {/* Badge & Title */}
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md ring-1 ring-white/20 shadow-inner">
                  {IconComponent && <IconComponent size={20} className="text-white" />}
                </div>
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-white">
                    {activeCard.title}
                  </h3>
                  {activeCard.subtitle ? (
                    <p className="text-[11px] text-white/70">{activeCard.subtitle}</p>
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/60">
                      <Sparkles size={10} /> Active Card
                    </span>
                  )}
                </div>
              </div>

              {/* ACTION BUTTONS (Copy & Customize) */}
              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                {/* Copy Button */}
                <button
                  type="button"
                  aria-label="Copy Address"
                  title="Copy"
                  onClick={(e) => handleCopy(activeCard, e)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 backdrop-blur-md text-white ring-1 ring-white/20 transition-all hover:bg-white/30 hover:scale-105 active:scale-95"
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
                  aria-label="Customize"
                  title="Customize"
                  onClick={(e) => handleCustomize(activeCard, e)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 backdrop-blur-md text-white ring-1 ring-white/20 transition-all hover:bg-white/30 hover:scale-105 active:scale-95"
                >
                  <SlidersHorizontal size={16} />
                </button>
              </div>
            </div>

            {/* CARD VALUE & METRICS */}
            <div className="relative z-10 my-auto pt-2">
              <span className="text-[11px] font-medium uppercase tracking-widest text-white/60">
                Balance / Value
              </span>
              <motion.div
                key={activeCard.value}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-0.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-white drop-shadow-sm"
              >
                {activeCard.value}
              </motion.div>
            </div>

            {/* CARD FOOTER */}
            <div className="relative z-10 flex items-center justify-between pt-1 text-xs text-white/80">
              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>
                  {activeCard.address || `ID: ${activeCard.id.toUpperCase()}`}
                </span>
              </div>
              <span className="font-mono text-[11px] text-white/60">
                {String(activeIndex + 1).padStart(2, "0")} / {String(cards.length).padStart(2, "0")}
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* CONTROLS & SWITCHER BAR */}
      <div className="mt-4 flex w-full items-center justify-between gap-3 px-1">
        {/* Navigation Arrows */}
        {showNavigation && (
          <button
            type="button"
            aria-label="Previous card"
            onClick={handlePrev}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200/80 bg-white text-stone-700 shadow-sm transition hover:bg-stone-50 hover:text-stone-900 active:scale-95 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <ChevronLeft size={18} />
          </button>
        )}

        {/* Card Pill Switchers (Interactive Tabs) */}
        {showIndicators && (
          <div className="flex flex-1 items-center justify-center gap-1.5 overflow-x-auto rounded-full border border-stone-200/80 bg-stone-100/90 p-1 backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/90">
            {cards.map((card, idx) => {
              const isActive = idx === activeIndex;
              const CardIcon = card.icon;

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelectCard(idx)}
                  className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "text-stone-900 dark:text-white font-semibold"
                      : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="active-minimal-carousel-pill"
                      className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-stone-800"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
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
        )}

        {showNavigation && (
          <button
            type="button"
            aria-label="Next card"
            onClick={handleNext}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200/80 bg-white text-stone-700 shadow-sm transition hover:bg-stone-50 hover:text-stone-900 active:scale-95 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <ChevronRight size={18} />
          </button>
        )}
      </div>
    </div>
  );
}

export default MinimalCarousel;
