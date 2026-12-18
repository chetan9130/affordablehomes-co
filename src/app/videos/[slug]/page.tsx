import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowRight, Calendar, Clock, Play, ShieldCheck, Tag, Eye } from "lucide-react";
import { getVideoByIdOrSlug, getPublishedVideos, getVideoSlug } from "@/lib/videoStore";
import { formatVideoMetaTitle, formatVideoMetaDescription } from "@/lib/videoSlug";
import { getCanonicalUrl } from "@/lib/seo";
import ShareButton from "@/components/ShareButton";

interface VideoDetailPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export async function generateMetadata({ params }: VideoDetailPageProps) {
  const { slug } = await params;
  const video = await getVideoByIdOrSlug(slug);

  if (!video) {
    return {
      title: "Video Not Found | AffordableHomes.co",
    };
  }

  const allVideos = getPublishedVideos();
  const canonicalSlug = getVideoSlug(video, allVideos);
  const canonical = getCanonicalUrl(`/videos/${canonicalSlug}`);
  const metaTitle = formatVideoMetaTitle(video.title);
  const metaDescription = formatVideoMetaDescription(video.description, video.title);

  return {
    title: metaTitle,
    description: metaDescription,
    alternates: {
      canonical,
    },
    openGraph: {
      title: `${metaTitle} | AffordableHomes.co`,
      description: metaDescription,
      url: canonical,
      siteName: "AffordableHomes.co",
      images: [{ url: video.thumbnail }],
      type: "video.other",
    },
    twitter: {
      card: "summary_large_image",
      title: `${metaTitle} | AffordableHomes.co`,
      description: metaDescription,
      images: [video.thumbnail],
    },
  };
}

export async function generateStaticParams() {
  // Prerender the top 100 featured/recent video pages at build time.
  // All other 20,000+ historical videos are served on-demand via dynamicParams = true.
  const videos = getPublishedVideos({ limit: 100 });
  return videos.map((v) => ({
    slug: getVideoSlug(v, videos),
  }));
}

export default async function VideoDetailPage({ params }: VideoDetailPageProps) {
  const { slug } = await params;
  const video = await getVideoByIdOrSlug(slug);

  if (!video) {
    notFound();
  }

  const allPublished = getPublishedVideos();
  const canonicalSlug = getVideoSlug(video, allPublished);

  // 301 Permanent Redirect if accessed via legacy YouTube ID or non-canonical URL
  if (slug.toLowerCase() !== canonicalSlug.toLowerCase()) {
    permanentRedirect(`/videos/${canonicalSlug}`);
  }

  const relatedVideos = allPublished
    .filter((v) => v.id !== video.id && v.youtubeVideoId !== video.youtubeVideoId)
    .slice(0, 3);

  const canonicalUrl = getCanonicalUrl(`/videos/${canonicalSlug}`);

  // VideoObject JSON-LD Schema for Google SEO
  const jsonLdSchema = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "name": video.title,
    "description": video.description || `Official architectural walkthrough and video tour of ${video.title} by AffordableHomes.co.`,
    "thumbnailUrl": [video.thumbnail],
    "uploadDate": video.publishedAt,
    "duration": video.duration ? `PT${video.duration.replace(":", "M")}S` : "PT5M",
    "embedUrl": video.embedUrl,
    "contentUrl": video.youtubeUrl,
    "url": canonicalUrl,
    "publisher": {
      "@type": "Organization",
      "name": "AffordableHomes.co",
      "logo": {
        "@type": "ImageObject",
        "url": "https://affordablehomes.co/affordablehomes-logo.png"
      }
    }
  };

  return (
    <div className="min-h-screen bg-white pt-28 pb-28 text-[var(--ink)]">
      {/* Inject JSON-LD SEO Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdSchema) }}
      />

      <div className="wrap">
        {/* Breadcrumb */}
        <div className="text-xs text-[var(--muted)] mb-6 flex items-center gap-2">
          <Link href="/" className="hover:text-[var(--ink)] transition-colors">Home</Link>
          <span>/</span>
          <Link href="/videos" className="hover:text-[var(--ink)] transition-colors">Videos</Link>
          <span>/</span>
          <span className="text-[var(--r)] font-bold line-clamp-1">{video.title}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Main Video Embed Stage (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="relative aspect-[16/9] w-full rounded-[24px] overflow-hidden bg-black shadow-xl border border-[var(--line)]">
              <iframe
                src={`${video.embedUrl}?autoplay=1&rel=0`}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>

            {/* Video Header Info */}
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="px-3 py-1 bg-[var(--r)] text-white font-bold uppercase tracking-wider rounded-full shadow-xs">
                    {video.category}
                  </span>
                  <span className="flex items-center gap-1.5 text-[var(--muted)]">
                    <Clock className="w-3.5 h-3.5 text-[var(--r)]" />
                    <span>{video.duration}</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[var(--muted)]">
                    <Calendar className="w-3.5 h-3.5 text-[var(--r)]" />
                    <span>{video.date}</span>
                  </span>
                  <span className="text-[var(--muted)]">• {video.views}</span>
                </div>

                {/* Share Button with proper SEO */}
                <ShareButton
                  item={{
                    title: `${video.title} | AffordableHomes.co Video Tour`,
                    url: canonicalUrl,
                    description: video.description || `Official architectural walkthrough and video tour of ${video.title} by AffordableHomes.co.`,
                    image: video.thumbnail,
                    category: video.category,
                  }}
                  variant="button"
                  label="Share Tour"
                  buttonTitle="Share this video tour"
                  modalTitle="Share Video Tour"
                  modalSubtitle="Share this video tour with canonical AffordableHomes.co SEO link"
                  className="!bg-[var(--r)] hover:!bg-[var(--r-dark)] !text-white text-xs font-bold px-4 py-2 rounded-xl transition-all shadow-sm"
                  iconClassName="w-3.5 h-3.5"
                />
              </div>

              <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-[var(--ink)] font-display">
                {video.title}
              </h1>

              <div className="p-6 bg-[var(--soft)] border border-[var(--line)] rounded-[18px] space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                  Video Description & Details
                </h3>
                <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed whitespace-pre-line font-body">
                  {video.description || "Official video tour showcasing the structural engineering and factory detail of AffordableHomes.co."}
                </p>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Related Videos & CTA (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            {/* CTA Box */}
            <div className="bg-[var(--ink)] text-white p-7 rounded-[20px] shadow-lg space-y-4 border border-white/10">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--r)]">
                Inspired By This Video?
              </span>
              <h3 className="text-xl font-black uppercase tracking-tight font-display text-white">
                Build Your Dream Home
              </h3>
              <p className="text-xs text-white/70 leading-relaxed font-body">
                Customize your floor plan, choose finishes, and get an instant transparent cost estimate.
              </p>
              <Link
                href="/quote"
                className="w-full py-3.5 bg-[var(--r)] hover:bg-[var(--r-dark)] text-white text-xs font-bold uppercase tracking-wider rounded-[14px] transition-all flex items-center justify-center gap-2 shadow-sm"
              >
                <span>GET A QUOTE NOW</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Related Videos List */}
            {relatedVideos.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--ink)] border-b border-[var(--line)] pb-2">
                  More Video Tours
                </h3>

                <div className="space-y-3">
                  {relatedVideos.map((rel) => {
                    const relSlug = getVideoSlug(rel, allPublished);
                    return (
                      <Link
                        key={rel.id}
                        href={`/videos/${relSlug}`}
                        className="group flex gap-3 p-3 bg-[var(--soft)] hover:bg-white border border-[var(--line)] hover:border-[var(--r)] rounded-[16px] transition-all shadow-xs"
                      >
                        <div className="relative w-28 aspect-[16/10] rounded-[10px] overflow-hidden shrink-0 border border-[var(--line)]">
                          <Image
                            src={rel.thumbnail}
                            alt={rel.title}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <Play className="w-4 h-4 text-white fill-current" />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-xs font-bold text-[var(--ink)] line-clamp-2 group-hover:text-[var(--r)] transition-colors">
                            {rel.title}
                          </div>
                          <div className="text-[10px] text-[var(--muted)]">
                            {rel.duration} • {rel.category}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
