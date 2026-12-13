"use client";

import { useEffect } from "react";
import { X, ExternalLink, Film } from "lucide-react";
import Link from "next/link";
import { VideoItem } from "@/types/video";

interface VideoModalProps {
  video: VideoItem | null;
  onClose: () => void;
}

import { extractYouTubeId, resolveVideoEmbedUrl, getVideoSlug } from "@/lib/videoUtils";
export { extractYouTubeId, resolveVideoEmbedUrl, getVideoSlug };

import ShareButton from "@/components/ShareButton";

export default function VideoModal({ video, onClose }: VideoModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    if (video) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [video, onClose]);

  if (!video) return null;

  const embedSrc = resolveVideoEmbedUrl(video);
  const isDirectVideo = embedSrc.endsWith(".mp4") || embedSrc.endsWith(".webm") || embedSrc.endsWith(".mov");
  const watchUrl = video.youtubeUrl || (video.youtubeVideoId ? `https://www.youtube.com/watch?v=${video.youtubeVideoId}` : "");
  const detailSlug = getVideoSlug(video);
  const canonicalUrl = `https://affordablehomes.co/videos/${detailSlug}`;

  const shareItem = {
    title: `${video.title} | AffordableHomes.co Video Tour`,
    url: canonicalUrl,
    description: video.description || `Watch this official video tour on AffordableHomes.co`,
    image: video.thumbnail,
    category: video.category,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="relative w-full max-w-4xl bg-[#0f1218] border border-white/15 rounded-[22px] overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#161a22] text-white border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-4">
            <span className="px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-extrabold bg-[#ffab46] text-[#242520] rounded-full shrink-0">
              {video.category || "Tour"}
            </span>
            <h3 className="text-xs sm:text-sm font-bold truncate text-white">
              {video.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Player Frame (16:9) */}
        <div className="relative aspect-video w-full bg-black flex items-center justify-center">
          {embedSrc ? (
            isDirectVideo ? (
              <video
                src={embedSrc}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            ) : (
              <iframe
                key={embedSrc}
                src={embedSrc}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-0"
              />
            )
          ) : (
            <div className="p-8 text-center text-white/60 text-xs">
              <Film className="w-8 h-8 mx-auto mb-2 text-white/30" />
              <span>Video source is currently unavailable.</span>
            </div>
          )}
        </div>

        {/* Video Footer Metadata & Actions */}
        <div className="p-4 sm:p-5 bg-[#161a22] border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs text-white/75 line-clamp-2 leading-relaxed">
              {video.description || "Official architectural tour and modular home build guide by AffordableHomes.co."}
            </p>
            <div className="flex items-center gap-3 text-[11px] text-white/60 font-mono">
              {video.duration && <span>Duration: {video.duration}</span>}
              {video.views && (
                <>
                  <span>•</span>
                  <span>{video.views}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <ShareButton
              item={shareItem}
              variant="button"
              label="Share"
              buttonTitle="Share video tour with SEO link"
              modalTitle="Share Video Tour"
              modalSubtitle="Share this video tour with canonical AffordableHomes.co link"
              className="!bg-[var(--r)] hover:!bg-[var(--r-dark)] !text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5"
              iconClassName="w-3.5 h-3.5"
            />
            {detailSlug && (
              <Link
                href={`/videos/${detailSlug}`}
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5"
              >
                <span>Full Page</span>
              </Link>
            )}
            {watchUrl && (
              <a
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5"
              >
                <span>YouTube</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
