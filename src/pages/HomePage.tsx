import { LocateFixed, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { RestaurantCard, RestaurantCardSkeleton  } from "../components/shared/RestaurantCard";
import { EmptyState } from "../components/shared/EmptyState";
import { ErrorState } from "../components/shared/ErrorState";
import { useRestaurants } from "../hooks/useRestaurants";
import { useMenuItems } from "../hooks/useMenuItems";
import { money, restaurantLocationFrom } from "../lib/utils";
import { useCartStore } from "../stores/cartStore";
import { useLocationStore } from "../stores/locationStore";
import type { Restaurant, RestaurantMenuItem } from "../types";
import { Link } from "react-router-dom";
import { NotificationCard, PromoCard } from "../components/shared/NotificationCard";

const NEAR_YOU_RADIUS_KM = 3;
const NEAR_YOU_LIMIT = 12;
const POPULAR_RADIUS_KM = 15;
const POPULAR_LIMIT = 20;

const restaurantNameFilters = [
  { label: "All", keyword: "", icon: "All" },
  { label: "Burger", keyword: "burger", icon: "🍔" },
  { label: "Pizza", keyword: "pizza", icon: "🍕" },
  { label: "Coffee", keyword: "coffee", icon: "☕" },
  { label: "Chicken", keyword: "chicken", icon: "🍗" },
  { label: "Desserts", keyword: "dessert", icon: "🍰" },
  { label: "Ethiopian", keyword: "ethiopian", icon: "🍲" },
];

const fastFoodKeywords = [
  "kitfo",
  "burger",
  "eeg",
  "pizza",
  "wrap",
  "sandwich",
  "shawarma",
  "salad",
  "pasta",
  "fries",
  "ertib",
  "taco",
  "እንቁላል",
  "nugget",
  "chicken",
  "wings"
];

function fastFoodScore(item: RestaurantMenuItem) {
  const searchableText = `${item.name} ${item.category} ${item.restaurantName}`.toLowerCase();
  const matchedIndex = fastFoodKeywords.findIndex((keyword) => searchableText.includes(keyword));
  return matchedIndex === -1 ? Number.MAX_SAFE_INTEGER : matchedIndex;
}

function isRestaurantOpen(restaurant: Restaurant) {
  return restaurant.isOpen && restaurant.acceptingOrders !== false;
}

function restaurantDistance(restaurant: Restaurant) {
  return typeof restaurant.distance === "number" ? restaurant.distance : Number.MAX_SAFE_INTEGER;
}

function restaurantRating(restaurant: Restaurant) {
  return typeof restaurant.rating === "number" ? restaurant.rating : 0;
}

function restaurantMatchesFilters(restaurant: Restaurant, search: string, nameFilter: string) {
  const normalizedSearch = search.toLowerCase();
  const searchableText = `${restaurant.name} ${restaurant.cuisine.join(" ")}`.toLowerCase();
  const matchesSearch = searchableText.includes(normalizedSearch);
  const matchesNameFilter = nameFilter ? searchableText.includes(nameFilter) : true;
  return matchesSearch && matchesNameFilter;
}

function sortNearYouRestaurants(restaurants: Restaurant[]) {
  return [...restaurants].sort((a, b) => {
    const openDelta = Number(isRestaurantOpen(b)) - Number(isRestaurantOpen(a));
    if (openDelta !== 0) return openDelta;

    const distanceDelta = restaurantDistance(a) - restaurantDistance(b);
    if (distanceDelta !== 0) return distanceDelta;

    return restaurantRating(b) - restaurantRating(a);
  });
}

function sortPopularRestaurants(restaurants: Restaurant[]) {
  return [...restaurants].sort((a, b) => {
    const openDelta = Number(isRestaurantOpen(b)) - Number(isRestaurantOpen(a));
    if (openDelta !== 0) return openDelta;

    const ratingDelta = restaurantRating(b) - restaurantRating(a);
    if (ratingDelta !== 0) return ratingDelta;

    const totalRatingsDelta = (b.totalRatings ?? 0) - (a.totalRatings ?? 0);
    if (totalRatingsDelta !== 0) return totalRatingsDelta;

    return restaurantDistance(a) - restaurantDistance(b);
  });
}

function removeRestaurantsAlreadyShown(restaurants: Restaurant[], shownRestaurants: Restaurant[]) {
  const shownIds = new Set(shownRestaurants.map((restaurant) => restaurant._id));
  return restaurants.filter((restaurant) => !shownIds.has(restaurant._id));
}

import { getFoodItemFallbackImage } from "../lib/fallbackImages";
import { GlobalDriverNotFoundPrompt } from "../components/shared/GlobalDriverNotFoundPrompt";

export function HomePage() {
  const [search, setSearch] = useState("");
  const [nameFilter, setNameFilter] = useState("");
  const [showNearMeOnly, setShowNearMeOnly] = useState(false);
  const [position, setPosition] = useState<{ userLat?: number; userLng?: number }>({});
  const storedLocation = useLocationStore((state) => state.location);
  const hasCustomerLocation = Boolean(
    (typeof position.userLat === "number" && typeof position.userLng === "number") ||
    (typeof storedLocation?.userLat === "number" && typeof storedLocation?.userLng === "number")
  );
  const {
    restaurants: nearYouRestaurants,
    isLoading: isNearYouLoading,
    isFetchingMore: isFetchingMoreNearYou,
    hasMore: hasMoreNearYou,
    error: nearYouError,
    refetch: refetchNearYou,
    sentinelRef: nearYouSentinelRef,
  } = useRestaurants({ ...position, radius: NEAR_YOU_RADIUS_KM, limit: NEAR_YOU_LIMIT });
  const {
    restaurants: popularRestaurants,
    isLoading: isPopularLoading,
    isFetchingMore: isFetchingMorePopular,
    error: popularError,
    refetch: refetchPopular,
    sentinelRef: popularSentinelRef,
  } = useRestaurants({ ...position, radius: POPULAR_RADIUS_KM, limit: POPULAR_LIMIT });
  const {
    items: menuItems,
    isLoading: isMenuLoading,
    error: menuError,
    refetch: refetchMenuItems
  } = useMenuItems({
    ...position,
    radius: showNearMeOnly ? NEAR_YOU_RADIUS_KM : POPULAR_RADIUS_KM,
    limit: 12,
  });

  const visibleNearYouRestaurants = useMemo(
    () =>
      hasCustomerLocation
        ? sortNearYouRestaurants(
            nearYouRestaurants.filter((restaurant) => restaurantMatchesFilters(restaurant, search, nameFilter))
          )
        : [],
    [hasCustomerLocation, nameFilter, nearYouRestaurants, search]
  );
  const visiblePopularRestaurants = useMemo(
    () =>
      sortPopularRestaurants(
        removeRestaurantsAlreadyShown(
          popularRestaurants.filter((restaurant) => restaurantMatchesFilters(restaurant, search, nameFilter)),
          visibleNearYouRestaurants
        )
      ),
    [nameFilter, popularRestaurants, search, visibleNearYouRestaurants]
  );
  const prioritizedMenuItems = useMemo(
    () =>
      [...menuItems]
        .sort((a, b) => {
          const scoreA = fastFoodScore(a);
          const scoreB = fastFoodScore(b);
          if (scoreA !== scoreB) {
            return scoreA - scoreB;
          }
          return a.name.localeCompare(b.name);
        })
        .slice(0, showNearMeOnly ? NEAR_YOU_LIMIT : 12),
    [menuItems, showNearMeOnly]
  );

  // console.log("Menu items:", menuItems);
  const myPromos: PromoCard[] = [
    {
      id: "1",
      badge: "Exclusive",
      title: "Free delivery on all nearby favorites",
      subtitle: "Order authentic meals from kitchens around Addis Ababa.",
      image: "https://res.cloudinary.com/dlgr9lhaq/image/upload/v1782842476/ivan-torres-MQUqbmszGGM-unsplash_odpv35.jpg",
    },
    {
      id: "2",
      badge: "New",
      title: "20% off your first three orders",
      subtitle: "Discover hidden gems near you and save on every bite.",
      image: "https://res.cloudinary.com/dlgr9lhaq/image/upload/v1782842464/premium_photo-1695297516698-fd7a320a55e5_fxbbfj.avif",
    },
    {
      id: "3",
      badge: "Limited time",
      title: "Weekend feast, on us",
      subtitle: "Free dessert with every order above ETB 500.",
      image: "https://res.cloudinary.com/dlgr9lhaq/image/upload/v1782842464/premium_photo-1695297516698-fd7a320a55e5_fxbbfj.avif",
    },
  ];

  function locate() {
    if (!navigator.geolocation) {
      toast.error("Location is not available on this device. Check your location settings and try again.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (geo) => {
        setPosition({ userLat: geo.coords.latitude, userLng: geo.coords.longitude });
        toast.success("Location updated");
      },
      () => toast.error("Unable to capture your location. Check your location settings and try again.")
    );
  }

  function handleShowOtherOptions() {
    setShowNearMeOnly(false);
    requestAnimationFrame(() => {
      document.getElementById("popular-restaurants-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="space-y-4">

      {/* Header row — title left, action icons right */}
      <div className="flex items-center justify-between">
        <div>
          {/* <p className="font-body text-sm text-muted">Good morning 👋</p> */}
          {/* <h1 className="font-display text-xl font-bold text-coffee-dark">What are you craving?</h1> */}
        </div>
        <div className="flex items-center gap-2">

          {/* <button
            aria-label="Filter restaurants"
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white text-coffee shadow-[0_2px_8px_rgba(58,31,14,0.10)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          >
            <SlidersHorizontal className="h-[18px] w-[18px]" />
          </button> */}
        </div>
      </div>

      {/* Hero banner */}
      <NotificationCard cards={myPromos} autoPlayMs={5000} />
      {/* <section className="rounded-[24px] bg-coffee p-7 text-white shadow-ambient">
        <span className="rounded-full bg-[#ffca98] px-4 py-2 font-body text-xs font-bold uppercase tracking-wide text-coffee">
          Exclusive
        </span>
        <h2 className="mt-4 font-display text-2xl font-bold">
          Free delivery on all nearby favorites
        </h2>
        <p className="mt-2 font-body text-sm text-white/80">
          Order authentic meals from kitchens around Addis Ababa.
        </p>
      </section> */}

      <button
        onClick={() => setShowNearMeOnly((value) => !value)}
        className="flex items-center justify-self-end gap-2 rounded-full bg-white px-3 py-2 text-coffee shadow-soft transition-all duration-200 active:scale-95"
      >
        <LocateFixed className="h-4 w-4" />
        <span className="font-body text-sm font-semibold">{showNearMeOnly ? "Showing 3km" : "Near Me"}</span>
      </button>
      <GlobalDriverNotFoundPrompt />
        
      <section className="space-y-3 ">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-coffee-dark">Menu</h2>
          <Link to="/foods" className="font-body text-xs font-semibold text-coffee">View all</Link>
        </div>
        {isMenuLoading ? (
          <div className="flex gap-3 overflow-x-auto pb-2 scale-90">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-[178px] w-[132px] shrink-0 animate-pulse rounded-2xl bg-cream-3" />
            ))}
          </div>
        ) : menuError ? (
          <div className="rounded-2xl border border-line/70 bg-white p-4">
            <ErrorState message={menuError} onRetry={refetchMenuItems} />
          </div>
        ) : prioritizedMenuItems.length ? (
          <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-2">
            {prioritizedMenuItems.map((item) => (
              <HomeMenuItemCard key={item._id} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState title="No nearby dishes" message="Try widening your radius or checking again later." />
        )}
      </section>

      {/* Restaurant name filters */}
      <div className="flex gap-4 overflow-x-auto pb-">
        {restaurantNameFilters.map((filter) => {
          const isActive = nameFilter === filter.keyword;

          return (
            <button
              key={filter.label}
              className="flex min-w-[54px] shrink-0 flex-col items-center gap-1 font-body text-[11px] font-semibold text-coffee-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
              onClick={() => setNameFilter(filter.keyword)}
              aria-pressed={isActive}
            >
              <span
                className={`grid h-16 w-16 place-items-center rounded-xl shadow-soft ${isActive ? "bg-coffee text-white" : "text-coffee"
                  } ${filter.label === "All" ? "text-lg" : "text-4xl"}`}
              >
                {filter.icon}
              </span>
              {/* <span>{filter.label}</span> */}
            </button>
          );
        })}
      </div>

      {hasCustomerLocation && !showNearMeOnly && (isNearYouLoading || nearYouError || visibleNearYouRestaurants.length) ? (
        <section>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-coffee-dark">Restaurants Near You</h2>
              {/* <p className="font-body text-xs font-semibold text-muted">Within {NEAR_YOU_RADIUS_KM} km</p> */}
            </div>
          </div>
          {isNearYouLoading ? (
            <div className="grid gap-4">
              {Array.from({ length: 3 }, (_, i) => <RestaurantCardSkeleton key={i} />)}
            </div>
          ) : nearYouError ? (
            <ErrorState message={nearYouError} onRetry={refetchNearYou} />
          ) : visibleNearYouRestaurants.length ? (
            <div className="grid gap-4">
              {visibleNearYouRestaurants.map((restaurant) => (
                <RestaurantCard key={restaurant._id} restaurant={restaurant} />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <section id="popular-restaurants-section">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-coffee-dark">
              {showNearMeOnly ? "Restaurants Near By " : "Popular Restaurants"}
            </h2>
            {/* <p className="font-body text-xs font-semibold text-muted">Within {POPULAR_RADIUS_KM} km</p> */}
          </div>
          {/* <span className="font-body text-sm font-semibold text-coffee">View all</span> */}
        </div>
        {showNearMeOnly ? (
          isNearYouLoading ? (
            <div className="grid gap-4">
              {Array.from({ length: 3 }, (_, i) => <RestaurantCardSkeleton key={i} />)}
            </div>
          ) : nearYouError ? (
            <ErrorState message={nearYouError} onRetry={refetchNearYou} />
          ) : visibleNearYouRestaurants.length ? (
            <div className="grid gap-4">
              {visibleNearYouRestaurants.map((restaurant) => (
                <RestaurantCard key={restaurant._id} restaurant={restaurant} />
              ))}
              {hasMoreNearYou ? <div ref={nearYouSentinelRef} /> : null}
              {isFetchingMoreNearYou && <RestaurantCardSkeleton />}
              {!hasMoreNearYou ? (
                <div className="rounded-2xl border border-line/70 bg-cream-2 p-4 text-center">
                  <p className="font-body text-sm text-coffee-dark">
                    These are the restaurants near you. Would you like to look into your other options?
                  </p>
                  <button
                    onClick={handleShowOtherOptions}
                    className="mt-3 rounded-full bg-coffee px-4 py-2 font-body text-sm font-semibold text-white"
                  >
                    Show other options
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <EmptyState title="No nearby restaurants" message="Try turning off the near-me mode or checking again later." />
          )
        ) : isPopularLoading ? (
          <div className="grid gap-4">
            {Array.from({ length: 5 }, (_, i) => <RestaurantCardSkeleton key={i} />)}
          </div>
        ) : popularError ? (
          <ErrorState message={popularError} onRetry={refetchPopular} />
        ) : visiblePopularRestaurants.length ? (
          <div className="grid gap-4">
            {visiblePopularRestaurants.map((r) => (
              <RestaurantCard key={r._id} restaurant={r} />
            ))}
            <div ref={popularSentinelRef} />
            {isFetchingMorePopular && <RestaurantCardSkeleton />}
          </div>
        ) : (
          <EmptyState
            title="No restaurants found"
            message="Try widening your search radius or removing filters."
          />
        )}
      </section>
    </div>
  );
}

function HomeMenuItemCard({ item }: { item: RestaurantMenuItem }) {
  const addItem = useCartStore((state) => state.addItem);
  const isRestaurantOpen = item.restaurantOpen !== false;

  function handleAdd() {
    const result = addItem({
      menuItem: item,
      restaurantId: item.restaurantId,
      restaurantName: item.restaurantName,
      restaurantServiceOptions: {
        acceptingOrders: item.restaurantOpen,
        delivery: item.acceptsDelivery,
        dineIn: item.acceptsDineIn,
        takeaway: item.acceptsTakeaway
      },
      restaurantLocation: restaurantLocationFrom(item) ?? undefined,
      packagingFee: item.packagingFee,
      quantity: 1
    });
    // console.log("Add item result:", result);
    // console.log("item:", item);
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

  return (
    <article className="w-[132px] shrink-0 overflow-hidden rounded-2xl border border-line/60 bg-white shadow-[0_8px_22px_rgba(58,31,14,0.06)]">
      <div className="relative h-[92px] bg-cream-3">
        {item.photo ? (
          <img src={item.photo} alt={`${item.name} dish`} className="h-full w-full object-cover" />
        ) : getFoodItemFallbackImage(item) ? (
          <img
            src={getFoodItemFallbackImage(item)}
            alt={`${item.name} dish`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center px-2 text-center font-body text-xs font-bold text-muted">No image</div>
        )}
        {!isRestaurantOpen ? (
          <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 font-body text-[10px] font-bold text-red-700">
            Closed
          </span>
        ) : null}
      </div>
      <div className="space-y-2 p-3">
        <div>
          <h3 className="line-clamp-1 font-display text-sm font-bold text-coffee-dark">{item.name}</h3>
          <p className="mt-0.5 line-clamp-1 font-body text-[11px] font-semibold text-muted">{item.restaurantName}</p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-xs font-bold text-coffee">{money(item.price)}</span>
          <button
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-coffee text-white transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50"
            onClick={handleAdd}
            disabled={!item.isAvailable || !isRestaurantOpen}
            aria-label={`Add ${item.name} to cart`}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
