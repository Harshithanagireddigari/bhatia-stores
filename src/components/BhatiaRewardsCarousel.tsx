"use client";

import React, { useState } from "react";
import { MinimalCarousel, type CarouselCard } from "./ui/minimal-carousel";
import { Wallet, Coins, Gift, Sparkles, Tag, ShieldCheck, CreditCard } from "lucide-react";
import { toast } from "sonner";

const STORE_CARDS: CarouselCard[] = [
  {
    id: "store-credit",
    title: "Store Credit",
    value: "₹8,450.00",
    color: "bg-gradient-to-br from-[#745624] via-[#8c6b30] to-[#594218]",
    icon: Wallet,
    address: "WALLET #BH-8921",
    subtitle: "Instant Checkout Balance",
  },
  {
    id: "bhatia-coins",
    title: "Bhatia Coins",
    value: "3,250 Pts",
    color: "bg-gradient-to-br from-[#1a1a1a] via-[#2d251d] to-[#121212]",
    icon: Coins,
    address: "LOYALTY TIER: PLATINUM",
    subtitle: "Redeemable 1 Pt = ₹1",
  },
  {
    id: "festive-pass",
    title: "Festive Pass",
    value: "20% OFF",
    color: "bg-gradient-to-br from-[#c2410c] via-[#ea580c] to-[#9a3412]",
    icon: Tag,
    address: "CODE: DIWALI20",
    subtitle: "Max Discount ₹3,000",
  },
  {
    id: "gift-card",
    title: "Gift Card",
    value: "₹5,000.00",
    color: "bg-gradient-to-br from-[#0284c7] via-[#0369a1] to-[#075985]",
    icon: Gift,
    address: "GC-BHATIA-9904",
    subtitle: "Valid on All Sanitaryware",
  },
];

export default function BhatiaRewardsCarousel({ className = "" }: { className?: string }) {
  const [selectedCard, setSelectedCard] = useState<CarouselCard | null>(null);

  const handleCopy = (card: CarouselCard) => {
    const code = card.address?.replace("CODE: ", "") || card.value;
    navigator.clipboard?.writeText(code);
    toast.success(`Copied ${card.title} voucher (${code})!`);
  };

  const handleCustomize = (card: CarouselCard) => {
    setSelectedCard(card);
    toast.info(`Managing ${card.title} settings`);
  };

  return (
    <div className={`w-full ${className}`}>
      <div className="mb-4 text-center sm:text-left">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#745624]/30 bg-[#f7f3ec] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#745624] dark:border-[#d4af37]/30 dark:bg-stone-800 dark:text-[#d4af37]">
          <Sparkles size={12} /> Bhatia Wallet & Privilege Pass
        </span>
        <h3 className="mt-1 font-serif text-xl font-bold text-stone-900 dark:text-white">
          Your Rewards & Balances
        </h3>
        <p className="text-xs text-stone-600 dark:text-stone-400">
          Swipe through your active store credits, reward coins, and exclusive promo vouchers.
        </p>
      </div>

      <MinimalCarousel
        cards={STORE_CARDS}
        onCopyClick={handleCopy}
        onCustomizeClick={handleCustomize}
        autoPlay={false}
      />
    </div>
  );
}
