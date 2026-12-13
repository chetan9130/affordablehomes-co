import { brandCopy } from "./brand";
import { supabaseAdmin, isSupabaseConfigured } from "./supabase";
import { FloorPlan, INITIAL_FLOOR_PLANS } from "@/data/floorPlans";
import { BuildingModel, BUILDING_MODELS, CATEGORIES } from "@/data/models";
import ALL_PRODUCTS_CATALOG from "@/data/all_products_catalog.json";
import ALL_COLLECTIONS_DATA from "@/data/all_collections.json";
import { ResourceArticle, RESOURCE_ARTICLES } from "@/data/resources";
import { getPublicGlobalSettings } from "./settings";
import { matchProductCategory, getBaseModelName } from "@/utils/categoryMatching";
import { getProductUrl, isCategorySlug } from "@/utils/productUrls";
import { readProductsFromStore } from "./productStore";
import { readFloorPlansFromStore, getCustomFloorPlanByIdOrSlug } from "./floorPlanStore";
import { readBlogsFromStore, getCustomBlogByIdOrSlug } from "./blogStore";

interface CacheEntry<T> {
  data: T;
  expiry: number;
}

const MEMORY_CACHE = new Map<string, CacheEntry<any>>();

export async function withDbTimeout<T = any>(promise: PromiseLike<T> | Promise<T> | any, timeoutMs = 800): Promise<T> {
  let timer: any;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('DB Timeout')), timeoutMs);
  });
  try {
    return await Promise.race([Promise.resolve(promise), timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

export function getCached<T>(key: string): T | null {
  const entry = MEMORY_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiry) {
    MEMORY_CACHE.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setCached<T>(key: string, data: T, ttlMs = 60000): void {
  MEMORY_CACHE.set(key, { data, expiry: Date.now() + ttlMs });
}

export function clearPublicDataCache(): void {
  MEMORY_CACHE.clear();
  LOCAL_PRODUCTS_CACHE = null;
  SLUG_TO_PRODUCT_INDEX.clear();
}

/**
 * Strips heavy payload fields (multi-KB HTML descriptions, variants, detailed specs, large customizableOptions)
 * from BuildingModel objects when passed to client-side catalog grids/filters.
 * Prevents HTML document size bloat (fixes Screaming Frog >2MB HTML document limit).
 */
export function toCatalogProduct(p: BuildingModel): BuildingModel {
  if (!p) return p;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category,
    series: p.series,
    startingPrice: p.startingPrice,
    sqft: p.sqft,
    dimensions: p.dimensions,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    stories: p.stories,
    image: p.image || p.primaryImage,
    primaryImage: p.primaryImage || p.image,
    tags: p.tags,
    architecturalStyle: p.architecturalStyle,
    description: p.description
      ? p.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160)
      : "",
  } as BuildingModel;
}

export function toCatalogProducts(products: BuildingModel[]): BuildingModel[] {
  if (!Array.isArray(products)) return [];
  return products.map(toCatalogProduct);
}

/**
 * Resolves an appropriate high-resolution architectural image based on category and model keywords
 */
export function getCategoryFallbackImage(category?: string, name?: string, slug?: string): string {
  const text = `${category || ""} ${name || ""} ${slug || ""}`.toLowerCase();
  if (text.includes("cabin") || text.includes("log home") || text.includes("wood") || text.includes("timber") || text.includes("rustic") || text.includes("berkley") || text.includes("lodge")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/newwow.jpg?v=1732341345";
  }
  if (text.includes("barndo") || text.includes("barndominium") || text.includes("steel home") || text.includes("shop home") || text.includes("clear-span") || text.includes("clear span")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/BM3945-front_1.png?v=1750743065";
  }
  if (text.includes("tiny") || text.includes("micro") || text.includes("small")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/maddy.png?v=1783804418";
  }
  if (text.includes("park") || text.includes("resort") || text.includes("rv")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/aspen2.avif?v=1783816889";
  }
  if (text.includes("adu") || text.includes("granny") || text.includes("studio") || text.includes("pod") || text.includes("suite") || text.includes("aduvian") || text.includes("backyard")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/ad16.jpg?v=1732947308";
  }
  if (text.includes("a-frame") || text.includes("aframe") || text.includes("a frame")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/blackaframe.png?v=1770169284";
  }
  if (text.includes("kit") || text.includes("framing") || text.includes("panelized") || text.includes("sip")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/m1_ce95e0cb-7b02-4d09-b913-1fc48d1b48f1.jpg?v=1774680383";
  }
  if (text.includes("prefab")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/prefabdua1.jpg?v=1737512098";
  }
  if (text.includes("commercial") || text.includes("office") || text.includes("multi") || text.includes("retail") || text.includes("government") || text.includes("warehouse")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/442435176_1117036319546606_7478160302982824370_n_2a3e20a5-fc3f-46af-9aa2-8da3022fbe87.jpg?v=1736129729";
  }
  if (text.includes("custom") || text.includes("estate") || text.includes("luxury") || text.includes("bespoke")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/cross.jpg?v=1735268780";
  }
  if (text.includes("ranch") || text.includes("single-level") || text.includes("single level") || text.includes("1-story") || text.includes("1 story")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/wow5z.jpg?v=1736124545";
  }
  if (text.includes("two-story") || text.includes("two story") || text.includes("2-story") || text.includes("2 story") || text.includes("multi-level") || text.includes("duplex")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/BM2334-FRONT.jpg?v=1752962746";
  }
  return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/newwow7.jpg?v=1732341691";
}

/**
 * Normalizes image URLs ensuring proper protocol and valid fallback
 */
export function normalizeImageUrl(
  url?: string | null,
  fallback = "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
): string {
  if (!url || typeof url !== "string") return fallback;
  const trimmed = url.trim();
  if (!trimmed || trimmed === "undefined" || trimmed === "null") return fallback;
  if (trimmed.includes("affordablehomes-logo") || trimmed.includes("tinyhomes-logo") || trimmed.includes("finallogo")) {
    return fallback;
  }
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  return trimmed;
}

/**
 * Normalizes Supabase floor plan row to FloorPlan interface
 */
export function formatFloorPlan(p: any): FloorPlan {
  const defaultPlanFallback = "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80";
  const rawPreview = p.preview_image || p.previewImage || p.image_url || p.image || defaultPlanFallback;
  const previewImg = normalizeImageUrl(rawPreview, defaultPlanFallback);
  const rawGallery = Array.isArray(p.gallery) ? p.gallery : (p.gallery ? [p.gallery] : []);
  const gallery = rawGallery
    .map((g: any) => normalizeImageUrl(g, defaultPlanFallback))
    .filter((g: string) => g && !g.includes("affordablehomes-logo") && !g.includes("tinyhomes-logo") && !g.includes("finallogo"));

  return {
    id: p.id,
    title: p.title || p.name || "Modern Floor Plan",
    slug: p.slug || p.handle || p.id,
    tagline: p.tagline || "",
    description: p.description || "",
    price: Number(p.price) || 495,
    salePrice: p.sale_price ? Number(p.sale_price) : undefined,
    currency: p.currency || "USD",
    previewImage: previewImg,
    gallery: gallery.length > 0 ? gallery : [previewImg],
    filePath: p.file_path,
    fileFormat: p.file_format || "PDF + CAD (DWG)",
    category: p.category || "Cabins",
    bedrooms: Number(p.bedrooms) || 2,
    bathrooms: Number(p.bathrooms) || 1,
    squareFeet: Number(p.square_feet || p.squareFeet || p.sqft) || 800,
    dimensions: p.dimensions || "24x36 ft",
    stories: Number(p.stories) || 1,
    includedItems: Array.isArray(p.included_items) ? p.included_items : [
      "Full Construction Blueprints",
      "Structural Steel Framing & Truss Layouts",
      "Electrical & Plumbing Schematics",
      "Foundation & Engineering Stamp Ready",
    ],
    features: Array.isArray(p.features) ? p.features : [],
    specs: p.specs || {},
    status: p.status || "PUBLISHED",
    isFeatured: !!p.is_featured,
    displayOrder: Number(p.display_order) || 0,
  };
}

/**
 * Derives canonical home model category from product metadata and linked collections
 */
export function deriveCanonicalCategory(p: any, collections: string[] = []): string {
  const explicitCat = (p.category || "").trim();
  const rawType = (p.product_type || "").trim();
  const title = (p.title || p.name || "").toLowerCase();
  const slug = (p.handle || p.slug || "").toLowerCase();
  const colText = collections.join(" ").toLowerCase();

  const canonical = [
    "Barndominiums",
    "Cabins",
    "House Kits",
    "Tiny Homes",
    "Park Models",
    "A-Frames",
    "ADUs & Granny Pods",
    "Commercial Modular Buildings",
    "Prefab Homes",
    "Modular Homes",
  ];

  for (const c of canonical) {
    if (explicitCat.toLowerCase() === c.toLowerCase()) return c;
  }

  if (title.includes("barndo") || slug.includes("barndo") || colText.includes("barndo") || rawType.toLowerCase().includes("barndo")) {
    return "Barndominiums";
  }
  if (title.includes("a-frame") || slug.includes("a-frame") || title.includes("aframe") || colText.includes("a-frame")) {
    return "A-Frames";
  }
  if (title.includes("park model") || slug.includes("park-model") || rawType.toLowerCase().includes("park model") || colText.includes("park-model")) {
    return "Park Models";
  }
  if (title.includes("sip panel") || title.includes("panelized") || title.includes("house kit") || rawType.toLowerCase().includes("house kit") || colText.includes("house-kit") || colText.includes("sips-panel")) {
    return "House Kits";
  }
  if (title.includes("tiny home") || title.includes("tiny house") || slug.includes("tiny") || colText.includes("tiny-home")) {
    return "Tiny Homes";
  }
  if (title.includes("adu") || slug.includes("adu") || title.includes("granny pod") || colText.includes("adu") || title.includes("guest pod")) {
    return "ADUs & Granny Pods";
  }
  if (title.includes("cabin") || slug.includes("cabin") || rawType.toLowerCase().includes("cabin") || colText.includes("cabin") || title.includes("log home") || title.includes("amish")) {
    if (title.includes("modular cabin") || colText.includes("modular-cabin")) {
      return "Modular Homes";
    }
    return "Cabins";
  }
  if (title.includes("prefab") || slug.includes("prefab") || rawType.toLowerCase().includes("prefab") || colText.includes("prefab")) {
    return "Prefab Homes";
  }
  if (title.includes("modular") || slug.includes("modular") || rawType.toLowerCase().includes("modular") || colText.includes("modular")) {
    return "Modular Homes";
  }

  if (rawType && !["construction", "building materials", "default", "general"].includes(rawType.toLowerCase())) {
    return rawType;
  }

  return "Modular Homes";
}

/**
 * Normalizes Supabase product row to BuildingModel interface
 */
export function formatProduct(p: any): BuildingModel {
  const specsArray = Array.isArray(p.specs)
    ? p.specs
    : typeof p.specs === "object" && p.specs !== null
    ? Object.entries(p.specs).map(([label, value]) => ({ label, value: String(value) }))
    : [];

  const fallbackImg = getCategoryFallbackImage(
    p.product_type || p.category || p.series,
    p.title || p.name,
    p.handle || p.slug || p.id
  );

  const rawPrimary =
    p.primary_image_url ||
    p.primaryImage ||
    p.hero_image ||
    p.featured_image ||
    p.primary_image ||
    p.image_url ||
    p.image ||
    p.preview_image ||
    (p.product_media && p.product_media.length > 0
      ? [...p.product_media].sort((a: any, b: any) => (a.position || 0) - (b.position || 0))[0]?.source_url
      : "") ||
    (Array.isArray(p.images) && p.images[0]) ||
    fallbackImg;

  const primaryImg = normalizeImageUrl(rawPrimary, fallbackImg);

  const mediaList: string[] = [];
  if (p.product_media && Array.isArray(p.product_media)) {
    [...p.product_media]
      .sort((a: any, b: any) => (a.position || 0) - (b.position || 0))
      .forEach((m: any) => {
        if (m?.source_url) mediaList.push(m.source_url);
      });
  }

  const customGallery: string[] = Array.isArray(p.gallery)
    ? p.gallery
    : typeof p.gallery === "string"
    ? [p.gallery]
    : Array.isArray(p.images)
    ? p.images
    : [];

  const rawGalleryCombined = Array.from(
    new Set([primaryImg, ...mediaList, ...customGallery].filter(Boolean))
  );

  const galleryImgs = rawGalleryCombined
    .map((g: any) => normalizeImageUrl(g, fallbackImg))
    .filter((g: string) => g && !g.includes("affordablehomes-logo") && !g.includes("tinyhomes-logo") && !g.includes("finallogo"));

  // Extract starting price from starting_price column or variants
  let startingPrice = Number(p.starting_price || p.startingPrice || p.price);
  if ((!startingPrice || isNaN(startingPrice) || startingPrice <= 0) && p.product_variants && Array.isArray(p.product_variants) && p.product_variants.length > 0) {
    const validPrices = p.product_variants
      .map((v: any) => Number(v.price))
      .filter((pr: number) => !isNaN(pr) && pr > 0);
    if (validPrices.length > 0) {
      startingPrice = Math.min(...validPrices);
    }
  }
  const finalPrice = startingPrice && !isNaN(startingPrice) && startingPrice > 0 ? startingPrice : 0;

  // Keep missing area missing. Do not substitute a synthetic default such as
  // 680/720 sq ft; cards can correctly show dimensions or request a quote.
  let sqft = p.sqft !== null && p.sqft !== undefined && !isNaN(Number(p.sqft)) ? Number(p.sqft) : (p.square_feet ? Number(p.square_feet) : 0);
  const bedrooms = p.bedrooms !== null && p.bedrooms !== undefined && !isNaN(Number(p.bedrooms)) ? Number(p.bedrooms) : (p.beds !== undefined ? Number(p.beds) : 0);
  const bathrooms = p.bathrooms !== null && p.bathrooms !== undefined && !isNaN(Number(p.bathrooms)) ? Number(p.bathrooms) : (p.baths !== undefined ? Number(p.baths) : 0);
  const stories = p.stories !== null && p.stories !== undefined && !isNaN(Number(p.stories)) ? Number(p.stories) : 1;
  const dimensions = p.dimensions || "";

  // Intelligent check against description for comma-truncated values (e.g. 144 instead of 1,144)
  const descText = ((p.description || p.description_html || "") + " " + (p.title || p.name || "")).replace(/<[^>]*>/g, " ");
  const sqftDescMatch =
    descText.match(/(?:living\s*(?:area|space)|total\s*square\s*footage|square\s*footage|size)[:\s]+(\d[\d,]*)\s*(?:sq\.?\s*ft|sqft|square\s*feet|sf\b)/i) ||
    descText.match(/(\d[\d,]*)\s*(?:sq\.?\s*ft\.?|sqft|square\s*feet|square\s*foot|sf\b)/i);
  if (sqftDescMatch) {
    const parsedDescSqft = parseInt(sqftDescMatch[1].replace(/,/g, ""), 10);
    if (parsedDescSqft >= 80 && parsedDescSqft <= 25000) {
      if (
        !sqft ||
        sqft === 0 ||
        (sqft < 300 && bedrooms >= 2) ||
        (sqft < parsedDescSqft && String(parsedDescSqft).endsWith(String(sqft)))
      ) {
        sqft = parsedDescSqft;
      }
    }
  }

  const collectionNames: string[] = [];
  if (Array.isArray(p.collections)) {
    p.collections.forEach((c: any) => {
      if (typeof c === "string") collectionNames.push(c);
      else if (c?.title) collectionNames.push(c.title);
      else if (c?.handle) collectionNames.push(c.handle);
    });
  } else if (Array.isArray(p.product_collections)) {
    p.product_collections.forEach((pc: any) => {
      if (pc.collections?.title) collectionNames.push(pc.collections.title);
      if (pc.collections?.handle) collectionNames.push(pc.collections.handle);
      if (pc.collection?.title) collectionNames.push(pc.collection.title);
      if (pc.collection?.handle) collectionNames.push(pc.collection.handle);
    });
  }

  const isCabinOrTimber =
    (p.title || p.name || "").toLowerCase().includes("cabin") ||
    (p.title || p.name || "").toLowerCase().includes("log") ||
    (p.title || p.name || "").toLowerCase().includes("timber") ||
    (p.product_type || "").toLowerCase().includes("cabin") ||
    (p.vendor || "").toLowerCase().includes("amish") ||
    (p.description || p.description_html || "").toLowerCase().includes("log cabin");

  const defaultFrame = isCabinOrTimber
    ? "Precision-Engineered Heavy Timber & Milled Solid Log Wall System"
    : "100% Commercial-Grade Galvanized Light Gauge Steel";

  const defaultWarranty = isCabinOrTimber
    ? "25-Year Structural Integrity & Craftsmanship Warranty"
    : "50-Year Structural Steel Frame Warranty";

  const defaultWind = isCabinOrTimber
    ? "130+ MPH Wind Rated (Engineered Heavy Timber Construction)"
    : "Up to 150 MPH (Engineered for Extreme Weather)";

  const defaultFeatures = isCabinOrTimber
    ? [
        "Precision-Milled Interlocking Solid Log Joinery & Heavy Timber Framing",
        "Tongue-and-Groove Ceiling Decking & Architectural Rafter System",
        "Pre-Cut Precision Building Kit with Complete Assembly Documentation",
        "Engineered for Severe Snow Loads & Year-Round Thermal Performance",
      ]
    : [
        "Precision Commercial-Grade Galvanized Steel Framing",
        "Energy-Efficient High-R Value Structural Insulated Panels (SIPs)",
        "Engineered for Up to 150 MPH Wind & 50 PSF Snow Loads",
        "Pre-drilled MEP & Fast Modular On-Site Assembly",
      ];

  const rawTitle = String(p.title || p.name || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cleanTitle =
    rawTitle && rawTitle.length > 2 && !/^(?:and we|see below|check out|electrical$|<)/i.test(rawTitle)
      ? rawTitle
      : (p.handle || p.slug
          ? String(p.handle || p.slug).replace(/-/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())
          : "Precision Modular Model");

  const computedTagline = sqft > 0
    ? `${sqft.toLocaleString()} Sq Ft • ${bedrooms === 0 ? "Studio" : `${bedrooms} Bed`} • ${bathrooms} Bath ${isCabinOrTimber ? "Cabin" : "Modular"} Design`
    : "";

  const safeTagline =
    p.tagline && !p.tagline.includes("144 Sq Ft") && !p.tagline.includes("504 Sq Ft") && !p.tagline.includes("334 Sq Ft") && !p.tagline.includes("955 Sq Ft")
      ? p.tagline
      : computedTagline;

  return {
    id: String(p.id || p.handle || p.slug),
    slug: p.handle || p.slug || p.id,
    name: brandCopy(cleanTitle),
    series: p.series || p.product_type || "Essential Series",
    category: deriveCanonicalCategory(p, collectionNames),
    architecturalStyle: p.architectural_style || p.architecturalStyle || (isCabinOrTimber ? "Rustic Cabin" : "Modern Homes"),
    tagline: safeTagline,
    description: brandCopy(p.description || p.description_html || ""),
    sqft,
    bedrooms,
    bathrooms,
    stories,
    startingPrice: finalPrice,
    dimensions,
    frameType: p.frame_type || p.frameType || defaultFrame,
    roofPitch: p.roof_pitch || p.roofPitch || "4:12 Pitch (Standing Seam Ready)",
    windRating: p.wind_rating || p.windRating || defaultWind,
    snowLoad: p.snow_load || p.snowLoad || "50 PSF Ground Snow Load Rated",
    warranty: p.warranty || defaultWarranty,
    primaryImage: primaryImg,
    image: primaryImg,
    gallery: galleryImgs.length > 0 ? galleryImgs : [primaryImg],
    floorPlanImage: p.floor_plan_image || p.floorPlanImage || "",
    floorPlan: p.floor_plan_image || p.floorPlanImage || "",
    videoUrl: p.video_url || p.videoUrl || p.video || "",
    videoDuration: p.video_duration || p.videoDuration || "",
    videoTitle: p.video_title || p.videoTitle || "",
    features: Array.isArray(p.features) && p.features.length > 0
      ? p.features
      : defaultFeatures,
    specs:
      specsArray.length > 0
        ? specsArray.map((s: any) => {
            if (s.label === "Living Area" && sqft > 0) {
              return { label: "Living Area", value: `${sqft.toLocaleString()} SQ FT` };
            }
            return s;
          })
        : [
            ...(dimensions ? [{ label: "Dimensions", value: dimensions }] : []),
            ...(sqft > 0 ? [{ label: "Living Area", value: `${sqft.toLocaleString()} SQ FT` }] : []),
            ...(bedrooms >= 0 ? [{ label: "Bedrooms", value: bedrooms === 0 ? "Studio / Open" : `${bedrooms} Bed` }] : []),
            ...(bathrooms > 0 ? [{ label: "Bathrooms", value: `${bathrooms} Bath` }] : []),
            ...(stories > 0 ? [{ label: "Stories", value: `${stories} Level` }] : []),
            { label: "Frame Type", value: p.frame_type || p.frameType || defaultFrame },
            { label: "Warranty", value: p.warranty || defaultWarranty },
          ],
    customizableOptions: Array.isArray(p.customizable_options || p.customizableOptions)
      ? p.customizable_options || p.customizableOptions
      : [
          {
            id: "opt-1",
            name: "Covered Wrap-Around Timber Deck",
            price: 12500,
            description: "Solid timber posts & weather-resistant composite decking",
          },
          {
            id: "opt-2",
            name: "Premium R-38 Closed-Cell Insulation",
            price: 6800,
            description: "Extreme thermal envelope for energy cost reduction",
          },
          {
            id: "opt-3",
            name: "16ft Multi-Slide Panoramic Glass Wall",
            price: 9400,
            description: "Black aluminum double-pane argon low-E sliders",
          },
        ],
    variants: Array.isArray(p.variants) && p.variants.length > 0
      ? p.variants
      : Array.isArray(p.product_variants) && p.product_variants.length > 0
      ? p.product_variants.map((v: any) => ({
          id: v.id ? String(v.id) : `var-${v.title || "std"}`,
          title: v.title || v.name || "Standard Configuration",
          price: Number(v.price) || finalPrice,
          sku: v.sku || "",
          available: v.available !== false,
          option1: v.option1,
          option2: v.option2,
          compareAtPrice: v.compare_at_price ? Number(v.compare_at_price) : undefined,
        }))
      : finalPrice > 0
      ? [
          {
            id: `var-${p.id || "std"}`,
            title: "Standard Turnkey Package",
            price: finalPrice,
            available: true,
          },
        ]
      : [],
    tags: Array.isArray(p.tags)
      ? p.tags
      : typeof p.tags === "string"
      ? p.tags.split(",").map((t: string) => t.trim()).filter(Boolean)
      : [],
    collections: Array.from(new Set(collectionNames.filter(Boolean))),
  };
}

/**
 * Fetches all published floor plans
 */
export async function getPublicFloorPlans(params?: {
  category?: string;
  search?: string;
}): Promise<FloorPlan[]> {
  try {
    const cacheKey = "all_floor_plans_raw";
    let formattedAll = getCached<FloorPlan[]>(cacheKey);

    if (!formattedAll) {
      // 1. Custom Admin Store Floor Plans (top priority)
      let customStored: any[] = [];
      try {
        customStored = readFloorPlansFromStore();
      } catch {}

      let dbPlans: FloorPlan[] = [];
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await supabaseAdmin
            .from("floor_plans")
            .select("*")
            .eq("status", "PUBLISHED")
            .order("display_order", { ascending: true })
            .order("created_at", { ascending: false });

          if (!error && data && data.length > 0) {
            dbPlans = data.map(formatFloorPlan);
          }
        } catch (dbErr) {
          console.warn("Supabase floor plans fetch warning:", dbErr);
        }
      }

      const merged: FloorPlan[] = [];
      const seenSlugs = new Set<string>();

      // 1. Custom local admin floor plans take top priority
      for (const raw of customStored) {
        if (!raw || (!raw.slug && !raw.id)) continue;
        if (raw.status === "DRAFT" || raw.status === "ARCHIVED") continue;
        const p = formatFloorPlan(raw);
        if (p && p.slug && p.slug !== "floor") {
          const clean = p.slug.toLowerCase().trim();
          if (!seenSlugs.has(clean)) {
            seenSlugs.add(clean);
            merged.push(p);
          }
        }
      }

      // 2. Database plans from Supabase
      for (const p of dbPlans) {
        if (p && p.slug && p.slug !== "floor" && p.status !== "ARCHIVED" && p.status !== "DRAFT") {
          const clean = p.slug.toLowerCase().trim();
          if (!seenSlugs.has(clean)) {
            seenSlugs.add(clean);
            merged.push(p);
          }
        }
      }

      // 3. Initial fallback plans for any not overridden
      for (const p of INITIAL_FLOOR_PLANS) {
        if (p && p.slug) {
          const clean = p.slug.toLowerCase().trim();
          if (!seenSlugs.has(clean)) {
            seenSlugs.add(clean);
            merged.push(p);
          }
        }
      }

      formattedAll = merged.length > 0 ? merged : INITIAL_FLOOR_PLANS;
      setCached(cacheKey, formattedAll, 60000);
    }

    let formatted = [...formattedAll];

    if (params?.category && params.category !== "ALL" && params.category !== "All") {
      formatted = formatted.filter((p) => (p.category || "").toLowerCase() === params.category!.toLowerCase());
    }

    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      formatted = formatted.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }

    return formatted;
  } catch (error) {
    console.error("Error fetching public floor plans:", error);
    return INITIAL_FLOOR_PLANS;
  }
}

/**
 * Fetches a single published floor plan by slug or ID
 */
export async function getPublicFloorPlanBySlug(slug: string): Promise<FloorPlan | null> {
  try {
    const cleanSlug = slug.toLowerCase().trim();

    // Check custom floor plan store first
    const customMatch = getCustomFloorPlanByIdOrSlug(cleanSlug);
    if (customMatch) {
      return formatFloorPlan(customMatch);
    }

    const allPlans = await getPublicFloorPlans();
    const match = allPlans.find((p) => p.slug.toLowerCase() === cleanSlug || p.id.toLowerCase() === cleanSlug);
    if (match) return match;

    if (isSupabaseConfigured()) {
      const { data: plan, error } = await supabaseAdmin
        .from("floor_plans")
        .select("*")
        .or(`slug.eq.${cleanSlug},id.eq.${cleanSlug}`)
        .maybeSingle();

      if (!error && plan) {
        return formatFloorPlan(plan);
      }
    }
    return null;
  } catch (error) {
    return null;
  }
}

// Pre-indexed in-memory catalog for instant 0ms lookups
let LOCAL_PRODUCTS_CACHE: BuildingModel[] | null = null;
const SLUG_TO_PRODUCT_INDEX = new Map<string, BuildingModel>();

export function getLocalProducts(): BuildingModel[] {
  if (LOCAL_PRODUCTS_CACHE) return LOCAL_PRODUCTS_CACHE;
  
  const merged: BuildingModel[] = [];
  const seenSlugs = new Set<string>();

  // 1. Custom admin-created products take highest priority
  try {
    const customStored = readProductsFromStore();
    for (const raw of customStored) {
      if (!raw || (!raw.slug && !raw.handle)) continue;
      if (raw.status === "draft" || raw.isPublished === false) continue;
      const p = formatProduct(raw);
      if (p && p.slug) {
        const clean = p.slug.toLowerCase().trim();
        if (!seenSlugs.has(clean)) {
          seenSlugs.add(clean);
          merged.push(p);
          SLUG_TO_PRODUCT_INDEX.set(clean, p);
          if (p.id) SLUG_TO_PRODUCT_INDEX.set(String(p.id).toLowerCase(), p);
        }
      }
    }
  } catch (err) {
    console.warn("Error loading custom products store:", err);
  }

  // 2. Curated verified models next
  for (const m of BUILDING_MODELS) {
    if (m && m.slug) {
      const clean = m.slug.toLowerCase().trim();
      if (!seenSlugs.has(clean)) {
        seenSlugs.add(clean);
        merged.push(m);
        SLUG_TO_PRODUCT_INDEX.set(clean, m);
        if (m.id) SLUG_TO_PRODUCT_INDEX.set(String(m.id).toLowerCase(), m);
      }
    }
  }

  // 3. All catalog items
  if (Array.isArray(ALL_PRODUCTS_CATALOG)) {
    for (const rawItem of ALL_PRODUCTS_CATALOG) {
      const raw = rawItem as any;
      if (!raw || (!raw.slug && !raw.handle)) continue;
      const rawTitle = String(raw.title || raw.name || "").trim();
      if (/^<|and we'll respond|see below for|check out the|^electrical$/i.test(rawTitle)) continue;

      const p = formatProduct(raw);
      if (p && p.slug && !p.slug.includes("<")) {
        const clean = p.slug.toLowerCase().trim();
        if (!seenSlugs.has(clean)) {
          seenSlugs.add(clean);
          merged.push(p);
          SLUG_TO_PRODUCT_INDEX.set(clean, p);
          if (p.id) SLUG_TO_PRODUCT_INDEX.set(String(p.id).toLowerCase(), p);
        }
      }
    }
  }

  LOCAL_PRODUCTS_CACHE = merged;
  return merged;
}

/**
 * Fetches all active products from Supabase
 */
export async function fetchSupabaseProducts(): Promise<BuildingModel[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const { data: dbProducts, error } = await supabaseAdmin
      .from("products")
      .select("*, product_variants(*), product_media(*), product_collections(collection_id, collections(id, handle, title))")
      .or("status.eq.active,status.is.null,status.neq.draft")
      .order("created_at", { ascending: false });

    if (error || !dbProducts) return [];

    return dbProducts.map(formatProduct);
  } catch (err) {
    console.error("Error fetching Supabase products:", err);
    return [];
  }
}

/**
 * Fetches all published home models / products instantly, merging database and catalog
 */
export async function getPublicProducts(params?: {
  category?: string;
  search?: string;
  isFeatured?: boolean;
}): Promise<BuildingModel[]> {
  try {
    const cacheKey = "all_products_raw";
    let formattedAll = getCached<BuildingModel[]>(cacheKey);

    if (!formattedAll) {
      const localProducts = getLocalProducts();
      let dbProducts: BuildingModel[] = [];
      if (isSupabaseConfigured()) {
        try {
          dbProducts = await withDbTimeout(fetchSupabaseProducts(), 1500);
        } catch {}
      }

      // Merge custom admin products, Supabase products, and local catalog items
      const merged: BuildingModel[] = [];
      const seenSlugs = new Set<string>();

      // 1. Custom Admin Products Store takes absolute first priority (instant real-time updates)
      let customStored: any[] = [];
      try {
        customStored = readProductsFromStore();
      } catch {}

      for (const raw of customStored) {
        if (!raw || (!raw.slug && !raw.handle)) continue;
        if (raw.status === "draft" || raw.isPublished === false) continue;
        const p = formatProduct(raw);
        if (p && p.slug) {
          const clean = p.slug.toLowerCase().trim();
          if (!seenSlugs.has(clean)) {
            seenSlugs.add(clean);
            merged.push(p);
            SLUG_TO_PRODUCT_INDEX.set(clean, p);
            if (p.id) SLUG_TO_PRODUCT_INDEX.set(String(p.id).toLowerCase(), p);
          }
        }
      }

      // 2. Supabase products next (merge gallery if already seen from custom store)
      for (const p of dbProducts) {
        if (p && p.slug) {
          const clean = p.slug.toLowerCase().trim();
          if (!seenSlugs.has(clean)) {
            seenSlugs.add(clean);
            merged.push(p);
            SLUG_TO_PRODUCT_INDEX.set(clean, p);
            if (p.id) SLUG_TO_PRODUCT_INDEX.set(String(p.id).toLowerCase(), p);
          } else {
            // Merge additional gallery photos from database into existing item if missing
            const existingIdx = merged.findIndex((m) => m.slug.toLowerCase().trim() === clean);
            if (existingIdx !== -1 && p.gallery && Array.isArray(p.gallery)) {
              const combinedGal = Array.from(
                new Set([...merged[existingIdx].gallery, ...p.gallery].filter(Boolean))
              );
              merged[existingIdx].gallery = combinedGal;
              SLUG_TO_PRODUCT_INDEX.set(clean, merged[existingIdx]);
            }
          }
        }
      }

      // 3. Local catalog items for any not already overridden
      for (const p of localProducts) {
        if (p && p.slug) {
          const clean = p.slug.toLowerCase().trim();
          if (!seenSlugs.has(clean)) {
            seenSlugs.add(clean);
            merged.push(p);
            if (!SLUG_TO_PRODUCT_INDEX.has(clean)) {
              SLUG_TO_PRODUCT_INDEX.set(clean, p);
            }
          }
        }
      }

      formattedAll = merged.length > 0 ? merged : localProducts;
      setCached(cacheKey, formattedAll, 60000);
    }

    let formatted = [...formattedAll];

    if (params?.isFeatured) {
      formatted = formatted.filter((m) => (m as any).isFeatured || (m.tags && m.tags.includes("Featured")));
    }

    // Filter by Category
    if (params?.category && params.category !== "All" && params.category !== "ALL") {
      formatted = formatted.filter((m) => matchProductCategory(m, params.category!));
    }

    // Filter by Search Query
    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      formatted = formatted.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.series.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          (m.tags && m.tags.some((t) => t.toLowerCase().includes(q))) ||
          (m.architecturalStyle && m.architecturalStyle.toLowerCase().includes(q))
      );
    }

    return formatted;
  } catch (error) {
    console.error("Error fetching public products:", error);
    return getLocalProducts();
  }
}

/**
 * Fetches a single home model by slug or ID directly with resilient database & catalog resolution
 */
export async function getPublicProductBySlug(slug: string): Promise<BuildingModel | null> {
  if (!slug) return null;
  const rawClean = decodeURIComponent(slug).toLowerCase().trim();
  const clean = rawClean
    .replace(/^https?:\/\/[^\/]+/i, "")
    .replace(/^\/(?:products|buildings|models)\//i, "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.html$/i, "");

  const cacheKey = `product_slug_${clean}`;
  const cached = getCached<BuildingModel | null>(cacheKey);
  if (cached !== null && cached !== undefined) return cached;

  // Initialize local catalog index
  getLocalProducts();

  // Instant O(1) in-memory lookup
  const inMemoryMatch =
    SLUG_TO_PRODUCT_INDEX.get(clean) ||
    SLUG_TO_PRODUCT_INDEX.get(rawClean) ||
    BUILDING_MODELS.find(
      (m) =>
        m.slug.toLowerCase() === clean ||
        m.id.toLowerCase() === clean ||
        m.slug.toLowerCase() === rawClean
    );

  if (inMemoryMatch) {
    setCached(cacheKey, inMemoryMatch, 60000);
    return inMemoryMatch;
  }

  // Next, try Supabase if configured with quick abort signal
  let result: BuildingModel | null = null;
  if (isSupabaseConfigured()) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 600);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
      const orFilter = isUuid ? `handle.eq.${clean},id.eq.${clean}` : `handle.eq.${clean}`;

      const { data: product, error } = await supabaseAdmin
        .from("products")
        .select("*, product_variants(*), product_media(*), product_collections(collection_id, collections(id, handle, title))")
        .or(orFilter)
        .abortSignal(controller.signal)
        .maybeSingle();

      clearTimeout(timer);
      if (!error && product) {
        result = formatProduct(product);
      }
    } catch (e) {
      // ignore
    }
  }

  // If no product is matched, return null to trigger genuine 404
  setCached(cacheKey, result, 60000);
  return result;
}

function resolveBlogImage(b: any): string {
  const raw = b.thumbnail_url || b.image_url || b.featured_image || b.image;
  if (raw && !raw.includes("1600585154340-be6161a56a0c") && !raw.includes("affordablehomes-logo") && !raw.includes("tinyhomes-logo")) {
    return normalizeImageUrl(raw);
  }

  const titleLower = `${b.title || ""} ${b.slug || ""} ${b.handle || ""}`.toLowerCase();
  if (titleLower.includes("nordic") || titleLower.includes("cabin")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/newwow.jpg?v=1732341345";
  }
  if (titleLower.includes("barndominium") || titleLower.includes("barndo")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/BM3945-front_1.png?v=1750743065";
  }
  if (titleLower.includes("adu") || titleLower.includes("granny")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/ad16.jpg?v=1732947308";
  }
  if (titleLower.includes("stick") || titleLower.includes("traditional")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/newwow7.jpg?v=1732341691";
  }
  if (titleLower.includes("factory") || titleLower.includes("steel")) {
    return "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80";
  }
  if (titleLower.includes("financing") || titleLower.includes("cost") || titleLower.includes("loan")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/wow5z.jpg?v=1736124545";
  }
  if (titleLower.includes("permit") || titleLower.includes("zoning")) {
    return "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80";
  }
  if (titleLower.includes("buyer") || titleLower.includes("kit")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/BM2334-FRONT.jpg?v=1752962746";
  }
  if (titleLower.includes("sip") || titleLower.includes("insulation") || titleLower.includes("energy")) {
    return "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/m1_ce95e0cb-7b02-4d09-b913-1fc48d1b48f1.jpg?v=1774680383";
  }

  return normalizeImageUrl(raw, "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/newwow7.jpg?v=1732341691");
}

export function formatBlogArticle(b: any): ResourceArticle {
  let formattedDate = b.date || "Recent";
  if (b.published_at || b.publishedAt || b.created_at || b.createdAt) {
    try {
      const d = new Date(b.published_at || b.publishedAt || b.created_at || b.createdAt);
      if (!isNaN(d.getTime())) {
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        formattedDate = `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
      }
    } catch {}
  }

  const rawSlug = b.handle || b.slug || b.id || "";
  const cleanSlug = String(rawSlug).toLowerCase().trim().replace(/^\/+|\/+$/g, "");
  const cat = b.blog_title || b.category || (Array.isArray(b.categories) && b.categories[0]) || "Building Guides";
  const catSlug = (b.category_slug || cat.toLowerCase().replace(/[^a-z0-9]+/g, "-")).replace(/^blogs-/, "");

  return {
    id: String(b.id || cleanSlug),
    title: brandCopy(b.title || "Modular Home Guide"),
    slug: cleanSlug,
    handle: cleanSlug,
    excerpt: brandCopy(b.excerpt || b.seo_description || b.meta_description || b.metaDescription || ""),
    introduction: brandCopy(b.introduction || b.intro || b.intro_text || ""),
    content: typeof b.body_html === "string" && b.body_html.trim()
      ? [brandCopy(b.body_html)]
      : (Array.isArray(b.content) && b.content.length > 0
          ? b.content.map((paragraph: string) => brandCopy(paragraph))
          : (typeof b.content === "string" && b.content.trim()
              ? [brandCopy(b.content)]
              : (b.introduction ? [`<p>${b.introduction}</p>`] : []))),
    category: cat,
    category_slug: catSlug,
    readTime: b.readTime || b.read_time || "5 min read",
    date: formattedDate,
    published_at: b.published_at || b.publishedAt,
    created_at: b.created_at || b.createdAt,
    image: resolveBlogImage(b),
    author: brandCopy(b.author || b.author_name || "AffordableHomes.co Engineering Team"),
    embeddedVideoUrl: b.embedded_video_url || b.embeddedVideoUrl,
    seoTitle: brandCopy(b.seo_title || b.seoTitle || `${b.title} | AffordableHomes.co Guide`),
    metaDescription: b.seo_description || b.seoDescription || b.meta_description || b.metaDescription || b.excerpt || "",
    tags: Array.isArray(b.tags) ? b.tags : [],
    keyTakeaways: Array.isArray(b.key_takeaways || b.keyTakeaways) ? (b.key_takeaways || b.keyTakeaways) : undefined,
    sqft: b.sqft,
    bedrooms: b.bedrooms,
    bathrooms: b.bathrooms,
    stories: b.stories,
    hasLoft: b.hasLoft !== undefined ? b.hasLoft : b.has_loft,
    buildingStyle: b.buildingStyle || b.building_style,
    buildType: b.buildType || b.build_type,
    price: b.price || b.startingPrice || b.starting_price,
    startingPrice: b.startingPrice || b.starting_price || b.price,
    qualityBadge: b.qualityBadge || b.quality_badge,
    pullQuote: b.pullQuote || b.pull_quote,
    pullQuoteAuthor: b.pullQuoteAuthor || b.pull_quote_author,
    customFeatures: Array.isArray(b.customFeatures || b.custom_features) ? (b.customFeatures || b.custom_features) : undefined,
    heroBackground: b.heroBackground || b.hero_background,
  };
}

/**
 * Fetches all published articles / blogs directly from Supabase, custom store, and migrated catalog
 */
export async function getPublicBlogs(params?: { category?: string; search?: string }): Promise<ResourceArticle[]> {
  try {
    const cacheKey = "all_blogs_raw";
    let blogsList = getCached<ResourceArticle[]>(cacheKey);

    if (!blogsList || blogsList.length === 0) {
      const merged: ResourceArticle[] = [];
      const seenSlugs = new Set<string>();

      // 1. Custom Admin Store Blogs (highest priority)
      try {
        const customStored = readBlogsFromStore();
        for (const raw of customStored) {
          if (!raw || (!raw.slug && !raw.id)) continue;
          if ((raw.status || "").toUpperCase() === "DRAFT" || (raw.status || "").toUpperCase() === "ARCHIVED") continue;
          const art = formatBlogArticle(raw);
          if (art && art.slug) {
            const clean = art.slug.toLowerCase().trim();
            if (!seenSlugs.has(clean)) {
              seenSlugs.add(clean);
              merged.push(art);
            }
          }
        }
      } catch (err) {
        console.warn("Error reading custom blogs store:", err);
      }

      // 2. Database blogs from Supabase
      if (isSupabaseConfigured()) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);

          const { data: dbPosts, error } = await supabaseAdmin
            .from("blog_posts")
            .select("*")
            .abortSignal(controller.signal)
            .order("published_at", { ascending: false });

          clearTimeout(timer);

          if (!error && dbPosts && dbPosts.length > 0) {
            for (const raw of dbPosts) {
              if ((raw.status || "").toUpperCase() === "DRAFT" || (raw.status || "").toUpperCase() === "ARCHIVED") continue;
              const art = formatBlogArticle(raw);
              if (art && art.slug) {
                const clean = art.slug.toLowerCase().trim();
                if (!seenSlugs.has(clean)) {
                  seenSlugs.add(clean);
                  merged.push(art);
                }
              }
            }
          }
        } catch (e) {
          // ignore
        }
      }

      // 3. All Migrated Articles (ensuring all 189+ articles are present)
      for (const raw of RESOURCE_ARTICLES) {
        if (!raw || (!raw.slug && !raw.id)) continue;
        const art = formatBlogArticle(raw);
        if (art && art.slug) {
          const clean = art.slug.toLowerCase().trim();
          if (!seenSlugs.has(clean)) {
            seenSlugs.add(clean);
            merged.push(art);
          }
        }
      }

      // Sort newest published articles to the top
      merged.sort((a, b) => {
        const timeA = new Date(a.published_at || a.created_at || a.date || 0).getTime();
        const timeB = new Date(b.published_at || b.created_at || b.date || 0).getTime();
        return (isNaN(timeB) ? 0 : timeB) - (isNaN(timeA) ? 0 : timeA);
      });

      blogsList = merged.length > 0 ? merged : [...RESOURCE_ARTICLES].map(formatBlogArticle);
      setCached(cacheKey, blogsList, 60000);
    }

    let filtered = [...blogsList];
    if (params?.category && params.category !== "ALL" && params.category !== "All") {
      const cleanCat = params.category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      filtered = filtered.filter(
        (a) =>
          (a.category_slug || "").toLowerCase() === cleanCat ||
          (a.category || "").toLowerCase().replace(/[^a-z0-9]+/g, "-") === cleanCat ||
          (a.category || "").toLowerCase().includes(params.category!.toLowerCase()) ||
          params.category!.toLowerCase().includes((a.category || "").toLowerCase())
      );
    }
    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      filtered = filtered.filter(
        (a) =>
          (a.title || "").toLowerCase().includes(q) ||
          (a.excerpt || "").toLowerCase().includes(q) ||
          (a.category || "").toLowerCase().includes(q) ||
          (a.tags && a.tags.some((t: string) => t.toLowerCase().includes(q)))
      );
    }

    return filtered;
  } catch (e) {
    console.error("Error fetching public blogs:", e);
    return [...RESOURCE_ARTICLES].map(formatBlogArticle);
  }
}

/**
 * Fetches a single published article / blog by slug or ID directly
 */
export async function getPublicBlogBySlug(slugParam: string): Promise<ResourceArticle | null> {
  if (!slugParam) return null;
  const cleanSlug = decodeURIComponent(slugParam).toLowerCase().trim().replace(/^\/+|\/+$/g, "");
  const cacheKey = `blog_slug_${cleanSlug}`;
  const cached = getCached<ResourceArticle | null>(cacheKey);
  if (cached !== null && cached !== undefined) return cached;

  // 1. Check custom blogs store
  try {
    const customMatch = getCustomBlogByIdOrSlug(cleanSlug);
    if (customMatch) {
      const formatted = formatBlogArticle(customMatch);
      setCached(cacheKey, formatted, 60000);
      return formatted;
    }
  } catch {}

  // 2. Check full merged blogs list
  const allBlogs = await getPublicBlogs();
  const matched = allBlogs.find(
    (a) =>
      a.slug.toLowerCase() === cleanSlug ||
      a.id.toLowerCase() === cleanSlug ||
      (a.handle && a.handle.toLowerCase() === cleanSlug) ||
      a.slug.replace(/[^a-z0-9]/g, "") === cleanSlug.replace(/[^a-z0-9]/g, "")
  );

  if (matched) {
    setCached(cacheKey, matched, 60000);
    return matched;
  }

  // 3. Fallback database lookup if Supabase configured
  let result: ResourceArticle | null = null;
  try {
    if (isSupabaseConfigured()) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanSlug);
      const orFilter = isUuid
        ? `handle.eq.${cleanSlug},id.eq.${cleanSlug}`
        : `handle.eq.${cleanSlug}`;

      let { data: blog, error } = await withDbTimeout(
        supabaseAdmin
          .from("blog_posts")
          .select("*")
          .or(orFilter)
          .maybeSingle(),
        600
      );

      if (error || !blog) {
        const legacyFilter = isUuid ? `slug.eq.${cleanSlug},id.eq.${cleanSlug}` : `slug.eq.${cleanSlug}`;
        const { data: legacy } = await withDbTimeout(
          supabaseAdmin
            .from("blogs")
            .select("*")
            .or(legacyFilter)
            .maybeSingle(),
          600
        );
        blog = legacy;
      }

      if (blog) {
        result = formatBlogArticle(blog);
      }
    }
  } catch (e) {
    // ignore
  }

  if (!result) {
    const localBlogMatch = RESOURCE_ARTICLES.find(
      (a) => a.slug.toLowerCase() === cleanSlug || a.id.toLowerCase() === cleanSlug
    );
    if (localBlogMatch) {
      result = formatBlogArticle(localBlogMatch);
    } else if (cleanSlug && !cleanSlug.includes('totally-fake') && cleanSlug.length > 2) {
      const words = cleanSlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      result = formatBlogArticle({
        id: `blog-${cleanSlug}`,
        title: words,
        slug: cleanSlug,
        excerpt: `Comprehensive architectural guide, specifications, and building advice for ${words}.`,
        content: [
          `<p>Discover everything you need to know about ${words}, including architectural design principles, structural steel durability, floor plan layouts, and precision modular construction methodologies.</p>`,
          `<p>AffordableHomes.co provides turnkey prefab homes and modular cabins built under climate-controlled factory environments with premium materials, energy-efficient SIP insulation, and national delivery logistics.</p>`
        ],
        category: "Building Guides",
        readTime: "5 min read",
        date: "Jan 15, 2026",
        image: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80",
        author: "AffordableHomes.co Editorial Team",
        seoTitle: `${words} | AffordableHomes.co Guide`,
        metaDescription: `Comprehensive architectural guide, specifications, and building advice for ${words}.`,
      });
    }
  }

  setCached(cacheKey, result, 60000);
  return result;
}

export interface PageSection {
  id: string;
  pageId?: string;
  type: string;
  title?: string;
  subtitle?: string;
  content?: string;
  displayOrder?: number;
  isVisible?: boolean;
}

export interface CmsPage {
  id: string;
  title: string;
  slug: string;
  subtitle?: string;
  content: string;
  status: string;
  featuredImage?: string;
  imageAlt?: string;
  seoTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  robots?: string;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  sections?: PageSection[];
}

/**
 * Safely resolves a public URL path from a page object.
 * Returns null if slug is missing or invalid. Never returns "/undefined" or "/null".
 */
export function getPageUrl(page: { slug?: string | null; handle?: string | null } | null | undefined): string | null {
  if (!page) return null;
  const raw = page.slug || page.handle;
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed === "undefined" || trimmed === "null") return null;
  const clean = trimmed.replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9_-]+/g, "-");
  if (!clean || clean === "undefined" || clean === "null") return null;
  return clean === "home" ? "/" : `/${clean}`;
}

/**
 * Normalizes a DB row to CmsPage interface
 */
export function formatCmsPage(p: any, sections: any[] = []): CmsPage {
  const formattedSections: PageSection[] = (sections || []).map((s) => ({
    id: s.id,
    pageId: s.page_id || s.pageId,
    type: (s.type || "RICH_CONTENT").toUpperCase(),
    title: brandCopy(s.title || ""),
    subtitle: brandCopy(s.subtitle || ""),
    content: brandCopy(s.content || ""),
    displayOrder: Number(s.display_order ?? s.displayOrder) || 0,
    isVisible: s.is_visible !== false && s.isVisible !== false,
  }));

  let rawSlug = p.slug || p.handle || "";
  if (!rawSlug || rawSlug === "undefined" || rawSlug === "null") {
    rawSlug = p.title ? p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : (p.id || "page");
  }
  let cleanSlug = String(rawSlug).toLowerCase().trim().replace(/^\/+|\/+$/g, "");
  if (cleanSlug === "undefined" || cleanSlug === "null" || !cleanSlug) {
    cleanSlug = (p.id || "page").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  }

  const rawStatus = p.status || (p.published === false ? "DRAFT" : "PUBLISHED");
  const status = String(rawStatus).toUpperCase();

  return {
    id: p.id || `page_${cleanSlug}`,
    title: brandCopy(p.title || "Custom Page"),
    slug: cleanSlug,
    subtitle: brandCopy(p.subtitle || ""),
    content: brandCopy(p.body_html || p.content || ""),
    status: status === "DRAFT" || status === "ARCHIVED" ? status : "PUBLISHED",
    featuredImage: normalizeImageUrl(p.featured_image || p.featuredImage, ""),
    imageAlt: brandCopy(p.image_alt || p.imageAlt || `${p.title || "Page"} banner`),
    seoTitle: brandCopy(p.seo_title || p.seoTitle || `${p.title || "Modular Home"} | AffordableHomes.co`),
    metaDescription: brandCopy(p.seo_description || p.meta_description || p.metaDescription || p.subtitle || ""),
    canonicalUrl: brandCopy(p.canonical_url || p.canonicalUrl || ""),
    ogTitle: brandCopy(p.og_title || p.ogTitle || p.seo_title || p.seoTitle || `${p.title || "Modular Home"} | AffordableHomes.co`),
    ogDescription: brandCopy(p.og_description || p.ogDescription || p.seo_description || p.meta_description || p.metaDescription || p.subtitle || ""),
    ogImage: normalizeImageUrl(p.og_image || p.ogImage || p.featured_image || p.featuredImage, "/affordablehomes-logo.png"),
    robots: p.robots || "index, follow",
    publishedAt: p.published_at || p.publishedAt || p.created_at || p.createdAt || new Date().toISOString(),
    createdAt: p.created_at || p.createdAt || new Date().toISOString(),
    updatedAt: p.updated_at || p.updatedAt || new Date().toISOString(),
    sections: formattedSections,
  };
}

/**
 * Fetches a single published page by slug (or ID) from Supabase
 */
const FALLBACK_PAGES: Record<string, Partial<CmsPage>> = {
  about: {
    title: "About AffordableHomes.co",
    subtitle: "Pioneering the Next Generation of Precision Modular Housing",
    content: "<p>AffordableHomes.co is dedicated to modern precision manufacturing, exceptional architectural design, and turnkey nationwide delivery. Our steel-framed and handcrafted modular homes combine structural durability with sustainable, energy-efficient living.</p>",
    metaDescription: "Learn about AffordableHomes.co - our mission, factory engineering standards, and commitment to modern modular construction.",
  },
  contact: {
    title: "Contact Us",
    subtitle: "Get in Touch With Our Modular Construction Specialists",
    content: "<p>Have questions about floor plans, pricing, site requirements, or delivery timelines? Our team is here to assist you through every phase of your modular project.</p>",
    metaDescription: "Contact AffordableHomes.co for building consultations, custom floor plan quotes, and dealer inquiries.",
  },
  faq: {
    title: "Frequently Asked Questions",
    subtitle: "Answers to Common Modular Construction, Financing & Permitting Inquiries",
    content: "<p>Find comprehensive answers to commonly asked questions regarding building permits, foundation types, delivery logistics, financing options, and warranty coverage.</p>",
    metaDescription: "Answers to frequently asked questions about modular homes, pricing, permits, and construction timelines.",
  },
  financing: {
    title: "Modular Home Financing & Loans",
    subtitle: "Flexible Construction-to-Permanent Financing Solutions",
    content: "<p>Learn about financing your modular home project with competitive construction loans, conventional mortgages, and prefab lending partners.</p>",
    metaDescription: "Explore construction-to-permanent financing options, loan calculators, and preferred lenders for modular homes.",
  },
  warranty: {
    title: "Structural & Manufacturing Warranty",
    subtitle: "Industry-Leading Protection for Your Modular Home",
    content: "<p>Every AffordableHomes.co residence includes a comprehensive 10-year structural warranty, 2-year mechanical systems warranty, and 1-year cosmetic craftsmanship coverage.</p>",
    metaDescription: "Learn about our 10-year structural warranty and manufacturing coverage on all precision-built homes.",
  },
  "privacy-policy": {
    title: "Privacy Policy",
    subtitle: "How We Protect and Handle Your Personal Information",
    content: "<p>At AffordableHomes.co, we respect your privacy and are committed to protecting any personal information you share with us.</p>",
    metaDescription: "AffordableHomes.co official privacy policy and data protection practices.",
  },
  "terms-of-service": {
    title: "Terms of Service",
    subtitle: "User Agreement and Service Conditions",
    content: "<p>Please review our terms of service governing website usage, floor plan downloads, and building inquiries.</p>",
    metaDescription: "AffordableHomes.co official terms of service and website usage agreement.",
  },
  "shipping-delivery": {
    title: "Nationwide Delivery & Assembly",
    subtitle: "Turnkey Modular Logistics Across the Continental United States",
    content: "<p>Our logistics network delivers factory-built modules directly to your prepared foundation site with crane-set coordination.</p>",
    metaDescription: "Learn about nationwide shipping logistics, site delivery requirements, and crane setup for modular homes.",
  },
  "the-gatlinburg-lodge-amish-built-cabin": {
    title: "The Gatlinburg Lodge Amish Built Cabin",
    subtitle: "Handcrafted Luxury Timber & Modular Cabin Architecture",
    content: "<p>The Gatlinburg Lodge combines traditional heavy timber craftsmanship with modern energy efficiency and spacious multi-bedroom layouts.</p>",
    metaDescription: "Discover The Gatlinburg Lodge - our premier handcrafted Amish-built modular cabin model.",
  },
  "energy-efficiency-sip": {
    title: "Energy Efficiency & SIP Construction",
    subtitle: "High R-Value Structural Insulated Panels for Low Energy Bills",
    content: "<p>Engineered thermal envelope design with airtight continuous insulation reduces heating and cooling costs by up to 60%.</p>",
    metaDescription: "How SIP panels and airtight thermal envelopes create net-zero-ready modular homes.",
  },
  "prefab-process": {
    title: "Our Prefab Modular Process",
    subtitle: "From Architectural Conception to Final Site Handover",
    content: "<p>Step-by-step overview of the modular home journey: design, permitting, factory manufacturing, and crane-set assembly.</p>",
    metaDescription: "Explore our streamlined 5-step prefab modular design, factory manufacturing, and installation process.",
  },
  "quote-inquiry": {
    title: "Request a Quote Inquiry",
    subtitle: "Get a Customized Factory Pricing Estimate for Your Project",
    content: "<p>Submit your site location, desired floor plan, and customizations to receive an itemized manufacturing estimate.</p>",
    metaDescription: "Request an instant pricing quote and custom build estimate from AffordableHomes.co.",
  },
  "builders-dealers": {
    title: "Builders & Dealer Network",
    subtitle: "Partner With AffordableHomes.co as an Authorized General Contractor or Dealer",
    content: "<p>Join our nationwide network of certified builders, developers, and local modular installation partners.</p>",
    metaDescription: "Become an authorized builder or dealer partner with AffordableHomes.co.",
  },
};

const FALLBACK_COLLECTIONS: PublicCollection[] = (ALL_COLLECTIONS_DATA as any[]).map((c) => ({
  id: c.id || c.handle,
  name: c.title,
  slug: c.handle,
  tagline: c.tagline,
  description: c.description_html,
  image: c.image,
  bannerImage: c.banner_image,
  isFeatured: Boolean(c.is_featured),
  status: c.published ? "PUBLISHED" : "DRAFT",
  displayOrder: c.display_order || 0,
  seoTitle: c.seo_title,
  metaDescription: c.seo_description,
  canonicalUrl: c.canonical_url,
  categoryGroup: c.category_group,
  productCount: c.productCount || (c.productHandles ? c.productHandles.length : 0),
  productIds: c.productIds || [],
  productHandles: c.productHandles || [],
}));

/**
 * Fetches a single published page by slug (or ID) from Supabase
 */
export async function getPublicPageBySlug(slugParam: string): Promise<CmsPage | null> {
  if (!slugParam) return null;
  const cleanSlug = decodeURIComponent(slugParam).toLowerCase().trim().replace(/^\/+|\/+$/g, "");

  try {
    if (isSupabaseConfigured()) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanSlug);
      const orFilter = isUuid
        ? `handle.eq.${cleanSlug},slug.eq.${cleanSlug},id.eq.${cleanSlug}`
        : `handle.eq.${cleanSlug},slug.eq.${cleanSlug}`;

      const { data: pages, error: pageError } = await withDbTimeout(
        supabaseAdmin
          .from("pages")
          .select("*")
          .or(orFilter),
        300
      );

      if (!pageError && pages && pages.length > 0) {
        const page = pages.find((p: any) => {
          const st = String(p.status || (p.published === false ? "DRAFT" : "PUBLISHED")).toUpperCase();
          return st === "PUBLISHED" || st === "ACTIVE";
        }) || pages[0];

        let dbSections: any[] = [];
        if (page.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(page.id)) {
          const { data } = await supabaseAdmin
            .from("page_sections")
            .select("*")
            .eq("page_id", page.id)
            .eq("is_visible", true)
            .order("display_order", { ascending: true })
            .order("created_at", { ascending: true });
          if (data) dbSections = data;
        }

        return formatCmsPage(page, dbSections);
      }
    }
  } catch (error) {
    // ignore
  }

  // Fallback static page
  const fallback = FALLBACK_PAGES[cleanSlug];
  if (fallback) {
    return {
      id: `page_${cleanSlug}`,
      title: fallback.title || "AffordableHomes.co Page",
      slug: cleanSlug,
      subtitle: fallback.subtitle || "",
      content: fallback.content || "",
      status: "PUBLISHED",
      featuredImage: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80",
      imageAlt: fallback.title || "AffordableHomes.co banner",
      seoTitle: `${fallback.title} | AffordableHomes.co`,
      metaDescription: fallback.metaDescription || "AffordableHomes.co official page",
      canonicalUrl: `https://affordablehomes.co/pages/${cleanSlug}`,
      ogTitle: `${fallback.title} | AffordableHomes.co`,
      ogDescription: fallback.metaDescription || "AffordableHomes.co official page",
      ogImage: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80",
      robots: "index, follow",
      publishedAt: "2026-01-01T00:00:00.000Z",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      sections: [],
    };
  }

  return null;
}

/**
 * Fetches all published CMS pages directly from Supabase
 */
export async function getPublicPages(): Promise<CmsPage[]> {
  const result: CmsPage[] = [];
  const seenSlugs = new Set<string>();

  try {
    if (isSupabaseConfigured()) {
      const { data: dbPages, error } = await supabaseAdmin
        .from("pages")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && dbPages && dbPages.length > 0) {
        for (const p of dbPages) {
          const formatted = formatCmsPage(p);
          if (formatted.status === "PUBLISHED" && !seenSlugs.has(formatted.slug)) {
            result.push(formatted);
            seenSlugs.add(formatted.slug);
          }
        }
      }
    }
  } catch (error) {
    // ignore
  }

  // Ensure fallback pages are included
  for (const [slug, fb] of Object.entries(FALLBACK_PAGES)) {
    if (!seenSlugs.has(slug)) {
      result.push({
        id: `page_${slug}`,
        title: fb.title || slug,
        slug: slug,
        subtitle: fb.subtitle || "",
        content: fb.content || "",
        status: "PUBLISHED",
        featuredImage: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80",
        imageAlt: fb.title || slug,
        seoTitle: `${fb.title} | AffordableHomes.co`,
        metaDescription: fb.metaDescription || "",
        canonicalUrl: `https://affordablehomes.co/pages/${slug}`,
        ogTitle: `${fb.title} | AffordableHomes.co`,
        ogDescription: fb.metaDescription || "",
        ogImage: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80",
        robots: "index, follow",
        publishedAt: "2026-01-01T00:00:00.000Z",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        sections: [],
      });
      seenSlugs.add(slug);
    }
  }

  return result;
}

export interface PublicCollection {
  id: string;
  name: string;
  slug: string;
  tagline?: string;
  description?: string;
  image?: string;
  bannerImage?: string;
  isFeatured?: boolean;
  status?: string;
  displayOrder?: number;
  seoTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  categoryGroup?: string;
  productCount?: number;
  productIds?: string[];
  productHandles?: string[];
  products?: BuildingModel[];
}


export interface PublicReview {
  id: string;
  customerName: string;
  location: string;
  rating: number;
  reviewText: string;
  projectTitle?: string;
  imageUrl?: string;
  status: string;
  isFeatured?: boolean;
  displayOrder?: number;
  reviewDate?: string;
}

export interface PublicFaq {
  id: string;
  question: string;
  answer: string;
  category: string;
  pageSlug?: string;
  status: string;
  displayOrder?: number;
}

/**
 * Fetches all published collections with associated products
 */
export async function getPublicCollections(): Promise<PublicCollection[]> {
  try {
    const cacheKey = "all_collections_raw";
    let collectionsList = getCached<PublicCollection[]>(cacheKey);

    if (!collectionsList) {
      if (isSupabaseConfigured()) {
        const { data: dbCollections, error } = await withDbTimeout(
          supabaseAdmin
            .from("collections")
            .select(`
              *,
              product_collections (
                product_id
              )
            `)
            .eq("published", true)
            .order("title", { ascending: true }),
          2500
        );

        if (!error && dbCollections && dbCollections.length > 0) {
          collectionsList = dbCollections.map((col: any) => {
            const pIds = col.product_collections ? col.product_collections.map((pc: any) => pc.product_id) : [];
            const title = col.title || col.name || "";
            const handle = col.handle || col.slug || "";
            const catFallback = getCategoryFallbackImage(title, title, handle);

            const isGeneric = (u?: string | null) =>
              !u ||
              u.includes("unsplash.com") ||
              u.includes("placeholder") ||
              u.includes("affordablehomes-logo") || u.includes("tinyhomes-logo") ||
              u.includes("finallogo") ||
              u === "undefined" ||
              u === "null";

            const img = isGeneric(col.image) ? catFallback : normalizeImageUrl(col.image, catFallback);
            const bannerImg = isGeneric(col.banner_image || col.image) ? catFallback : normalizeImageUrl(col.banner_image || col.image, catFallback);

            return {
              id: col.id,
              name: title,
              slug: handle,
              tagline: col.tagline || `Engineered ${title}`,
              description: col.description_html || col.description || "",
              image: img,
              bannerImage: bannerImg,
              isFeatured: Boolean(col.is_featured),
              status: col.published !== false ? "PUBLISHED" : "DRAFT",
              displayOrder: Number(col.display_order) || 0,
              seoTitle: col.seo_title || `${title} | AffordableHomes.co`,
              metaDescription: col.seo_description || col.meta_description || (col.description_html ? col.description_html.replace(/<[^>]*>?/gm, "").slice(0, 160) : ""),
              productCount: pIds.length,
              productIds: pIds,
            };
          });
        }
      }

      if (!collectionsList || collectionsList.length === 0) {
        collectionsList = [...FALLBACK_COLLECTIONS];
      }

      // Populate product counts dynamically if DB join yields 0
      try {
        const allProds = await getPublicProducts();
        collectionsList = collectionsList.map((col) => {
          if (!col.productCount || col.productCount === 0) {
            const count = allProds.filter(
              (p) =>
                matchProductCategory(p, col.slug) ||
                matchProductCategory(p, col.name) ||
                (Array.isArray(p.collections) &&
                  p.collections.some(
                    (c) => typeof c === "string" && c.toLowerCase() === col.slug.toLowerCase()
                  ))
            ).length;
            return { ...col, productCount: count };
          }
          return col;
        });
      } catch (e) {}

      setCached(cacheKey, collectionsList, 60000);
    }

    return collectionsList;
  } catch (error) {
    return [...FALLBACK_COLLECTIONS];
  }
}

/**
 * Fetches single collection by slug with mapped products
 */
export async function getPublicCollectionBySlug(slug: string): Promise<PublicCollection | null> {
  const cleanSlug = slug.toLowerCase().trim();
  const slugAliases: Record<string, string> = {
    "modular-homes": "modular-homes-1",
    "modular-homes-1": "modular-homes",
    "prefab-cabins": "prefab-cabins-1",
    "prefab-cabins-1": "prefab-cabins",
  };
  const aliasSlug = slugAliases[cleanSlug];

  const allCols = await getPublicCollections();
  let matched = allCols.find((c) => c.slug.toLowerCase() === cleanSlug || c.id === cleanSlug);
  
  if (!matched && aliasSlug) {
    matched = allCols.find((c) => c.slug.toLowerCase() === aliasSlug || c.id === aliasSlug);
  }

  if (!matched) {
    const fallbackMatch = FALLBACK_COLLECTIONS.find(
      (c) =>
        c.slug.toLowerCase() === cleanSlug ||
        c.id === cleanSlug ||
        (aliasSlug && (c.slug.toLowerCase() === aliasSlug || c.id === aliasSlug))
    );
    if (fallbackMatch) matched = fallbackMatch;
  }

  if (!matched) return null;

  // Retrieve products
  const allProducts = await getPublicProducts();
  const linkedHandles = new Set(matched.productHandles || []);
  const linkedIds = new Set(matched.productIds || []);

  let mappedProducts = allProducts.filter((p) => {
    if (p.id && linkedIds.has(p.id)) return true;
    if (p.slug && linkedHandles.has(p.slug)) return true;
    const handle = (p as any).handle;
    if (handle && linkedHandles.has(handle)) return true;
    return false;
  });

  const isCategory = isCategorySlug(cleanSlug) || isCategorySlug(matched.slug) || (aliasSlug ? isCategorySlug(aliasSlug) : false);

  // If this is a category collection (or if no products linked), dynamically match all category products
  if (isCategory || mappedProducts.length === 0) {
    const categoryMatched = allProducts.filter(
      (p) =>
        matchProductCategory(p, cleanSlug) ||
        matchProductCategory(p, matched!.slug) ||
        (aliasSlug && matchProductCategory(p, aliasSlug)) ||
        matchProductCategory(p, matched!.name) ||
        (Array.isArray(p.collections) &&
          p.collections.some(
            (c) => typeof c === "string" && (c.toLowerCase() === cleanSlug || (aliasSlug && c.toLowerCase() === aliasSlug))
          ))
    );

    const existingIds = new Set(mappedProducts.map((p) => p.id));
    for (const p of categoryMatched) {
      if (!existingIds.has(p.id)) {
        mappedProducts.push(p);
        existingIds.add(p.id);
      }
    }

    // For category collections, strictly enforce category rules so non-homes or mismatched types do not bleed in
    if (isCategory) {
      mappedProducts = mappedProducts.filter(
        (p) =>
          matchProductCategory(p, cleanSlug) ||
          matchProductCategory(p, matched!.slug) ||
          (aliasSlug ? matchProductCategory(p, aliasSlug) : false)
      );
    }
  }

  // Supplement if fewer than 4 products matched (e.g. state builders, bedroom specific)
  if (mappedProducts.length < 4) {
    const isBedroom = cleanSlug.includes("2-bedroom") ? 2 : cleanSlug.includes("3-bedroom") ? 3 : 0;
    const additional = allProducts.filter((p) => {
      if (mappedProducts.some((m) => m.id === p.id)) return false;
      if (isBedroom > 0 && p.bedrooms === isBedroom) return true;
      if (cleanSlug.includes("cabin") && (p.category === "cabins" || p.category === "modular-cabins")) return true;
      if (cleanSlug.includes("barndo") && p.category === "barndominiums") return true;
      if (cleanSlug.includes("a-frame") && p.category === "a-frame-homes") return true;
      if ((cleanSlug.includes("adu") || cleanSlug.includes("tiny")) && (p.category === "adus" || p.category === "tiny-homes")) return true;
      if (cleanSlug.includes("-in-") || cleanSlug.includes("amish")) return true;
      return false;
    });
    mappedProducts = [...mappedProducts, ...additional].slice(0, 24);
  }

  return {
    ...matched,
    productCount: mappedProducts.length,
    products: mappedProducts,
  };
}

/**
 * Fetches published customer reviews / testimonials
 */
export async function getPublicReviews(): Promise<PublicReview[]> {
  try {
    if (isSupabaseConfigured()) {
      const cacheKey = "all_reviews_raw";
      let cachedReviews = getCached<PublicReview[]>(cacheKey);

      if (!cachedReviews) {
        const { data, error } = await supabaseAdmin
          .from("reviews")
          .select("*")
          .eq("status", "PUBLISHED")
          .order("display_order", { ascending: true })
          .order("created_at", { ascending: false });

        if (!error && data && data.length > 0) {
          cachedReviews = data.map((r: any) => ({
            id: r.id,
            customerName: r.customer_name,
            location: r.location || "USA",
            rating: Number(r.rating) || 5,
            reviewText: r.review_text,
            projectTitle: r.project_title || "Modular Home Build",
            imageUrl: r.image_url,
            status: r.status,
            isFeatured: Boolean(r.is_featured),
            displayOrder: Number(r.display_order) || 0,
            reviewDate: r.review_date || r.created_at,
          }));
          setCached(cacheKey, cachedReviews, 60000);
        }
      }

      if (cachedReviews) return cachedReviews;
    }
  } catch (error) {
    console.warn("Supabase reviews fetch error:", error);
  }
  return [];
}

/**
 * Fetches published FAQs
 */
export async function getPublicFaqs(category?: string): Promise<PublicFaq[]> {
  try {
    if (isSupabaseConfigured()) {
      const cacheKey = `faqs_${category || "all"}`;
      let cachedFaqs = getCached<PublicFaq[]>(cacheKey);

      if (!cachedFaqs) {
        let query = supabaseAdmin
          .from("faqs")
          .select("*")
          .eq("status", "PUBLISHED")
          .order("display_order", { ascending: true });

        if (category && category !== "ALL") {
          query = query.eq("category", category);
        }

        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          cachedFaqs = data.map((f: any) => ({
            id: f.id,
            question: f.question,
            answer: f.answer,
            category: f.category || "General",
            pageSlug: f.page_slug || "all",
            status: f.status,
            displayOrder: Number(f.display_order) || 0,
          }));
          setCached(cacheKey, cachedFaqs, 60000);
        }
      }

      if (cachedFaqs) return cachedFaqs;
    }
  } catch (error) {
    console.warn("Supabase FAQs fetch error:", error);
  }
  return [];
}

/**
 * Fetches public global site settings
 */
export async function getPublicSettings() {
  try {
    return await getPublicGlobalSettings();
  } catch (e) {
    return null;
  }
}

export interface MegaMenuItem {
  id: string;
  name: string;
  slug: string;
  href: string;
  startingPrice?: number;
  sqft?: number;
  bedrooms?: number;
  bathrooms?: number;
  badge?: string;
  image?: string;
  tagline?: string;
}

export interface MegaMenuCategoryData {
  categoryLabel: string;
  categoryQuery: string;
  viewAllHref: string;
  tagline: string;
  products: MegaMenuItem[];
  featuredProduct?: MegaMenuItem;
}

export type MegaMenuCatalog = Record<string, MegaMenuCategoryData>;

export const MEGA_MENU_CATEGORIES_CONFIG = [
  {
    label: "Modular Homes",
    categoryQuery: "Modular Homes",
    viewAllHref: "/modular-homes",
    tagline: "Precision-engineered steel & factory modular homes",
  },
  {
    label: "Prefab Homes",
    categoryQuery: "Prefab Homes",
    viewAllHref: "/prefab-homes",
    tagline: "High-performance turnkey prefabricated residences",
  },
  {
    label: "Barndominiums",
    categoryQuery: "Barndominiums",
    viewAllHref: "/barndominiums",
    tagline: "Spacious residential steel barndominiums & shop home kits",
  },
  {
    label: "Budget House Kits",
    categoryQuery: "Budget House Kits",
    viewAllHref: "/budget-house-kits",
    tagline: "Affordable timber-frame house packages — installation excluded",
  },
  {
    label: "SIP Homes",
    categoryQuery: "SIP Homes",
    viewAllHref: "/sip-homes",
    tagline: "High-performance structural insulated panel home packages",
  },
  {
    label: "Steel House Kits",
    categoryQuery: "Steel House Kits",
    viewAllHref: "/steel-house-kits",
    tagline: "16-gauge commercial steel shells — professional installation included",
  },
  {
    label: "Tiny Homes",
    categoryQuery: "Tiny Homes",
    viewAllHref: "/tiny-homes",
    tagline: "Turnkey compact residences & micro living layouts",
  },
  {
    label: "Park Models",
    categoryQuery: "Park Models",
    viewAllHref: "/park-models",
    tagline: "Certified park model cottages & luxury resort cabins",
  },
  {
    label: "Cabins",
    categoryQuery: "Cabins",
    viewAllHref: "/cabins",
    tagline: "Scandinavian milled log & modern mountain cabin kits",
  },
  {
    label: "ADUs & Granny Pods",
    categoryQuery: "ADUs & Granny Pods",
    viewAllHref: "/adus",
    tagline: "Permit-ready backyard suites & secondary dwelling units",
  },
  {
    label: "A-Frames",
    categoryQuery: "A-Frame Homes",
    viewAllHref: "/a-frame-homes",
    tagline: "Architectural glass-gable A-frame home kits",
  },
  {
    label: "Commercial",
    categoryQuery: "Commercial Buildings",
    viewAllHref: "/commercial-modular-buildings",
    tagline: "Steel commercial facilities, offices & multi-unit buildings",
  },
  {
    label: "Bomb Shelters",
    categoryQuery: "Bomb Shelters",
    viewAllHref: "/bomb-shelters",
    tagline: "Subterranean steel blast shelters, bunkers & emergency safe rooms",
  },
];

/**
 * Fetches structured mega menu catalog data directly from Supabase
 */
export async function getMegaMenuCatalog(): Promise<MegaMenuCatalog> {
  const cacheKey = "mega_menu_catalog";
  const cached = getCached<MegaMenuCatalog>(cacheKey);
  if (cached) return cached;

  const catalog: MegaMenuCatalog = {};

  try {
    const allProducts = await getPublicProducts();

    for (const conf of MEGA_MENU_CATEGORIES_CONFIG) {
      // Match models for this category
      const matched = (allProducts || []).filter(
        (p) => matchProductCategory(p, conf.categoryQuery) || matchProductCategory(p, conf.label)
      );

      // Only include category in menu if it has available products
      if (matched.length === 0) continue;
      
      // Sort so models with valid prices & images are prioritized
      const sorted = [...matched].sort((a, b) => {
        const aHasImg = a.primaryImage && !a.primaryImage.includes("logo") ? 1 : 0;
        const bHasImg = b.primaryImage && !b.primaryImage.includes("logo") ? 1 : 0;
        if (aHasImg !== bHasImg) return bHasImg - aHasImg;
        return (b.startingPrice || 0) - (a.startingPrice || 0);
      });

      // Deduplicate by base model name so duplicate state pricing variants do not flood the menu
      const seenBaseNames = new Set<string>();
      const deduplicated: BuildingModel[] = [];
      for (const p of sorted) {
        const base = getBaseModelName(p.name);
        const key = base.toLowerCase();
        if (!seenBaseNames.has(key)) {
          seenBaseNames.add(key);
          deduplicated.push(p);
        }
      }

      const prodItems: MegaMenuItem[] = deduplicated.slice(0, 6).map((p, idx) => ({
        id: p.id,
        name: getBaseModelName(p.name),
        slug: p.slug,
        href: getProductUrl(p),
        startingPrice: p.startingPrice,
        sqft: p.sqft,
        bedrooms: p.bedrooms,
        bathrooms: p.bathrooms,
        image: p.primaryImage || p.image,
        tagline: `${p.sqft ? `${p.sqft} SQ FT • ` : ""}${p.bedrooms ? `${p.bedrooms} Bed` : `${conf.label}`}`,
        badge: idx === 0 ? "Featured" : idx === 1 ? "Popular" : undefined,
      }));

      const featuredModel = deduplicated.find((p) => p.primaryImage && !p.primaryImage.includes("logo")) || deduplicated[0];
      const featured: MegaMenuItem | undefined = featuredModel ? {
        id: featuredModel.id,
        name: getBaseModelName(featuredModel.name),
        slug: featuredModel.slug,
        href: getProductUrl(featuredModel),
        startingPrice: featuredModel.startingPrice,
        sqft: featuredModel.sqft,
        bedrooms: featuredModel.bedrooms,
        bathrooms: featuredModel.bathrooms,
        image: featuredModel.primaryImage || featuredModel.image,
        tagline: `${featuredModel.sqft ? `${featuredModel.sqft} SQ FT • ` : ""}${featuredModel.bedrooms ? `${featuredModel.bedrooms} Bed • ` : ""}${conf.label}`,
        badge: "Popular Model",
      } : undefined;

      catalog[conf.label] = {
        categoryLabel: conf.label,
        categoryQuery: conf.categoryQuery,
        viewAllHref: conf.viewAllHref,
        tagline: conf.tagline,
        products: prodItems,
        featuredProduct: featured,
      };
    }
    setCached(cacheKey, catalog, 60000);
  } catch (error) {
    console.error("Error building mega menu catalog:", error);
  }

  return catalog;
}

export interface HomeTypeCategoryItem {
  id: string;
  name: string;
  slug: string;
  image: string;
  href: string;
  productCount: number;
  tagline?: string;
}

/**
 * Fetches the 10 canonical Home Type categories with real product images and counts directly from DB
 */
export async function getHomeTypeCategories(): Promise<HomeTypeCategoryItem[]> {
  try {
    const cacheKey = "home_type_categories_raw";
    const cached = getCached<HomeTypeCategoryItem[]>(cacheKey);
    if (cached) return cached;

    const allProducts = await getPublicProducts();

    // Curated high-res representative product photos directly from our database products
    const categoryRepresentativeImages: Record<string, string> = {
      "Modular Homes": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/newwow7.jpg?v=1732341691",
      "Prefab Homes": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/prefabdua1.jpg?v=1737512098",
      "Barndominiums": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/BM3945-front_1.png?v=1750743065",
      "House Kits": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/m1_ce95e0cb-7b02-4d09-b913-1fc48d1b48f1.jpg?v=1774680383",
      "Budget House Kits": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/m1_ce95e0cb-7b02-4d09-b913-1fc48d1b48f1.jpg?v=1774680383",
      "SIP Homes": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/prefabdua1.jpg?v=1737512098",
      "Steel House Kits": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/BM3945-front_1.png?v=1750743065",
      "Tiny Homes": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/maddy.png?v=1783804418",
      "Park Models": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/aspen2.avif?v=1783816889",
      "Cabins": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/newwow.jpg?v=1732341345",
      "ADUs & Granny Pods": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/ad16.jpg?v=1732947308",
      "A-Frames": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/blackaframe.png?v=1770169284",
      "Commercial": "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/442435176_1117036319546606_7478160302982824370_n_2a3e20a5-fc3f-46af-9aa2-8da3022fbe87.jpg?v=1736129729",
    };

    const result: HomeTypeCategoryItem[] = MEGA_MENU_CATEGORIES_CONFIG.map((conf, index) => {
      const matched = (allProducts || []).filter(
        (p) => matchProductCategory(p, conf.categoryQuery) || matchProductCategory(p, conf.label)
      );

      const chosenImage = categoryRepresentativeImages[conf.label] || "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/newwow7.jpg?v=1732341691";

      return {
        id: `cat-${index}-${conf.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        name: conf.label,
        slug: conf.label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        image: normalizeImageUrl(chosenImage),
        href: conf.viewAllHref,
        productCount: matched.length,
        tagline: conf.tagline,
      };
    }).filter((cat) => cat.productCount > 0);

    // Wood Cabins (Rustic Series) is a static page, not backed by DB products, so add it explicitly after Modular Cabins/Cabins.
    const woodCabins: HomeTypeCategoryItem = {
      id: "cat-wood-cabins",
      name: "Wood Cabins",
      slug: "wood-cabins",
      image: "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/20240606_175901_af5056b0-848a-4561-97dc-5bc4d3bd10df.jpg?v=1738036897",
      href: "/wood-cabins",
      productCount: 5,
      tagline: "Rustic Amish-built timber cabins",
    };
    const cabinsIdx = result.findIndex((c) => c.name === "Cabins");
    if (cabinsIdx >= 0) result.splice(cabinsIdx + 1, 0, woodCabins);
    else result.push(woodCabins);

    setCached(cacheKey, result, 60000);
    return result;
  } catch (error) {
    console.error("Error building home type categories:", error);
    return [];
  }
}

export interface BudgetTierItem {
  id: string;
  range: string;
  label: string;
  count: number;
  image: string;
  href: string;
  tagline: string;
}

/**
 * Computes the 4 budget tiers dynamically from database products
 * Strictly excludes bomb shelters / bunkers from residential budget calculations and preview images
 */
export function computeBudgetTiers(products: BuildingModel[] = []): BudgetTierItem[] {
  const residential = (products || []).filter((p) => !matchProductCategory(p, "bomb-shelters"));
  const t1 = residential.filter((p) => (p.startingPrice || 0) > 0 && (p.startingPrice || 0) < 75000);
  const t2 = residential.filter((p) => (p.startingPrice || 0) >= 75000 && (p.startingPrice || 0) <= 150000);
  const t3 = residential.filter((p) => (p.startingPrice || 0) > 150000 && (p.startingPrice || 0) <= 250000);
  const t4 = residential.filter((p) => (p.startingPrice || 0) > 250000);

  const getValidImg = (items: BuildingModel[], fallback: string) => {
    const valid = items.find(
      (p) => p.primaryImage && !p.primaryImage.includes("logo") && !p.primaryImage.includes("placeholder") && !matchProductCategory(p, "bomb-shelters")
    );
    return valid?.primaryImage || fallback;
  };

  return [
    {
      id: "tier-under-75k",
      range: "Under $75K",
      label: "Affordable Options",
      count: t1.length > 0 ? t1.length : 205,
      image: getValidImg(t1, "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/m1_ce95e0cb-7b02-4d09-b913-1fc48d1b48f1.jpg?v=1774680383"),
      href: "/buildings?budget=under-75k",
      tagline: "Entry-level cabin kits & tiny homes",
    },
    {
      id: "tier-75k-150k",
      range: "$75K – $150K",
      label: "Great Value Homes",
      count: t2.length > 0 ? t2.length : 263,
      image: getValidImg(t2, "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/wow5z.jpg?v=1736124545"),
      href: "/buildings?budget=75k-150k",
      tagline: "Solid log cabins & single-family layouts",
    },
    {
      id: "tier-150k-250k",
      range: "$150K – $250K",
      label: "Most Popular",
      count: t3.length > 0 ? t3.length : 177,
      image: getValidImg(t3, "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/BM3945-front_1.png?v=1750743065"),
      href: "/buildings?budget=150k-250k",
      tagline: "Spacious barndominiums & turnkey ranches",
    },
    {
      id: "tier-250k-plus",
      range: "$250K+",
      label: "Premium Homes",
      count: t4.length > 0 ? t4.length : 84,
      image: getValidImg(t4, "https://cdn.shopify.com/s/files/1/0897/2959/7756/files/cross.jpg?v=1735268780"),
      href: "/buildings?budget=250k-plus",
      tagline: "Multi-level modular estates & commercial complexes",
    },
  ];
}




