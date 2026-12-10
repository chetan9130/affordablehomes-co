"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application route error boundary caught:", error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16 bg-white text-[#242520]">
      <div className="max-w-md w-full text-center space-y-5 p-8 rounded-2xl border border-[#e3dfd5] shadow-sm">
        <h1 className="text-2xl font-black tracking-tight">Something went wrong</h1>
        <p className="text-sm text-[#676860]">
          We encountered an unexpected error loading this page. Please try again or return to the homepage.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-[#ffab46] hover:bg-[#fb9430] text-[#242520] text-sm font-black cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-[#242520] hover:bg-[#1f2937] text-white text-sm font-bold"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
