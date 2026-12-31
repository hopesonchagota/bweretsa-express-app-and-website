// Bundled product catalogue & categories built ONLY from the owner's uploaded photos.
// All photos are compressed (1.1 MB total) for fast loading on mobile data.
// Note: NO prices are shown here — pricing is halfway transport (negotiable).
// Note: Charcoal/makala and firewood are intentionally excluded.

export const DEFAULT_CATEGORIES = [
  { id: 'cat-audio', name: 'Electronics & Audio', image_url: 'products/cat-audio.jpg', sort: 1, active: true, match: /electr|audio|phone|head|tech|gadget/i },
  { id: 'cat-food', name: 'Food & Groceries', image_url: 'products/cat-food.jpg', sort: 2, active: true, match: /food|grocer|oil|flour|pantry/i },
  { id: 'cat-agri', name: 'Agricultural Produce', image_url: 'products/cat-agri.jpg', sort: 3, active: true, match: /agri|farm|produce|veg|fresh/i },
  { id: 'cat-house', name: 'House Products', image_url: 'products/cat-house.jpg', sort: 4, active: true, match: /house|home|kitchen|utensil|gas|clean/i },
  { id: 'cat-student', name: 'Student Essentials', image_url: 'products/cat-student.jpg', sort: 5, active: true, match: /student|room|decor|neon|study|dorm|stationer/i },
  { id: 'cat-fashion', name: 'Jerseys & Fashion', image_url: 'products/cat-fashion.jpg', sort: 6, active: true, match: /jersey|fashion|cloth|sport|wear|slide/i },
];

export const DEFAULT_PRODUCTS = [
  // --- Electronics & Audio ---
  {
    id: 'local-oraimo-accessories',
    category_id: 'cat-audio',
    name: 'Oraimo Phone Accessories',
    description: 'Original Oraimo power banks, fast chargers, USB cables, earbuds, speakers, and smartwatches — tell us what you need in the order note!',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/oraimo-accessories.jpg',
    sort: 1,
    featured: true,
    match: /oraimo\s*accessor|phone\s*accessor|power\s*bank|charger/i,
  },
  {
    id: 'local-wireless-headsets',
    category_id: 'cat-audio',
    name: 'Wireless Headsets',
    description: 'Over-ear wireless Bluetooth headsets in multiple colours — great for lectures, music, calls, and gaming.',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/wireless-headsets.jpg',
    sort: 2,
    featured: true,
    match: /wireless\s*head|headset|headphone/i,
  },
  {
    id: 'local-earphones',
    category_id: 'cat-audio',
    name: 'Oraimo Wired Earphones',
    description: 'Deep-bass in-ear wired earphones (3.5mm jack) with clear microphone for everyday phone and laptop use.',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/earphones.jpg',
    sort: 3,
    featured: false,
    match: /oraimo|wired\s*earphone|earphone/i,
  },
  {
    id: 'local-earpods',
    category_id: 'cat-audio',
    name: 'Wireless EarPods',
    description: 'Compact Bluetooth EarPods with rechargeable charging case — crisp sound for students and commuters.',
    unit: 'pair',
    market: 'town',
    availability: 'available',
    image_url: 'products/earpods.jpg',
    sort: 4,
    featured: true,
    match: /earpod|airpod|earbud/i,
  },
  {
    id: 'local-neon-lights',
    category_id: 'cat-audio',
    name: 'Neon LED Lights (5M 12V)',
    description: 'Brand-new 5m 12V Neon LED flex strip light sealed in retail packaging with power adapter — available in different colours.',
    unit: 'pack',
    market: 'town',
    availability: 'available',
    image_url: 'products/neon-led-5m.jpg',
    sort: 5,
    featured: true,
    match: /neon|led\s*strip/i,
  },

  // --- Food & Groceries ---
  {
    id: 'local-cooking-oil',
    category_id: 'cat-food',
    name: 'Kukoma Cooking Oil (2L)',
    description: 'Fortified pure vegetable cooking oil (2 litre bottle), bought fresh from Lilongwe Town.',
    unit: 'bottle',
    market: 'town',
    availability: 'available',
    image_url: 'products/cooking-oil.jpg',
    sort: 6,
    featured: true,
    match: /cooking\s*oil|kukoma|mafuta/i,
  },
  {
    id: 'local-peanut-butter',
    category_id: 'cat-food',
    name: 'Classic Peanut Butter (400g)',
    description: 'Extra smooth peanut butter (400g jar) — tasty for breakfast, bread, porridge, and relish.',
    unit: 'jar',
    market: 'town',
    availability: 'available',
    image_url: 'products/peanut-butter.jpg',
    sort: 7,
    featured: true,
    match: /peanut\s*butter/i,
  },
  {
    id: 'local-honey',
    category_id: 'cat-food',
    name: 'Natural Honey',
    description: 'Pure golden honey in sealed jars — sweet for tea, bread, and everyday wellness.',
    unit: 'jar',
    market: 'town',
    availability: 'available',
    image_url: 'products/honey.jpg',
    sort: 8,
    featured: false,
    match: /\bhoney\b/i,
  },
  {
    id: 'local-bonya',
    category_id: 'cat-food',
    name: 'Bonya (Smoked Dried Fish)',
    description: 'Quality smoked dried bonya fish packed for quick, tasty meals at home or on campus.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/bonya-fish.jpg',
    sort: 9,
    featured: true,
    match: /bonya|dried\s*fish|smoke.*fish/i,
  },
  {
    id: 'local-soya-pieces',
    category_id: 'cat-food',
    name: 'Soya Pieces (Tumba)',
    description: 'Bulk and packeted soya pieces — an affordable, protein-rich everyday staple for students and families.',
    unit: 'packet',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/soya-pieces.jpg',
    sort: 10,
    featured: true,
    match: /soya|tumba|thumba/i,
  },
  {
    id: 'local-rice',
    category_id: 'cat-food',
    name: 'Rice',
    description: 'Clean local Malawi white rice bought fresh by the kg or sack from Mitundu Market and Town.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/rice.jpg',
    sort: 11,
    featured: false,
    match: /\brice\b/i,
  },

  // --- Agricultural Produce ---
  {
    id: 'local-irish-potatoes',
    category_id: 'cat-agri',
    name: 'Irish Potatoes',
    description: 'Fresh, firm Irish potatoes sourced straight by bucket or kg from Mitundu Market — great for chips, mash, and stews.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/irish-potatoes-real.jpg',
    sort: 12,
    featured: true,
    match: /irish\s*potato/i,
  },
  {
    id: 'local-tomatoes',
    category_id: 'cat-agri',
    name: 'Fresh Tomatoes',
    description: 'Ripe, juicy red tomatoes picked fresh from Mitundu Market — sold by bucket, plate, or kg.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/tomatoes-real.jpg',
    sort: 13,
    featured: true,
    match: /tomato/i,
  },
  {
    id: 'local-red-beans',
    category_id: 'cat-agri',
    name: 'Red Beans',
    description: 'Clean, dry red kidney beans from Mitundu Market — great everyday protein for hostels and homes.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/red-beans.jpg',
    sort: 14,
    featured: false,
    match: /\bbeans?\b/i,
  },

  // --- House Products ---
  {
    id: 'local-extension-plug',
    category_id: 'cat-house',
    name: 'Extension Plug (6-Way Power Strip)',
    description: '6-socket UK-style extension cord with individual switches — essential for hostels, homes, and offices.',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/extension-plug-real.jpg',
    sort: 15,
    featured: false,
    match: /extension|power\s*strip|multi.*socket/i,
  },
  {
    id: 'local-cleaning-cloths',
    category_id: 'cat-house',
    name: 'Microfiber Cleaning Cloths',
    description: 'Soft, absorbent multi-colour cleaning and dish cloths for kitchens, desks, tables, and gadgets.',
    unit: 'pack',
    market: 'town',
    availability: 'available',
    image_url: 'products/cleaning-cloths.jpg',
    sort: 16,
    featured: false,
    match: /cloth|towel|microfiber/i,
  },
  {
    id: 'local-bath-gloves',
    category_id: 'cat-house',
    name: 'Exfoliating Bath Gloves',
    description: 'Reusable textured bath and shower scrub gloves for clean, refreshed skin.',
    unit: 'pair',
    market: 'town',
    availability: 'available',
    image_url: 'products/bath-gloves.jpg',
    sort: 17,
    featured: false,
    match: /bath\s*glove|exfoliat|scrub\s*glove/i,
  },

  // --- Student Essentials ---
  {
    id: 'local-umbrellas',
    category_id: 'cat-student',
    name: 'Folding Umbrellas',
    description: 'Compact, sturdy folding umbrellas in assorted colours (purple, maroon, navy, black) — ideal for the rainy season on campus.',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/umbrellas.jpg',
    sort: 18,
    featured: false,
    match: /umbrella/i,
  },
  {
    id: 'local-a4-paper',
    category_id: 'cat-student',
    name: 'A4 Printing Paper',
    description: 'Clean white A4 sheets or full reams for assignments, reports, and campus printing.',
    unit: 'ream',
    market: 'town',
    availability: 'available',
    image_url: 'products/a4-paper.jpg',
    sort: 19,
    featured: false,
    match: /a4|printing\s*paper|ream/i,
  },

  // --- Jerseys & Fashion ---
  {
    id: 'local-football-jerseys',
    category_id: 'cat-fashion',
    name: 'Football Club Jerseys',
    description: 'Popular club jerseys including Man United, Liverpool, Chelsea, and Arsenal styles — tell us your team and size in the order note!',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/football-jerseys-real.jpg',
    sort: 20,
    featured: true,
    match: /jersey|football\s*shirt|liverpool|chelsea|arsenal|man\s*utd/i,
  },
  {
    id: 'local-slides',
    category_id: 'cat-fashion',
    name: 'Slides (Sandals)',
    description: 'Comfortable everyday slides in multiple colours and stripe styles — tell us your preferred colour and shoe size in the order note!',
    unit: 'pair',
    market: 'town',
    availability: 'available',
    image_url: 'products/slides.jpg',
    sort: 21,
    featured: true,
    match: /\bslides?\b|slipper|sandal/i,
  },
].map((p) => ({ ...p, active: true, is_catalog: true }));

const BANNED_ITEM = /\b(charcoal|makala|firewood|nkhuni)\b/i;

export function findCatalogProduct(id) {
  return DEFAULT_PRODUCTS.find((p) => p.id === id) || null;
}

export function findCatalogCategory(id) {
  return DEFAULT_CATEGORIES.find((c) => c.id === id) || null;
}

/**
 * Merges live Supabase categories & products with the bundled catalogue.
 * - Filters out forbidden items (charcoal/makala, firewood).
 * - Fills in missing image_url on matching DB rows so real owner photos always show.
 * - Appends bundled categories & products not already present in DB without duplicating.
 */
export function mergeCatalogue(dbCats = [], dbProds = []) {
  const safeDbCats = (dbCats || []).filter((c) => c && c.active !== false);
  const safeDbProds = (dbProds || []).filter(
    (p) => p && p.active !== false && !BANNED_ITEM.test(p.name || '')
  );

  // Map each default category id -> actual category id to use (DB id if matched, else default id)
  const catIdMap = new Map();
  const usedDefaultCats = new Set();

  const categories = safeDbCats.map((c) => {
    const def = DEFAULT_CATEGORIES.find((d) => !usedDefaultCats.has(d.id) && d.match.test(c.name || ''));
    if (def) {
      usedDefaultCats.add(def.id);
      catIdMap.set(def.id, c.id);
      return { ...c, image_url: c.image_url || def.image_url };
    }
    return c;
  });

  for (const d of DEFAULT_CATEGORIES) {
    if (!usedDefaultCats.has(d.id)) {
      catIdMap.set(d.id, d.id);
      categories.push({ id: d.id, name: d.name, image_url: d.image_url, sort: d.sort, active: true, is_catalog: true });
    }
  }
  categories.sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99));

  // Merge products, avoiding duplicates when a DB row matches a bundled item
  const usedDefaultProds = new Set();
  const products = safeDbProds.map((p) => {
    const def = DEFAULT_PRODUCTS.find((d) => !usedDefaultProds.has(d.id) && d.match.test(p.name || ''));
    if (def) {
      usedDefaultProds.add(def.id);
      return {
        ...p,
        image_url: p.image_url || def.image_url,
        description: p.description || def.description,
        featured: def.featured,
      };
    }
    // Fallback photo for starter "Electrical equipment" or any DB item missing image_url
    if (!p.image_url) {
      const catDef = categories.find((c) => c.id === p.category_id);
      const fallbackImg = /electr/i.test(p.name || '') ? 'products/cat-audio.jpg' : (catDef && catDef.image_url) || '';
      return fallbackImg ? { ...p, image_url: fallbackImg } : p;
    }
    return p;
  });

  for (const d of DEFAULT_PRODUCTS) {
    if (!usedDefaultProds.has(d.id)) {
      products.push({
        id: d.id,
        category_id: catIdMap.get(d.category_id) || d.category_id,
        name: d.name,
        description: d.description,
        unit: d.unit,
        market: d.market,
        availability: d.availability,
        image_url: d.image_url,
        sort: d.sort,
        active: true,
        featured: d.featured,
        is_catalog: true,
      });
    }
  }

  return { categories, products };
}
