import type { MenuItem, RestaurantMenuItem } from "../types";

export function getFoodItemFallbackImage(item: { name?: string; category?: string; restaurantName?: string } | MenuItem | RestaurantMenuItem): string | undefined {
  const searchableText = `${item?.name ?? ""} ${item?.category ?? ""} ${"restaurantName" in item ? item.restaurantName ?? "" : ""}`.toLowerCase();

  const candidates: Array<{ keywords: string[]; src: string }> = [
    { keywords: ["seafood"], src: "/images/Seafood.webp" },
    { keywords: ["breakfast"], src: "/images/Breakfast.webp" },
    { keywords: ["burger", "burgers"], src: "/images/burgers.webp" },
    { keywords: ["fries", "chips" , "french fries"], src: "/images/French Fries.webp" },
    { keywords: ["chicken"], src: "/images/chicken.webp" },
    { keywords: ["coffee", "latte", "espresso", "cappuccino", "hot drink"], src: "/images/Coffee  Hot Drinks.webp" },
    { keywords: ["dessert", "cake", "sweet", "pastry"], src: "/images/Desserts  Cake.webp" },
    { keywords: ["drink", "drinks", "beverage", "juice", "soda", "cola", "smoothie", "shake", "tea", "water"], src: "/images/Drinks  Juice.webp" },
    { keywords: ["ethiopian", "beyaynet", "bayenat", "injera", "wat", "wot", "kitfo", "shiro", "tibs", "doro"], src: "/images/Ethiopian food ,beyaynet.webp" },
    { keywords: ["pasta", "spaghetti", "macaroni", "lasagna", "fettuccine"], src: "/images/pasta.webp" },
    { keywords: ["pizza"], src: "/images/pizza.webp" },
    { keywords: ["rice"], src: "/images/Rice.webp" },
    { keywords: ["salad"], src: "/images/salad.webp" },
    { keywords: ["sandwich"], src: "/images/sandwich.webp" },
  ];

  for (const candidate of candidates) {
    if (candidate.keywords.some((keyword) => searchableText.includes(keyword))) {
      return candidate.src;
    }
  }

  return undefined;
}
