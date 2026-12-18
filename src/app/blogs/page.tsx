import { Metadata } from "next";
import { headers } from "next/headers";
import { BookOpen } from "lucide-react";
import { getPublicBlogs } from "@/lib/publicData";
import { getCanonicalUrl, getRobotsMetadata } from "@/lib/seo";
import BlogsCatalog from "@/components/BlogsCatalog";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const reqHeaders = await headers();
  const host = reqHeaders.get("host") || "";
  const robots = getRobotsMetadata(host);

  const title = "Modular Home Blog, News & Construction Guides | AffordableHomes.co";
  const description =
    "Explore comprehensive modular home building guides, cost breakdowns, factory tours, permitting advice, and architectural floor plan comparisons.";
  const canonical = getCanonicalUrl("/blogs");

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
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/affordablehomes-logo.png"],
    },
  };
}

export default async function BlogsIndexPage() {
  const articles = await getPublicBlogs();
  const canonical = getCanonicalUrl("/blogs");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "AffordableHomes.co Blog & Educational Guides",
    "description": "Comprehensive educational guides on modular home construction, pricing, financing, land preparation, delivery, and custom floor plans.",
    "url": canonical,
    "publisher": {
      "@type": "Organization",
      "name": "AffordableHomes.co",
      "logo": {
        "@type": "ImageObject",
        "url": "https://affordablehomes.co/affordablehomes-logo.png",
      },
    },
    "mainEntity": {
      "@type": "ItemList",
      "itemListElement": articles.slice(0, 50).map((art, idx) => {
        const catSlug = (art.category_slug || (art.category || "modular-construction").toLowerCase().replace(/[^a-z0-9]+/g, "-")).replace(/^blogs-/, "");
        return {
          "@type": "ListItem",
          "position": idx + 1,
          "name": art.title,
          "url": `https://affordablehomes.co/blogs/${catSlug}/${art.slug}`,
        };
      }),
    },
  };

  return (
    <div className="min-h-screen bg-white pt-4 pb-20 text-[#0f172a]">
      {/* Schema.org CollectionPage Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="wrap">
        {/* Header */}
        <div className="py-6 border-b border-[#e2e8f0] mb-8">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#1657b2] mb-2">
            <BookOpen className="w-4 h-4 text-[#f7c61f]" />
            <span>AffordableHomes.co Knowledge Hub</span>
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-[-1.5px] text-[#0f172a]">
            All Blogs &amp; Construction Guides
          </h1>
          <p className="text-sm sm:text-base text-[#475569] max-w-2xl mt-2 leading-relaxed">
            Browse all {articles.length} comprehensive guides, cost breakdowns, factory tours, and permitting advice to help you build your dream home.
          </p>
        </div>

        {/* All Blogs Single Unified Catalog */}
        <BlogsCatalog initialArticles={articles} />
      </div>
    </div>
  );
}

