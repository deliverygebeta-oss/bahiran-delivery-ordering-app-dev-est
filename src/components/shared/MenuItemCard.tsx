import { Check, Plus, Star, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useCartStore } from "../../stores/cartStore";
import type { MenuItem, Restaurant } from "../../types";
import { money, restaurantLocationFrom } from "../../lib/utils";
import { getFoodItemFallbackImage } from "../../lib/fallbackImages";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";

type MenuItemCardProps = {
  item: MenuItem;
  restaurant: Restaurant;
};

export function MenuItemCard({ item, restaurant }: MenuItemCardProps) {
  const addItem = useCartStore((state) => state.addItem);
  const [added, setAdded] = useState(false);

  function handleAdd() {
    if (!item.isAvailable) return;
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
      setAdded(true);
      window.setTimeout(() => setAdded(false), 900);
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
    <Card pressable className="w-[164px] shrink-0 overflow-hidden">
      <div className="relative aspect-square bg-cream-3">
        {item.photo ? (
          <img src={item.photo} alt={`${item.name} dish`} className="h-full w-full object-cover" />
        ) : getFoodItemFallbackImage(item) ? (
          <img src={getFoodItemFallbackImage(item)} alt={`${item.name} fallback`} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center bg-cream-3 text-xs font-semibold text-muted">No image</div>
        )}

        {restaurant.rating ? (
          <div className="absolute left-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-white/95 px-1.5 py-0.5 font-body text-[11px] font-bold text-coffee-dark shadow-sm">
            <Star className="h-3 w-3 fill-gold text-gold" />
            {restaurant.rating.toFixed(1)}
          </div>
        ) : null}

        {!item.isAvailable && (
          <div className="absolute inset-0 grid place-items-center bg-black/45">
            <span className="rounded-full bg-white/90 px-2.5 py-1 font-body text-[11px] font-bold text-coffee-dark">Sold out</span>
          </div>
        )}

        <button
          onClick={handleAdd}
          disabled={!item.isAvailable}
          aria-label={`Add ${item.name} to cart`}
          className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-coffee text-white shadow-md transition active:scale-90 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
        >
          {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        </button>
      </div>

      <div className="space-y-1 p-2.5">
        <h3 className="line-clamp-1 font-display text-sm font-bold leading-tight text-coffee-dark">{item.name}</h3>
        <p className="line-clamp-1 font-body text-xs text-muted">{item.description || restaurant.name}</p>
        <p className="pt-0.5 font-body text-sm font-bold text-coffee">{money(item.price)}</p>
      </div>
    </Card>
  );
}

export function CompactMenuItem({ item, restaurant }: MenuItemCardProps) {
  const addItem = useCartStore((state) => state.addItem);

  return (
    <Card className="flex items-center gap-3 p-2.5">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-cream-3">
        {item.photo ? <img src={item.photo} alt={`${item.name} dish`} className="h-full w-full object-cover" /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-1 font-display text-sm font-bold text-coffee-dark">{item.name}</h3>
        <p className="line-clamp-1 font-body text-xs text-muted">{item.description || restaurant.name}</p>
        <span className="font-body text-sm font-bold text-coffee">{money(item.price)}</span>
      </div>
      <button
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-coffee text-white transition active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
        disabled={!item.isAvailable}
        onClick={() => {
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
        }}
        aria-label={`Add ${item.name} to cart`}
      >
        <Plus className="h-4 w-4" />
      </button>
    </Card>
  );
}

export function MenuItemCardSkeleton() {
  return (
    <>
    <Card className="w-[164px] shrink-0 overflow-hidden">
      <Skeleton className="aspect-square rounded-none" />
      <div className="space-y-2 p-2.5">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-4 w-12" />
      </div>
    </Card>
    <Card className="w-[164px] shrink-0 overflow-hidden">
      <Skeleton className="aspect-square rounded-none" />
      <div className="space-y-2 p-2.5">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-4 w-12" />
      </div>
    </Card>
    </>
  );
}
export function CompactMenuItemSkeleton() {
  return (
    <Card className="flex items-center gap-3 p-2.5">
      <Skeleton className="h-16 w-16 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 space-y-1">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-4 w-12" />
      </div>
      <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
    </Card>
  );
}

export function RestaurantDetailSkeleton() {
  return (
    <div className="min-h-dvh bg-white">
      <section className="relative">
        <Skeleton className="h-[310px] w-full rounded-b-[28px] rounded-t-none" />
        <div className="px-4 -mt-16">
          <div className="rounded-[24px] bg-white p-5 shadow-[0_18px_44px_rgba(58,31,14,0.10)]">
            <Skeleton className="h-7 w-40" />
            <div className="mt-3 flex items-center gap-2">
              <Skeleton className="h-4 w-4 rounded-full" />
              <Skeleton className="h-3 w-36" />
            </div>
            <div className="mt-5 grid grid-cols-2 items-center gap-2">
              <div className="space-y-2 px-3 py-2">
                <div className="flex justify-center gap-1.5">
                  <Skeleton className="h-4 w-4 rounded-full" />
                  <Skeleton className="h-3 w-10" />
                </div>
                <Skeleton className="mx-auto h-3 w-14" />
              </div>
              <div className="space-y-2 border-l border-line/70 px-3 py-2">
                <div className="flex justify-center gap-1.5">
                  <Skeleton className="h-4 w-4 rounded-full" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <Skeleton className="mx-auto h-3 w-20" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4 px-5 pt-6">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted/60" />
          <Skeleton className="h-[52px] w-full rounded-2xl border border-line/70 pl-12" />
        </div>

        <div className="space-y-4">
          <Skeleton className="h-5 w-24" />
          <div className="flex gap-3 overflow-hidden">
            <Skeleton className="h-10 w-12 shrink-0 rounded-xl" />
            <Skeleton className="h-10 w-16 shrink-0 rounded-xl" />
            <Skeleton className="h-10 w-20 shrink-0 rounded-xl" />
            <Skeleton className="h-10 w-16 shrink-0 rounded-xl" />
            <Skeleton className="h-10 w-24 shrink-0 rounded-xl" />
          </div>
        </div>

        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => (
            <RestaurantDetailMenuItemSkeleton key={index} featured={index === 0} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function RestaurantDetailMenuItemSkeleton({ featured = false }: { featured?: boolean }) {
  return (
    <article className="flex min-h-[108px] gap-3 rounded-2xl border border-line/70 bg-white p-3 shadow-[0_10px_28px_rgba(58,31,14,0.05)]">
      <Skeleton className="h-[86px] w-[104px] shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 py-1">
        {featured ? <Skeleton className="mb-2 h-5 w-20 rounded-full" /> : null}
        <Skeleton className="h-5 w-28" />
        <Skeleton className="mt-2 h-3 w-24" />
        <Skeleton className="mt-3 h-5 w-20" />
      </div>
      <div className="flex shrink-0 flex-col items-center justify-center gap-2 self-center">
        <Skeleton className="h-9 w-9 rounded-full" />
        <Skeleton className="h-4 w-4 rounded-full" />
        <Skeleton className="h-9 w-9 rounded-full" />
      </div>
    </article>
  );
}
