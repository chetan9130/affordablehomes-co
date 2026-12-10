"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { HomeTypeCategoryItem } from "@/lib/publicData";

export interface OptionItem {
  label: string;
  value: string;
  count?: number | string;
  subtitle?: string;
}

const DEFAULT_HOME_TYPES: OptionItem[] = [
  { label: "All Home Types", value: "All Types", subtitle: "All engineered models" },
  { label: "Modular Homes", value: "Modular Homes", subtitle: "Full factory turnkey residences" },
  { label: "Prefab Homes", value: "Prefab Homes", subtitle: "High-performance modular packages" },
  { label: "Barndominiums", value: "Barndominiums", subtitle: "Steel shop homes & open layouts" },
  { label: "Budget House Kits", value: "Budget House Kits", subtitle: "Affordable timber-frame kits (installation excluded)" },
  { label: "SIP Homes", value: "SIP Homes", subtitle: "High-performance SIP panel homes (energy-efficient)" },
  { label: "Steel House Kits", value: "Steel House Kits", subtitle: "16-gauge steel shells (installation included)" },
  { label: "Tiny Homes", value: "Tiny Homes", subtitle: "Micro living & compact suites" },
  { label: "Park Models", value: "Park Models", subtitle: "Resort-grade RV & park cottages" },
  { label: "Cabins", value: "Cabins", subtitle: "Milled solid log & mountain cabins" },
  { label: "ADUs & Granny Pods", value: "ADUs & Granny Pods", subtitle: "Backyard suites & guest units" },
  { label: "A-Frames", value: "A-Frame Homes", subtitle: "Glass-gable alpine models" },
  { label: "Commercial Buildings", value: "Commercial Buildings", subtitle: "Steel office & retail facilities" },
];

const BUDGET_OPTIONS: OptionItem[] = [
  { label: "Any Budget", value: "Any Budget", subtitle: "All price tiers" },
  { label: "Under $50K", value: "under-50k" },
  { label: "Under $75K", value: "under-75k", subtitle: "Affordable kits & tiny homes" },
  { label: "$75K – $150K", value: "75k-150k", subtitle: "Solid log cabins & single-family" },
  { label: "$150K – $250K", value: "150k-250k", subtitle: "Popular barndos & ranches" },
  { label: "$250K+", value: "250k-plus", subtitle: "Luxury multi-story estates" },
];

const BEDROOM_OPTIONS: OptionItem[] = [
  { label: "Any Bedrooms", value: "any", subtitle: "All layouts" },
  { label: "1 Bed", value: "1", subtitle: "Studio & micro homes" },
  { label: "2 Beds", value: "2", subtitle: "Compact & ADUs" },
  { label: "3 Beds", value: "3", subtitle: "Family-sized residences" },
  { label: "4+ Beds", value: "4", subtitle: "Multi-room estates" },
];

const BATHROOM_OPTIONS: OptionItem[] = [
  { label: "Any Bathrooms", value: "any", subtitle: "All floor plans" },
  { label: "1 Bath", value: "1", subtitle: "Single bathroom" },
  { label: "2 Baths", value: "2", subtitle: "Dual full bathrooms" },
  { label: "3+ Baths", value: "3", subtitle: "Multi-bath & en-suites" },
];

interface HomeSearchBoxProps {
  categories?: (HomeTypeCategoryItem | { name: string; slug?: string; productCount?: number; tagline?: string })[];
  totalModelsCount?: number;
  onFilterChange?: (filters: {
    homeType: string;
    budget: string;
    bedrooms: string;
    bathrooms: string;
    location: string;
  }) => void;
}

export default function HomeSearchBox({
  categories = [],
  totalModelsCount,
  onFilterChange,
}: HomeSearchBoxProps) {
  const router = useRouter();
  const [homeType, setHomeType] = useState("All Types");
  const [budget, setBudget] = useState("Any Budget");
  const [bedrooms, setBedrooms] = useState("any");
  const [bathrooms, setBathrooms] = useState("any");
  const [location, setLocation] = useState("");

  // Build dynamic home type options with counts when provided
  const homeTypeOptions = useMemo<OptionItem[]>(() => {
    if (!categories || categories.length === 0) {
      return DEFAULT_HOME_TYPES;
    }

    const dynamicItems: OptionItem[] = [
      {
        label: "All Home Types",
        value: "All Types",
        count: totalModelsCount || undefined,
        subtitle: "Full engineered catalog",
      },
    ];

    categories.forEach((cat) => {
      dynamicItems.push({
        label: cat.name,
        value: cat.name,
        count: cat.productCount && cat.productCount > 0 ? cat.productCount : undefined,
        subtitle: cat.tagline || undefined,
      });
    });

    return dynamicItems;
  }, [categories, totalModelsCount]);

  const hasActiveFilters =
    homeType !== "All Types" ||
    budget !== "Any Budget" ||
    bedrooms !== "any" ||
    bathrooms !== "any" ||
    location.trim() !== "";

  const handleReset = () => {
    setHomeType("All Types");
    setBudget("Any Budget");
    setBedrooms("any");
    setBathrooms("any");
    setLocation("");
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (onFilterChange) {
      onFilterChange({ homeType, budget, bedrooms, bathrooms, location });
    }

    const params = new URLSearchParams();
    if (homeType !== "All Types") params.set("category", homeType);
    if (budget !== "Any Budget") params.set("budget", budget);
    if (bedrooms !== "any") params.set("beds", bedrooms);
    if (bathrooms !== "any") params.set("baths", bathrooms);
    if (location.trim()) params.set("location", location.trim());

    const query = params.toString();
    router.push(`/buildings${query ? `?${query}` : ""}`);
  };

  const handleQuickFilter = (type: string, val: string) => {
    if (type === "category") {
      setHomeType(val);
      if (val === "Modular Homes") router.push("/modular-homes");
      else if (val === "Barndominiums") router.push("/barndominiums");
      else if (val === "Cabins") router.push("/cabins");
      else router.push(`/buildings?category=${encodeURIComponent(val)}`);
    } else if (type === "budget") {
      setBudget(val);
      router.push(`/buildings?budget=${encodeURIComponent(val)}`);
    } else if (type === "beds") {
      setBedrooms(val);
      router.push(`/buildings?beds=${encodeURIComponent(val)}`);
    }
  };

  const fields = [
    { label: "Home Type", value: homeType, options: homeTypeOptions, change: setHomeType },
    { label: "Budget", value: budget, options: BUDGET_OPTIONS, change: setBudget },
    { label: "Bedrooms", value: bedrooms, options: BEDROOM_OPTIONS, change: setBedrooms },
    { label: "Bathrooms", value: bathrooms, options: BATHROOM_OPTIONS, change: setBathrooms },
  ];

  return (
    <section className="store-finder" aria-label="Search homes">
      <form onSubmit={handleSearch}>
        {fields.map(field => (
          <label key={field.label}>{field.label}
            <select value={field.value} onChange={e => field.change(e.target.value)}>
              {field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        ))}
        <label>State / ZIP<input value={location} onChange={e => setLocation(e.target.value)} placeholder="Enter State or ZIP" /></label>
        <button type="submit" className="store-button"><Search size={16} />Search Homes</button>
      </form>
      <div className="store-popular"><strong>Popular Searches:</strong>
        {[["Under $50K","budget","under-50k"],["Under $75K","budget","under-75k"],["Tiny Cabins","category","Cabins"],["Park Models","category","Park Models"],["2 Bedroom","beds","2"]].map(([label,type,value]) =>
          <button type="button" key={label} onClick={() => handleQuickFilter(type,value)}>{label}</button>
        )}
        {hasActiveFilters && <button type="button" onClick={handleReset}>Reset filters</button>}
      </div>
    </section>
  );
}
