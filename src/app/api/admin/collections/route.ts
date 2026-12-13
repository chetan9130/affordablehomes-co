
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/auth";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { clearPublicDataCache, getCategoryFallbackImage, normalizeImageUrl, getPublicCollections } from "@/lib/publicData";

export async function GET(request: NextRequest) {
  const authResult = await requireAdminAuth();
  if (authResult instanceof NextResponse) return authResult;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const search = searchParams.get("search");

    let collections: any[] = [];
    if (isSupabaseConfigured()) {
      try {
        const query = supabaseAdmin
          .from("collections")
          .select(`
            *,
            product_collections (
              product_id
            )
          `)
          .order("title", { ascending: true });

        const { data, error } = await query;
        if (!error && data) {
          collections = data;
        }
      } catch (err) {
        console.warn("Supabase collections query warning:", err);
      }
    }

    const seenHandles = new Set<string>();
    const formatted: any[] = [];

    // 1. Process Database Collections
    for (const col of collections) {
      const pIds = col.product_collections ? col.product_collections.map((pc: any) => pc.product_id) : [];
      const title = col.title || col.name || "";
      const handle = (col.handle || col.slug || "").toLowerCase().trim();
      if (!handle || seenHandles.has(handle)) continue;
      seenHandles.add(handle);

      const fallbackImg = getCategoryFallbackImage(title, title, handle);
      const isGeneric = (u?: string | null) =>
        !u ||
        u.includes("unsplash.com") ||
        u.includes("placeholder") ||
        u.includes("affordablehomes-logo") || u.includes("tinyhomes-logo") ||
        u.includes("finallogo") ||
        u === "undefined" ||
        u === "null";

      const img = isGeneric(col.image || col.banner_image || col.featured_image)
        ? fallbackImg
        : normalizeImageUrl(col.image || col.banner_image || col.featured_image, fallbackImg);
      const bannerImg = isGeneric(col.banner_image || col.image)
        ? fallbackImg
        : normalizeImageUrl(col.banner_image || col.image, fallbackImg);

      formatted.push({
        id: col.id,
        name: title,
        title: title,
        slug: handle,
        handle: handle,
        description: col.description_html || col.description || "",
        description_html: col.description_html || col.description || "",
        seo_title: col.seo_title,
        seo_description: col.seo_description,
        source_id: col.source_id,
        published: col.published !== false,
        status: col.published !== false ? "PUBLISHED" : "DRAFT",
        is_featured: Boolean(col.is_featured),
        image: img,
        bannerImage: bannerImg,
        productIds: pIds,
        productCount: pIds.length,
        created_at: col.created_at || new Date().toISOString(),
        updated_at: col.updated_at || new Date().toISOString(),
      });
    }

    // 2. Guaranteed sync: merge any public storefront collections not yet seen
    try {
      const publicCols = await getPublicCollections();
      for (const col of publicCols) {
        const handle = (col.slug || (col as any).handle || "").toLowerCase().trim();
        if (handle && !seenHandles.has(handle)) {
          seenHandles.add(handle);
          const fallbackImg = getCategoryFallbackImage(col.name, col.name, handle);
          formatted.push({
            id: col.id || handle,
            name: col.name,
            title: col.name,
            slug: handle,
            handle: handle,
            description: col.description || "",
            description_html: col.description || "",
            seo_title: `${col.name} | AffordableHomes.co`,
            seo_description: col.description || "",
            published: true,
            status: "PUBLISHED",
            is_featured: false,
            image: col.image || fallbackImg,
            bannerImage: col.bannerImage || fallbackImg,
            productIds: col.productIds || [],
            productCount: (col.productIds || []).length || (col as any).count || 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
      }
    } catch (pubColErr) {
      console.warn("Public collections merge warning:", pubColErr);
    }

    // Apply filters
    let filtered = formatted;
    if (status && status !== "ALL") {
      if (status === "PUBLISHED") {
        filtered = filtered.filter((c) => c.published);
      } else if (status === "DRAFT") {
        filtered = filtered.filter((c) => !c.published);
      }
    }

    if (search && search.trim()) {
      const s = search.toLowerCase().trim();
      filtered = filtered.filter(
        (c) => c.title.toLowerCase().includes(s) || c.slug.toLowerCase().includes(s)
      );
    }

    return NextResponse.json({
      success: true,
      data: filtered,
      totalCount: filtered.length,
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Error fetching admin collections:", error);
    return NextResponse.json(
      { success: false, error: { message: "Failed to fetch collections.", code: "DB_ERROR" } },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authResult = await requireAdminAuth();
  if (authResult instanceof NextResponse) return authResult;

  try {
    const body = await request.json();
    const name = body.name || body.title;
    const slug = body.slug || body.handle;
    const description = body.description || body.description_html;
    const seoTitle = body.seoTitle || body.seo_title;
    const seoDescription = body.metaDescription || body.seo_description || body.seoDescription;
    const published = body.published !== undefined ? Boolean(body.published) : body.status !== "DRAFT";
    const sourceId = body.source_id || body.sourceId || null;
    const productIds = body.productIds;
    const image = body.image || null;
    const bannerImage = body.bannerImage || body.banner_image || null;

    if (!name || !slug) {
      return NextResponse.json(
        { success: false, error: { message: "Collection name/title and slug/handle are required.", code: "VALIDATION_ERROR" } },
        { status: 400 }
      );
    }

    const cleanSlug = slug.toLowerCase().trim().replace(/[^a-z0-9_-]+/g, "-");

    const newCollection: Record<string, any> = {
      handle: cleanSlug,
      title: name,
      description_html: description || null,
      seo_title: seoTitle || `${name} | AffordableHomes.co`,
      seo_description: seoDescription || (description ? description.replace(/<[^>]*>?/gm, "").slice(0, 160) : null),
      image,
      banner_image: bannerImage,
      source_id: sourceId,
      published,
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured()) {
      const { data: col, error } = await supabaseAdmin
        .from("collections")
        .insert(newCollection)
        .select()
        .single();

      if (error) throw error;

      if (Array.isArray(productIds) && productIds.length > 0) {
        const mappings = productIds.map((pId) => ({
          collection_id: col.id,
          product_id: pId,
        }));
        await supabaseAdmin.from("product_collections").insert(mappings);
      }

      clearPublicDataCache();

      return NextResponse.json({
        success: true,
        data: {
          ...col,
          name: col.title,
          slug: col.handle,
          status: col.published ? "PUBLISHED" : "DRAFT",
          productIds: productIds || [],
          productCount: (productIds || []).length,
        },
        message: "Collection created successfully.",
      });
    }

    clearPublicDataCache();

    return NextResponse.json({
      success: true,
      data: { id: "mock-id", ...newCollection },
      message: "Collection created successfully (offline fallback).",
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Error creating collection:", error);
    return NextResponse.json(
      { success: false, error: { message: error?.message || "Failed to create collection.", code: "CREATE_ERROR" } },
      { status: 500 }
    );
  }
}
