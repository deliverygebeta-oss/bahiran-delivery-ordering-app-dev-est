import { ArrowLeft, ArrowUp, Clock, Flame, MapPin, Minus, Plus, Search, Star } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "../components/shared/EmptyState";
import { ErrorState } from "../components/shared/ErrorState";
import { CompactMenuItemSkeleton, MenuItemCard, MenuItemCardSkeleton, RestaurantDetailSkeleton } from "../components/shared/MenuItemCard";
import { getRestaurant, getRestaurantMenu } from "../api/restaurants";
import { useRestaurants } from "../hooks/useRestaurants";
import { apiMessage, cn, money, restaurantLocationFrom } from "../lib/utils";
import { getFoodItemFallbackImage } from "../lib/fallbackImages";
import { useCartStore } from "../stores/cartStore";
import { useLocationStore } from "../stores/locationStore";
import { useFeeStore } from "../stores/feeStore";
import { getDeliveryDistance } from "../api/config";
import type { MenuItem, Restaurant, RestaurantMenuItem } from "../types";
import { toast } from "sonner";


export function FoodListPage() {
  const { id } = useParams();

  if (!id) {
    return <FoodsMenuFeed />;
  }

  return <RestaurantMenuRoute id={id} />;
}

function RestaurantMenuRoute({ id }: { id: string }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [menuItems, setMenuItems] = useState<RestaurantMenuItem[]>([]);
  const [detailRestaurant, setDetailRestaurant] = useState<Restaurant | null>(null);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);
  const { restaurants, isLoading, error, refetch } = useRestaurants({ includeAll: true });
  const location = useLocationStore((state) => state.location);
  const setDeliveryDistance = useFeeStore((state) => state.setDeliveryDistance);
  const resetDeliveryData = useFeeStore((state) => state.resetDeliveryData);

  const restaurant = restaurants.find((entry) => entry._id === id);
  const displayRestaurant = restaurant ?? detailRestaurant ?? (menuItems[0] ? restaurantFromMenuItem(menuItems[0]) : undefined);
  const allMenu = menuItems.length ? menuItems : restaurant?.menu ?? [];
  const menu = useMemo(() => allMenu.filter((item) => item.name.toLowerCase().includes(search.toLowerCase())), [allMenu, search]);
  const categories = useMemo(() => Array.from(new Set(allMenu.map((item) => item.category))).filter(Boolean), [allMenu]);
  const visibleItems = category ? menu.filter((item) => item.category === category) : menu;
  useEffect(() => {
    let cancelled = false;

    async function fetchRestaurantMenu() {
      setMenuLoading(true);
      setMenuError(null);

      try {
        const [restaurantResponse, menuResponse] = await Promise.allSettled([
          getRestaurant(id),
          getRestaurantMenu({ restaurantId: id, limit: 100 })
        ]);
        if (!cancelled) {
          if (restaurantResponse.status === "fulfilled") {
            setDetailRestaurant(restaurantResponse.value);
          }
          if (menuResponse.status === "fulfilled") {
            setMenuItems(menuResponse.value.menu);
          } else {
            throw menuResponse.reason;
          }
        }
      } catch (requestError) {
        if (!cancelled) {
          setMenuError(apiMessage(requestError));
        }
      } finally {
        if (!cancelled) {
          setMenuLoading(false);
        }
      }
    }

    void fetchRestaurantMenu();

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!displayRestaurant || !location) {
      resetDeliveryData();
      return;
    }

    const restaurantLocation = restaurantLocationFrom(displayRestaurant);
    if (!restaurantLocation) {
      resetDeliveryData();
      return;
    }

    let active = true;
    void (async () => {
      try {
        const response = await getDeliveryDistance(
          location.userLat,
          location.userLng,
          restaurantLocation.userLat,
          restaurantLocation.userLng
        );
        if (!active) {
          return;
        }
        setDeliveryDistance(response.data.distanceKm);
      } catch {
        if (active) {
          resetDeliveryData();
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [displayRestaurant, location, resetDeliveryData, setDeliveryDistance]);

  if (isLoading || menuLoading) {
    return <RestaurantDetailSkeleton />;
  }

  if (error || menuError) {
    return <ErrorState message={error || menuError || "Failed to load restaurant menu."} onRetry={error ? refetch : () => window.location.reload()} />;
  }

  if (!displayRestaurant) {
    return <EmptyState title="Restaurant unavailable" message="We could not find this restaurant in the current API response." />;
  }

  if (id) {
    return (
      <RestaurantDetailView
        restaurant={displayRestaurant}
        search={search}
        setSearch={setSearch}
        category={category}
        setCategory={setCategory}
        categories={categories}
        visibleItems={visibleItems}
      />
    );
  }

  return null;
}

function FoodsMenuFeed() {
  const [category, setCategory] = useState("Breakfast");
  const [items, setItems] = useState<RestaurantMenuItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef(false);
  const limit = 20;
  const categories = ["Breakfast", "Lunch", "Dinner", "Chicken", "Burger", "Pizza"];

  async function fetchItems(nextPage: number, reset = false) {
    if (loadingRef.current) {
      return;
    }

    loadingRef.current = true;
    setError(null);
    if (reset) {
      setIsLoading(true);
    } else {
      setIsFetchingMore(true);
    }

    try {
      const response = await getRestaurantMenu({
        category,
        page: nextPage,
        limit
      });
      const incoming = response.menu;
      setItems((current) => (reset ? incoming : mergeUniqueMenuItems(current, incoming)));
      setPage(nextPage);
      setHasMore(incoming.length >= limit || response.hasMore === true);
    } catch (requestError) {
      setError(apiMessage(requestError));
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
      setIsFetchingMore(false);
    }
  }

  useEffect(() => {
    setItems([]);
    setPage(1);
    setHasMore(true);
    void fetchItems(1, true);
  }, [category]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoading && !isFetchingMore) {
          void fetchItems(page + 1);
        }
      },
      { rootMargin: "240px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, isFetchingMore, isLoading, page]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-coffee-dark">Foods</h1>
        <p className="mt-1 font-body text-sm text-muted">Browse dishes from nearby restaurants.</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {categories.map((entry) => (
          <button key={entry} className={`h-10 shrink-0 rounded-full px-4 font-body text-sm font-semibold ${category === entry ? "bg-coffee text-[#ffca98]" : "bg-white text-coffee"}`} onClick={() => setCategory(entry)}>
            {entry}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-4 grid grid-cols-2 gap-4 sm:grid sm:grid-cols-2">
          {Array.from({ length: 5 }, (_, index) => <MenuItemCardSkeleton key={index} />)}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void fetchItems(1, true)} />
      ) : items.length ? (
        <div className="space-y-4 grid grid-cols-2 gap-4 sm:grid sm:grid-cols-2">
          {items.map((item) => (
            <MenuItemCard key={item._id} item={item} restaurant={restaurantFromMenuItem(item)} />
          ))}
          <div ref={sentinelRef} />
         <span className="space-y-4 grid grid-cols-2 gap-4 sm:grid sm:grid-cols-2"></span> {isFetchingMore ? <MenuItemCardSkeleton /> : null}
        </div>
      ) : (
        <EmptyState title="No dishes available" message="Try another category or check again later." />
      )}
      <ScrollToTopButton />
    </div>
  );
}

function mergeUniqueMenuItems(current: RestaurantMenuItem[], incoming: RestaurantMenuItem[]) {
  const seen = new Set<string>();
  const merged: RestaurantMenuItem[] = [];

  for (const item of [...current, ...incoming]) {
    const key = `${item.restaurantId}:${item._id}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    merged.push(item);
  }

  return merged;
}

function restaurantFromMenuItem(item: RestaurantMenuItem): Restaurant {
  return {
    _id: item.restaurantId,
    name: item.restaurantName,
    logo: item.restaurantLogo,
    cuisine: [],
    isOpen: item.restaurantOpen !== false,
    acceptingOrders: item.restaurantOpen !== false,
    acceptsDelivery: item.acceptsDelivery,
    acceptsDineIn: item.acceptsDineIn,
    acceptsTakeaway: item.acceptsTakeaway,
    serviceOptions: {
      delivery: item.acceptsDelivery,
      dineIn: item.acceptsDineIn,
      takeaway: item.acceptsTakeaway
    },
    location: item.restaurantLocation,
    lat: item.restaurantLat,
    lng: item.restaurantLng,
    latitude: item.restaurantLatitude,
    longitude: item.restaurantLongitude,
    packagingFee: item.packagingFee
  };
}

function RestaurantDetailView({
  restaurant,
  search,
  setSearch,
  category,
  setCategory,
  categories,
  visibleItems
}: {
  restaurant: Restaurant;
  search: string;
  setSearch: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  categories: string[];
  visibleItems: MenuItem[];
}) {
  const cover = restaurant.coverImage || restaurant.logo;

  const cardWrapperRef = useRef<HTMLDivElement>(null);
  const [isSticky, setIsSticky] = useState(false);
  const [cardHeight, setCardHeight] = useState(0);

  useEffect(() => {
    const el = cardWrapperRef.current;
    if (!el) return;

    setCardHeight(el.offsetHeight);

    const triggerPoint = el.getBoundingClientRect().top + window.scrollY - 100;

    const onScroll = () => {
      setIsSticky(window.scrollY >= triggerPoint);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-dvh bg-white">
      <section className="relative">
        <div className="relative h-[310px] overflow-hidden rounded-b-[28px] bg-cream-3">
          {cover ? (
            <img src={cover} alt={`${restaurant.name} cover`} className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center bg-coffee text-center font-display text-3xl font-bold text-white">{restaurant.name}</div>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/5 to-black/15" />
          <Link to="/" className="absolute left-5 top-[calc(var(--app-safe-top)+1.75rem)] grid h-9 w-9 place-items-center rounded-full bg-white text-coffee shadow-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" aria-label="Back home">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </div>

        {isSticky && (
          <div style={{ height: cardHeight }} className="-mt-16 scale-90 transform-smooth" />
        )}

        <div
          ref={cardWrapperRef}
          className={cn(
            "px-4 transition-[top] duration-500",
            isSticky
              ? "fixed top-[calc(var(--app-safe-top)+10px)] left-0 right-0 z-30 scale-95"
              : "-mt-16 scale-100 transform-smooth"
          )}
        >
          <div className="relative rounded-[24px] bg-white p-5 shadow-[0_18px_44px_rgba(58,31,14,0.10)]">
            <h2 className="font-display text-2xl font-bold leading-tight text-ink">{restaurant.name}</h2>
            <p className="mt-2 flex items-center gap-2 font-body text-sm leading-5 text-muted">
              <MapPin className="h-4 w-4 shrink-0 text-coffee" />
              <span className="line-clamp-1">{restaurant.address || restaurant.cuisine.join(", ") || "Nearby restaurant"}</span>
            </p>

            <div className="mt-4 grid grid-cols-2 items-center gap-2">
              <div className="rounded-2xl px-3 py-2 text-center">
                <div className="flex items-center justify-center gap-1.5 font-body text-xs font-bold text-coffee-dark">
                  <Star className="h-4 w-4 fill-[#f4a300] text-[#f4a300]" />
                  {restaurant.rating?.toFixed(1) ?? "New"}
                </div>
                <p className="mt-1 font-body text-[11px] font-medium text-muted">{restaurant.totalRatings ? `(${restaurant.totalRatings} reviews)` : "Rating"}</p>
              </div>
              <div className="border-l border-line/70 px-2 text-center">
                <div className="flex items-center justify-center gap-1.5 font-body text-xs font-bold text-coffee-dark">
                  <Clock className="h-4 w-4 text-coffee" />
                  {restaurant.openingHours ? `${restaurant.openingHours.from} - ${restaurant.openingHours.to}` : "N/A"}
                </div>
                <p className="mt-1 font-body text-[11px] font-medium text-muted">Working Hour</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3 px-5 pt-2">
        <div className="space-y-3 scale-95">
          <div className="flex gap-3">
            <label className="relative block min-w-0 flex-1">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search for your favorite dish..."
                className="h-[52px] w-full rounded-2xl border border-line/80 bg-white py-3 pl-12 pr-4 font-body text-sm font-semibold text-ink outline-none placeholder:text-muted/80 focus:border-gold focus:ring-4 focus:ring-gold/20"
              />
            </label>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-lg font-bold text-ink">Categories</h3>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            <CategoryPill active={!category} onClick={() => setCategory("")}>All</CategoryPill>
            {categories.map((entry) => (
              <CategoryPill key={entry} active={category === entry} onClick={() => setCategory(entry)}>
                {entry}
              </CategoryPill>
            ))}
          </div>
        </div>

        <section className="space-y-4">
          {visibleItems.length ? (
            <div className="space-y-3">
              {visibleItems.map((item, index) => (
                <RestaurantDetailMenuItem key={item._id} item={item} restaurant={restaurant} featured={index === 0} />
              ))}
            </div>
          ) : (
            <EmptyState title="No dishes available" message="This restaurant has not published matching menu items yet." />
          )}
        </section>
      </section>
      <ScrollToTopButton />
    </div>
  );
}

function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed bottom-40 animate-bounce right-6 z-40 grid h-12 w-12 place-items-center rounded-full bg-coffee text-white shadow-[0_12px_30px_rgba(58,31,14,0.22)] transition-transform duration-800 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
      aria-label="Scroll to top"
    >
      <ArrowUp className="h-5 w-5" />
    </button>
  );
}

function CategoryPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      className={cn(
        "h-10 shrink-0 rounded-xl px-4 font-body text-xs font-bold transition-colors",
        active ? "bg-coffee text-white shadow-soft" : "bg-cream-2 text-ink"
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function RestaurantDetailMenuItem({ item, restaurant, featured }: { item: MenuItem; restaurant: Restaurant; featured?: boolean }) {
  const addItem = useCartStore((state) => state.addItem);
  const removeItem = useCartStore((state) => state.removeItem);
  const cartItem = useCartStore((state) => state.items.find((entry) => entry.menuItem._id === item._id));
  const quantity = cartItem?.quantity ?? 0;

  function handleAdd() {
    const result = addItem({
      menuItem: item,
      restaurantId: restaurant._id,
      restaurantName: restaurant.name,
      restaurantServiceOptions: {
        acceptingOrders: restaurant.acceptingOrders,
        delivery: restaurant.acceptsDelivery ?? restaurant.serviceOptions?.delivery,
        dineIn: restaurant.acceptsDineIn ?? restaurant.serviceOptions?.dineIn,
        takeaway: restaurant.acceptsTakeaway ?? restaurant.serviceOptions?.takeaway
      },
      restaurantLocation: restaurantLocationFrom(restaurant) ?? undefined,
      packagingFee: restaurant.packagingFee,
      quantity: 1
    });

    if (result === "added") {
      toast.success("Item added to cart");
      return;
    }

    if (result === "item-limit-reached") {
      toast.error("You can only add up to 5 of the same item.");
      return;
    }

    if (result === "cart-limit-reached") {
      toast.error("Your cart can contain up to 7 items only.");
    }
  }

  function handleRemove() {
    removeItem(item._id);
    toast.success("Item removed from cart");
  }

  return (
    <article className="flex min-h-[108px] gap-3 rounded-2xl border border-line/70 bg-white p-3 shadow-[0_10px_28px_rgba(58,31,14,0.05)]">
      <div className="h-[86px] w-[104px] shrink-0 overflow-hidden rounded-xl bg-cream-3">
        {item.photo ? (
          <img src={item.photo} alt={`${item.name} dish`} className="h-full w-full object-cover" />
        ) : getFoodItemFallbackImage(item) ? (
          <img src={getFoodItemFallbackImage(item)} alt={`${item.name} fallback`} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center px-2 text-center font-body text-xs font-bold text-muted">Image unavailable</div>
        )}
      </div>
      <div className="min-w-0 flex-1 py-1">
        {featured ? (
          <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-[#fff0d9] px-2.5 py-0.5 font-body text-[11px] font-bold text-coffee">
            <Flame className="h-3 w-3 fill-[#f4a300] text-[#f4a300]" />
            Bestseller
          </span>
        ) : null}
        <h4 className="line-clamp-1 font-display text-base font-bold text-ink">{item.name}</h4>
        <p className="mt-1 line-clamp-2 font-body text-xs leading-4 text-muted">{item.description || restaurant.name}</p>
        <p className="mt-1.5 font-body text-base font-bold text-coffee">{money(item.price)}</p>
      </div>
      <div className="flex shrink-0 flex-col items-center justify-center gap-2 self-center">
        <button
          className="grid h-9 w-9 place-items-center rounded-full bg-coffee text-white transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-40"
          onClick={handleAdd}
          disabled={!item.isAvailable}
          aria-label={`Add ${item.name} to cart`}
        >
          <Plus className="h-4 w-4" />
        </button>
        <span className="min-w-[20px] text-center font-body text-sm font-bold text-coffee-dark">
          {quantity}
        </span>
        <button
          className="grid h-9 w-9 place-items-center rounded-full bg-cream-2 text-coffee transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-40"
          onClick={handleRemove}
          disabled={quantity === 0}
          aria-label={`Remove ${item.name} from cart`}
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}
