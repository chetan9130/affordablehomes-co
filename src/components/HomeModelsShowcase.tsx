"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { BuildingModel } from "@/data/models";
import HomeProductCard, { ProductItem } from "@/components/HomeProductCard";
import { matchProductCategory } from "@/utils/categoryMatching";
import { getCategoryFallbackImage } from "@/lib/publicData";
import { ArrowRight, Layers } from "lucide-react";

interface CategoryTabConfig {
  id: string;
  label: string;
  categoryQuery: string;
  slug: string;
  subtitle: string;
  viewAllHref: string;
}

const HOME_CATEGORY_TABS: CategoryTabConfig[] = [
  {
    id: "all",
    label: "All Homes",
    categoryQuery: "All",
    slug: "buildings",
    subtitle: "Move-in ready and quick-ship precision steel modular residences nationwide.",
    viewAllHref: "/buildings",
  },
  {
    id: "modular-homes",
    label: "Modular Homes",
    categoryQuery: "modular-homes",
    slug: "modular-homes",
    subtitle: "Factory-direct precision residences engineered with commercial light-gauge steel.",
    viewAllHref: "/modular-homes",
  },
  {
    id: "prefab-homes",
    label: "Prefab Homes",
    categoryQuery: "prefab-homes",
    slug: "prefab-homes",
    subtitle: "Climate-controlled prefab living with turn-key assembly and lifetime durability.",
    viewAllHref: "/prefab-homes",
  },
  {
    id: "barndominiums",
    label: "Barndominiums",
    categoryQuery: "barndominiums",
    slug: "barndominiums",
    subtitle: "Open-span steel framing, soaring cathedral ceilings, and modern country living.",
    viewAllHref: "/barndominiums",
  },
  {
    id: "cabins",
    label: "Cabins",
    categoryQuery: "cabins",
    slug: "cabins",
    subtitle: "Handcrafted rustic retreats and modern modular cabins built for all seasons.",
    viewAllHref: "/cabins",
  },
  {
    id: "budget-house-kits",
    label: "Budget House Kits",
    categoryQuery: "budget-house-kits",
    slug: "budget-house-kits",
    subtitle: "Affordable timber-frame DIY house packages. Standard kits exclude on-site installation.",
    viewAllHref: "/budget-house-kits",
  },
  {
    id: "sip-homes",
    label: "SIP Homes",
    categoryQuery: "sip-homes",
    slug: "sip-homes",
    subtitle: "High-performance structural insulated panel home packages with superior energy efficiency.",
    viewAllHref: "/sip-homes",
  },
  {
    id: "steel-house-kits",
    label: "Steel House Kits",
    categoryQuery: "steel-house-kits",
    slug: "steel-house-kits",
    subtitle: "Commercial 16-gauge structural steel framing packages with professional installation included.",
    viewAllHref: "/steel-house-kits",
  },
  {
    id: "tiny-homes",
    label: "Tiny Homes",
    categoryQuery: "tiny-homes",
    slug: "tiny-homes",
    subtitle: "Smart small-footprint living maximizing every square foot with premium finishes.",
    viewAllHref: "/tiny-homes",
  },
  {
    id: "adus",
    label: "ADUs & Pods",
    categoryQuery: "adus",
    slug: "adus",
    subtitle: "Detached backyard living units, private home offices, and luxury guest suites.",
    viewAllHref: "/adus",
  },
  {
    id: "a-frames",
    label: "A-Frames",
    categoryQuery: "a-frames",
    slug: "a-frame-homes",
    subtitle: "Iconic architectural steep-pitch rooflines with panoramic glass views.",
    viewAllHref: "/a-frame-homes",
  },
];

interface HomeModelsShowcaseProps {
  allProducts: BuildingModel[];
  initialHomes?: ProductItem[];
}

export default function HomeModelsShowcase({
  allProducts,
  initialHomes = [],
}: HomeModelsShowcaseProps) {
  const [activeTabId, setActiveTabId] = useState<string>("all");

  const activeConfig = useMemo(() => {
    return HOME_CATEGORY_TABS.find((t) => t.id === activeTabId) || HOME_CATEGORY_TABS[0];
  }, [activeTabId]);

  // Filter distinct models for the chosen category tab (excluding any bomb shelters)
  const categoryProducts = useMemo(() => {
    if (activeTabId === "all") {
      return allProducts.filter((p) => !matchProductCategory(p, "bomb-shelters"));
    }
    return allProducts.filter((p) => matchProductCategory(p, activeConfig.categoryQuery) && !matchProductCategory(p, "bomb-shelters"));
  }, [allProducts, activeTabId, activeConfig]);

  // Convert top 10 products into ProductItem card format
  const displayHomes: ProductItem[] = useMemo(() => {
    if (activeTabId === "all" && initialHomes.length > 0) {
      const cleanInitial = initialHomes.filter((h) => {
        const name = (h.name || "").toLowerCase();
        const slug = (h.slug || "").toLowerCase();
        return !name.includes("bunker") && !name.includes("bomb") && !name.includes("shelter") &&
               !slug.includes("bunker") && !slug.includes("bomb") && !slug.includes("shelter");
      });
      if (cleanInitial.length > 0) return cleanInitial;
    }

    const seenRoots = new Set<string>();
    const distinctList = categoryProducts.filter((p) => {
      if (matchProductCategory(p, "bomb-shelters")) return false;
      const root = p.name
        .replace(/\s*-\s*\([A-Z\s]+\s*PRICING\)/i, "")
        .replace(/\s*-\s*[A-Za-z\s]+Pricing.*/i, "")
        .replace(/\s*\(Shipping.*/i, "")
        .trim();
      if (seenRoots.has(root)) return false;
      seenRoots.add(root);
      return true;
    });

    return distinctList.slice(0, 10).map((p, idx) => {
      const cleanName = p.name
        .replace(/\s*-\s*\([A-Z\s]+\s*PRICING\)/i, "")
        .replace(/\s*-\s*[A-Za-z\s]+Pricing.*/i, "")
        .replace(/\s*\(Shipping.*/i, "")
        .trim();

      const badge =
        idx === 0
          ? "Best Seller"
          : idx === 1
          ? "Quick Ship"
          : idx === 2
          ? "Popular"
          : idx === 3
          ? "Top Rated"
          : idx === 5
          ? "Featured"
          : idx === 7
          ? "New Arrival"
          : idx === 9
          ? "Customer Favorite"
          : undefined;

      const fallback = getCategoryFallbackImage(p.category || p.series, p.name, p.slug);
      const img =
        (!p.primaryImage && !p.image) || /modularcabins-logo|affordablehomes-logo|tinyhomes-logo|newmodularlogo/.test((p.primaryImage || p.image || ""))
          ? fallback
          : p.primaryImage || p.image || fallback;

      return {
        id: p.id || String(idx),
        slug: p.slug,
        name: cleanName,
        badge,
        image: img,
        bedrooms: p.bedrooms || 3,
        bathrooms: p.bathrooms || 2,
        sqft: p.sqft || 1600,
        price: p.startingPrice || 189000,
        category: p.category,
      };
    });
  }, [categoryProducts, activeTabId, initialHomes]);

  return (
    <section id="homes" className="store-featured">
      <div className="wrap">
        <div className="store-featured-head"><h2>Featured <em>Homes</em></h2>
          <p>Our most popular and high-demand homes, ready for your lifestyle.</p>
          <Link href={activeConfig.viewAllHref}>View All Models &rsaquo;</Link>
        </div>
        <details className="store-model-filters"><summary>Filter models &middot; {activeConfig.label}</summary>
          <div className="flex gap-2 flex-wrap py-2">
          {HOME_CATEGORY_TABS.map((tab) => {
            const isActive = activeTabId === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTabId(tab.id)}
                className={`whitespace-nowrap px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer shrink-0 flex items-center gap-2 border ${
                  isActive
                    ? "bg-[#f7c61f] text-[#0f172a] border-[#eab308] shadow-sm -translate-y-0.5"
                    : "bg-white text-[#475569] border-[#cbd5e1] hover:bg-[#eff6ff] hover:text-[#1657b2] hover:border-[#93c5fd]"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Bottom Quick-Action Bar */}
        <div className="pt-2 pb-2 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs sm:text-sm text-[#475569]">
            Showing <strong className="text-[#0f172a]">{displayHomes.length}</strong> of{" "}
            <strong className="text-[#0f172a]">{categoryProducts.length}</strong> {activeConfig.label} models engineered for rapid delivery.
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={activeConfig.viewAllHref}
              className="px-5 py-2.5 bg-[#1657b2] hover:bg-[#11448f] text-white font-black text-xs rounded-xl transition-all shadow-xs flex items-center gap-1.5"
            >
              <span>Explore All {activeConfig.label}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/quote"
              className="px-4 py-2.5 bg-[#f7c61f] hover:bg-[#e5b308] text-[#0f172a] font-black text-xs rounded-xl transition-colors flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5 text-[#0f172a]" />
              <span>Request Quote</span>
            </Link>
          </div>
        </div>
        </details>
        {displayHomes.length > 0 ? (
          <div className="store-featured-grid" tabIndex={0} aria-label="Featured models, scroll for more">
            {displayHomes.map((home) => (
              <HomeProductCard key={home.id} product={home} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 px-4 bg-[#f8f9fa] rounded-[18px] border border-[#e2e8f0] text-[#475569]">
            <p className="text-base font-bold text-[#0f172a]">No models currently listed in this category.</p>
            <p className="text-xs sm:text-sm mt-1 text-[#475569]">
              Browse our complete catalog or request custom architectural plans for your land.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Link
                href="/buildings"
                className="px-5 py-2.5 bg-[#f7c61f] hover:bg-[#e5b308] text-[#0f172a] font-bold text-xs rounded-xl transition-all shadow-xs"
              >
                Browse All Models
              </Link>
            </div>
          </div>
        )}


      </div>
    </section>
  );
}
