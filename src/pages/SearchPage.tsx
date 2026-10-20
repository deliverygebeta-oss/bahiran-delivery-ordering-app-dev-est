import { ArrowLeft, Search, X } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/shared/EmptyState";
import { ErrorState } from "../components/shared/ErrorState";
import { RestaurantCard, RestaurantCardSkeleton } from "../components/shared/RestaurantCard";
import { findRestaurants, getRestaurants } from "../api/restaurants";
import { apiMessage } from "../lib/utils";
import type { Restaurant } from "../types";

const RECENT_SEARCHES_KEY = "bahiran-recent-restaurant-searches";
const SEARCH_LIMIT = 10;

function readRecentSearches() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

function saveRecentSearches(searches: string[]) {
  localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(searches.slice(0, 8)));
}

export function SearchPage() {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const heading = submittedQuery ? `Results for "${submittedQuery}"` : "Restaurants";

  async function loadDefaultRestaurants() {
    setIsLoading(true);
    setError(null);
    setSubmittedQuery("");

    try {
      const response = await getRestaurants({ limit: SEARCH_LIMIT });
      setRestaurants(response.data);
    } catch (requestError) {
      setError(apiMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }

  async function submitSearch(searchValue: string) {
    const nextQuery = searchValue.trim();
    if (!nextQuery) {
      await loadDefaultRestaurants();
      return;
    }

    setIsLoading(true);
    setError(null);
    setSubmittedQuery(nextQuery);

    try {
      const response = await findRestaurants({ q: nextQuery, limit: SEARCH_LIMIT, page: 1 });
      setRestaurants(response.data);
      setRecentSearches((current) => {
        const next = [nextQuery, ...current.filter((entry) => entry.toLowerCase() !== nextQuery.toLowerCase())];
        saveRecentSearches(next);
        return next.slice(0, 8);
      });
    } catch (requestError) {
      setError(apiMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitSearch(query);
  }

  function clearQuery() {
    setQuery("");
    void loadDefaultRestaurants();
  }

  useEffect(() => {
    void loadDefaultRestaurants();
  }, []);

  const hasRecentSearches = useMemo(() => recentSearches.length > 0, [recentSearches]);

  return (
    <div className="min-h-dvh bg-white pb-24">
      <header className="sticky top-0 z-20 border-b border-line/60 bg-white/95 px-5 pb-3 pt-[calc(var(--app-safe-top)+0.75rem)] backdrop-blur">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-coffee focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            aria-label="Back home"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <form className="relative min-w-0 flex-1" onSubmit={handleSubmit}>
            {/* <img src="public\images\tab_icon(2).webp" alt="Bahiran Delivery" className="h-12 w-12 rounded-full object-contain" /> */}
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search restaurants..."
              className="h-12 w-full rounded-2xl border border-line/80 bg-white py-3 pl-12 pr-11 font-body text-base font-semibold text-ink outline-none placeholder:text-muted/80 focus:border-gold focus:ring-4 focus:ring-gold/20"
              autoFocus
            />
            {query ? (
              <button
                type="button"
                className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full bg-cream-2 text-muted"
                onClick={clearQuery}
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </form>
        </div>
      </header>

      <main className="space-y-6 px-5 pt-5">
        {hasRecentSearches ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-coffee-dark">Recent searched</h2>
              <button
                className="font-body text-xs font-bold text-muted"
                onClick={() => {
                  setRecentSearches([]);
                  saveRecentSearches([]);
                }}
              >
                Clear
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {recentSearches.map((entry) => (
                <button
                  key={entry}
                  className="h-9 shrink-0 rounded-full bg-cream-2 px-4 font-body text-xs font-bold text-coffee-dark"
                  onClick={() => {
                    setQuery(entry);
                    void submitSearch(entry);
                  }}
                >
                  {entry}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section className="space-y-4">
          <h1 className="font-display text-xl font-bold text-coffee-dark">{heading}</h1>
          {isLoading ? (
            <div className="grid gap-4">
              {Array.from({ length: 5 }, (_, index) => <RestaurantCardSkeleton key={index} />)}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={() => (submittedQuery ? void submitSearch(submittedQuery) : void loadDefaultRestaurants())} />
          ) : restaurants.length ? (
            <div className="grid gap-4">
              {restaurants.map((restaurant) => (
                <RestaurantCard key={restaurant._id} restaurant={restaurant} />
              ))}
            </div>
          ) : (
            <EmptyState title="No restaurants found" message="Try another restaurant name or browse nearby restaurants." />
          )}
        </section>
      </main>
    </div>
  );
}
