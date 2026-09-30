import type { MenuItem, RestaurantMenuItem } from "../types";

const CLOUDINARY_BASE = "https://res.cloudinary.com/dg1ru4pad/image/upload";
const DEFAULT_IMAGE = `${CLOUDINARY_BASE}/v1790347721/no_matching_image_af5qhv.webp`;

// English and Amharic aliases for each supplied image.
const candidates: Array<{ keywords: string[]; path: string }> = [
  { keywords: ["pancakes", "pancake", "pan cake", "pan cakes", "ፓንኬክ", "ፓን ኬክ"], path: "v1790693791/Pancakes_qhu3la.webp" },
  { keywords: ["egg sauce", "eggs sauce", "enkulal sauce", "እንቁላል ሶስ", "እንቁላል ሶሶ", "እንቁላል በሶስ"], path: "v1790693791/Egg_Sauce_mamne5.webp" },
  { keywords: ["chechebsa b enkulal", "chechebsa be enkulal", "chechebsa with egg", "chechebsa with eggs", "egg chechebsa", "chechebsa egg", "ጨጨብሳ በእንቁላል", "ጨጨብሳ በ እንቁላል", "ጨጨብሳ ከእንቁላል ጋር", "ጨጨብሳ እንቁላል"], path: "v1790693790/Chechebsa_b_enkulal_pn3gzb.webp" },
  { keywords: ["chechebsa", "chechebesa", "ጨጨብሳ"], path: "v1790693791/Chechebsa_vc20uq.webp" },
  { keywords: ["special omelet", "special omelette", "special omelett", "ስፔሻል ኦምሌት", "ልዩ ኦምሌት", "ስፔሻል ኦምለት", "ልዩ ኦምለት"], path: "v1790693791/special_omelet_zetvvd.webp" },
  { keywords: ["omelet", "omelette", "omelett","omlet", "ኦምሌት", "ኦምለት"], path: "v1790693791/omelet_eul7d8.webp" },
  { keywords: ["ful", "foul", "ful medames", "ፉል"], path: "v1790693790/%E1%8D%89%E1%88%8D_Ful_za7vlr.webp" },
  { keywords: ["veggie burger", "vegetable burger", "vegetarian burger", "ቬጂ በርገር", "የአትክልት በርገር", "አትክልት በርገር", "የጾም በርገር", "የፆም በርገር"], path: "v1790347721/Veggie_Burger_rer8gw.webp" },
  { keywords: ["cheese burger", "cheeseburger", "ቺዝ በርገር", "የአይብ በርገር", "አይብ በርገር"], path: "v1790347722/cheese_burger_zvbgwg.webp" },
  { keywords: ["wrap shawarma", "wrap shwarma", "shawarma", "shwarma", "wrap", "wraps", "wrape", "wrapes", "ሻዋርማ", "ሽዋርማ", "ራፕ"], path: "v1790347722/wrap_shwarma_rhvuvr.webp" },
  { keywords: ["country mojito", "mojito", "ካንትሪ ሞሂቶ", "ሞሂቶ", "ሞጂቶ"], path: "v1790347722/Country_Mojito_yauaa8.webp" },
  { keywords: ["boxegna puff cacke", "boxegna puff cake", "boxegna", "buxegna", "puff cake", "puff pastry", "ቦክሰኛ", "ቦክስኛ", "ቡክሰኛ", "ፓፍ ኬክ"], path: "v1790347721/boxegna_puff_cacke_xlahzn.webp" },
  { keywords: ["chicken burger", "chicken burner", "የዶሮ በርገር", "ዶሮ በርገር", "ቺክን በርገር"], path: "v1790345611/chicken_burner_srfwet.webp" },
  { keywords: ["beef burger", "የበሬ በርገር", "የስጋ በርገር", "ስጋ በርገር", "ቢፍ በርገር"], path: "v1790345611/beef_burger_xtaxpz.webp" },
  { keywords: ["french fries", "french frise", "fries", "chips", "ፍሬንች ፍራይስ", "ድንች ጥብስ", "ቺፕስ"], path: "v1790345605/french_frise_ebwtem.webp" },
  { keywords: ["special tibs", "special tibes", "ስፔሻል ጥብስ", "ልዩ ጥብስ"], path: "v1790345606/special_Tibs_npbjjl.webp" },
  { keywords: ["tibs", "tibes", "ጥብስ"], path: "v1790345607/tibs_qaktow.webp" },
  { keywords: ["rice", "ሩዝ"], path: "v1790345606/Rice_eeuykv.webp" },
  { keywords: ["kitfo", "ክትፎ"], path: "v1790345605/kitfo_fycqhe.webp" },
  { keywords: ["english cake", "እንግሊዝ ኬክ", "ኢንግሊሽ ኬክ", "እንግሊሽ ኬክ"], path: "v1790345605/english_cake_tekorach_jnednk.webp" },
  { keywords: ["enkulal firfir", "enkulal fir fir", "Scranble ", "enkulal firfer", "enkulal", "egg firfir", "egg fir fir", "scrambled eggs", "እንቁላል ፍርፍር", "እንቁላል ፍር ፍር"], path: "v1790345605/enkulal_firfir_imyqcg.webp" },
  { keywords: ["derkosh firfir", "derkosh fir fir", "derkosh", "dirkosh", "ድርቆሽ", "ደርቆሽ"], path: "v1790345602/derkosh_firfir_yuxctn.webp" },
  { keywords: ["firfir", "fir fir", "firfer", "ፍርፍር", "ፍር ፍር"], path: "v1790345602/Firfir_n1byv5.webp" },
  { keywords: ["gomen wat", "gomen wot", "gomen", "ጎመን ወጥ", "ጎመን"], path: "v1790345605/Gomen_Wat_yetq8s.webp" },
  { keywords: ["beyaynet", "beyaynetu", "beyayenetu", "beyainatu", "bayenat", "በያይነት", "በየአይነት", "በየዓይነት"], path: "v1790345604/beyaynet_iidpiy.webp" },
  { keywords: ["pizza", "ፒዛ", "vegetable pizza", "veggie pizza", "vegetarian pizza", "የአትክልት ፒዛ", "አትክልት ፒዛ", "የፆም ፒዛ", "የጾም ፒዛ", "ፆም ፒዛ", "ጾም ፒዛ"], path: "v1790345604/vegetable_pizza_gurvxn.webp" },
  { keywords: ["tuna pizza", "ቱና ፒዛ", "ቱና ፒያዛ"], path: "v1790345602/Tuna_Pizza_xey1ne.webp" },
  { keywords: ["pasta", "spaghetti", "macaroni", "ፓስታ", "ፓስተ", "ስፓጌቲ", "ማካሮኒ"], path: "v1790345604/pasta_uhfrsn.webp" },
  { keywords: ["cake", "ኬክ", "small cake", "cake pieces", "cake slice", "piece of cake", "ትንሽ ኬክ", "ቁራጭ ኬክ", "ኬክ ቁራጭ", "ኬክ ተቆራጭ"], path: "v1790345604/small_cake_pisces_kfb71r.webp" },
  { keywords: ["baklava", "baklawa", "ባቅላቫ", "ባክላቫ", "በቅላባ", "ባክላዋ"], path: "v1790345604/baklava_rb9v7n.webp" },
  { keywords: ["shiro", "ሽሮ"], path: "v1790345603/shiro_bkq1pi.webp" },
  { keywords: ["tomato salad", "የቲማቲም ሰላጣ", "ቲማቲም ሰላጣ", "ቲማቲም ቁርጥ"], path: "v1790345603/tomato_Salad_lkpfpo.webp" },
  { keywords: ["dulet", "ዱለት"], path: "v1790345602/dulet_cdtgtr.webp" },
  { keywords: ["salad", "ሰላጣ", "ሳላድ"], path: "v1790345602/salad_nkyu60.webp" },
  { keywords: ["burger", "burgers", "በርገር"], path: "v1790347721/burger_sfk4b2.webp" },
  { keywords: ["Sanbusa"], path: "v1790347721/sambusa_fxbbsl.webp" },
];

function normalizeName(name: string): string {
  return name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function getFoodItemFallbackImage(item: { name?: string; category?: string; restaurantName?: string } | MenuItem | RestaurantMenuItem): string {
  // Use whole words in either language; categories and restaurant names can describe unrelated dishes.
  const name = normalizeName(item?.name ?? "");
  if (!name) return DEFAULT_IMAGE;

  const searchableName = ` ${name} `;
  let bestPath: string | undefined;
  let bestScore = 0;

  for (const { keywords, path } of candidates) {
    for (const keyword of keywords) {
      const normalizedKeyword = normalizeName(keyword);
      if (name === normalizedKeyword) return `${CLOUDINARY_BASE}/${path}`;

      // Match complete aliases only: "tuna" alone must not select "tuna pizza".
      // Explicit dish aliases (wrap, burger, salad, etc.) still allow common-word matches.
      if (!searchableName.includes(` ${normalizedKeyword} `)) continue;
      const score = normalizedKeyword.split(" ").length;

      if (score > bestScore) {
        bestScore = score;
        bestPath = path;
      }
    }
  }

  return bestPath ? `${CLOUDINARY_BASE}/${bestPath}` : DEFAULT_IMAGE;
}
