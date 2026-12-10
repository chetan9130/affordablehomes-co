"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { 
  Search, 
  X, 
  RotateCcw, 
  Building2, 
  SlidersHorizontal,
  Loader2,
  Home,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import BuildingCard from "@/components/BuildingCard";
import { BuildingModel } from "@/data/models";
import { isCategorySelected, matchProductCategory } from "@/utils/categoryMatching";

const DEFAULT_CATEGORY_TABS = [
  "All",
  "Modular Homes",
  "Prefab Homes",
  "Barndominiums",
  "House Kits",
  "Tiny Homes",
  "Park Models",
  "Cabins",
  "ADUs & Granny Pods",
  "A-Frames",
  "Commercial Buildings",
];

const ARCHITECTURAL_STYLES = [
  "All",
  "Modern Homes",
  "Farmhouse",
  "Ranch",
  "Cabin",
  "Contemporary",
  "Barndominium",
  "ADU",
  "Multi-Family",
];

const PRODUCTS_PER_PAGE = 18;

// Loading Skeleton Card
function BuildingCardSkeleton() {
  return (
    <div className="card overflow-hidden bg-white border border-[#e3dfd5] animate-pulse rounded-[14px]">
      <div className="aspect-[16/10] w-full bg-gray-200" />
      <div className="p-4 space-y-3">
        <div className="h-5 bg-gray-200 rounded w-3/4" />
        <div className="h-3.5 bg-gray-200 rounded w-1/2" />
        <div className="h-6 bg-gray-200 rounded w-1/3 mt-2" />
        <div className="h-9 bg-gray-200 rounded-lg w-full mt-3" />
      </div>
    </div>
  );
}

export default function ModelsCatalog() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  
  const initialCategory = searchParams.get("category") || "All";
  const initialSearch = searchParams.get("search") || "";
  const initialBudget = searchParams.get("budget") || "all";
  const initialBeds = searchParams.get("beds") || searchParams.get("bedrooms") || "all";
  const initialBaths = searchParams.get("baths") || searchParams.get("bathrooms") || "all";
  const initialStyle = searchParams.get("style") || "All";
  const initialLocation = searchParams.get("location") || "";

  const [loading, setLoading] = useState(true);
  const [models, setModels] = useState<BuildingModel[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORY_TABS);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [selectedStyle, setSelectedStyle] = useState<string>(initialStyle);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [bedroomFilter, setBedroomFilter] = useState<string>(initialBeds);
  const [bathroomFilter, setBathroomFilter] = useState<string>(initialBaths);
  const [storiesFilter, setStoriesFilter] = useState<string>("all");
  const [budgetFilter, setBudgetFilter] = useState<string>(initialBudget);
  const [minSqft, setMinSqft] = useState<number>(0);
  const [locationFilter, setLocationFilter] = useState<string>(initialLocation);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const catalogRef = useRef<HTMLDivElement>(null);

  // Load models and categories
  useEffect(() => {
    let isMounted = true;
    async function loadDynamicData() {
      setLoading(true);
      try {
        const [prodRes, colRes] = await Promise.all([
          fetch("/api/products"),
          fetch("/api/collections"),
        ]);

        if (prodRes.ok) {
          const prodJson = await prodRes.json();
          if (isMounted && prodJson.success && Array.isArray(prodJson.data)) {
            setModels(prodJson.data);
          }
        }

        if (colRes.ok) {
          const colJson = await colRes.json();
          if (isMounted && colJson.success && Array.isArray(colJson.data) && colJson.data.length > 0) {
            const topCols = colJson.data
              .filter((c: any) => c.productCount > 0)
              .slice(0, 15)
              .map((c: any) => c.name);
            const merged = Array.from(new Set(["All", ...DEFAULT_CATEGORY_TABS, ...topCols]));
            setCategories(merged);
          }
        }
      } catch (e) {
        console.error("Failed to load catalog data:", e);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    loadDynamicData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Sync state with URL search params
  useEffect(() => {
    const cat = searchParams.get("category");
    setSelectedCategory(cat || "All");

    const search = searchParams.get("search");
    setSearchQuery(search || "");

    const budget = searchParams.get("budget");
    setBudgetFilter(budget || "all");

    const beds = searchParams.get("beds") || searchParams.get("bedrooms");
    setBedroomFilter(beds || "all");

    const baths = searchParams.get("baths") || searchParams.get("bathrooms");
    setBathroomFilter(baths || "all");

    const style = searchParams.get("style");
    setSelectedStyle(style || "All");

    const loc = searchParams.get("location");
    setLocationFilter(loc || "");
  }, [searchParams]);

  // Handle category tab change with URL update
  const handleCategoryChange = useCallback((categoryName: string) => {
    setSelectedCategory(categoryName);
    const params = new URLSearchParams(window.location.search);
    if (categoryName === "All") {
      params.delete("category");
    } else {
      params.set("category", categoryName);
    }
    const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
    window.history.replaceState(null, "", newUrl);
  }, [pathname]);

  // Filtering Logic
  const filteredModels = useMemo(() => {
    return models.filter((model) => {
      // 1. Category Filter using smart matcher
      if (selectedCategory && selectedCategory !== "All") {
        if (!matchProductCategory(model, selectedCategory)) {
          return false;
        }
      }

      // 2. Architectural Style Filter
      if (selectedStyle !== "All" && model.architecturalStyle && model.architecturalStyle !== selectedStyle) {
        return false;
      }

      // 3. Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesName = (model.name || "").toLowerCase().includes(query);
        const matchesSeries = (model.series || "").toLowerCase().includes(query);
        const matchesTagline = (model.tagline || "").toLowerCase().includes(query);
        const matchesCat = (model.category || "").toLowerCase().includes(query);
        const matchesDesc = (model.description || "").toLowerCase().includes(query);
        const matchesTags = (model.tags || []).some((t) => t.toLowerCase().includes(query));
        
        if (!matchesName && !matchesSeries && !matchesTagline && !matchesCat && !matchesDesc && !matchesTags) {
          return false;
        }
      }

      // 4. Bedrooms Filter
      if (bedroomFilter !== "all" && bedroomFilter !== "Any") {
        const requiredBeds = parseInt(bedroomFilter, 10);
        if (!isNaN(requiredBeds)) {
          if (requiredBeds === 4) {
            if ((model.bedrooms || 0) < 4) return false;
          } else {
            if ((model.bedrooms || 0) !== requiredBeds && !(requiredBeds === 1 && (model.bedrooms || 0) === 0)) {
              return false;
            }
          }
        }
      }

      // 5. Bathrooms Filter
      if (bathroomFilter !== "all" && bathroomFilter !== "Any") {
        const requiredBaths = parseInt(bathroomFilter, 10);
        if (!isNaN(requiredBaths)) {
          if ((model.bathrooms || 0) < requiredBaths) {
            return false;
          }
        }
      }

      // 6. Stories / Floors Filter
      if (storiesFilter !== "all") {
        const requiredStories = parseFloat(storiesFilter);
        if (model.stories < requiredStories) {
          return false;
        }
      }

      // 7. Budget / Price Tier Filter
      if (budgetFilter && budgetFilter !== "all" && budgetFilter !== "Any Budget") {
        const price = model.startingPrice || 0;
        if (budgetFilter === "under-50k" && (price <= 0 || price >= 50000)) return false;
        if (budgetFilter === "under-75k") {
          if (price <= 0 || price >= 75000) return false;
        } else if (budgetFilter === "75k-150k") {
          if (price < 75000 || price > 150000) return false;
        } else if (budgetFilter === "150k-250k") {
          if (price < 150000 || price > 250000) return false;
        } else if (budgetFilter === "250k-plus") {
          if (price < 250000) return false;
        } else if (!isNaN(Number(budgetFilter))) {
          if (price > Number(budgetFilter)) return false;
        }
      }

      // 8. Min Sqft Filter
      if (model.sqft && model.sqft < minSqft) {
        return false;
      }

      return true;
    });
  }, [models, selectedCategory, selectedStyle, searchQuery, bedroomFilter, bathroomFilter, storiesFilter, budgetFilter, minSqft]);

  // Reset to first page when any search/filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedStyle, searchQuery, bedroomFilter, bathroomFilter, storiesFilter, budgetFilter, minSqft, locationFilter]);

  // Pagination Calculations
  const totalPages = Math.max(1, Math.ceil(filteredModels.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedModels = useMemo(() => {
    const start = (safePage - 1) * PRODUCTS_PER_PAGE;
    return filteredModels.slice(start, start + PRODUCTS_PER_PAGE);
  }, [filteredModels, safePage]);

  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 4) pages.push("...");
      const start = Math.max(2, safePage - 1);
      const end = Math.min(totalPages - 1, safePage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (safePage < totalPages - 3) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, safePage]);

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    if (catalogRef.current) {
      catalogRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleResetFilters = () => {
    handleCategoryChange("All");
    setSelectedStyle("All");
    setSearchQuery("");
    setBedroomFilter("all");
    setBathroomFilter("all");
    setStoriesFilter("all");
    setBudgetFilter("all");
    setMinSqft(0);
    setLocationFilter("");
    setCurrentPage(1);
    const newUrl = pathname;
    window.history.replaceState(null, "", newUrl);
  };

  const isFiltered =
    selectedCategory !== "All" ||
    selectedStyle !== "All" ||
    searchQuery !== "" ||
    (bedroomFilter !== "all" && bedroomFilter !== "Any") ||
    (bathroomFilter !== "all" && bathroomFilter !== "Any") ||
    storiesFilter !== "all" ||
    (budgetFilter !== "all" && budgetFilter !== "Any Budget") ||
    minSqft > 0 ||
    locationFilter !== "";

  return (
    <div className="min-h-screen bg-white pt-4 pb-20 text-[#242520]">
      <div className="wrap">
        {/* Page Header */}
        <div className="py-4 border-b border-[#e3dfd5]">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#ba470c] mb-2">
            <span className="w-2 h-2 rounded-full bg-[#ffab46]"></span>
            <span>Floor Plans & Architectural Catalog</span>
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-[-1.5px] text-[#242520]">
            Explore Floor Plans & Homes
          </h1>
        </div>

        {/* Search & Advanced Filters Bar */}
        <div className="py-5 border border-[#e3dfd5] bg-[#f7f5ef] px-4 sm:px-6 rounded-[14px] shadow-xs mt-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#676860] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search floor plans by name, style, or type..."
                className="w-full bg-white border border-[#dfe2e7] pl-10 pr-4 py-2.5 text-xs text-[#242520] placeholder-[#9ca3af] focus:outline-none focus:border-[#ffab46] rounded-[9px]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#676860] hover:text-[#242520]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Reset Filter Button */}
            {isFiltered && (
              <button
                onClick={handleResetFilters}
                className="btn-outline py-2 px-3 text-xs font-bold rounded-[9px] flex items-center gap-1.5 self-start md:self-auto cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#ba470c]" />
                <span>Reset All Filters</span>
              </button>
            )}
          </div>

          {/* Grid of Filter Dropdowns */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 pt-2 border-t border-[#e3dfd5]">
            {/* Category / Home Type */}
            <div className="flex flex-col bg-white border border-[#dfe2e7] px-3 py-2 rounded-[9px]">
              <span className="text-[10px] text-[#676860] uppercase font-bold">Category</span>
              <select
                value={selectedCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="bg-transparent text-xs text-[#242520] focus:outline-none font-bold cursor-pointer pt-0.5 truncate"
              >
                <option value="All">All Categories</option>
                {categories
                  .filter((c) => c !== "All")
                  .map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
              </select>
            </div>

            {/* Architectural Style */}
            <div className="flex flex-col bg-white border border-[#dfe2e7] px-3 py-2 rounded-[9px]">
              <span className="text-[10px] text-[#676860] uppercase font-bold">Style</span>
              <select
                value={selectedStyle}
                onChange={(e) => setSelectedStyle(e.target.value)}
                className="bg-transparent text-xs text-[#242520] focus:outline-none font-bold cursor-pointer pt-0.5"
              >
                <option value="All">All Styles</option>
                <option value="Modern">Modern</option>
                <option value="Rustic">Rustic</option>
                <option value="Farmhouse">Farmhouse</option>
                <option value="Industrial">Industrial</option>
                <option value="Contemporary">Contemporary</option>
              </select>
            </div>

            {/* Bedrooms Dropdown */}
            <div className="flex flex-col bg-white border border-[#dfe2e7] px-3 py-2 rounded-[9px]">
              <span className="text-[10px] text-[#676860] uppercase font-bold">Bedrooms</span>
              <select
                value={bedroomFilter}
                onChange={(e) => setBedroomFilter(e.target.value)}
                className="bg-transparent text-xs text-[#242520] focus:outline-none font-bold cursor-pointer pt-0.5"
              >
                <option value="all">Any Beds</option>
                <option value="1">1 Bedroom</option>
                <option value="2">2 Bedrooms</option>
                <option value="3">3 Bedrooms</option>
                <option value="4">4+ Bedrooms</option>
              </select>
            </div>

            {/* Bathrooms Dropdown */}
            <div className="flex flex-col bg-white border border-[#dfe2e7] px-3 py-2 rounded-[9px]">
              <span className="text-[10px] text-[#676860] uppercase font-bold">Bathrooms</span>
              <select
                value={bathroomFilter}
                onChange={(e) => setBathroomFilter(e.target.value)}
                className="bg-transparent text-xs text-[#242520] focus:outline-none font-bold cursor-pointer pt-0.5"
              >
                <option value="all">Any Baths</option>
                <option value="1">1 Bath</option>
                <option value="2">2 Baths</option>
                <option value="3">3+ Baths</option>
              </select>
            </div>

            {/* Floors / Stories */}
            <div className="flex flex-col bg-white border border-[#dfe2e7] px-3 py-2 rounded-[9px]">
              <span className="text-[10px] text-[#676860] uppercase font-bold">Stories</span>
              <select
                value={storiesFilter}
                onChange={(e) => setStoriesFilter(e.target.value)}
                className="bg-transparent text-xs text-[#242520] focus:outline-none font-bold cursor-pointer pt-0.5"
              >
                <option value="all">Any Levels</option>
                <option value="1">1 Story</option>
                <option value="2">2 Stories</option>
              </select>
            </div>

            {/* Min SQ FT Dropdown */}
            <div className="flex flex-col bg-white border border-[#dfe2e7] px-3 py-2 rounded-[9px]">
              <span className="text-[10px] text-[#676860] uppercase font-bold">Min Sq Ft</span>
              <select
                value={minSqft}
                onChange={(e) => setMinSqft(Number(e.target.value))}
                className="bg-transparent text-xs text-[#242520] focus:outline-none font-bold cursor-pointer pt-0.5"
              >
                <option value={0}>Any Size</option>
                <option value={500}>500+ sq ft</option>
                <option value={1000}>1,000+ sq ft</option>
                <option value={1500}>1,500+ sq ft</option>
                <option value={2000}>2,000+ sq ft</option>
              </select>
            </div>

            {/* Budget Tier / Max Budget Filter */}
            <div className="flex flex-col bg-white border border-[#dfe2e7] px-3 py-2 rounded-[9px]">
              <span className="text-[10px] text-[#676860] uppercase font-bold">Budget</span>
              <select
                value={budgetFilter}
                onChange={(e) => setBudgetFilter(e.target.value)}
                className="bg-transparent text-xs text-[#242520] focus:outline-none font-bold cursor-pointer pt-0.5"
              >
                <option value="all">All Budgets</option>
                <option value="under-50k">Under $50K</option>
                <option value="under-75k">Under $75K</option>
                <option value="75k-150k">$75K – $150K</option>
                <option value="150k-250k">$150K – $250K</option>
                <option value="250k-plus">$250K+</option>
                <option value="100000">Under $100k</option>
                <option value="200000">Under $200k</option>
                <option value="300000">Under $300k</option>
              </select>
            </div>
          </div>
        </div>

        {/* Results Counter & Active Criteria */}
        <div ref={catalogRef} className="py-4 flex items-center justify-between text-xs text-[#676860] scroll-mt-24">
          {loading ? (
            <div className="flex items-center gap-2 text-[#ba470c] font-bold">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Fetching live architectural models &amp; floor plans...</span>
            </div>
          ) : (
            <div>
              Showing{" "}
              <span className="text-[#242520] font-bold">
                {filteredModels.length === 0
                  ? 0
                  : `${(safePage - 1) * PRODUCTS_PER_PAGE + 1} – ${Math.min(safePage * PRODUCTS_PER_PAGE, filteredModels.length)}`}
              </span>{" "}
              of <span className="text-[#242520] font-bold">{filteredModels.length}</span> models
              {selectedCategory !== "All" && (
                <span className="ml-1 text-[#ba470c] font-bold">
                  in {selectedCategory}
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-3">
            {totalPages > 1 && !loading && (
              <span className="text-[#676860] font-medium hidden sm:inline">
                Page <strong className="text-[#242520]">{safePage}</strong> of {totalPages}
              </span>
            )}
            {isFiltered && !loading && (
              <span className="text-[#ba470c] font-bold">
                Filtered results active
              </span>
            )}
          </div>
        </div>

        {/* Product Grid / Loading Skeleton */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 pt-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <BuildingCardSkeleton key={idx} />
            ))}
          </div>
        ) : filteredModels.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 pt-2">
              {paginatedModels.map((model) => (
                <BuildingCard key={model.id} model={model} />
              ))}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <nav
                aria-label="Models catalog pagination"
                className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-10 pb-4"
              >
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  className="flex items-center gap-1 px-3.5 py-2 text-xs font-bold rounded-xl border border-gray-200 bg-white text-[#242520] hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Previous</span>
                </button>

                {pageNumbers.map((page, idx) => {
                  if (typeof page === "string") {
                    return (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-2 py-1 text-xs text-gray-400 select-none font-bold"
                      >
                        …
                      </span>
                    );
                  }
                  const isActive = page === safePage;
                  return (
                    <button
                      key={page}
                      type="button"
                      onClick={() => handlePageChange(page)}
                      aria-current={isActive ? "page" : undefined}
                      className={`min-w-9 h-9 px-3 text-xs font-black rounded-xl transition-all ${
                        isActive
                          ? "bg-[#242520] text-[#ffab46] shadow-sm"
                          : "bg-white border border-gray-200 text-[#242520] hover:bg-gray-50 hover:border-gray-300 shadow-2xs"
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages}
                  className="flex items-center gap-1 px-3.5 py-2 text-xs font-bold rounded-xl border border-gray-200 bg-white text-[#242520] hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs"
                  aria-label="Next page"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}
          </>
        ) : (
          /* Empty State */
          <div className="text-center py-16 bg-[#f7f5ef] border border-[#e3dfd5] rounded-[18px] p-8 space-y-3 shadow-sm">
            <Building2 className="w-12 h-12 text-[#676860] mx-auto" />
            <h3 className="text-lg font-black uppercase text-[#242520]">
              No Architectural Models Match Your Criteria
            </h3>
            <p className="text-xs sm:text-sm text-[#676860] max-w-md mx-auto">
              Try adjusting your maximum price, bedroom count, or category tabs to view our full collection of engineered plans.
            </p>
            <div className="pt-2">
              <button
                onClick={handleResetFilters}
                className="btn-primary py-2.5 px-6 text-xs font-bold rounded-[9px]"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
