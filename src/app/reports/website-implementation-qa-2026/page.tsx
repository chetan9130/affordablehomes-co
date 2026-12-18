import { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Not Found | AffordableHomes.co",
  robots: { index: false, follow: false },
};

/**
 * Internal QA report removed from public access.
 */
export default function RemovedInternalQaReportPage() {
  notFound();
}
