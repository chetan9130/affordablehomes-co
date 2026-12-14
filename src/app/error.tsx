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
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16 bg-white text-[#0f172a]">
      <div className="max-w-md w-full text-center space-y-5 p-8 rounded-2xl border border-[#e2e8f0] shadow-sm">
        <h1 className="text-2xl font-black tracking-tight">Something went wrong</h1>
        <p className="text-sm text-[#475569]">
          We encountered an unexpected error loading this page. Please try again or return to the homepage.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-[#38bdf8] hover:bg-[#0ea5e9] text-[#0f172a] text-sm font-black cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-[#0f172a] hover:bg-[#1f2937] text-white text-sm font-bold"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
