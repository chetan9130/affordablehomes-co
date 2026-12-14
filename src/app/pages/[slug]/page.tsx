import { notFound, permanentRedirect } from "next/navigation";
import { Metadata } from "next";
import { headers } from "next/headers";
import { getPublicPageBySlug } from "@/lib/pageDataServer";
import DynamicPageRenderer from "@/components/DynamicPageRenderer";
import { getCanonicalUrl, getRobotsMetadata } from "@/lib/seo";
import { resolveSimilarCategoryPath } from "@/utils/productUrls";
import { BUILDING_MODELS } from "@/data/models";

export const dynamic = "force-dynamic";

interface PagesSlugProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PagesSlugProps): Promise<Metadata> {
  const { slug } = await params;
  if (!slug || slug === "undefined" || slug === "null") {
    return { title: "Page Not Found | ModularCabins.com" };
  }

  const model = BUILDING_MODELS.find(
    (m) => m.slug.toLowerCase() === slug.toLowerCase()
  );
  if (model) {
    const canonical = getCanonicalUrl(`/models/${model.slug}`);
    return {
      title: `${model.name} | ModularCabins.com`,
      description: model.tagline || `Explore the ${model.name} modular home kit.`,
      alternates: { canonical },
    };
  }

  const page = await getPublicPageBySlug(slug);

  if (!page || page.status === "DRAFT" || page.status === "ARCHIVED") {
    return {
      title: "Page Not Found | ModularCabins.com",
      robots: { index: false, follow: false },
    };
  }

  const reqHeaders = await headers();
  const host = reqHeaders.get("host") || "";
  const robots = getRobotsMetadata(host);

  const title = page.seoTitle || `${page.title} | ModularCabins.com`;
  const description = page.metaDescription || page.subtitle || `Explore ${page.title} on ModularCabins.com`;
  const canonical = getCanonicalUrl(`/pages/${page.slug}`);
  const ogImage = page.ogImage || page.featuredImage || "/modularcabins-logo.png";

  return {
    title,
    description,
    robots,
    alternates: { canonical },
    openGraph: {
      title: page.ogTitle || title,
      description: page.ogDescription || description,
      url: canonical,
      siteName: "ModularCabins.com",
      images: [{ url: ogImage, alt: page.imageAlt || page.title }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: page.ogTitle || title,
      description: page.ogDescription || description,
      images: [ogImage],
    },
  };
}

export default async function PagesSlugPage({ params }: PagesSlugProps) {
  const { slug } = await params;
  if (!slug || slug === "undefined" || slug === "null") {
    permanentRedirect("/modular-homes");
  }

  const model = BUILDING_MODELS.find(
    (m) => m.slug.toLowerCase() === slug.toLowerCase()
  );
  if (model) {
    permanentRedirect(`/models/${model.slug}`);
  }

  const page = await getPublicPageBySlug(slug);

  if (!page || page.status === "DRAFT" || page.status === "ARCHIVED") {
    notFound();
  }

  const canonical = getCanonicalUrl(`/pages/${page.slug}`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: page.title,
    description: page.metaDescription || page.subtitle,
    url: canonical,
    ...(page.featuredImage && { image: page.featuredImage }),
    publisher: {
      "@type": "Organization",
      name: "ModularCabins.com",
      logo: {
        "@type": "ImageObject",
        url: "https://modularcabins.com/modularcabins-logo.png",
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <DynamicPageRenderer page={page} />
    </>
  );
}
