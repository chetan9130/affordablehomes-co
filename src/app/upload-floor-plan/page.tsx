import { FileCheck, Clock } from "lucide-react";
import { Metadata } from "next";
import FloorPlanUploader from "@/components/FloorPlanUploader";
import { getPublicPageBySlug } from "@/lib/pageDataServer";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublicPageBySlug("upload-floor-plan");
  if (page) {
    const title = page.seoTitle || `${page.title} | AffordableHomes.co`;
    const description = page.metaDescription || page.subtitle || "Already have a blueprint or architectural drawing? Upload your plan for a complimentary modular home engineering breakdown and custom bid package.";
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
    title: "Upload Your Floor Plan | AffordableHomes.co",
    description: "Already have a blueprint or architectural drawing? Upload your plan for a complimentary modular home engineering breakdown and custom bid package.",
  };
}

export default async function UploadFloorPlanPage() {
  const page = await getPublicPageBySlug("upload-floor-plan");

  const heroBadge = page?.subtitle ? "Custom Engineering Intake" : "Custom Engineering Intake";
  const heroTitle = page?.title || "HAVE A FLOOR PLAN?";
  const heroDesc = page?.content || "Upload your floor plan and let our team provide a detailed custom quote. We accept hand sketches, architect PDFs, and CAD files.";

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
        </div>

        {/* Uploader Form Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 max-w-6xl mx-auto items-start">
          {/* Main Uploader (8 cols) */}
          <div className="lg:col-span-8">
            <FloorPlanUploader />
          </div>

          {/* Right Sidebar: Engineering Assurance (4 cols) */}
          <div className="lg:col-span-4 space-y-5">
            <div className="card p-6 space-y-4 bg-white">
              <h3 className="text-sm font-black uppercase tracking-wider text-[#0f172a] m-0">
                The Engineering Process
              </h3>

              <div className="space-y-3.5 text-xs text-[#475569]">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#f7c61f] text-[#0f172a] font-black flex items-center justify-center shrink-0 shadow-xs text-xs">
                    1
                  </span>
                  <div>
                    <span className="font-bold text-[#0f172a] block">Intake & Load Audit</span>
                    <span>Our licensed engineers review span lengths, eave heights, and regional specs.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#f7c61f] text-[#0f172a] font-black flex items-center justify-center shrink-0 shadow-xs text-xs">
                    2
                  </span>
                  <div>
                    <span className="font-bold text-[#0f172a] block">Modular Conversion Modeling</span>
                    <span>We translate conventional plans into efficient factory-built modular sections.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#f7c61f] text-[#0f172a] font-black flex items-center justify-center shrink-0 shadow-xs text-xs">
                    3
                  </span>
                  <div>
                    <span className="font-bold text-[#0f172a] block">Stamped Bid Packet</span>
                    <span>You receive an itemized manufacturing bill of materials with certified price guarantee.</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#e2e8f0] space-y-2 text-[11px] text-[#475569]">
                <div className="flex items-center gap-2 text-[#0f172a] font-semibold">
                  <FileCheck className="w-4 h-4 text-[#1657b2]" />
                  <span>Accepted: PDF, PNG, JPG, DWG, DXF</span>
                </div>
                <div className="flex items-center gap-2 text-[#0f172a] font-semibold">
                  <Clock className="w-4 h-4 text-[#1657b2]" />
                  <span>Turnaround: 24–48 Business Hours</span>
                </div>
              </div>
            </div>

            <div className="card p-5 text-xs text-[#475569] space-y-2 bg-[#f8fafc]">
              <span className="font-bold text-[#0f172a] block">Need help drafting from scratch?</span>
              <p className="m-0 leading-relaxed">
                If you don&apos;t have drawings yet, you can also browse our{" "}
                <a href="/buildings" className="text-[#1657b2] hover:underline font-bold">
                  pre-engineered architectural floor plans
                </a>{" "}
                which come complete with stamped structural calculations.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
