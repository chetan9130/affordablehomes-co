
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { requireAdminRole } from "@/lib/auth";
import { logActivity } from "@/lib/activityLogger";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
]);

function validateFileMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 4) return false;
  switch (ext) {
    case "jpg":
    case "jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "png":
      return buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    case "gif":
      return buffer.slice(0, 4).toString("ascii") === "GIF8";
    case "webp":
      return buffer.length >= 12 && buffer.slice(0, 4).toString("ascii") === "RIFF" && buffer.slice(8, 12).toString("ascii") === "WEBP";
    case "pdf":
      return buffer.slice(0, 4).toString("ascii") === "%PDF";
    case "zip":
      return buffer[0] === 0x50 && buffer[1] === 0x4b && (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07);
    case "ico":
      return buffer[0] === 0x00 && buffer[1] === 0x00 && buffer[2] === 0x01 && buffer[3] === 0x00;
    case "avif":
      return buffer.length >= 12 && buffer.slice(4, 8).toString("ascii") === "ftyp";
    default:
      return false;
  }
}

let mediaBucketCreated = false;

async function ensureMediaBucketExists(client: any): Promise<boolean> {
  if (mediaBucketCreated) return true;
  try {
    const { data: buckets, error } = await client.storage.listBuckets();
    if (!error && buckets && buckets.some((b: any) => b.name === "media")) {
      mediaBucketCreated = true;
      return true;
    }
    // Attempt bucket creation
    const { error: createError } = await client.storage.createBucket("media", {
      public: true,
      fileSizeLimit: 31457280, // 30MB
    });
    if (!createError || createError.message?.includes("already exists")) {
      mediaBucketCreated = true;
      return true;
    }
    return false;
  } catch (err) {
    console.warn("Could not check/create Supabase media bucket:", err);
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAdminRole(["SUPER_ADMIN", "CONTENT_ADMIN"]);
    if (authResult instanceof NextResponse) {
      return authResult;
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string) || "general";

    if (!file) {
      return NextResponse.json(
        { success: false, error: { message: "No file provided in request." } },
        { status: 400 }
      );
    }

    // MIME type check
    const fileType = file.type || "application/octet-stream";
    const extension = file.name.split(".").pop()?.toLowerCase() || "bin";

    // Block SVG uploads (XSS vector) and enforce allow-listed extensions + MIME types
    if (
      extension === "svg" ||
      fileType.toLowerCase().includes("svg") ||
      !ALLOWED_MIME_TYPES.has(fileType) ||
      !["jpg", "jpeg", "png", "webp", "avif", "gif", "pdf", "zip", "ico"].includes(extension)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: `File type '${fileType}' (.${extension}) is not allowed. SVG uploads are blocked for security.`,
          },
        },
        { status: 400 }
      );
    }

    // Size limit check (30MB max)
    const MAX_SIZE = 30 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { success: false, error: { message: "File exceeds the 30MB maximum upload size limit." } },
        { status: 400 }
      );
    }

    // Sanitize folder and filename
    const cleanFolder = folder.replace(/[^a-zA-Z0-9_\-\/]/g, "").replace(/^\/+|\/+$/g, "");
    const baseName = file.name
      .replace(/\.[^/.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "-")
      .slice(0, 50);
    const fileNameWithExt = `${baseName}-${Date.now()}.${extension}`;
    const uniqueStoragePath = `${cleanFolder ? `${cleanFolder}/` : ""}${fileNameWithExt}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!validateFileMagicBytes(buffer, extension)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: `Uploaded file content does not match the declared .${extension} format.`,
          },
        },
        { status: 400 }
      );
    }

    let finalPublicUrl = "";
    let uploadStorageType: "SUPABASE_CDN" | "LOCAL_STORAGE" = "LOCAL_STORAGE";

    // 1. Attempt upload to Supabase Storage 'media' bucket
    const client = supabaseAdmin;
    if (isSupabaseConfigured() && client?.storage) {
      try {
        await ensureMediaBucketExists(client);

        let uploadRes = await client.storage
          .from("media")
          .upload(uniqueStoragePath, buffer, {
            contentType: fileType,
            cacheControl: "31536000",
            upsert: true,
          });

        // If bucket not found, try creating it and retry once
        if (uploadRes.error && uploadRes.error.message?.toLowerCase().includes("bucket not found")) {
          try {
            await client.storage.createBucket("media", { public: true });
            uploadRes = await client.storage
              .from("media")
              .upload(uniqueStoragePath, buffer, {
                contentType: fileType,
                cacheControl: "31536000",
                upsert: true,
              });
          } catch {}
        }

        if (!uploadRes.error && uploadRes.data) {
          const { data: publicUrlData } = client.storage
            .from("media")
            .getPublicUrl(uploadRes.data.path);

          if (publicUrlData?.publicUrl) {
            finalPublicUrl = publicUrlData.publicUrl;
            uploadStorageType = "SUPABASE_CDN";
          }
        } else {
          console.warn("Supabase storage upload note, falling back to local storage:", uploadRes.error);
        }
      } catch (storageErr) {
        console.warn("Supabase storage exception, falling back to local storage:", storageErr);
      }
    }

    // 2. Reliable Local Storage Fallback if Supabase upload was not used or failed
    if (!finalPublicUrl) {
      const publicUploadsDir = path.join(process.cwd(), "public", "uploads", cleanFolder);
      if (!fs.existsSync(publicUploadsDir)) {
        fs.mkdirSync(publicUploadsDir, { recursive: true });
      }

      const localFilePath = path.join(publicUploadsDir, fileNameWithExt);
      fs.writeFileSync(localFilePath, buffer);

      finalPublicUrl = `/uploads/${cleanFolder ? `${cleanFolder}/` : ""}${fileNameWithExt}`;
      uploadStorageType = "LOCAL_STORAGE";
    }

    // Audit log upload action
    await logActivity({
      action: "UPLOAD",
      entityType: "MEDIA",
      entityId: uniqueStoragePath,
      details: {
        url: finalPublicUrl,
        storageType: uploadStorageType,
        fileName: file.name,
        fileSize: file.size,
      },
    });


    return NextResponse.json({
      success: true,
      url: finalPublicUrl,
      path: uniqueStoragePath,
      storageType: uploadStorageType,
      fileName: file.name,
      size: file.size,
      mimeType: fileType,
    });
  } catch (errCause: unknown) {
      const err = normalizeError(errCause);
    console.error("Admin upload API exception:", err);
    return NextResponse.json(
      { success: false, error: { message: err.message || "Internal server error during upload." } },
      { status: 500 }
    );
  }
}
