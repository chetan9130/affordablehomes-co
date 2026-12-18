"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import VideoModal from "@/components/VideoModal";
import { VideoItem, VIDEOS_DATA, HOMEPAGE_FEATURED_VIDEOS } from "@/data/videos";
import { Play, ArrowRight } from "lucide-react";

interface HomeVideosSectionProps {
  videos?: VideoItem[];
  totalCount?: number;
}

function cleanVideoTitle(rawTitle: string): string {
  let clean = rawTitle
    .replace(/#\w+/g, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\[.*?\]|\(.*?\)/g, "")
    .replace(/\|\s*Amish.*/i, "")
    .replace(/\|\s*Modular.*/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!clean || clean.length < 5 || clean.toUpperCase().startsWith("CALL 812") || clean.startsWith("October")) {
    return "Amish Built Modular Home & Cabin Tour";
  }

  if (clean.toLowerCase().startsWith("tiny homes, tiny houses")) {
    return "Modern Tiny Home & Modular Housing Tour";
  }

  // If the title is just lowercase tags or all uppercase, clean and title-case it
  if (clean === clean.toUpperCase() || clean === clean.toLowerCase()) {
    clean = clean
      .toLowerCase()
      .split(" ")
      .map((w) => {
        if (w === "logcabins") return "Log Cabins";
        if (w === "modularcabins") return "Modular Cabins";
        if (w === "loghomes") return "Log Homes";
        return w.charAt(0).toUpperCase() + w.slice(1);
      })
      .join(" ");
  }

  return clean;
}

export default function HomeVideosSection({ videos, totalCount }: HomeVideosSectionProps) {
  const [videoList, setVideoList] = useState<VideoItem[]>(
    videos && videos.length >= 5 ? videos : (videos && videos.length > 0 ? [...videos, ...HOMEPAGE_FEATURED_VIDEOS] : HOMEPAGE_FEATURED_VIDEOS)
  );
  const [totalVideosCount, setTotalVideosCount] = useState<number>(totalCount ?? (videos?.length || VIDEOS_DATA.length));
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);

  // Sync state if server props change
  useEffect(() => {
    if (videos && videos.length >= 5) {
      setVideoList(videos);
    } else if (videos && videos.length > 0) {
      setVideoList([...videos, ...HOMEPAGE_FEATURED_VIDEOS]);
    }
    if (typeof totalCount === "number") {
      setTotalVideosCount(totalCount);
    }
  }, [videos, totalCount]);

  // Client-side fallback fetch only if no server videos were supplied
  useEffect(() => {
    if (videos && videos.length >= 5) {
      return;
    }
    let isMounted = true;
    async function loadVideos() {
      try {
        const res = await fetch("/api/videos?limit=25");
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data.success && Array.isArray(data.videos) && data.videos.length > 0) {
            setVideoList(data.videos);
            if (typeof data.totalCount === "number") {
              setTotalVideosCount(data.totalCount);
            }
          }
        }
      } catch (e) {
        // Fallback to initial HOMEPAGE_FEATURED_VIDEOS
      }
    }
    loadVideos();
    return () => {
      isMounted = false;
    };
  }, [videos]);

  // Ensure 5 distinct, high-quality tour videos
  const distinctVideos: VideoItem[] = [];
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();

  const pool = [...videoList, ...HOMEPAGE_FEATURED_VIDEOS];

  for (const v of pool) {
    const id = v.youtubeVideoId || v.id;
    if (seenIds.has(id)) continue;

    const cleaned = cleanVideoTitle(v.title);
    const lowerTitle = cleaned.toLowerCase();
    if (seenTitles.has(lowerTitle)) continue;

    seenIds.add(id);
    seenTitles.add(lowerTitle);
    distinctVideos.push({
      ...v,
      title: cleaned,
    });

    if (distinctVideos.length === 5) break;
  }

  const displayVideos = distinctVideos.length >= 5 ? distinctVideos : HOMEPAGE_FEATURED_VIDEOS.slice(0, 5);

  if (displayVideos.length === 0) {
    return null;
  }

  return (
    <>
      <section className="store-media">
        <div className="wrap">
          <div className="store-media-title">
            <h2>Watch <em>Home Tours</em></h2>
            <p>Real tours, real homes, and real ideas to help you find your ideal home with confidence.</p>
            <Link className="store-button" href="/videos">View All Videos &rsaquo;</Link>
          </div>
          <div className="store-media-grid" tabIndex={0} aria-label="Home tours, scroll for more">
            {displayVideos.map((vid) => (
              <div
                key={vid.id || vid.youtubeVideoId}
                onClick={() => setSelectedVideo(vid)}
                className="group rounded-2xl bg-white border border-gray-200/90 hover:border-[#1657b2] overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-1.5 active:scale-[0.98] transition-all duration-300 flex flex-col justify-between cursor-pointer block relative"
              >
                {/* Thumbnail Container */}
                <div className="relative h-[155px] xs:h-[170px] sm:h-[185px] lg:h-[160px] xl:h-[175px] w-full overflow-hidden bg-black">
                  <Image
                    src={vid.thumbnail}
                    alt={vid.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-108 opacity-95 group-hover:opacity-100"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                  {/* Centered Play Button */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#f7c61f] text-[#0f172a] flex items-center justify-center transition-all duration-300 shadow-xl group-hover:scale-115 group-hover:bg-[#e5b308]">
                      <Play className="w-5 h-5 ml-0.5 fill-current" />
                    </div>
                  </div>

                  {/* Category Badge */}
                  {vid.category && (
                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-[#132238]/85 backdrop-blur-xs text-[#f7c61f] rounded-full shadow-xs">
                        {vid.category}
                      </span>
                    </div>
                  )}

                  {/* Duration Badge */}
                  {vid.duration && (
                    <div className="absolute top-3 right-3">
                      <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-black/75 backdrop-blur-xs text-white rounded-full shadow-xs">
                        {vid.duration}
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-3.5 sm:p-4 bg-white border-t border-gray-100 font-sans flex-1 flex flex-col justify-between">
                  <h3 className="font-sans text-xs sm:text-[13.5px] font-black text-[#0f172a] group-hover:text-[#1657b2] transition-colors leading-snug line-clamp-2 min-h-[38px] sm:min-h-[42px] m-0">
                    {vid.title}
                  </h3>
                  <div className="pt-2">
                    <span className="font-sans text-[11.5px] font-black text-[#1657b2] group-hover:text-[#11448f] inline-flex items-center gap-1.5 transition-colors">
                      <span>Watch Video Tour</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1.5 transition-transform stroke-[2.5]" />
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Video Modal Player */}
      <VideoModal video={selectedVideo} onClose={() => setSelectedVideo(null)} />
    </>
  );
}

