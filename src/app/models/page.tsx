import { Suspense } from "react";
import { Metadata } from "next";
import ModelsCatalog from "./ModelsCatalog";
import { getPublicPageBySlug } from "@/lib/pageDataServer";
import { getCanonicalUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublicPageBySlug("models");
  if (page) {
    const title = page.seoTitle || `${page.title} | AffordableHomes.co`;
    const description = page.metaDescription || page.subtitle || "Browse our complete catalog of modular homes, prefabs, barndominiums, cabins, ADUs, and custom floor plans with transparent pricing.";
    return {
      title,
      description,
      openGraph: {
        title: page.ogTitle || title,
        description: page.ogDescription || description,
        images: page.ogImage ? [{ url: page.ogImage }] : (page.featuredImage ? [{ url: page.featuredImage }] : [{ url: "/affordablehomes-logo.png" }]),
      },
      alternates: { canonical: getCanonicalUrl(page.canonicalUrl || "/models") },
    };
  }

  return {
    title: "Floor Plans & Home Catalog | AffordableHomes.co",
    description: "Browse our complete catalog of modular homes, prefabs, barndominiums, cabins, ADUs, and custom floor plans with transparent pricing and customizable specs.",
    alternates: { canonical: getCanonicalUrl("/models") },
  };
}

export default function ModelsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white pt-32 text-center text-[#73777A]">Loading catalog...</div>}>
      <ModelsCatalog />
    </Suspense>
  );
}
