import { ArrowRight, Minus, Plus, Trash2, Truck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useCartStore } from "../../stores/cartStore";
import { useFeeStore } from "../../stores/feeStore";
import { useCartDeliveryFee } from "../../hooks/useCartDeliveryFee";
import { money } from "../../lib/utils";
import { getFoodItemFallbackImage } from "../../lib/fallbackImages";
import { BottomSheet } from "../ui/BottomSheet";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { EmptyState } from "./EmptyState";

export function CartDrawer() {
  const navigate = useNavigate();
  const items = useCartStore((state) => state.items);
  const isCartOpen = useCartStore((state) => state.isCartOpen);
  const closeCart = useCartStore((state) => state.closeCart);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const subtotal = useCartStore((state) => state.totalPrice());
  const packagingFee = useCartStore((state) => state.packagingFee());
  const totalItems = useCartStore((state) => state.totalItems());
  const deliveryFee = useFeeStore((state) => state.deliveryFee);
  const isSwitchModalOpen = useCartStore((state) => state.isSwitchModalOpen);
  const confirmRestaurantSwitch = useCartStore((state) => state.confirmRestaurantSwitch);
  const cancelRestaurantSwitch = useCartStore((state) => state.cancelRestaurantSwitch);
  useCartDeliveryFee();

  function onConfirmSwitch() {
    confirmRestaurantSwitch();
    toast.info("Cart cleared for the new restaurant");
    toast.success("Item added to cart");
  }

  return (
    <>
      <BottomSheet isOpen={isCartOpen} onClose={closeCart} title="Your Selection">
        {items.length ? (
          <div className="space-y-3 z-50">
            <div className="space-y-3">
              {items.map((item) => (
                <div key={item.menuItem._id} className="flex gap-3 rounded-2xl border border-line/50 bg-white p-3 shadow-soft">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-cream-3">
                    {item.menuItem.photo ? (
                      <img src={item.menuItem.photo} alt={`${item.menuItem.name} dish`} className="h-full w-full object-cover" />
                    ) : getFoodItemFallbackImage(item.menuItem) ? (
                      <img src={getFoodItemFallbackImage(item.menuItem)} alt={`${item.menuItem.name} fallback`} className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-3">
                      <div>
                        <h3 className="line-clamp-1 font-display text-sm font-bold text-coffee-dark">{item.menuItem.name}</h3>
                        <p className="mt-1 line-clamp-1 font-body text-xs text-muted">{item.menuItem.description || item.restaurantName}</p>
                      </div>
                      <button className="text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" onClick={() => removeItem(item.menuItem._id)} aria-label={`Remove ${item.menuItem.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <p className="font-body text-sm font-semibold text-coffee">{money(item.menuItem.price)}</p>
                      <div className="flex items-center gap-3 rounded-full bg-cream-2 p-1">
                        <button className="grid h-8 w-8 place-items-center rounded-full bg-white text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" onClick={() => updateQuantity(item.menuItem._id, item.quantity - 1)} aria-label={`Decrease ${item.menuItem.name}`}>
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-4 text-center font-body text-sm font-semibold text-coffee-dark">{item.quantity}</span>
                        <button
                        className="grid h-8 w-8 place-items-center rounded-full bg-coffee text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
                        onClick={() => {
                          const result = updateQuantity(item.menuItem._id, item.quantity + 1);
                          if (result === "item-limit-reached") {
                            toast.error("You can only add up to 5 of the same item.");
                            return;
                          }
                          if (result === "cart-limit-reached") {
                            toast.error("Your cart can contain up to 7 items only.");
                          }
                        }}
                        aria-label={`Increase ${item.menuItem.name}`}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-2xl bg-cream-2 p-4">
              <div className="flex gap-3 text-coffee">
                <Truck className="h-6 w-6 shrink-0" />
                <div>
                  <p className="font-display text-base font-bold">Heritage delivery</p>
                  <p className="font-body text-sm text-muted">Packaging fees are included from the selected restaurant.</p>
                </div>
              </div>
            </div>
            <div className="space-y-3 border-t border-line/60 pt-4 font-body text-sm text-coffee-dark">
              <Row label="Subtotal" value={money(subtotal)} />
              <Row label="Packaging" value={packagingFee > 0 ? money(packagingFee) : "Free"} />
              <Row label="Delivery" value={deliveryFee != null ? money(deliveryFee) : "TBD"} />
              <Row label="Total" value={money(subtotal + packagingFee + (deliveryFee ?? 0))} strong />
            </div>
            <Button fullWidth size="lg" onClick={() => {
              closeCart();
              navigate("/checkout");
            }}>
              Proceed to Checkout
              <ArrowRight className="h-5 w-5" />
            </Button>
            <Button fullWidth variant="secondary" onClick={closeCart}>
              Continue Shopping
            </Button>
          </div>
        ) : (
          <EmptyState title="Your cart is empty" message="Add a dish from any open restaurant and it will appear here." />
        )}
      </BottomSheet>

      <Modal isOpen={isSwitchModalOpen} onClose={cancelRestaurantSwitch} title="Start a new cart?">
        <p className="font-body text-sm leading-6 text-muted">Your current cart belongs to another restaurant. Clear it and add this item instead?</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={cancelRestaurantSwitch}>
            Keep Cart
          </Button>
          <Button onClick={onConfirmSwitch}>Clear & Add</Button>
        </div>
      </Modal>
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? "flex items-center justify-between font-display text-lg font-bold" : "flex items-center justify-between"}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
