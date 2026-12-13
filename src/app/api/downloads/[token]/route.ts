
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { readOrdersFromStore, saveCustomOrder } from "@/lib/orderStore";
import { canUseDownloadGrant } from "@/lib/downloadAccess";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    if (!token || token.trim().length === 0) {
      return new NextResponse("Invalid or missing download parameter.", { status: 400 });
    }

    const cleanToken = decodeURIComponent(token).trim();

    // Reject tokens with path traversal or illegal characters
    if (!/^[a-zA-Z0-9_\-\.]+$/.test(cleanToken) || cleanToken.includes("..") || cleanToken.includes("/") || cleanToken.includes("\\")) {
      return new NextResponse("Invalid download token format.", { status: 400 });
    }

    let targetFilePath = "";
    let downloadFilename = "affordablehomes-architectural-blueprint-kit.pdf";
    let isAuthorized = false;

    // Use the database as the authority when configured; never fall back to
    // a stale local paid copy after a refund or a database failure.
    if (isSupabaseConfigured()) {
      const { data: record, error } = await supabaseAdmin
        .from("download_access")
        .select("*, floor_plans(title, slug, file_path), orders(payment_status, order_status)")
        .eq("token", cleanToken)
        .maybeSingle();
      if (error) return new NextResponse("Download verification is unavailable.", { status: 503 });
      if (record) {
        if (!canUseDownloadGrant(record, record.orders?.payment_status, record.orders?.order_status)) {
          return new NextResponse("Download access is expired, exhausted, or unpaid.", { status: 403 });
        }
        // Compare-and-swap prevents concurrent requests consuming the same slot.
        const { data: consumed, error: updateError } = await supabaseAdmin
          .from("download_access")
          .update({ download_count: record.download_count + 1 })
          .eq("id", record.id)
          .eq("download_count", record.download_count)
          .lt("download_count", record.max_downloads)
          .gt("expires_at", new Date().toISOString())
          .select("id")
          .maybeSingle();
        if (updateError) return new NextResponse("Download verification is unavailable.", { status: 503 });
        if (!consumed) return new NextResponse("Download access changed. Please try again.", { status: 409 });
        isAuthorized = true;
        targetFilePath = record.floor_plans?.file_path || "";
        if (record.floor_plans?.slug) downloadFilename = `${record.floor_plans.slug}-blueprint-kit.pdf`;
      }
    } else {
      // Local operations are synchronous, so validation and consumption cannot
      // interleave in this process. Only full random tokens grant access.
      for (const order of readOrdersFromStore()) {
        const grant = order.download_access?.find((d) => d.download_token === cleanToken);
        if (!grant) continue;
        if (!canUseDownloadGrant(grant, order.payment_status, order.order_status)) {
          return new NextResponse("Download access is expired, exhausted, or unpaid.", { status: 403 });
        }
        grant.download_count += 1;
        saveCustomOrder(order);
        isAuthorized = true;
        targetFilePath = grant.file_path || "";
        if (grant.title) downloadFilename = `${grant.title.toLowerCase().replace(/[^a-z0-9_-]+/g, "-")}-blueprint.pdf`;
        break;
      }
    }

    if (!isAuthorized) {
      return new NextResponse("Unauthorized or expired download link.", { status: 401 });
    }

    // Determine correct extension for filename
    if (targetFilePath) {
      const extMatch = targetFilePath.match(/\.(pdf|zip|dwg|png|jpg|jpeg)$/i);
      if (extMatch && !downloadFilename.toLowerCase().endsWith(extMatch[0].toLowerCase())) {
        downloadFilename = downloadFilename.replace(/\.[^/.]+$/, "") + extMatch[0].toLowerCase();
      }
    }

    // 3.5 Resolve and deliver from private Supabase Storage bucket via short-lived signed URL (60s)
    if (isSupabaseConfigured() && targetFilePath && !targetFilePath.startsWith("http://") && !targetFilePath.startsWith("https://")) {
      const privateBucket = process.env.PRIVATE_PLANS_BUCKET || "private-floor-plans";
      const storageObjectPath = targetFilePath
        .replace(/^storage:\/\/[^/]+\//i, "")
        .replace(/^private-floor-plans\//i, "")
        .replace(/^\/+/, "");
      try {
        const { data: signed, error: signErr } = await supabaseAdmin.storage
          .from(privateBucket)
          .createSignedUrl(storageObjectPath, 60, { download: downloadFilename });

        if (!signErr && signed?.signedUrl) {
          return NextResponse.redirect(signed.signedUrl, {
            status: 302,
            headers: {
              "Cache-Control": "no-store, no-cache, must-revalidate",
            },
          });
        }
      } catch (storageErr) {
        console.warn("Private storage signed URL note:", storageErr);
      }
    }

    // 4. Resolve and deliver file from remote URL (e.g. Supabase Storage CDN)
    if (targetFilePath.startsWith("http://") || targetFilePath.startsWith("https://")) {
      try {
        const response = await fetch(targetFilePath);
        if (response.ok) {
          const arrayBuffer = await response.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          const contentType =
            response.headers.get("content-type") ||
            (downloadFilename.endsWith(".zip")
              ? "application/zip"
              : downloadFilename.endsWith(".dwg")
              ? "application/acad"
              : "application/pdf");

          return new NextResponse(buffer, {
            headers: {
              "Content-Type": contentType,
              "Content-Disposition": `attachment; filename="${downloadFilename}"`,
              "Cache-Control": "no-store, no-cache, must-revalidate",
            },
          });
        }
      } catch (fetchErr) {
        console.warn("Remote file fetch warning:", fetchErr);
      }
    }

    // 5. Resolve and deliver file from Local File System (safely constrained to public directory)
    const safeBaseDir = path.resolve(process.cwd(), "public");
    const sanitizedTarget = targetFilePath.replace(/^[/\\]+/, "").replace(/\.\.[/\\]/g, "");

    const possiblePaths = [
      path.resolve(safeBaseDir, sanitizedTarget),
      path.resolve(safeBaseDir, "uploads", sanitizedTarget),
      path.resolve(safeBaseDir, "uploads", "floor-plans", "packages", path.basename(sanitizedTarget)),
      path.resolve(safeBaseDir, "uploads", "floor-plans", path.basename(sanitizedTarget)),
      path.resolve(safeBaseDir, "uploads", "general", path.basename(sanitizedTarget)),
      path.resolve(safeBaseDir, path.basename(sanitizedTarget)),
    ];

    for (const testPath of possiblePaths) {
      // Strict path traversal defense: verify testPath starts with safeBaseDir
      if (testPath.startsWith(safeBaseDir + path.sep) && fs.existsSync(testPath) && fs.statSync(testPath).isFile()) {
        try {
          const fileBuffer = fs.readFileSync(testPath);
          const ext = path.extname(testPath).toLowerCase();
          const contentType =
            ext === ".zip"
              ? "application/zip"
              : ext === ".dwg"
              ? "application/acad"
              : ext === ".png"
              ? "image/png"
              : ext === ".jpg" || ext === ".jpeg"
              ? "image/jpeg"
              : "application/pdf";

          return new NextResponse(fileBuffer, {
            headers: {
              "Content-Type": contentType,
              "Content-Disposition": `attachment; filename="${path.basename(testPath)}"`,
              "Cache-Control": "no-store, no-cache, must-revalidate",
            },
          });
        } catch (fsErr) {
          console.warn("Local file read warning:", fsErr);
        }
      }
    }

    return new NextResponse("The purchased file is currently unavailable. Please contact support.", { status: 404 });

  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Download delivery error:", error);
    return new NextResponse("Internal server error delivering download.", { status: 500 });
  }
}
