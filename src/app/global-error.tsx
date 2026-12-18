"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-white text-[#0f172a] p-6">
        <div className="max-w-md w-full text-center space-y-4 p-8 rounded-2xl border border-gray-200">
          <h1 className="text-2xl font-black">Application Error</h1>
          <p className="text-sm text-gray-600">
            An unexpected error occurred. Click below to reload.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-[#f7c61f] text-[#0f172a] text-sm font-black cursor-pointer"
          >
            Reload Application
          </button>
        </div>
      </body>
    </html>
  );
}
