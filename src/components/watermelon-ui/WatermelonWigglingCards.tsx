"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, ArrowRight, ShieldCheck, Tag, Star, Zap } from "lucide-react";
import { toast } from "sonner";

export interface WiggleItem {
  id: string;
  title: string;
  category: string;
  price: string;
  discount: string;
  color: string;
  textColor: string;
  tag: string;
}

const ITEMS: WiggleItem[] = [
  {
    id: "suite-01",
    title: "Hindware Italian Suite",
    category: "Luxury Sanitaryware",
    price: "₹24,999",
    discount: "35% OFF",
    color: "from-stone-900 via-stone-850 to-stone-950",
    textColor: "text-amber-300",
    tag: "BESTSELLER",
  },
  {
    id: "suite-02",
    title: "Suncore Matt Finish Tiles",
    category: "Vitrified 600x1200",
    price: "₹68/sq.ft",
    discount: "20% OFF",
    color: "from-[#745624] via-[#8c6b30] to-[#594218]",
    textColor: "text-white",
    tag: "POPULAR",
  },
  {
    id: "suite-03",
    title: "Grohe Thermostatic Shower",
    category: "Concealed Mixer Bathware",
    price: "₹18,500",
    discount: "40% OFF",
    color: "from-cyan-950 via-teal-900 to-slate-950",
    textColor: "text-cyan-300",
    tag: "PREMIUM",
  },
];

export default function WatermelonWigglingCards() {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <div className="w-full font-sans">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-500">
            <Zap size={11} /> Watermelon UI Wiggling Cards
          </span>
          <h3 className="mt-1 text-lg font-bold text-stone-900 dark:text-white">
            Exclusive Architectural Deals
          </h3>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {ITEMS.map((item, idx) => {
          const isHovered = hoveredIndex === idx;

          return (
            <motion.div
              key={item.id}
              onHoverStart={() => setHoveredIndex(idx)}
              onHoverEnd={() => setHoveredIndex(null)}
              animate={{
                rotate: isHovered ? [0, -3, 3, -1.5, 0] : 0,
                scale: isHovered ? 1.03 : 1,
                y: isHovered ? -6 : 0,
              }}
              transition={{
                duration: 0.55,
                ease: "easeOut",
              }}
              onClick={() => toast.success(`Selected deal: ${item.title}`)}
              className={`group relative cursor-pointer overflow-hidden rounded-[26px] bg-gradient-to-br ${item.color} p-5 text-white shadow-xl border border-white/10`}
            >
              {/* Gloss highlight */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/15 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

              <div className="relative z-10 flex items-center justify-between">
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-mono font-bold tracking-wider text-white backdrop-blur-md">
                  {item.tag}
                </span>
                <span className={`text-xs font-bold ${item.textColor}`}>
                  {item.discount}
                </span>
              </div>

              <div className="relative z-10 mt-6">
                <p className="text-[11px] text-white/60">{item.category}</p>
                <h4 className="mt-1 font-serif text-base font-bold text-white group-hover:text-amber-200 transition-colors">
                  {item.title}
                </h4>
              </div>

              <div className="relative z-10 mt-6 flex items-center justify-between pt-3 border-t border-white/10">
                <span className="text-lg font-extrabold text-white">{item.price}</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition-transform group-hover:scale-110 group-hover:bg-white group-hover:text-stone-900">
                  <ArrowRight size={14} />
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
