import { ArrowLeft, ArrowRight, BadgePercent, Bike, Car, CheckCircle2, ChevronDown, HandCoins, LocateFixed, MapPin, PackageCheck, ShoppingBag, Store, Table2 ,HandPlatter, X  } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { useProfile } from "../../hooks/useProfile";
import { calculateDeliveryFee, cn, money } from "../../lib/utils";
import { placeOrder, type PlaceOrderPayload } from "../../services/orderSocket";
import { useCartStore } from "../../stores/cartStore";
import { useLocationStore, type UserLocation } from "../../stores/locationStore";
import { useFeeStore } from "../../stores/feeStore";
import type { OrderType } from "../../stores/orderStore";



type GoogleAutocompletePrediction = {
  place_id: string;
  description: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
};

type GoogleAutocompleteService = {
  getPlacePredictions: (
    request: {
      input: string;
      componentRestrictions?: { country: string | string[] };
      types?: string[];
      sessionToken?: unknown;
    },
    callback: (predictions: GoogleAutocompletePrediction[] | null, status: string) => void
  ) => void;
};

type GooglePlacesService = {
  getDetails: (
    request: { placeId: string; fields: string[]; sessionToken?: unknown },
    callback: (
      place: {
        formatted_address?: string;
        name?: string;
        geometry?: { location?: { lat: () => number; lng: () => number } };
      } | null,
      status: string
    ) => void
  ) => void;
};

type GoogleMapsNamespace = {
  maps: {
    places: {
      AutocompleteService: new () => GoogleAutocompleteService;
      PlacesService: new (container: HTMLElement) => GooglePlacesService;
      AutocompleteSessionToken: new () => unknown;
      PlacesServiceStatus: {
        OK: string;
        ZERO_RESULTS: string;
      };
    };
  };
} & GoogleIdentityAccountsNamespace;

declare global {
  interface Window {
    google?: GoogleMapsNamespace;
    __googleMapsPlacesPromise?: Promise<void>;
  }
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const GOOGLE_MAPS_SCRIPT_ID = "google-maps-places-script";

async function loadGoogleMapsPlaces(): Promise<void> {
  if (window.__googleMapsPlacesPromise) {
    return window.__googleMapsPlacesPromise;
  }

  window.__googleMapsPlacesPromise = new Promise((resolve, reject) => {
    if (window.google?.maps?.places) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places`;
    script.async = true;
    script.defer = true;

    script.onload = () => resolve();
    script.onerror = () => {
      reject(new Error("Failed to load Google Maps API"));
      window.__googleMapsPlacesPromise = undefined;
    };

    document.head.appendChild(script);
  });

  return window.__googleMapsPlacesPromise;
}

export function AddressAutocompleteInput({
  label,
  value,
  onChange,
  onPlaceSelect,
  placeholder,
  error,
  className,
  inputRef
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onPlaceSelect: (place: { address: string; location: UserLocation }) => void;
  placeholder?: string;
  error?: string | null;
  className?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const [predictions, setPredictions] = useState<GoogleAutocompletePrediction[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [placesAvailable, setPlacesAvailable] = useState(Boolean(GOOGLE_MAPS_API_KEY));
  const autocompleteServiceRef = useRef<GoogleAutocompleteService | null>(null);
  const placesServiceRef = useRef<GooglePlacesService | null>(null);
  const sessionTokenRef = useRef<unknown>(null);
  const requestIdRef = useRef(0);
  const inputId = label.replace(/\s+/g, "-").toLowerCase();

  useEffect(() => {
    const query = value.trim();
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!query || query.length < 3 || !GOOGLE_MAPS_API_KEY) {
      setPredictions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        await loadGoogleMapsPlaces();
        if (!autocompleteServiceRef.current) {
          autocompleteServiceRef.current = new window.google!.maps.places.AutocompleteService();
        }
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new window.google!.maps.places.AutocompleteSessionToken();
        }

        autocompleteServiceRef.current.getPlacePredictions(
          {
            input: query,
            componentRestrictions: { country: "et" },
            types: ["geocode"],
            sessionToken: sessionTokenRef.current
          },
          (results, status) => {
            if (requestId !== requestIdRef.current) {
              return;
            }

            const okStatus = window.google?.maps.places.PlacesServiceStatus.OK;
            const emptyStatus = window.google?.maps.places.PlacesServiceStatus.ZERO_RESULTS;
            setPredictions(status === okStatus && results ? results : []);
            setIsOpen(status === okStatus && Boolean(results?.length));
            setIsSearching(false);

            if (status !== okStatus && status !== emptyStatus) {
              // console.warn("[places] autocomplete failed", status);
            }
          }
        );
      } catch (placesError) {
        if (requestId === requestIdRef.current) {
          // console.warn("[places] unavailable", placesError);
          setPlacesAvailable(false);
          setPredictions([]);
          setIsSearching(false);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [value]);

  async function selectPrediction(prediction: GoogleAutocompletePrediction) {
    try {
      await loadGoogleMapsPlaces();
      if (!placesServiceRef.current) {
        placesServiceRef.current = new window.google!.maps.places.PlacesService(document.createElement("div"));
      }

      placesServiceRef.current.getDetails(
        {
          placeId: prediction.place_id,
          fields: ["formatted_address", "geometry", "name"],
          sessionToken: sessionTokenRef.current
        },
        (place, status) => {
          const okStatus = window.google?.maps.places.PlacesServiceStatus.OK;
          if (status !== okStatus || !place?.geometry?.location) {
            toast.error("Unable to use that location. Please choose another result.");
            return;
          }

          onPlaceSelect({
            address: place.formatted_address || prediction.description,
            location: {
              userLat: place.geometry.location.lat(),
              userLng: place.geometry.location.lng()
            }
          });
          setPredictions([]);
          setIsOpen(false);
          sessionTokenRef.current = new window.google!.maps.places.AutocompleteSessionToken();
        }
      );
    } catch {
      toast.error("Location suggestions are unavailable right now.");
    }
  }

  return (
    <label className="relative block font-body text-sm font-semibold text-coffee-dark" htmlFor={inputId}>
      <span className="mb-2 block">{label}</span>
      <span className="relative block">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
          <MapPin className="h-5 w-5" />
        </span>
        <input
          id={inputId}
          ref={inputRef}
          className={cn(
            "h-14 w-full rounded-xl border bg-cream-2 px-4 pl-12 pr-12 font-body text-base text-ink outline-none transition placeholder:text-muted/80 focus:border-gold focus:ring-4 focus:ring-gold/20",
            error ? "animate-pulse border-red-600 ring-4 ring-red-200/80" : "border-line/80",
            className
          )}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => setIsOpen(Boolean(predictions.length))}
          onBlur={() => window.setTimeout(() => setIsOpen(false), 120)}
          placeholder={placeholder}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
        />
        {isSearching ? (
          <span className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-coffee/20 border-t-coffee" />
        ) : null}
      </span>
      {isOpen && predictions.length ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line/80 bg-white shadow-soft">
          {predictions.map((prediction) => (
            <button
              key={prediction.place_id}
              type="button"
              className="flex w-full items-start gap-3 border-b border-line/60 px-4 py-3 text-left transition last:border-b-0 hover:bg-cream-2 focus:bg-cream-2 focus:outline-none"
              onMouseDown={(event) => {
                event.preventDefault();
                void selectPrediction(prediction);
              }}
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-coffee" />
              <span className="min-w-0">
                <span className="block truncate font-body text-sm font-bold text-coffee-dark">
                  {prediction.structured_formatting?.main_text || prediction.description}
                </span>
                {prediction.structured_formatting?.secondary_text ? (
                  <span className="mt-0.5 block line-clamp-2 font-body text-xs font-semibold leading-5 text-muted">
                    {prediction.structured_formatting.secondary_text}
                  </span>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {!placesAvailable ? (
        <span className="mt-2 block font-body text-xs font-semibold text-muted">
          Location suggestions are unavailable. You can still type the address manually.
        </span>
      ) : null}
      {error ? (
        <span id={`${inputId}-error`} className="mt-1 block text-xs font-medium text-red-700">
          {error}
        </span>
      ) : null}
    </label>
  );
}
