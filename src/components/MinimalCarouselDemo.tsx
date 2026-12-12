"use client";

import React, { useState } from "react";
import { MinimalCarousel, type CarouselCard } from "./original";
import { Anchor, Check, Sparkles, SlidersHorizontal, ArrowRight, ShieldCheck } from "lucide-react";
import { VscSparkleFilled, BsBookmarkStarFill, FaCloud } from "./icons/carousel-icons";
import { toast } from "sonner";

const CARDS: CarouselCard[] = [
  {
    id: "gxuri",
    title: "Gxuri",
    value: "1.03 ETH",
    color: "bg-[#AD46FF]",
    icon: VscSparkleFilled,
    address: "0x71C...a49B",
    subtitle: "Primary Web3 Wallet",
  },
  {
    id: "savings",
    title: "Savings",
    value: "25.08 ETH",
    color: "bg-[#171717]",
    icon: BsBookmarkStarFill,
    address: "0x39F...882C",
    subtitle: "Cold Vault & Long Term",
  },
  {
    id: "yield",
    title: "Yield",
    value: "0.04 ETH",
    color: "bg-[#00B8DB]",
    icon: FaCloud,
    address: "0x88A...110D",
    subtitle: "Staking & Liquidity",
  },
  {
    id: "spending",
    title: "Spending",
    value: "0 ETH",
    color: "bg-[#2B7FFF]",
    icon: Anchor,
    address: "0x54C...992F",
    subtitle: "Daily Microtransactions",
  },
];

export default function MinimalCarouselDemo() {
  const [selectedCard, setSelectedCard] = useState<CarouselCard | null>(null);

  const handleCopy = (card: CarouselCard) => {
    console.log("Copied address for:", card.title);
    toast.success(`Copied address for ${card.title}: ${card.address || card.value}`);
  };

  const handleCustomize = (card: CarouselCard) => {
    console.log("Customizing:", card.title);
    setSelectedCard(card);
    toast.info(`Opened customization panel for ${card.title}`);
  };

  return (
    <div className="w-full max-w-lg mx-auto py-6">
      <MinimalCarousel 
        cards={CARDS} 
        onCopyClick={handleCopy}
        onCustomizeClick={handleCustomize}
      />

      {/* Optional Customize Modal / Feedback */}
      {selectedCard && (
        <div className="mt-6 rounded-2xl border border-stone-200/80 bg-white/95 p-5 shadow-lg backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/95">
          <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={16} className="text-stone-600 dark:text-stone-300" />
              <span className="font-semibold text-sm text-stone-900 dark:text-white">
                Customize {selectedCard.title}
              </span>
            </div>
            <button
              onClick={() => setSelectedCard(null)}
              className="text-xs text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
            >
              Close
            </button>
          </div>
          <p className="mt-3 text-xs text-stone-600 dark:text-stone-400">
            Configure spending limits, re-order assets, or change card tint for{" "}
            <span className="font-semibold text-stone-800 dark:text-stone-200">{selectedCard.title}</span>.
          </p>
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => {
                toast.success(`Settings saved for ${selectedCard.title}!`);
                setSelectedCard(null);
              }}
              className="flex-1 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
            >
              Save Changes
            </button>
            <button
              onClick={() => setSelectedCard(null)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
