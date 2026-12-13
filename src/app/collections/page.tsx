import { Metadata } from "next";
import { headers } from "next/headers";
import { Layers } from "lucide-react";
import { getPublicCollections, getHomeTypeCategories } from "@/lib/publicData";
import { getCanonicalUrl, getRobotsMetadata } from "@/lib/seo";
import CollectionsCatalogClient from "./CollectionsCatalogClient";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const reqHeaders = await headers();
  const host = reqHeaders.get("host") || "";
  const robots = getRobotsMetadata(host);

  const title = "Modular & Prefab Home Collections | AffordableHomes.co";
  const description =
    "Explore our complete curated collections of modular homes, prefab houses, log cabins, barndominiums, ADUs, and house kits.";
  const canonical = getCanonicalUrl("/collections");

  return {
    title,
    description,
    robots,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "AffordableHomes.co",
      images: [{ url: "/affordablehomes-logo.png", alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/affordablehomes-logo.png"],
    },
  };
}

export default async function CollectionsIndexPage() {
  const [collections] = await Promise.all([
    getPublicCollections(),
  ]);

  const canonical = getCanonicalUrl("/collections");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Modular Home Architectural Collections",
    description: "Curated collections of modular homes, log cabins, barndominiums, and prefab floor plans.",
    url: canonical,
  };

  return (
    <div className="min-h-screen bg-white pt-4 pb-20 text-[#242520]">
      {/* Schema.org Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="wrap">
        {/* Header */}
        <div className="py-4 border-b border-[#e3dfd5] mb-8">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#ba470c] mb-2">
            <Layers className="w-4 h-4 text-[#ffab46]" />
            <span>Curated Architectural Series</span>
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-[-1.5px] text-[#242520]">
            Home Collections ({collections.length})
          </h1>
          <p className="text-sm sm:text-base text-[#676860] max-w-2xl mt-2 leading-relaxed">
            Browse our pre-engineered collections designed for every lifestyle, lot requirement, and architectural preference. Filter by style, bedroom count, or state builders.
          </p>
        </div>

        {/* Interactive Filterable Catalog */}
        <CollectionsCatalogClient initialCollections={collections} />
      </div>
    </div>
  );
}
