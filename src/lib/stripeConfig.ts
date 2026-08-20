import { loadStripe, type Stripe } from "@stripe/stripe-js";

let stripePromise: Promise<Stripe | null> | null = null;
let stripePromiseKey: string | null = null;

export function getStripePublishableKey(): string | null {
  const injected = document.documentElement.dataset.stripePk?.trim();
  if (injected) {
    return injected;
  }

  const envKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY?.trim();
  return envKey || null;
}

export function getStripePromise() {
  const publishableKey = getStripePublishableKey();
  if (!publishableKey) {
    return null;
  }

  if (!stripePromise || stripePromiseKey !== publishableKey) {
    stripePromise = loadStripe(publishableKey);
    stripePromiseKey = publishableKey;
  }

  return stripePromise;
}
