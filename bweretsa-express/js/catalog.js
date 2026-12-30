// Bundled product catalogue & categories with local photos.
// Note: NO prices are shown here — pricing is halfway transport (negotiable).
// Note: Charcoal/makala and firewood are intentionally excluded.

export const DEFAULT_CATEGORIES = [
  { id: 'cat-audio', name: 'Electronics & Audio', image_url: 'products/cat-audio.jpg', sort: 1, active: true, match: /electr|audio|phone|head|tech|gadget/i },
  { id: 'cat-food', name: 'Food & Groceries', image_url: 'products/cat-food.jpg', sort: 2, active: true, match: /food|grocer|oil|flour|pantry/i },
  { id: 'cat-agri', name: 'Agricultural Produce & Tools', image_url: 'products/cat-agri.jpg', sort: 3, active: true, match: /agri|farm|produce|veg|fresh/i },
  { id: 'cat-house', name: 'House Products', image_url: 'products/cat-house.jpg', sort: 4, active: true, match: /house|home|kitchen|utensil|gas/i },
  { id: 'cat-student', name: 'Student Essentials', image_url: 'products/cat-student.jpg', sort: 5, active: true, match: /student|room|decor|neon|study|dorm/i },
  { id: 'cat-fashion', name: 'Jerseys & Fashion', image_url: 'products/cat-fashion.jpg', sort: 6, active: true, match: /jersey|fashion|cloth|sport|wear/i },
];

export const DEFAULT_PRODUCTS = [
  // --- Electronics & Audio (user-uploaded photos + power bank) ---
  {
    id: 'local-wireless-headsets',
    category_id: 'cat-audio',
    name: 'Wireless Headsets',
    description: 'Over-ear wireless Bluetooth headsets in multiple colours — great for lectures, music, calls, and gaming.',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/wireless-headsets.jpg',
    sort: 1,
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
    sort: 2,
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
    sort: 3,
    featured: true,
    match: /earpod|airpod|earbud/i,
  },
  {
    id: 'local-power-bank',
    category_id: 'cat-audio',
    name: 'Power Bank & USB Cable',
    description: 'High-capacity portable phone charger to keep your phone powered during classes and power cuts.',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/power-bank.jpg',
    sort: 4,
    featured: false,
    match: /power\s*bank|charger/i,
  },

  // --- Food & Groceries (user-uploaded photos + flour + rice/beans) ---
  {
    id: 'local-cooking-oil',
    category_id: 'cat-food',
    name: 'Kukoma Cooking Oil (2L)',
    description: 'Fortified pure vegetable cooking oil (2 litre bottle), bought fresh from Lilongwe Town.',
    unit: 'bottle',
    market: 'town',
    availability: 'available',
    image_url: 'products/cooking-oil.jpg',
    sort: 5,
    featured: true,
    match: /cooking\s*oil|kukoma|mafuta/i,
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
    sort: 6,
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
    sort: 7,
    featured: true,
    match: /soya|tumba|thumba/i,
  },
  {
    id: 'local-cooking-flour',
    category_id: 'cat-food',
    name: 'Cooking Flour',
    description: 'Fine wheat and baking flour for bread, mandazi, scones, and everyday cooking.',
    unit: 'kg',
    market: 'town',
    availability: 'available',
    image_url: 'products/cooking-flour.jpg',
    sort: 8,
    featured: false,
    match: /cooking\s*flour|wheat\s*flour|^flour$/i,
  },
  {
    id: 'local-rice-beans',
    category_id: 'cat-food',
    name: 'Rice & Red Beans',
    description: 'Clean local Malawi rice and dry red beans, sold per kg or bag from Mitundu Market and Town.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/rice-beans.jpg',
    sort: 9,
    featured: false,
    match: /rice\s*&\s*red\s*beans|red\s*beans/i,
  },

  // --- Agricultural Produce (user-uploaded Irish potatoes + tomatoes, sweet potatoes, onions, garlic) ---
  {
    id: 'local-irish-potatoes',
    category_id: 'cat-agri',
    name: 'Irish Potatoes',
    description: 'Fresh, firm Irish potatoes sourced straight from Mitundu Market — great for chips, mash, and stews.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/irish-potatoes.jpg',
    sort: 10,
    featured: true,
    match: /irish\s*potato/i,
  },
  {
    id: 'local-tomatoes',
    category_id: 'cat-agri',
    name: 'Fresh Tomatoes',
    description: 'Ripe, juicy red tomatoes picked fresh from Mitundu Market — sold by basket, plate, or kg.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/tomatoes.jpg',
    sort: 11,
    featured: true,
    match: /tomato/i,
  },
  {
    id: 'local-sweet-potatoes',
    category_id: 'cat-agri',
    name: 'Sweet Potatoes',
    description: 'Naturally sweet, fresh farm sweet potatoes (mbatata) — ideal for breakfast, boiling, or roasting.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/sweet-potatoes.jpg',
    sort: 12,
    featured: false,
    match: /sweet\s*potato|mbatata/i,
  },
  {
    id: 'local-onions',
    category_id: 'cat-agri',
    name: 'Onions (Red & Golden)',
    description: 'Crisp, aromatic red and golden onions for daily cooking and relish prep.',
    unit: 'kg',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/onions.jpg',
    sort: 13,
    featured: false,
    match: /onion/i,
  },
  {
    id: 'local-garlic',
    category_id: 'cat-agri',
    name: 'Fresh Garlic',
    description: 'Whole bulbs of fresh garlic with strong aroma — great for seasoning and flavouring meals.',
    unit: 'bundle',
    market: 'mitundu',
    availability: 'available',
    image_url: 'products/garlic.jpg',
    sort: 14,
    featured: false,
    match: /garlic/i,
  },

  // --- House Products (user-uploaded extension plug + gas + knives) ---
  {
    id: 'local-extension-plug',
    category_id: 'cat-house',
    name: 'Extension Plug (Power Strip)',
    description: 'Multi-socket UK-style extension cord with power switch — essential for hostels, homes, and offices.',
    unit: 'piece',
    market: 'town',
    availability: 'available',
    image_url: 'products/extension-plug.jpg',
    sort: 15,
    featured: false,
    match: /extension|power\s*strip|multi.*socket/i,
  },
  {
    id: 'local-cooking-gas',
    category_id: 'cat-house',
    name: 'Cooking Gas & Stove Burner',
    description: 'Safe, clean LPG cooking gas cylinder refills or portable gas burner sets — a reliable alternative for hostels and homes.',
    unit: 'cylinder',
    market: 'town',
    availability: 'available',
    image_url: 'products/cooking-gas.jpg',
    sort: 16,
    featured: true,
    match: /cooking\s*gas|gas\s*cylinder|gas\s*stove|lpg/i,
  },
  {
    id: 'local-kitchen-knives',
    category_id: 'cat-house',
    name: 'Kitchen Knives & Utensils Set',
    description: 'Everyday stainless steel kitchen knives, peeling blades, spoons, and handy home cooking utensils.',
    unit: 'set',
    market: 'town',
    availability: 'available',
    image_url: 'products/kitchen-knives.jpg',
    sort: 17,
    featured: false,
    match: /knife|knives|utensil/i,
  },

  // --- Student Essentials ---
  {
    id: 'local-neon-lights',
    category_id: 'cat-student',
    name: 'Neon LED Lights (5M 12V)',
    description: 'Brand-new 5m 12V Neon LED flex strip light sealed in retail packaging with power adapter — available in different colours.',
    unit: 'pack',
    market: 'town',
    availability: 'available',
    image_url: 'products/neon-led-5m.jpg',
    sort: 18,
    featured: true,
    match: /neon|led\s*strip/i,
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
 * - Fills in missing image_url on matching DB rows so photos always show.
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
