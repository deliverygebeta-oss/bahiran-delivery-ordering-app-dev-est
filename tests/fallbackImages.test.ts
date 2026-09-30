import { expect, test } from "bun:test";
import { getFoodItemFallbackImage } from "../src/lib/fallbackImages";

test.each([
  ["Tuna Wrape", "wrap_shwarma_rhvuvr.webp"],
  ["Tuna Wrap", "wrap_shwarma_rhvuvr.webp"],
  ["Chicken Wraps", "wrap_shwarma_rhvuvr.webp"],
  ["Beef Wrapes", "wrap_shwarma_rhvuvr.webp"],
  ["ቱና ራፕ", "wrap_shwarma_rhvuvr.webp"],
  ["Tuna Salad", "salad_nkyu60.webp"],
  ["Tuna Burger", "burger_sfk4b2.webp"],
  ["Chicken Pasta", "pasta_uhfrsn.webp"],
  ["Chocolate Cake", "small_cake_pisces_kfb71r.webp"],
  ["House Tuna Pizza", "Tuna_Pizza_xey1ne.webp"],
  ["Tuna Pizza", "Tuna_Pizza_xey1ne.webp"],
  ["ቱና ፒዛ", "Tuna_Pizza_xey1ne.webp"],
  ["Grilled Chicken Burger", "chicken_burner_srfwet.webp"],
  ["የዶሮ በርገር", "chicken_burner_srfwet.webp"],
  ["Derkosh Firfir", "derkosh_firfir_yuxctn.webp"],
  ["እንቁላል ፍርፍር", "enkulal_firfir_imyqcg.webp"],
  ["ድንች ጥብስ", "french_frise_ebwtem.webp"],
  ["Special Tibs", "special_Tibs_npbjjl.webp"],
  ["Tomato Salad", "tomato_Salad_lkpfpo.webp"],
  ["  TUNA_wrape! ", "wrap_shwarma_rhvuvr.webp"],
])("%s uses the matching dish image", (name, filename) => {
  expect(getFoodItemFallbackImage({ name })).toEndWith(`/${filename}`);
});

test.each([
  "Tuna", "Tuna Sandwich", "Chicken Soup", "Roasted Beef", "ቱና", "ዶሮ",
  "Special Mystery", "Coffee", "Priceless", "", "   ",
])("%s uses the default instead of an unrelated ingredient match", (name) => {
  expect(getFoodItemFallbackImage({ name })).toEndWith("/no_matching_image_af5qhv.webp");
});

test("category and restaurant name cannot select an unrelated dish", () => {
  expect(getFoodItemFallbackImage({
    name: "Unknown", category: "Pizza", restaurantName: "Tuna Pizza Palace",
  })).toEndWith("/no_matching_image_af5qhv.webp");
  expect(getFoodItemFallbackImage({})).toEndWith("/no_matching_image_af5qhv.webp");
});
