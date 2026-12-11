"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export interface RailGarment {
  id: string;
  name: string;
  kind?: string;
  color?: string;
  tag: string;
  description: string;
  details: string[];
  image: string;
  backImage?: string;
  sideImage?: string;
}

export interface ClothingRailHeroProps {
  items: RailGarment[];
  hanger?: "none" | "wire" | "wood";
  eyebrow?: string;
  heading?: string;
  caption?: string;
  autoplay?: boolean;
  action?: ReactNode;
  onSelectItem?: (item: RailGarment) => void;
}

export default function ClothingRailHero({
  items,
  eyebrow = "New season · Pieces on the rail",
  heading = "Browse the collection on the rail.",
  caption = "Brush along the rail, slide a piece, or lift to inspect.",
  autoplay = true,
  action,
  onSelectItem,
}: ClothingRailHeroProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [angle, setAngle] = useState<"front" | "back" | "side">("front");
  const pausedRef = useRef(false);

  useEffect(() => {
    if (!autoplay || items.length <= 1) return;
    const mq = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    if (mq?.matches) return;
    const timer = window.setInterval(() => {
      if (!pausedRef.current) {
        setActiveIndex((prev) => (prev + 1) % items.length);
        setAngle("front");
      }
    }, 3800);
    return () => window.clearInterval(timer);
  }, [autoplay, items.length]);

  const active = items[activeIndex] || items[0];
  if (!active) return null;

  const displayImage =
    angle === "back" && active.backImage
      ? active.backImage
      : angle === "side" && active.sideImage
        ? active.sideImage
        : active.image;

  return (
    <section
      className="mx-auto w-full max-w-6xl px-4 py-12"
      onMouseEnter={() => { pausedRef.current = true; }}
      onMouseLeave={() => { pausedRef.current = false; }}
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">{heading}</h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">{caption}</p>
        </div>
        {action}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-center">
        <div className="relative rounded-2xl border border-border bg-card/60 p-6">
          <div className="mb-4 h-1.5 w-full rounded-full bg-gradient-to-r from-neutral-400 via-neutral-200 to-neutral-400" />
          <div className="flex items-end justify-between gap-2 overflow-x-auto pb-2 pt-3">
            {items.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => { setActiveIndex(idx); setAngle("front"); }}
                  onFocus={() => { setActiveIndex(idx); setAngle("front"); }}
                  onClick={() => {
                    setActiveIndex(idx);
                    onSelectItem?.(item);
                  }}
                  aria-pressed={isActive}
                  className={`group relative flex min-w-[68px] flex-1 flex-col items-center transition-transform duration-300 ${
                    isActive ? "-translate-y-3 scale-105" : "opacity-80 hover:-translate-y-1 hover:opacity-100"
                  }`}
                >
                  <span className="mb-1.5 h-3 w-0.5 rounded-full bg-neutral-400" />
                  <div className="aspect-[3/4] w-full overflow-hidden rounded-xl border border-border bg-muted shadow-sm">
                    <img src={item.image} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
                  </div>
                  <span
                    className="mt-2 h-2.5 w-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: item.color || "#C5A46D" }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-start gap-5">
            <div className="aspect-[3/4] w-32 shrink-0 overflow-hidden rounded-xl bg-muted">
              <img src={displayImage} alt={active.name} className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {active.kind || "item"}
                </span>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold">{active.tag}</span>
              </div>
              <h3 className="mt-1.5 text-lg font-semibold">{active.name}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{active.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {active.details.map((d) => (
                  <span key={d} className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">{d}</span>
                ))}
              </div>
              {(active.backImage || active.sideImage) && (
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => setAngle("front")} className="text-xs underline">Front</button>
                  {active.backImage && (
                    <button type="button" onClick={() => setAngle("back")} className="text-xs underline">Back</button>
                  )}
                  {active.sideImage && (
                    <button type="button" onClick={() => setAngle("side")} className="text-xs underline">Side</button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
