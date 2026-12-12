"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, X, Send, Sparkles, RotateCcw, Copy, Check, ArrowRight, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { shouldBypassNextImageOptimizer } from "@/lib/image-url";

type AssistantProduct = {
  id: string;
  name: string;
  price: string;
  category: string;
  image: string;
  stock: number;
};

type AssistantAction = {
  label: string;
  href?: string;
  copyText?: string;
  external?: boolean;
};

type Message = {
  id: string;
  sender: "ai" | "user";
  text: string;
  products?: AssistantProduct[];
  actions?: AssistantAction[];
};

const INITIAL_MESSAGE: Message = {
  id: "msg_welcome",
  sender: "ai",
  text: "Hi! I'm **Bhatia AI**, your store concierge. Ask me anything — search tiles or bathware by budget, estimate tile quantities, check your delivery pincode, get active coupon codes, or track an order!",
};

const DEFAULT_SUGGESTIONS = [
  "Floor tiles under ₹1,500",
  "Calculate tiles for 10x12 ft",
  "Matte vs glossy tiles",
  "Check delivery to 110001",
];

function renderFormattedText(text: string) {
  return text.split("\n").map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return (
      <span key={lineIdx} className={lineIdx > 0 ? "mt-1 block" : "block"}>
        {parts.map((part, partIdx) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return (
              <strong key={partIdx} className="font-bold text-stone-950 dark:text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith("`") && part.endsWith("`")) {
            return (
              <code
                key={partIdx}
                className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-[#745624] dark:bg-stone-700 dark:text-[#e2c792]"
              >
                {part.slice(1, -1)}
              </code>
            );
          }
          if (part.startsWith("*") && part.endsWith("*")) {
            return <em key={partIdx}>{part.slice(1, -1)}</em>;
          }
          return <span key={partIdx}>{part}</span>;
        })}
      </span>
    );
  });
}

export default function AIChatbot() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [hasConsent, setHasConsent] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkConsent = () => {
      const consent = typeof window !== "undefined" ? localStorage.getItem("bhatia_policy_consent") : null;
      setHasConsent(Boolean(consent));
    };
    checkConsent();
    window.addEventListener("bhatia_consent_change", checkConsent);
    return () => window.removeEventListener("bhatia_consent_change", checkConsent);
  }, []);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, isTyping, isOpen]);

  function handleCopy(text: string) {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    toast.success(`Copied ${text}`);
    setTimeout(() => setCopiedText(null), 2000);
  }

  function handleReset() {
    setMessages([INITIAL_MESSAGE]);
    setSuggestions(DEFAULT_SUGGESTIONS);
  }

  async function handleSend(textToSend?: string) {
    const query = (textToSend ?? input).trim();
    if (!query || isTyping) return;

    const userMsg: Message = { id: `usr_${Date.now()}`, sender: "user", text: query };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setIsTyping(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: query,
          history: messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });

      const data = await res.json();
      const aiMsg: Message = {
        id: `ai_${Date.now()}`,
        sender: "ai",
        text:
          typeof data.reply === "string" && data.reply.trim()
            ? data.reply
            : "I'm here to help with tiles, bathware, orders, quotes, or offers! What would you like to check?",
        products: Array.isArray(data.products) ? data.products : undefined,
        actions: Array.isArray(data.actions) ? data.actions : undefined,
      };
      setMessages((prev) => [...prev, aiMsg]);
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai_${Date.now()}`,
          sender: "ai",
          text: "I couldn't reach the store server right now. You can browse our catalog directly or chat on WhatsApp at **+91 91204 35950**.",
          actions: [
            { label: "Open Shop", href: "/shop" },
            { label: "WhatsApp Support", href: "https://wa.me/919120435950", external: true },
          ],
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  }

  if (!hasConsent) return null;

  return (
    <div className="fixed bottom-20 right-4 z-40 font-sans md:bottom-6 md:right-6">
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          aria-label="Open Bhatia AI Assistant"
          className="flex min-h-[48px] min-w-[48px] items-center gap-2.5 rounded-full bg-gradient-to-r from-[#b49663] to-[#8c7143] px-5 py-3 text-xs font-bold text-white shadow-2xl transition hover:scale-105 active:scale-95"
        >
          <div className="relative">
            <Bot size={20} />
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
          </div>
          <span>Bhatia AI Assistant</span>
        </button>
      )}

      {isOpen && (
        <div className="flex h-[min(560px,calc(100dvh-7rem))] w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-800 dark:bg-[#1a1613] md:h-[560px] md:w-[390px] md:rounded-[28px]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-stone-100 bg-[#251f1a] px-4 py-3.5 text-white dark:border-stone-800">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#b49663] text-white shadow">
                <Bot size={20} />
              </div>
              <div>
                <h3 className="flex items-center gap-1.5 font-serif font-bold text-sm text-white">
                  <span>Bhatia AI</span>
                  <Sparkles size={12} className="text-[#e2c792]" />
                </h3>
                <p className="text-[10px] text-stone-300 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Live Catalog &amp; Support Concierge
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white transition"
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant"
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white transition"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div ref={feedRef} className="flex-1 overflow-y-auto p-4 space-y-3 text-xs bg-[#faf8f5] dark:bg-[#14110e]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-3.5 shadow-sm ${
                    m.sender === "user"
                      ? "bg-[#b49663] text-white font-medium"
                      : "bg-white text-stone-800 dark:bg-stone-800 dark:text-stone-200 border border-stone-200/80 dark:border-stone-700"
                  }`}
                >
                  <div className="leading-relaxed">{renderFormattedText(m.text)}</div>

                  {/* Interactive Product Recommendations */}
                  {m.products && m.products.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-stone-100 pt-2.5 dark:border-stone-700">
                      {m.products.map((item) => (
                        <Link
                          key={item.id}
                          href={`/product/${item.id}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl border border-stone-200/80 bg-stone-50 p-2 transition hover:border-[#b49663] hover:bg-amber-50/40 dark:border-stone-700 dark:bg-stone-900 dark:hover:border-[#c5a059]"
                        >
                          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-stone-200 dark:bg-stone-800">
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              sizes="44px"
                              unoptimized={shouldBypassNextImageOptimizer(item.image)}
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[11px] text-stone-900 dark:text-white">
                              {item.name}
                            </p>
                            <p className="text-[10px] text-stone-500 dark:text-stone-400">
                              {item.category} · {item.stock > 0 ? "In stock" : "Made to order"}
                            </p>
                            <p className="font-bold text-[11px] text-[#745624] dark:text-[#e2c792]">
                              ₹{Number(item.price).toLocaleString("en-IN")}
                            </p>
                          </div>
                          <ArrowRight size={13} className="shrink-0 text-stone-400" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Quick Actions */}
                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.actions.map((action, idx) => {
                        if (action.copyText) {
                          const isCopied = copiedText === action.copyText;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleCopy(action.copyText!)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#b49663]/50 bg-[#faf5ec] px-2.5 py-1 text-[10px] font-bold text-[#745624] hover:bg-[#f3e7d0] dark:bg-stone-900 dark:text-[#e2c792]"
                            >
                              {isCopied ? <Check size={11} /> : <Copy size={11} />}
                              <span>{isCopied ? "Copied!" : action.label}</span>
                            </button>
                          );
                        }
                        if (action.href && action.external) {
                          return (
                            <a
                              key={idx}
                              href={action.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-[#b49663] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#967b4b]"
                            >
                              <span>{action.label}</span>
                              <ExternalLink size={10} />
                            </a>
                          );
                        }
                        if (action.href) {
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                router.push(action.href!);
                                setIsOpen(false);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#745624] dark:bg-[#b49663]"
                            >
                              <span>{action.label}</span>
                              <ArrowRight size={10} />
                            </button>
                          );
                        }
                        return null;
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-stone-200/80 bg-white px-3.5 py-2.5 text-[11px] text-stone-500 shadow-sm dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  Searching live catalog &amp; preparing reply...
                </div>
              </div>
            )}
          </div>

          {/* Contextual Suggestion Chips + Input */}
          <div className="border-t border-stone-100 bg-white p-3 dark:border-stone-800 dark:bg-[#1a1613] space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {suggestions.slice(0, 4).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isTyping}
                  onClick={() => void handleSend(chip)}
                  className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[10.5px] font-semibold text-stone-700 hover:border-[#b49663] hover:bg-amber-50 disabled:opacity-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 transition text-left"
                >
                  {chip}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="relative"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything — tiles, price, pincode, orders..."
                className="w-full rounded-full border border-stone-200 bg-stone-50 py-2.5 pl-4 pr-10 text-xs text-stone-900 outline-none focus:border-[#b49663] dark:border-stone-800 dark:bg-stone-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={isTyping || !input.trim()}
                aria-label="Send message"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[#b49663] text-white hover:bg-[#967b4b] disabled:opacity-50 transition"
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
