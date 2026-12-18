import Link from "next/link";
import Image from "next/image";
import {
  Building2,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Compass,
  Home
} from "lucide-react";
import BuildingCard from "@/components/BuildingCard";
import ShareButton from "@/components/ShareButton";
import CategoryFilteredCatalog from "@/components/CategoryFilteredCatalog";
import { BuildingModel } from "@/data/models";
import { PublicCollection, toCatalogProducts } from "@/lib/publicData";
import { getCanonicalUrl } from "@/lib/seo";
import { getProductUrl, isCategorySlug } from "@/utils/productUrls";

interface CategoryCollectionRendererProps {
  title: string;
  tagline?: string;
  description?: string;
  image?: string;
  canonicalPath: string;
  products: BuildingModel[];
  allProducts?: BuildingModel[];
  allCollections?: PublicCollection[];
  categoryKey?: string;
  lockPoolToInitial?: boolean;
  children?: React.ReactNode;
}

export default function CategoryCollectionRenderer({
  title,
  tagline,
  description,
  image,
  canonicalPath,
  products,
  allProducts = [],
  allCollections = [],
  categoryKey,
  lockPoolToInitial = false,
  children,
}: CategoryCollectionRendererProps) {
  const canonical = getCanonicalUrl(canonicalPath);
  const heroImage =
    image ||
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80";

  const defaultTagline = tagline || `Precision-Engineered ${title}`;
  const defaultDescription =
    description ||
    `Explore our signature collection of ${title.toLowerCase()} floor plans and factory-crafted architectural models with nationwide delivery.`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description: defaultDescription.replace(/<[^>]*>?/gm, ""),
    url: canonical,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: products.slice(0, 30).map((p, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: getCanonicalUrl(getProductUrl(p)),
        name: p.name,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-white pt-3 pb-16 text-[#0f172a]">
      {/* Schema.org Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="wrap">
        {/* Breadcrumb Navigation & Share */}
        <div className="py-2.5 text-xs text-[#475569] flex items-center justify-between border-b border-[#e2e8f0] mb-4 gap-4">
          <div className="flex items-center gap-2 overflow-hidden truncate">
            <Link href="/" className="hover:text-[#0f172a] transition-colors flex items-center gap-1">
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
            <span>/</span>
            <Link href="/collections" className="hover:text-[#0f172a] transition-colors">
              Collections
            </Link>
            <span>/</span>
            <span className="text-[#1657b2] font-bold truncate">{title}</span>
          </div>

          <ShareButton
            variant="button"
            label="Share Collection"
            item={{
              title: `${title} - AffordableHomes.co`,
              url: canonicalPath,
              description: defaultTagline,
              image: heroImage,
              category: "Collection",
            }}
            buttonTitle={`Share ${title}`}
          />
        </div>

        {/* Clean Page Title Header */}
        <div className="pb-6 border-b border-[#e2e8f0] mb-6">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#1657b2] mb-1.5">
            <span className="w-2 h-2 rounded-full bg-[#f7c61f]"></span>
            <span>{defaultTagline}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-[-1.5px] text-[#0f172a]">
            {title}
          </h1>
          {defaultDescription && (
            <p className="text-xs sm:text-sm text-[#475569] mt-1.5 max-w-3xl leading-relaxed">
              {defaultDescription.replace(/<[^>]*>?/gm, "")}
            </p>
          )}
        </div>

        {/* Filter Bar & Models Grid */}
        <CategoryFilteredCatalog
          initialProducts={toCatalogProducts(products)}
          allProducts={toCatalogProducts(allProducts.length > 0 ? allProducts : products)}
          categoryName={title}
          categoryKey={categoryKey}
          lockPoolToInitial={lockPoolToInitial || categoryKey === "modular-homes-under-100k" || categoryKey === "modular-storage" || categoryKey === "modular-storage-buildings"}
        />

        {/* Dedicated Editorial Architectural Content (if provided) */}
        {children}

        {/* Related Collections Section */}
        {allCollections.length > 0 && (
          <section className="mt-20 pt-12 border-t border-[#e2e8f0]">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl sm:text-2xl font-black text-[#0f172a] font-display">
                Explore Other Building Series
              </h3>
              <Link
                href="/collections"
                className="text-xs font-bold text-[#1657b2] hover:underline flex items-center gap-1"
              >
                <span>All Collections</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
              {allCollections
                .filter((c) => c.slug !== categoryKey && c.slug !== canonicalPath.replace(/^\//, ""))
                .slice(0, 6)
                .map((col) => {
                  const colHref = isCategorySlug(col.slug)
                    ? `/${col.slug}`
                    : `/collections/${col.slug}`;
                  return (
                    <Link
                      key={col.id}
                      href={colHref}
                      className="p-4 bg-[#f8f9fa] hover:bg-[#f7c61f]/15 border border-[#e2e8f0] rounded-[14px] transition-all group text-center space-y-2"
                    >
                      <div className="text-xs font-black text-[#0f172a] group-hover:text-[#1657b2] transition-colors leading-snug">
                        {col.name}
                      </div>
                      <div className="text-[11px] text-[#475569]">
                        {col.productCount || 0} Models
                      </div>
                    </Link>
                  );
                })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
