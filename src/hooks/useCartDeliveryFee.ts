import { useEffect } from "react";
import { getDeliveryDistance } from "../api/config";
import { useCartStore } from "../stores/cartStore";
import { useFeeStore } from "../stores/feeStore";
import { useLocationStore } from "../stores/locationStore";

export function useCartDeliveryFee() {
  const restaurantLocation = useCartStore((state) => state.items[0]?.restaurantLocation);
  const userLocation = useLocationStore((state) => state.location);
  const setDeliveryDistance = useFeeStore((state) => state.setDeliveryDistance);
  const resetDeliveryData = useFeeStore((state) => state.resetDeliveryData);

  useEffect(() => {
    if (!restaurantLocation || !userLocation) {
      resetDeliveryData();
      return;
    }

    let active = true;

    void getDeliveryDistance(
      userLocation.userLat,
      userLocation.userLng,
      restaurantLocation.userLat,
      restaurantLocation.userLng
    )
      .then((response) => {
        if (active) {
          setDeliveryDistance(response.data.distanceKm);
        }
      })
      .catch(() => {
        if (active) {
          resetDeliveryData();
        }
      });

    return () => {
      active = false;
    };
  }, [restaurantLocation, resetDeliveryData, setDeliveryDistance, userLocation]);
}
