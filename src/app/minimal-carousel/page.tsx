"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Sparkles, 
  Zap, 
  Layers, 
  ArrowLeftRight, 
  Play, 
  Terminal, 
  Flame, 
  Radio, 
  Eye
} from "lucide-react";
import HyperWatermelonCarousel, { HyperCard } from "@/components/watermelon-ui/HyperWatermelonCarousel";
import AnimeTimelineController from "@/components/watermelon-ui/AnimeTimelineController";
import WatermelonWigglingCards from "@/components/watermelon-ui/WatermelonWigglingCards";
import MotionLoaderShowcase from "@/components/motion-dev/MotionLoaderShowcase";
import CinematicPortalLoader from "@/components/motion-dev/CinematicPortalLoader";
import HolographicParticleCanvas from "@/components/ui/HolographicParticleCanvas";
import { Anchor } from "lucide-react";
import { VscSparkleFilled, BsBookmarkStarFill, FaCloud } from "@/components/icons/carousel-icons";
import { toast } from "sonner";

const HYPER_CARDS: HyperCard[] = [
  {
    id: "gxuri",
    title: "Gxuri",
    value: "1.03 ETH",
    color: "bg-gradient-to-br from-[#1c0836] via-[#2d0f55] to-[#0d031c]",
    glowColor: "rgba(173, 70, 255, 0.45)",
    accentBorder: "border-[#AD46FF]/50",
    icon: VscSparkleFilled,
    address: "0x71C...a49B",
    subtitle: "Primary Web3 Cold Vault",
    tier: "BLACK TITANIUM",
    description: "Quantum encrypted hardware vault with real-time balance tracking and Anime.js timeline levitation.",
  },
  {
    id: "savings",
    title: "Savings",
    value: "25.08 ETH",
    color: "bg-gradient-to-br from-[#121118] via-[#1a1824] to-[#0a090e]",
    glowColor: "rgba(5, 255, 161, 0.4)",
    accentBorder: "border-emerald-400/40",
    icon: BsBookmarkStarFill,
    address: "0x39F...882C",
    subtitle: "Multisig Institutional Reserve",
    tier: "DIAMOND RESERVE",
    description: "Time-locked multisignature treasury deployed on Layer 1 Ethereum consensus.",
  },
  {
    id: "yield",
    title: "Yield",
    value: "0.04 ETH",
    color: "bg-gradient-to-br from-[#021f2d] via-[#053b54] to-[#011019]",
    glowColor: "rgba(0, 184, 219, 0.45)",
    accentBorder: "border-cyan-400/50",
    icon: FaCloud,
    address: "0x88A...110D",
    subtitle: "Automated Liquidity Compounder",
    tier: "CYBER PLATINUM",
    description: "Algorithmic yield optimizer with auto-harvesting into synthetic debt pools.",
  },
  {
    id: "spending",
    title: "Spending",
    value: "0 ETH",
    color: "bg-gradient-to-br from-[#07193b] via-[#0c2f6d] to-[#040d21]",
    glowColor: "rgba(43, 127, 255, 0.45)",
    accentBorder: "border-blue-500/50",
    icon: Anchor,
    address: "0x54C...992F",
    subtitle: "Daily Microtransaction Burner",
    tier: "ZERO GAS PASS",
    description: "Zero-knowledge proof rollup wallet designed for instant retail settlement.",
  },
];

export default function MinimalCarouselPage() {
  const [activeTab, setActiveTab] = useState<"hyper" | "animejs" | "loaders" | "wiggling">("hyper");
  const [showPortalLoader, setShowPortalLoader] = useState(false);

  return (
    <div className="relative min-h-screen bg-[#07060a] text-stone-100 py-12 px-4 sm:px-6 font-sans overflow-x-hidden">
      
      {/* INTERACTIVE HOLOGRAPHIC NEON PARTICLE CANVAS */}
      <HolographicParticleCanvas className="opacity-60" />

      {/* AMBIENT RADIAL LIGHTING */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,42,109,0.14),rgba(5,255,161,0.06),transparent_70%)]" />

      <div className="relative z-10 max-w-5xl mx-auto">
        
        {/* TOP STATUS NAVIGATION BAR */}
        <div className="flex items-center justify-between mb-8 border-b border-white/10 pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-stone-400 hover:text-white transition"
          >
            <ArrowLeft size={16} /> [RETURN TO STORE]
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setShowPortalLoader(true);
                toast.info("Initializing Quantum Portal loading sequence...");
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-1 text-xs font-mono font-bold text-rose-300 shadow-[0_0_15px_rgba(255,42,109,0.25)] transition hover:scale-105 active:scale-95"
            >
              <Eye size={13} className="text-rose-400" />
              <span>TEST CINEMATIC LOADER</span>
            </button>

            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-xs font-mono font-bold text-emerald-300">
              <Radio size={12} className="text-emerald-400 animate-pulse" />
              <span>WATERMELON × ANIME.JS</span>
            </span>
          </div>
        </div>

        {/* HERO TITLE HEADER */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-mono text-stone-300 backdrop-blur-xl mb-4 shadow-xl">
            <Flame size={14} className="text-rose-500 animate-pulse" />
            <span>NEO-WATERMELON UI ENGINE // 3D STEREOSCOPIC PARALLAX</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-serif font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-stone-200 to-stone-400 tracking-tight drop-shadow-[0_4px_30px_rgba(255,255,255,0.2)]">
            Holographic Card Matrix
          </h1>
          
          <p className="mt-3 text-xs sm:text-sm text-stone-400 max-w-xl mx-auto leading-relaxed font-mono">
            Elevated with dynamic laser scanlines, metallic EMV 3D chips, cipher matrix valuation, Anime.js timeline levitation, and motion.dev quantum portal transitions.
          </p>

          {/* TAB CONTROLS */}
          <div className="mt-7 flex flex-wrap justify-center rounded-2xl border border-white/10 bg-[#121118]/80 p-1.5 gap-1.5 backdrop-blur-2xl shadow-2xl">
            <button
              onClick={() => setActiveTab("hyper")}
              className={`rounded-xl px-5 py-2.5 text-xs font-mono font-bold transition-all ${
                activeTab === "hyper"
                  ? "bg-gradient-to-r from-rose-500 via-pink-600 to-rose-500 text-white shadow-[0_0_20px_rgba(255,42,109,0.4)] scale-102"
                  : "text-stone-400 hover:text-white"
              }`}
            >
              Holographic Carousel
            </button>
            <button
              onClick={() => setActiveTab("animejs")}
              className={`rounded-xl px-5 py-2.5 text-xs font-mono font-bold transition-all ${
                activeTab === "animejs"
                  ? "bg-amber-400 text-stone-950 shadow-[0_0_20px_rgba(251,191,36,0.4)] font-black scale-102"
                  : "text-stone-400 hover:text-white"
              }`}
            >
              Anime.js Studio
            </button>
            <button
              onClick={() => setActiveTab("loaders")}
              className={`rounded-xl px-5 py-2.5 text-xs font-mono font-bold transition-all ${
                activeTab === "loaders"
                  ? "bg-cyan-400 text-stone-950 shadow-[0_0_20px_rgba(6,182,212,0.4)] font-black scale-102"
                  : "text-stone-400 hover:text-white"
              }`}
            >
              Motion.dev Loaders
            </button>
            <button
              onClick={() => setActiveTab("wiggling")}
              className={`rounded-xl px-5 py-2.5 text-xs font-mono font-bold transition-all ${
                activeTab === "wiggling"
                  ? "bg-emerald-400 text-stone-950 shadow-[0_0_20px_rgba(52,211,153,0.4)] font-black scale-102"
                  : "text-stone-400 hover:text-white"
              }`}
            >
              Wiggling Cards
            </button>
          </div>
        </div>

        {/* MAIN INTERACTIVE STAGE */}
        <div className="relative rounded-[36px] border border-white/15 bg-[#0e0d13]/90 p-6 sm:p-12 shadow-[0_0_80px_rgba(0,0,0,0.8)] backdrop-blur-3xl">
          
          {activeTab === "hyper" && (
            <div>
              <div className="text-center mb-6">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-emerald-400 bg-emerald-400/10 px-3 py-1 rounded-full border border-emerald-400/20">
                  REAL-TIME 3D PERSPECTIVE PARALLAX & LASER SCANNING
                </span>
                <p className="text-xs text-stone-400 mt-2 font-mono">
                  Drag with mouse / touch to tilt on multi-plane depths. Click Copy to trigger neon particle burst.
                </p>
              </div>

              <HyperWatermelonCarousel cards={HYPER_CARDS} />
            </div>
          )}

          {activeTab === "animejs" && (
            <div>
              <AnimeTimelineController />
            </div>
          )}

          {activeTab === "loaders" && (
            <div>
              <MotionLoaderShowcase />
            </div>
          )}

          {activeTab === "wiggling" && (
            <div>
              <WatermelonWigglingCards />
            </div>
          )}
        </div>

        {/* BOTTOM ARCHITECTURAL TELEMETRY */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-stone-500 border-t border-white/10 pt-4">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span>WATERMELON UI SHADERS: ACTIVE</span>
            <span>//</span>
            <span>ANIME.JS V4: SYNCHRONIZED</span>
          </div>
          <div>MOTION.DEV CUBIC-BEZIER [0.87, 0, 0.13, 1]</div>
        </div>

      </div>

      {/* RENDER CINEMATIC PORTAL LOADER WHEN TRIGGERED */}
      {showPortalLoader && (
        <CinematicPortalLoader
          durationMs={2800}
          onComplete={() => setShowPortalLoader(false)}
        />
      )}
    </div>
  );
}
