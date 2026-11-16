import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { findRestaurants } from "../../api/restaurants";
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
    badge: "Bixro Burger",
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

const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

function findPromoRestaurant(name: string) {
  return findRestaurants({ q: name }).then(({ data }) =>
    data.find((restaurant) => normalizeName(restaurant.name) === normalizeName(name))
  );
}

function PromoImage({ card, logo }: { card: PromoCard; logo?: string }) {
  const [failedLogo, setFailedLogo] = useState<string>();
  const showLogo = Boolean(logo && logo !== failedLogo);

  return (
    <img
      src={showLogo ? logo : card.image}
      alt=""
      draggable={false}
      onError={showLogo ? () => setFailedLogo(logo) : undefined}
      className={cn(
        "pointer-events-none absolute select-none object-contain drop-shadow-2xl",
        showLogo
          ? "right-[4%] top-1/2 aspect-square w-[32%] -translate-y-1/2 rounded-full bg-white p-1"
          : "-right-[12%] bottom-0 h-full w-[65%]"
      )}
    />
  );
}

export function NotificationCard({
  cards = DEFAULT_CARDS,
  autoPlayMs = 4500,
  className,
}: NotificationCardProps) {
  const navigate = useNavigate();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [openingCardId, setOpeningCardId] = useState<string | null>(null);
  const isOpening = useRef(false);
  const isPaused = useRef(false);
  const isPointerDown = useRef(false);
  const [restaurants, setRestaurants] = useState<Map<string, { _id: string; logo?: string }>>(() => new Map());

  useEffect(() => {
    let active = true;
    const names = new Set(cards.map((card) => card.badge?.trim()).filter(Boolean));
    for (const name of names) {
      if (!name) continue;
      void findPromoRestaurant(name).then((restaurant) => {
        if (active && restaurant) {
          setRestaurants((previous) => new Map(previous).set(normalizeName(name), restaurant));
        }
      }).catch(() => {
        // Keep the promo image. Opening the card will retry the lookup.
      });
    }
    return () => { active = false; };
  }, [cards]);

  const openRestaurant = async (card: PromoCard) => {
    const name = card.badge?.trim();
    if (!name || isOpening.current) return;

    isOpening.current = true;
    setOpeningCardId(card.id);
    try {
      const restaurant = restaurants.get(normalizeName(name)) ?? await findPromoRestaurant(name);
      if (!restaurant) {
        toast.error(`Could not find ${name}. Please try searching for the restaurant.`);
        return;
      }
      navigate(`/restaurants/${restaurant._id}`);
    } catch {
      toast.error("Unable to open the restaurant. Please try again.");
    } finally {
      isOpening.current = false;
      setOpeningCardId(null);
    }
  };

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
      if (isPaused.current || isPointerDown.current || isOpening.current || trackRef.current?.contains(document.activeElement)) return;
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
            {card.badge?.trim() && (
              <button
                type="button"
                aria-label={`View ${card.badge} restaurant`}
                aria-busy={openingCardId === card.id}
                disabled={openingCardId !== null}
                onClick={() => void openRestaurant(card)}
                className="absolute inset-0 z-20 rounded-[20px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white disabled:cursor-wait"
              />
            )}
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full border-[32px] border-white/5" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 right-0 h-32 w-52 rounded-full bg-amber-300/20 blur-2xl" />
            <PromoImage card={card} logo={restaurants.get(normalizeName(card.badge ?? ""))?.logo} />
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
