import { Bike, Clock, Heart, MapPin, Star } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";
import { Skeleton } from "../ui/Skeleton";
import type { Restaurant } from "../../types";

export function RestaurantCard({ restaurant }: { restaurant: Restaurant }) {
  const [liked, setLiked] = useState(false);
  const isOpen = restaurant.isOpen && restaurant.acceptingOrders !== false;

  return (
    <Link
      to={`/restaurants/${restaurant._id}`}
      className={cn(
        "flex items-stretch overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_2px_8px_rgba(58,31,14,0.06)] transition-transform active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold",
    !isOpen && "opacity-70"
      )}
    >
      {/* Image — fixed width left column */}
      <div className="relative w-[110px] h-[110px] flex-shrink-0 self-stretch bg-cream-3">
        {restaurant.coverImage || restaurant.logo ? (
          <img
            src={restaurant.coverImage || restaurant.logo}
            alt={restaurant.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center font-display text-sm font-bold text-coffee/30">
            {restaurant.name}
          </div>
        )}
        {/* Status dot */}
        <span
          className={cn(
            "absolute left-2 top-2 h-[7px] w-[7px] rounded-full border-[1.5px] border-white",
            isOpen ? "bg-emerald-400" : "bg-stone-400"
          )}
          aria-label={isOpen ? "Open" : "Closed"}
        />
        {/* Rating pill */}
        <div className="absolute bottom-1.5 left-0 right-0 flex justify-center">
          
        </div>
      </div>

      {/* Body */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-sm font-bold text-coffee-dark">
              {restaurant.name}
            </h3>
            <p className="truncate font-body text-[11px] text-muted">
              {restaurant.cuisine.join(" · ") || "Local favorite"}
            </p>
          </div>
          {/* <button
            aria-label={liked ? "Remove from favourites" : "Add to favourites"}
            onClick={(e) => { e.preventDefault(); setLiked((v) => !v); }}
            className="flex h-[26px] w-[26px] flex-shrink-0 items-center justify-center rounded-full border border-line/60 bg-cream active:scale-90 transition-transform"
          >
            <Heart
              className={cn(
                "h-3.5 w-3.5 transition-colors",
                liked ? "fill-[#d4536e] text-[#d4536e]" : "text-muted"
              )}
            />
          </button> */}
          
        </div>

        {/* Meta row */}
        <div className="mt-2 flex items-center gap-2.5">
          <span className="flex items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 font-body text-[11px] font-bold text-coffee-dark backdrop-blur-sm">
            <Star className="h-3 w-3 fill-[#d4920a] text-[#d4920a]" />
            {restaurant.rating?.toFixed(1) ?? "New"}
          </span>
          <span className="flex items-center gap-1 font-body text-[11px] font-medium text-[#7a6a60]">
            <MapPin className="h-3 w-3 text-muted" />
            {restaurant.distance ? `${restaurant.distance.toFixed(1)} km` : "Nearby"}
          </span>
          <span className="flex items-center gap-1 font-body text-[11px] font-medium text-[#7a6a60]">
            <Clock className="h-3 w-3 text-muted" />
            {restaurant.openingHours
              ? `${restaurant.openingHours.from}–${restaurant.openingHours.to}`
              : "25 min"}
          </span>
          {/* <span className="flex items-center gap-1 font-body text-[11px] font-medium text-[#7a6a60]">
            <Bike className="h-3 w-3 text-muted" />
            Free
          </span> */}
        </div>
      </div>
    </Link>
  );
}

export function RestaurantCardSkeleton() {
  return (
    <div className="flex h-[88px] overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
      <Skeleton className="w-[110px] flex-shrink-0 rounded-none" />
      <div className="flex flex-1 flex-col justify-center gap-2 p-3">
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  );
}