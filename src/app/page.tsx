import Link from "next/link";
import { Metadata } from "next";
import { ArrowRight, Play } from "lucide-react";
import TrustBar from "@/components/TrustBar";
import HomeSearchBox from "@/components/HomeSearchBox";
import CategoryGrid from "@/components/CategoryGrid";
import HomeProductCard, { ProductItem } from "@/components/HomeProductCard";
import HomeModelsShowcase from "@/components/HomeModelsShowcase";
import BudgetHouseKitsSection from "@/components/BudgetHouseKitsSection";
import SipHomesSection from "@/components/SipHomesSection";
import SteelHouseKitsSection from "@/components/SteelHouseKitsSection";
import BudgetSection from "@/components/BudgetSection";
import NearMeSection from "@/components/NearMeSection";
import CustomizeAndPlansSection from "@/components/CustomizeAndPlansSection";
import QuoteAndStepsSection from "@/components/QuoteAndStepsSection";
import FinancingSection from "@/components/FinancingSection";
import HomeVideosSection from "@/components/HomeVideosSection";
import HomeTestimonialsSection from "@/components/HomeTestimonialsSection";
import HomeArticlesSection from "@/components/HomeArticlesSection";
import CTASection from "@/components/CTASection";
import { getPublicProducts, getPublicReviews, getPublicCollections, getHomeTypeCategories, getPublicBlogs, getCategoryFallbackImage, toCatalogProducts, computeBudgetTiers } from "@/lib/publicData";
import { matchProductCategory } from "@/utils/categoryMatching";
import { getPublicPageBySlug } from "@/lib/pageDataServer";
import { getPublishedVideos, getTotalVideoCount, getHomepageVideos } from "@/lib/videoStore";

export const revalidate = 300;

const DEFAULT_HOME_TITLE = "ModularCabins.com | Turnkey Modular Cabins, Timber Cabins, A-Frames & Cabin Kits";
const DEFAULT_HOME_DESCRIPTION =
  "Browse turnkey modular cabins, log & timber cabins, A-frames, ADUs, and custom cabin kits delivered nationwide. Factory-direct pricing and instant quotes at ModularCabins.com.";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublicPageBySlug("home");
  const isLegacyHomeMeta =
    !!page &&
    /modularhome|affordablehomes|modern modular homes & turnkey prefab/i.test(
      `${page.seoTitle || ""} ${page.metaDescription || ""}`
    );

  const title = !isLegacyHomeMeta && page?.seoTitle ? page.seoTitle : DEFAULT_HOME_TITLE;
  const description =
    !isLegacyHomeMeta && (page?.metaDescription || page?.subtitle)
      ? page.metaDescription || page.subtitle || DEFAULT_HOME_DESCRIPTION
      : DEFAULT_HOME_DESCRIPTION;
  const ogTitle = !isLegacyHomeMeta && page?.ogTitle ? page.ogTitle : title;
  const ogDescription = !isLegacyHomeMeta && page?.ogDescription ? page.ogDescription : description;
  const ogImages = page?.ogImage
    ? [{ url: page.ogImage }]
    : page?.featuredImage
    ? [{ url: page.featuredImage }]
    : [{ url: "/modularcabins-logo.png" }];

  return {
    title,
    description,
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      siteName: "ModularCabins.com",
      type: "website",
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: ogImages.map((img) => img.url),
    },
    alternates: page?.canonicalUrl ? { canonical: page.canonicalUrl } : undefined,
  };
}

export default async function HomePage() {
  const [products, reviews, collections, homeCategories, blogs, videos, totalVideosCount] = await Promise.all([
    getPublicProducts(),
    getPublicReviews(),
    getPublicCollections(),
    getHomeTypeCategories(),
    getPublicBlogs(),
    getHomepageVideos(5),
    getTotalVideoCount(),
  ]);

  // Exclude bomb shelters from residential homepage showcase sections
  // (Homes Available Right Now, Find a Home in Your Budget, Trending Homes)
  const homeProducts = (products || []).filter((p) => !matchProductCategory(p, "bomb-shelters"));

  // Deduplicate products by root model name so the showcase displays distinct architectural models
  const seenModels = new Set<string>();
  const distinctProducts = homeProducts.filter((p) => {
    const rootName = p.name
      .replace(/\s*-\s*\([A-Z\s]+\s*PRICING\)/i, "")
      .replace(/\s*-\s*[A-Za-z\s]+Pricing.*/i, "")
      .replace(/\s*\(Shipping.*/i, "")
      .trim();
    if (seenModels.has(rootName)) return false;
    seenModels.add(rootName);
    return true;
  });

  // Map dynamic products from database to ProductItem format (10 Homes Available Right Now: 2 rows of 5)
  const availableHomes: ProductItem[] = distinctProducts.slice(0, 10).map((p, idx) => {
    const cleanName = p.name
      .replace(/\s*-\s*\([A-Z\s]+\s*PRICING\)/i, "")
      .replace(/\s*-\s*[A-Za-z\s]+Pricing.*/i, "")
      .replace(/\s*\(Shipping.*/i, "")
      .trim();

    return {
      id: p.id || String(idx),
      slug: p.slug,
      name: cleanName,
      badge:
        idx === 0
          ? "Best Seller"
          : idx === 1
          ? "Quick Ship"
          : idx === 2
          ? "Popular"
          : idx === 5
          ? "Featured"
          : idx === 7
          ? "New Arrival"
          : idx === 9
          ? "Customer Favorite"
          : undefined,
      image: ((!p.primaryImage && !p.image) || /modularcabins-logo|affordablehomes-logo|tinyhomes-logo|newmodularlogo/.test((p.primaryImage || p.image || ""))
        ? getCategoryFallbackImage(p.category || p.series, p.name, p.slug)
        : (p.primaryImage || p.image)) || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80",
      bedrooms: p.bedrooms || 3,
      bathrooms: p.bathrooms || 2,
      sqft: p.sqft || 1600,
      price: p.startingPrice || 189000,
    };
  });

  const trendingHomes: ProductItem[] = distinctProducts.slice(10, 20).map((p, idx) => {
    const cleanName = p.name
      .replace(/\s*-\s*\([A-Z\s]+\s*PRICING\)/i, "")
      .replace(/\s*-\s*[A-Za-z\s]+Pricing.*/i, "")
      .replace(/\s*\(Shipping.*/i, "")
      .trim();

    return {
      id: p.id || String(idx),
      slug: p.slug,
      name: cleanName,
      badge: idx === 0 ? "Trending" : idx === 3 ? "Staff Pick" : undefined,
      image: ((!p.primaryImage && !p.image) || /modularcabins-logo|affordablehomes-logo|tinyhomes-logo|newmodularlogo/.test((p.primaryImage || p.image || ""))
        ? getCategoryFallbackImage(p.category || p.series, p.name, p.slug)
        : (p.primaryImage || p.image)) || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80",
      bedrooms: p.bedrooms || 3,
      bathrooms: p.bathrooms || 2,
      sqft: p.sqft || 1800,
      price: p.startingPrice || 195000,
    };
  });

  const budgetTiers = computeBudgetTiers(homeProducts);
  const leanDistinctProducts = toCatalogProducts(distinctProducts);
  const featuredBlogs = blogs.slice(0, 4);

  return (
    <div className="storefront flex flex-col min-h-screen bg-white">
      <section className="store-hero" aria-labelledby="store-hero-title">
        <div className="store-hero-inner">
          <p className="store-kicker">Modern. Durable. Factory-Built.</p>
          <h1 id="store-hero-title">Find Your Perfect <span>Modular Cabin</span></h1>
          <p className="store-intro">Browse turnkey modular cabins, timber cabins, A-frames, ADUs, and custom cabin kits delivered nationwide.</p>
          <div className="store-actions">
            <Link className="store-button" href="/modular-cabins">Browse Modular Cabins <ArrowRight size={18} /></Link>
            <Link className="store-tour" href="/videos"><Play size={16} fill="currentColor" /> Watch Video Tours</Link>
          </div>
          <TrustBar />
        </div>
      </section>

      {/* 3. FIND YOUR PERFECT HOME (Search & Filter Section) */}
      <HomeSearchBox categories={homeCategories} totalModelsCount={homeProducts?.length} />

      {/* 4. SHOP BY HOME TYPE (10 Category 5-Column Grid) */}
      <CategoryGrid categories={homeCategories} collections={collections} />

      {/* 5. HOMES AVAILABLE RIGHT NOW (Interactive Category-Filtered Home Models Showcase) */}
      <HomeModelsShowcase allProducts={leanDistinctProducts} initialHomes={availableHomes} />

      {/* 6. BUDGET HOUSE KITS (Amish Built Cabins budget collection - Installation Excluded) */}
      <BudgetHouseKitsSection products={products} />

      {/* 7. SIP HOMES (High-Performance Structural Insulated Panels - Installation Excluded) */}
      <SipHomesSection products={products} />

      {/* 8. STEEL HOUSE KITS (Amish Built Cabins steel kits page - Professional Installation Included) */}
      <SteelHouseKitsSection products={products} />

      {/* 8. FIND A HOME IN YOUR BUDGET (4 Budget Cards) */}
      <BudgetSection tiers={budgetTiers} />

      {/* 9. FIND HOMES NEAR YOU (ZIP Search + USA Map + Nationwide Delivery) */}
      <NearMeSection />

      {/* 8. TRENDING HOMES (5-Column Product Grid) */}
      <section className="py-12 sm:py-16 bg-[#f8fafc]">
        <div className="wrap">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
            <div>
              <h2 className="text-2xl sm:text-4xl font-black tracking-[-1.3px] text-[#0f172a] m-0">
                Trending Homes
              </h2>
              <p className="text-sm sm:text-base text-[#475569] mt-1.5 mb-0">
                Popular modular homes customers are exploring now.
              </p>
            </div>
            <Link
              href="/buildings"
              className="text-[#1d4ed8] hover:text-[#1e40af] font-extrabold text-sm sm:text-base hover:underline whitespace-nowrap self-start sm:self-auto"
            >
              View Trending Homes →
            </Link>
          </div>

          {/* 5-Column Trending Grid */}
          {trendingHomes.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-4.5">
              {trendingHomes.map((home) => (
                <HomeProductCard key={home.id} product={home} />
              ))}
            </div>
          ) : (
            <div className="text-center py-10 px-4 bg-white rounded-[14px] border border-[#e2e8f0] text-[#475569]">
              <p className="text-sm font-semibold text-[#0f172a]">No trending models available at this moment.</p>
              <p className="text-xs mt-1">Explore our custom blueprint and modular options.</p>
            </div>
          )}
        </div>
      </section>

      {/* 9. CUSTOMIZE YOUR DREAM HOME & FLOOR PLANS (Split Section) */}
      <CustomizeAndPlansSection />

      {/* 10. GET YOUR CUSTOM QUOTE & HOW IT WORKS (Split Section, #quote) */}
      <QuoteAndStepsSection />

      {/* 11. FINANCING & MORTGAGE CALCULATOR */}
      <FinancingSection />

      {/* 12. WATCH OUR HOME TOURS (Asymmetric 5-Video Showcase) */}
      <HomeVideosSection videos={videos} totalCount={totalVideosCount} />

      {/* 13. WHAT OUR CUSTOMERS SAY (Live Testimonials) */}
      <HomeTestimonialsSection initialReviews={reviews} />

      {/* 14. LATEST NEWS & RESOURCES (Articles) */}
      <HomeArticlesSection articles={featuredBlogs} />

      {/* 15. READY TO BUILD YOUR DREAM HOME? (CTA Banner) */}
      <CTASection />
    </div>
  );
}
