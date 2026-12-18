import { ShieldCheck, Clock, Award } from "lucide-react";
import { Metadata } from "next";
import QuoteWizard from "@/components/QuoteWizard";
import { getPublicGlobalSettings } from "@/lib/settings";
import { getPublicPageBySlug } from "@/lib/pageDataServer";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublicPageBySlug("quote");
  if (page) {
    const title = page.seoTitle || `${page.title} | AffordableHomes.co`;
    const description = page.metaDescription || page.subtitle || "Calculate custom estimates for your modular home, prefab, tiny home, barndominium, or cabin. Customize square footage and options for transparent pricing.";
    return {
      title,
      description,
      openGraph: {
        title: page.ogTitle || title,
        description: page.ogDescription || description,
        images: page.ogImage ? [{ url: page.ogImage }] : (page.featuredImage ? [{ url: page.featuredImage }] : [{ url: "/affordablehomes-logo.png" }]),
      },
      alternates: page.canonicalUrl ? { canonical: page.canonicalUrl } : undefined,
    };
  }

  return {
    title: "Instant Building Quote Calculator | AffordableHomes.co",
    description: "Calculate custom estimates for your modular home, prefab, tiny home, barndominium, or cabin. Customize square footage and options for transparent pricing.",
  };
}

export default async function QuotePage() {
  const [settings, page] = await Promise.all([
    getPublicGlobalSettings(),
    getPublicPageBySlug("quote"),
  ]);

  const phone = settings.phone || "+1 (812) 595-4033";
  const heroBadge = page?.subtitle ? "Interactive Estimator" : "Interactive Estimator";
  const heroTitle = page?.title || "Instant Building Quote";
  const heroDesc = page?.content || "Configure your home type, fine-tune square footage, and select energy packages. Transparent pricing in under 2 minutes.";

  return (
    <div className="min-h-screen bg-white pt-6 pb-20 text-[#0f172a]">
      <div className="wrap">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#1657b2] mb-2">
            <span className="w-2 h-2 rounded-full bg-[#f7c61f]"></span>
            <span>{heroBadge}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-[-1.5px] text-[#0f172a]">
            {heroTitle}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
            {heroDesc}
          </p>

          {/* Quick trust bar */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-[#0f172a]">
            <span className="flex items-center gap-1.5 bg-[#f8fafc] border border-[#e2e8f0] px-3.5 py-1.5 rounded-full font-bold">
              <Clock className="w-3.5 h-3.5 text-[#1657b2]" />
              Takes 2 Minutes
            </span>
            <span className="flex items-center gap-1.5 bg-[#f8fafc] border border-[#e2e8f0] px-3.5 py-1.5 rounded-full font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1657b2]" />
              No Obligation Estimate
            </span>
            <span className="flex items-center gap-1.5 bg-[#f8fafc] border border-[#e2e8f0] px-3.5 py-1.5 rounded-full font-bold">
              <Award className="w-3.5 h-3.5 text-[#1657b2]" />
              Direct Factory Pricing
            </span>
          </div>
        </div>

        {/* Wizard Container */}
        <div className="max-w-5xl mx-auto">
          <QuoteWizard />
        </div>

        {/* Assistive footer callout */}
        <div className="mt-14 text-center text-xs text-[#475569]">
          Prefer to speak directly with an estimator? Call us at{" "}
          <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="text-[#1657b2] font-bold hover:underline">
            {phone}
          </a>{" "}
          (Monday–Friday 7am–6pm EST).
        </div>
      </div>
    </div>
  );
}
