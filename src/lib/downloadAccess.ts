interface DownloadGrant {
  expires_at?: string | null;
  download_count?: number | null;
  max_downloads?: number | null;
}

/** Deny incomplete, expired, exhausted, cancelled, and unpaid grants. */
export function canUseDownloadGrant(
  grant: DownloadGrant,
  paymentStatus: string | null | undefined,
  orderStatus?: string | null,
  now = Date.now(),
): boolean {
  const expires = Date.parse(grant.expires_at || "");
  return paymentStatus === "PAID" && orderStatus !== "CANCELLED" &&
    Number.isFinite(expires) && expires > now &&
    Number.isInteger(grant.download_count) && Number(grant.download_count) >= 0 &&
    Number.isInteger(grant.max_downloads) && Number(grant.max_downloads) > 0 &&
    Number(grant.download_count) < Number(grant.max_downloads);
}
