
import crypto from "crypto";
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { clearPublicDataCache } from "@/lib/publicData";
import { saveCustomProduct, deleteCustomProduct } from "@/lib/productStore";

export const dynamic = "force-dynamic";

/**
 * Centralized Multi-Store Product Synchronization Endpoint (Client Requirement #19)
 * Synchronizes product additions, modifications, and deletions between
 * AffordableHomes.co, PrefabHome.com, and AmishBuiltCabins.com.
 */
export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate Central Sync Token (dedicated CENTRAL_SYNC_SECRET required; fail closed)
    const expectedSecret = process.env.CENTRAL_SYNC_SECRET?.trim();
    if (!expectedSecret) {
      return NextResponse.json(
        { success: false, error: "CENTRAL_SYNC_SECRET is not configured." },
        { status: 503 }
      );
    }

    const authHeader = request.headers.get("authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, error: "Unauthorized central sync request." },
        { status: 401 }
      );
    }

    const token = authHeader.slice(7).trim();
    const tokenBuf = Buffer.from(token, "utf8");
    const secretBuf = Buffer.from(expectedSecret, "utf8");
    if (tokenBuf.length !== secretBuf.length || !crypto.timingSafeEqual(tokenBuf, secretBuf)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized central sync request." },
        { status: 401 }
      );
    }

    const payload = await request.json();
    const { action = "upsert", product, productId, targetWebsites } = payload;

    // Check target website filtering if specified
    if (Array.isArray(targetWebsites) && targetWebsites.length > 0) {
      const isTargeted = targetWebsites.some((site: string) =>
        /modularcabins|affordablehomes|tinyhomes|modularhome/i.test(site)
      );
      if (!isTargeted) {
        return NextResponse.json({
          success: true,
          skipped: true,
          message: "Product excluded for AffordableHomes.co based on targetWebsites filter.",
        });
      }
    }

    // 2. Handle Deletion
    if (action === "delete") {
      const idToDelete = productId || product?.id || product?.handle;
      if (!idToDelete) {
        return NextResponse.json(
          { success: false, error: "Missing productId for deletion." },
          { status: 400 }
        );
      }

      deleteCustomProduct(idToDelete);

      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin
            .from("products")
            .delete()
            .or(`id.eq.${idToDelete},handle.eq.${idToDelete}`);
        } catch (dbErr) {
          console.error("Central Sync Supabase delete error:", dbErr);
        }
      }

      clearPublicDataCache();

      return NextResponse.json({
        success: true,
        action: "delete",
        productId: idToDelete,
        timestamp: new Date().toISOString(),
      });
    }

    // 3. Handle Upsert (Add / Update)
    if (!product || (!product.title && !product.name)) {
      return NextResponse.json(
        { success: false, error: "Missing product payload for upsert." },
        { status: 400 }
      );
    }

    const handle =
      product.handle ||
      product.slug ||
      (product.title || product.name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const synchronizedRecord = {
      id: product.id || `sync-${handle}`,
      handle,
      slug: handle,
      name: product.name || product.title,
      title: product.title || product.name,
      category: product.category || product.product_type || "Modular Homes",
      product_type: product.product_type || product.category || "Modular Homes",
      series: product.series || "Synchronized Series",
      architecturalStyle: product.architecturalStyle || "Modern Prefab",
      tagline: product.tagline || product.subtitle || "",
      description: product.description || product.description_html || "",
      description_html: product.description_html || product.description || "",
      sqft: Number(product.sqft) || 0,
      bedrooms: Number(product.bedrooms) || 0,
      bathrooms: Number(product.bathrooms) || 0,
      stories: Number(product.stories) || 1,
      startingPrice: Number(product.startingPrice || product.price) || 0,
      primaryImage: product.primaryImage || product.image || "/affordablehomes-logo.png",
      image: product.image || product.primaryImage || "/affordablehomes-logo.png",
      gallery: Array.isArray(product.gallery) ? product.gallery : [],
      features: Array.isArray(product.features) ? product.features : [],
      specs: Array.isArray(product.specs) ? product.specs : [],
      tags: Array.isArray(product.tags) ? product.tags : [],
      status: product.status || "ACTIVE",
      isPublished: product.status !== "DRAFT",
      updatedAt: new Date().toISOString(),
      sourceOrigin: product.sourceOrigin || "Central PIM / AmishBuiltCabins / PrefabHome",
    };

    // Save to local cached product store
    saveCustomProduct(synchronizedRecord);

    // Save to Supabase if active
    if (isSupabaseConfigured()) {
      try {
        const { error: upsertErr } = await supabaseAdmin.from("products").upsert({
          handle: synchronizedRecord.handle,
          title: synchronizedRecord.title,
          description_html: synchronizedRecord.description_html,
          product_type: synchronizedRecord.product_type,
          status: synchronizedRecord.status,
          updated_at: synchronizedRecord.updatedAt,
        }, { onConflict: "handle" });

        if (upsertErr) {
          console.warn("Supabase central sync upsert warning:", upsertErr.message);
        }
      } catch (dbErr) {
        console.error("Central Sync database write error:", dbErr);
      }
    }

    // Invalidate client-side and Edge cache
    clearPublicDataCache();

    return NextResponse.json({
      success: true,
      action: "upsert",
      handle: synchronizedRecord.handle,
      title: synchronizedRecord.title,
      timestamp: new Date().toISOString(),
      synchronizedTo: ["AffordableHomes.co"],
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Central Product Sync API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process central product sync." },
      { status: 500 }
    );
  }
}
