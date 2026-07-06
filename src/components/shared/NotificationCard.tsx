import { useEffect, useRef, useState, useCallback } from "react";
import { cn } from "../../lib/utils";

export type PromoCard = {
  id: string;
  badge?: string;
  title: string;
  subtitle?: string;
  image: string;
};

type NotificationCardProps = {
  cards: PromoCard[];
  autoPlayMs?: number;
  className?: string;
};

const DEFAULT_CARDS: PromoCard[] = [
  {
    id: "1",
    badge: "Exclusive",
    title: "Free delivery on all nearby favorites",
    subtitle: "Order authentic meals from kitchens around Addis Ababa.",
    image:
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=1200&auto=format&fit=crop",
  },
  {
    id: "2",
    badge: "New",
    title: "20% off your first three orders",
    subtitle: "Discover hidden gems near you and save on every bite.",
    image:
      "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?q=80&w=1200&auto=format&fit=crop",
  },
  {
    id: "3",
    badge: "Limited time",
    title: "Weekend feast, on us",
    subtitle: "Free dessert with every order above ETB 500.",
    image:
      "https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?q=80&w=1200&auto=format&fit=crop",
  },
];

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
    track.scrollTo({ left: child.offsetLeft, behavior: "smooth" });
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
    if (cards.length <= 1) return;
    const interval = setInterval(() => {
      if (isPaused.current || isPointerDown.current) return;
      const next = (activeIndex + 1) % cards.length;
      scrollToIndex(next);
    }, autoPlayMs);
    return () => clearInterval(interval);
  }, [activeIndex, autoPlayMs, cards.length, scrollToIndex]);

  return (
    <div className={cn("w-full", className)}>
      <div
        ref={trackRef}
        onPointerDown={() => (isPointerDown.current = true)}
        onPointerUp={() => (isPointerDown.current = false)}
        onPointerLeave={() => (isPointerDown.current = false)}
        onMouseEnter={() => (isPaused.current = true)}
        onMouseLeave={() => (isPaused.current = false)}
        className={cn(
          "flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory",
          "px-4 -mx-4 pb-1",
          "[&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        )}
      >
        {cards.map((card) => (
          <div
            key={card.id}
            className={cn(
              "relative shrink-0 snap-center",
              "w-[88%] sm:w-[420px] aspect-[16/10] sm:aspect-[16/9]",
              "rounded-[24px] overflow-hidden shadow-ambient"
            )}
          >
            {/* Background image */}
            <img
              src={card.image}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover select-none"
            />

            {/* Gradient scrim for legible text */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#3c2415]/95 via-[#3c2415]/70 to-[#3c2415]/30" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />

            {/* Content */}
            <div className="relative z-10 flex h-full flex-col justify-between p-5">
              {card.badge && (
                <span className="inline-flex w-fit items-center rounded-full bg-amber-200/95 px-3 py-1 text-xs font-semibold tracking-wide text-[#3c2415]">
                  {card.badge}
                </span>
              )}

              <div className="space-y-1.5">
                <h3 className="text-xl sm:text-2xl font-bold leading-snug text-white">
                  {card.title}
                </h3>
                {card.subtitle && (
                  <p className="text-sm text-white/80 leading-snug line-clamp-2">
                    {card.subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Dots */}
      {cards.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {cards.map((card, i) => (
            <button
              key={card.id}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              onClick={() => scrollToIndex(i)}
              className={cn(
                "h-1.5 rounded-full transition-all duration-300",
                i === activeIndex ? "w-5 bg-[#3c2415]" : "w-1.5 bg-[#3c2415]/30"
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}