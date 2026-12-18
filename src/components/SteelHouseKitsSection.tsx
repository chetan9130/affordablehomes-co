import Link from "next/link";
import { ArrowRight, ShieldCheck, HardHat, CheckCircle2, Zap, Layers } from "lucide-react";
import { BuildingModel } from "@/data/models";
import { isSteelHouseKit } from "@/utils/categoryMatching";
import { getCategoryFallbackImage } from "@/lib/publicData";
import { sortBySqftAvailability } from "@/utils/productSorting";
import HomeProductCard, { ProductItem } from "@/components/HomeProductCard";

interface SteelHouseKitsSectionProps {
  products?: BuildingModel[];
}

export default function SteelHouseKitsSection({ products = [] }: SteelHouseKitsSectionProps) {
  const steelKits = sortBySqftAvailability(
    products.filter((p) => isSteelHouseKit(p) && p.sqft > 0 && p.sqft !== 720)
  ).slice(0, 5);

  if (steelKits.length === 0) return null;

  return (
    <section className="py-12 sm:py-16 bg-[#f4f7fb] border-b border-[#e2e8f0] font-sans">
      <div className="wrap">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fef9c3] border border-[#fde047] text-[#1657b2] text-[11px] sm:text-xs font-black uppercase tracking-wider mb-2">
              <HardHat className="w-3.5 h-3.5 text-[#1657b2]" />
              <span>Amish Built Cabins Steel Kits Process</span>
              <span className="text-gray-400">•</span>
              <span className="text-[#0f172a]">Professional Installation Included</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-[-1.3px] text-[#1657b2] m-0">
              Steel House Kits &amp; <span className="text-[#e5a400]">Barndominiums</span>
            </h2>
            <p className="text-sm sm:text-base text-[#475569] mt-1.5 mb-0 font-medium max-w-2xl">
              Commercial-grade 16-gauge cold-formed steel frames engineered for 140–160+ MPH winds. Every package includes certified factory on-site shell installation on your concrete slab.
            </p>
          </div>

          <Link
            href="/steel-house-kits"
            className="text-[#1657b2] hover:text-[#11448f] font-black text-sm sm:text-base hover:underline whitespace-nowrap self-start sm:self-auto flex items-center gap-1 group"
          >
            <span>Explore All Steel Kits</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Feature Highlights Ribbon */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-white border border-[#e2e8f0] rounded-2xl mb-6 shadow-2xs text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1657b2] shrink-0" />
            <span className="font-bold text-[#0f172a]">Full Installation Included</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1657b2] shrink-0" />
            <span className="font-bold text-[#0f172a]">16-Gauge Commercial Steel</span>
          </div>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#1657b2] shrink-0" />
            <span className="font-bold text-[#0f172a]">ZIP Wall & Roof Sheathing</span>
          </div>
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#1657b2] shrink-0" />
            <span className="font-bold text-[#0f172a]">Crew Installs Windows/Doors</span>
          </div>
        </div>

        {/* 5-Column Product Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-4.5">
          {steelKits.map((kit, idx) => {
            const rawImg = kit.primaryImage || kit.image;
            const fallbackImg = getCategoryFallbackImage(kit.category || kit.series, kit.name, kit.slug);
            const imageSrc = (!rawImg || /modularcabins-logo|affordablehomes-logo|tinyhomes-logo|newmodularlogo/.test(rawImg)) ? fallbackImg : rawImg;

            const metaParts: string[] = [];
            if (kit.bedrooms && kit.bedrooms > 0) metaParts.push(`${kit.bedrooms} Bed`);
            if (kit.bathrooms && kit.bathrooms > 0) metaParts.push(`${kit.bathrooms} Bath`);
            if (kit.sqft && kit.sqft > 0) metaParts.push(`${kit.sqft.toLocaleString()} Sq Ft`);
            const meta = metaParts.length > 0 ? metaParts.join(" | ") : "16-Ga Steel Frame";

            const productItem: ProductItem = {
              id: kit.id || kit.slug || `steel-${idx}`,
              slug: kit.slug,
              name: kit.name,
              badge: "Install Included",
              image: imageSrc,
              bedrooms: kit.bedrooms || 0,
              bathrooms: kit.bathrooms || 0,
              sqft: kit.sqft || 0,
              meta,
              price: kit.startingPrice && kit.startingPrice > 0 ? kit.startingPrice : "Custom Quote",
              category: kit.category || "Steel House Kits",
            };

            return <HomeProductCard key={productItem.id} product={productItem} />;
          })}
        </div>
      </div>
    </section>
  );
}

