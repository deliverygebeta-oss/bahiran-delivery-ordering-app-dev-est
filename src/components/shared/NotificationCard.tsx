import { useEffect, useRef, useState, useCallback } from "react";
import { cn } from "../../lib/utils";

export type PromoCard = {
  id: string;
  badge?: string;
  title: string;
  subtitle?: string;
  image: string;
  discount?: string;
  theme?: "ocean" | "fire" | "espresso";
};

type NotificationCardProps = {
  cards?: PromoCard[];
  autoPlayMs?: number;
  className?: string;
};

const DEFAULT_CARDS: PromoCard[] = [
  {
    id: "fish-combo",
    badge: "Fish House",
    title: "Fish Combo",
    subtitle: "A fresh catch. An even fresher deal.",
    discount: "20%",
    theme: "ocean",
    image: "/images/Seafood.webp",
  },
  {
    id: "special-burger",
    badge: "Biytwo Burger",
    title: "Special Burger",
    subtitle: "Big flavor. Bigger savings.",
    discount: "20%",
    theme: "fire",
    image: "/images/burgers.webp",
  },
  {
    id: "classic-burger",
    badge: "Bless Addis",
    title: "Classic Single Burger",
    subtitle: "Your favorite classic, for less.",
    discount: "50%",
    theme: "espresso",
    image: "/images/burgers.webp",
  },
];

const PROMO_THEMES = {
  ocean: "from-[#064677] via-[#056aa5] to-[#0c9cce]",
  fire: "from-[#390707] via-[#7c1110] to-[#c73617]",
  espresso: "from-[#231c17] via-[#3a2515] to-[#725025]",
};

export function NotificationCard({
  cards = DEFAULT_CARDS,
  autoPlayMs = 4500,
  className,
}: NotificationCardProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isPaused = useRef(false);
  const isPointerDown = useRef(false);

  const scrollToIndex = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const child = track.children[index] as HTMLElement | undefined;
    if (!child) return;
    track.scrollTo({ left: child.offsetLeft - track.offsetLeft, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  // Sync activeIndex with manual scroll (drag, swipe, wheel)
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let frame: number;
    const handleScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const children = Array.from(track.children) as HTMLElement[];
        const center = track.scrollLeft + track.clientWidth / 2;
        let closest = 0;
        let closestDist = Infinity;
        children.forEach((child, i) => {
          const childCenter = child.offsetLeft + child.clientWidth / 2;
          const dist = Math.abs(childCenter - center);
          if (dist < closestDist) {
            closestDist = dist;
            closest = i;
          }
        });
        setActiveIndex(closest);
      });
    };

    track.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", handleScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Autoplay
  useEffect(() => {
    if (cards.length <= 1 || autoPlayMs <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = setInterval(() => {
      if (isPaused.current || isPointerDown.current) return;
      const next = (activeIndex + 1) % cards.length;
      scrollToIndex(next);
    }, autoPlayMs);
    return () => clearInterval(interval);
  }, [activeIndex, autoPlayMs, cards.length, scrollToIndex]);

  return (
    <div className={cn("w-full", className)} role="region" aria-label="Discount promotions" aria-roledescription="carousel">
      <div
        ref={trackRef}
        onPointerDown={() => (isPointerDown.current = true)}
        onPointerCancel={() => (isPointerDown.current = false)}
        onPointerUp={() => (isPointerDown.current = false)}
        onPointerLeave={() => (isPointerDown.current = false)}
        onMouseEnter={() => (isPaused.current = true)}
        onMouseLeave={() => (isPaused.current = false)}
        className={cn(
          "relative flex gap-3 overflow-x-auto scroll-smooth motion-reduce:scroll-auto snap-x snap-mandatory",
          "pb-1",
          "[&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        )}
      >
        {cards.map((card, index) => (
          <article
            key={card.id}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${cards.length}`}
            className={cn(
              "relative isolate min-h-[184px] w-[94%] shrink-0 snap-start overflow-hidden rounded-[20px] bg-gradient-to-r shadow-ambient sm:w-[420px]",
              PROMO_THEMES[card.theme ?? "espresso"]
            )}
          >
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full border-[32px] border-white/5" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 right-0 h-32 w-52 rounded-full bg-amber-300/20 blur-2xl" />
            <img
              src={card.image}
              alt=""
              draggable={false}
              className="pointer-events-none absolute -right-[12%] bottom-0 h-full w-[65%] select-none object-contain drop-shadow-2xl"
            />
            <div className="relative z-10 flex min-h-[184px] w-[65%] flex-col items-start justify-center py-5 pl-5 pr-2 sm:py-6 sm:pl-6">
              {card.badge && (
                <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/90 sm:text-xs">
                  {card.badge}
                </p>
              )}
              <h3 className="font-display font-extrabold text-[#ffdf91]">
                {card.discount ? (
                  <>
                    <span className="block text-[clamp(2.75rem,12vw,3.75rem)] leading-[0.95] tracking-[-0.06em]">{card.discount}</span>
                    <span className="mt-1 block text-lg uppercase leading-none tracking-[0.08em] sm:text-xl">Discount</span>
                    <span className="mt-2 block text-sm font-bold leading-tight tracking-normal text-white sm:text-base">on {card.title}</span>
                  </>
                ) : (
                  <span className="text-xl leading-tight text-white">{card.title}</span>
                )}
              </h3>
              {card.subtitle && (
                <p className="mt-3 max-w-[170px] text-[10px] font-medium leading-relaxed text-white/80 sm:text-xs">
                  {card.subtitle}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Dots */}
      {cards.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {cards.map((card, i) => (
            <button
              key={card.id}
              type="button"
              aria-label={`Go to promotion ${i + 1}`}
              aria-current={i === activeIndex ? "true" : undefined}
              onClick={() => scrollToIndex(i)}
              className="flex h-7 min-w-7 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-coffee"
            >
              <span className={cn("h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none", i === activeIndex ? "w-5 bg-[#3c2415]" : "w-1.5 bg-[#3c2415]/30")} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}