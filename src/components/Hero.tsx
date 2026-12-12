"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { 
  ChevronDown, 
  ChevronLeft,
  ChevronRight,
  MessageCircle, 
  ShieldCheck, 
  ShoppingBag, 
  Star, 
  Truck, 
  ArrowRight
} from "lucide-react";
import { shouldBypassNextImageOptimizer } from "@/lib/image-url";

export type HeroSlide = {
  id: string;
  imageUrl: string;
  eyebrow: string;
  heading: string;
  accent: string;
  description: string;
};

const fallbackSlide: HeroSlide = {
  id: "welcome",
  imageUrl: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1920&q=75",
  eyebrow: "THE BHATIAS • ATELIER EST. 1998",
  heading: "Beautiful spaces begin with",
  accent: "the right surface.",
  description: "Discover handcrafted Italian tiles, monolithic sanitaryware, concealed thermostatic mixers, and architectural hardware selected for homes with lasting character.",
};

function isVideo(url: string) {
  const value = url?.toLowerCase() || "";
  return value.endsWith(".mp4") || value.endsWith(".webm") || value.includes("video/upload") || value.includes("mixkit");
}

function optimizeCloudinaryHero(url: string) {
  if (url && url.includes("res.cloudinary.com") && url.includes("/image/upload/")) {
    return url.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_1920/");
  }
  return url;
}

export default function Hero({ slides = [] }: { slides?: HeroSlide[] }) {
  const carouselSlides = slides.length > 0 ? slides : [fallbackSlide];
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const safeIndex = activeIndex % carouselSlides.length;
  const active = carouselSlides[safeIndex] || fallbackSlide;
  const hasVideo = Boolean(active.imageUrl && isVideo(active.imageUrl));
  const heroImage = optimizeCloudinaryHero(active.imageUrl || fallbackSlide.imageUrl);

  const heroRef = useRef<HTMLElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (carouselSlides.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % carouselSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [carouselSlides.length, isPaused]);

  // Zero-reflow GPU-accelerated mouse spotlight tracking (Fixes Lighthouse forced-reflow warning)
  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!spotlightRef.current || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Pure GPU composite layer transform: zero layout thrashing
    spotlightRef.current.style.transform = `translate3d(${x - 250}px, ${y - 250}px, 0)`;
  };

  return (
    <section 
      ref={heroRef}
      onPointerMove={handlePointerMove}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative min-h-[580px] w-full overflow-hidden bg-[#0c0a08] font-sans sm:h-[620px] md:h-screen md:min-h-[720px] select-none"
    >
      {/* BACKGROUND IMAGE / VIDEO WITH LUXURY DARK VIGNETTE */}
      <div className="absolute inset-0 z-0">
        {hasVideo ? (
          <video 
            key={active.id || heroImage}
            autoPlay 
            loop 
            muted 
            playsInline 
            preload="metadata" 
            poster={fallbackSlide.imageUrl} 
            className="h-full w-full scale-105 object-cover opacity-100"
          >
            <source src={active.imageUrl} />
          </video>
        ) : (
          <Image 
            key={active.id || heroImage}
            src={heroImage} 
            alt={active.heading || "Hero showcase"} 
            fill 
            priority 
            loading="eager" 
            fetchPriority="high" 
            sizes="100vw" 
            quality={75} 
            unoptimized={shouldBypassNextImageOptimizer(heroImage)}
            className="scale-105 object-cover opacity-100 transition-transform duration-1000 ease-out will-change-transform" 
          />
        )}

        {/* Balanced Light Readability Scrims (Keeps Hero Photo Bright) */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-black/15 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />

        {/* Ambient GPU-Accelerated Gold Spotlight (Zero-Reflow) */}
        <div 
          ref={spotlightRef}
          className="pointer-events-none absolute left-0 top-0 h-[500px] w-[500px] rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.18)_0%,rgba(180,150,99,0.06)_45%,transparent_70%)] blur-2xl transition-transform duration-75 will-change-transform hidden md:block"
        />
      </div>

      {/* LUXURY CONTENT CONTAINER */}
      <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-10 pt-12 sm:justify-center sm:px-8 sm:pb-24 sm:pt-20 md:px-16">
        
        {/* BRAND IDENTITY BADGE */}
        <div className="mb-4 sm:mb-6 flex items-center gap-3">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[#c5a059]/60 shadow-[0_0_20px_rgba(197,160,89,0.3)] bg-black/40 backdrop-blur-md">
            <Image src="/logo.png" alt="The Bhatias Logo" fill sizes="44px" className="object-cover p-0.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-[11px] font-bold uppercase tracking-[0.3em] text-[#e2c792]">
                THE BHATIAS
              </span>
              <span className="rounded-full bg-[#c5a059]/20 px-2 py-0.5 text-[8px] font-bold text-[#e2c792] border border-[#c5a059]/40 tracking-wider">
                HAUTE COUTURE
              </span>
            </div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-stone-400">
              PREMIUM HARDWARE & SANITARYWARE
            </p>
          </div>
        </div>

        {/* MAIN HEADLINE WITH METALLIC GOLD FOIL SHIMMER */}
        <div className="max-w-3xl">
          <h1 className="font-serif text-3xl font-extrabold leading-[1.08] tracking-tight !text-white sm:text-6xl md:text-7xl drop-shadow-lg">
            {active.heading || "Beautiful spaces begin with"}
            <br />
            <span className="bg-gradient-to-r from-[#fef08a] via-[#e2c792] to-[#c5a059] bg-clip-text text-transparent filter drop-shadow-[0_2px_15px_rgba(212,175,55,0.4)]">
              {active.accent || "the right surface."}
            </span>
          </h1>

          <p className="mt-4 max-w-xl text-xs sm:text-sm md:text-base leading-relaxed text-stone-300 font-sans font-normal drop-shadow-sm">
            {active.description || fallbackSlide.description}
          </p>
        </div>

        {/* LUXURY CTA BUTTONS */}
        <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
          
          {/* Primary Button */}
          <Link 
            href="/shop" 
            className="group relative inline-flex items-center gap-2.5 overflow-hidden rounded-2xl bg-gradient-to-r from-[#d4af37] via-[#c5a059] to-[#967b4b] px-6 py-3.5 text-xs sm:text-sm font-bold text-stone-950 shadow-[0_0_30px_rgba(197,160,89,0.35)] transition-all duration-300 hover:scale-105 active:scale-95"
          >
            {/* Shimmer sweep */}
            <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 ease-in-out" />
            <ShoppingBag size={17} className="transition-transform group-hover:rotate-6" />
            <span>Explore Collection</span>
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
          </Link>

          {/* WhatsApp Consultation Button */}
          <a 
            href="https://wa.me/919120435950" 
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 rounded-2xl border border-white/20 bg-stone-900/60 px-6 py-3.5 text-xs sm:text-sm font-semibold text-white shadow-xl backdrop-blur-xl transition-all duration-300 hover:bg-white/10 hover:border-[#c5a059]/60 active:scale-95"
          >
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            <MessageCircle size={17} className="text-[#e2c792]" />
            <span>WhatsApp Consultation</span>
          </a>
        </div>

        {/* TRUST SIGNATURES */}
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-xs text-stone-300 font-sans">
          <div className="flex items-center gap-2">
            <Star size={14} className="fill-[#e2c792] text-[#e2c792]" />
            <span className="font-semibold text-white">Premium Quality Guarantee</span>
          </div>
          <div className="flex items-center gap-2">
            <Truck size={14} className="text-[#e2c792]" />
            <span>All-India Safe Transit</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck size={14} className="text-[#e2c792]" />
            <span>100% Certified Direct</span>
          </div>
        </div>

      </div>

      {/* CAROUSEL CONTROLS WHEN MULTIPLE SLIDES EXIST */}
      {carouselSlides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous hero slide"
            onClick={() => setActiveIndex((prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length)}
            className="absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 p-2.5 text-white backdrop-blur-md transition hover:border-[#c5a059] hover:bg-black/75 sm:flex"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Next hero slide"
            onClick={() => setActiveIndex((prev) => (prev + 1) % carouselSlides.length)}
            className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 p-2.5 text-white backdrop-blur-md transition hover:border-[#c5a059] hover:bg-black/75 sm:flex"
          >
            <ChevronRight size={18} />
          </button>
          <div className="absolute bottom-6 right-6 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 backdrop-blur-md">
            {carouselSlides.map((slide, idx) => (
              <button
                key={slide.id || idx}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === safeIndex ? "w-6 bg-[#e2c792]" : "w-2 bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>
        </>
      )}

      {/* SCROLL EXPLORER INDICATOR */}
      <div className="absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 text-[10px] font-mono uppercase tracking-[0.25em] text-white/50 xl:flex">
        <span>SCROLL TO EXPLORE</span>
        <ChevronDown size={14} className="animate-bounce text-[#c5a059]" />
      </div>
    </section>
  );
}
