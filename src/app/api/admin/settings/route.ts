
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminAuth, requireAdminRole } from "@/lib/auth";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { query } from "@/lib/db";
import { logActivity } from "@/lib/activityLog";
import { getPublicGlobalSettings, writeSettingsToStore } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const authResult = await requireAdminAuth();
  if (authResult instanceof NextResponse) return authResult;

  try {
    let dbSettings: any = null;

    // 1. Direct PostgreSQL query
    try {
      const pgRes = await query(`SELECT * FROM global_settings WHERE id = 'primary' LIMIT 1;`);
      if (pgRes && pgRes.rows && pgRes.rows.length > 0) {
        dbSettings = pgRes.rows[0];
      }
    } catch (pgErr) {
      console.warn("Postgres fetch global_settings warning:", pgErr);
    }

    // 2. Fallback to Supabase
    if (!dbSettings && isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from("global_settings")
          .select("*")
          .limit(1)
          .maybeSingle();

        if (!error && data) {
          dbSettings = data;
        }
      } catch (dbErr) {
        console.warn("Supabase fetch global_settings warning:", dbErr);
      }
    }

    const currentSettings = await getPublicGlobalSettings();

    const fullResponse = {
      ...currentSettings,
      id: dbSettings?.id || "primary",
      logoAlt: dbSettings?.logo_alt || "AffordableHomes.co Logo",
      headerNavigation: dbSettings?.header_navigation || currentSettings.navLinks,
      footerNavigation: dbSettings?.footer_navigation || currentSettings.footerLinks,
      footerColumns: dbSettings?.footer_columns || [],
      headerVisibility: dbSettings?.header_visibility || {
        showAnnouncement: currentSettings.announcementEnabled,
        showCta: true,
        showPhone: true,
        showSearch: true,
      },
      copyrightText: dbSettings?.copyright_text || "© 2026 AffordableHomes.co. All rights reserved.",
    };

    return NextResponse.json({
      success: true,
      data: fullResponse,
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Error fetching global settings:", error);
    return NextResponse.json(
      { success: false, error: { message: "Failed to retrieve settings.", code: "DB_ERROR" } },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const authResult = await requireAdminRole(["SUPER_ADMIN", "CONTENT_ADMIN"]);
  if (authResult instanceof NextResponse) return authResult;

  try {
    const body = await request.json();

    const parseJson = (val: any) => {
      if (typeof val === "string") {
        try {
          return JSON.parse(val);
        } catch {
          return val;
        }
      }
      return val;
    };

    // Helper: distinguish omitted keys (undefined -> preserve existing) from intentional clears ("" or null)
    const hasKey = (keys: string[]) => keys.some((k) => Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined);
    const pickVal = (keys: string[]) => {
      for (const k of keys) {
        if (Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined) {
          return body[k];
        }
      }
      return undefined;
    };

    // Load current persisted settings so omitted fields are always preserved
    const existing = await getPublicGlobalSettings();

    const updatePayload: Record<string, any> = {
      id: "primary",
      updated_at: new Date().toISOString(),
    };

    if (hasKey(["companyName", "company_name"])) {
      updatePayload.company_name = pickVal(["companyName", "company_name"]);
    }
    if (hasKey(["logoUrl", "logo_url"])) {
      updatePayload.logo_url = pickVal(["logoUrl", "logo_url"]);
    }
    let requestedLogoSize: number | undefined;
    if (hasKey(["logoSize", "logo_size"])) {
      const parsedSize = Number(pickVal(["logoSize", "logo_size"]));
      if (Number.isFinite(parsedSize)) {
        requestedLogoSize = Math.min(96, Math.max(28, Math.round(parsedSize)));
      }
    }
    if (hasKey(["logoAlt", "logo_alt"])) {
      updatePayload.logo_alt = pickVal(["logoAlt", "logo_alt"]);
    }
    if (hasKey(["faviconUrl", "favicon_url"])) {
      updatePayload.favicon_url = pickVal(["faviconUrl", "favicon_url"]);
    }
    if (hasKey(["phone"])) updatePayload.phone = body.phone;
    if (hasKey(["email"])) updatePayload.email = body.email;
    if (hasKey(["address"])) updatePayload.address = body.address;
    if (hasKey(["socialLinks", "social_links"])) {
      updatePayload.social_links = parseJson(pickVal(["socialLinks", "social_links"]));
    }
    if (hasKey(["announcementEnabled", "announcement_enabled"])) {
      updatePayload.announcement_enabled = Boolean(pickVal(["announcementEnabled", "announcement_enabled"]));
    }
    if (hasKey(["announcementText", "announcement_text"])) {
      updatePayload.announcement_text = pickVal(["announcementText", "announcement_text"]);
    }
    if (hasKey(["announcementLink", "announcement_link"])) {
      updatePayload.announcement_link = pickVal(["announcementLink", "announcement_link"]);
    }
    if (hasKey(["headerNavigation", "header_navigation", "navLinks", "nav_links"])) {
      updatePayload.header_navigation = parseJson(pickVal(["headerNavigation", "header_navigation", "navLinks", "nav_links"]));
    }
    if (hasKey(["footerNavigation", "footer_navigation", "footerLinks", "footer_links"])) {
      updatePayload.footer_navigation = parseJson(pickVal(["footerNavigation", "footer_navigation", "footerLinks", "footer_links"]));
    }
    if (hasKey(["footerColumns", "footer_columns"])) {
      updatePayload.footer_columns = parseJson(pickVal(["footerColumns", "footer_columns"]));
    }
    if (hasKey(["headerVisibility", "header_visibility"])) {
      updatePayload.header_visibility = parseJson(pickVal(["headerVisibility", "header_visibility"]));
    }
    if (hasKey(["copyrightText", "copyright_text"])) {
      updatePayload.copyright_text = pickVal(["copyrightText", "copyright_text"]);
    }
    if (hasKey(["defaultSeoTitle", "default_seo_title"])) {
      updatePayload.default_seo_title = pickVal(["defaultSeoTitle", "default_seo_title"]);
    }
    if (hasKey(["defaultMetaDescription", "default_meta_description", "default_seo_desc"])) {
      updatePayload.default_seo_desc = pickVal(["defaultMetaDescription", "default_meta_description", "default_seo_desc"]);
    }
    if (hasKey(["ctaLabel", "cta_label"])) {
      updatePayload.cta_label = pickVal(["ctaLabel", "cta_label"]);
    }
    if (hasKey(["ctaLink", "cta_link"])) {
      updatePayload.cta_link = pickVal(["ctaLink", "cta_link"]);
    }

    // 1. Primary persistence: Supabase global_settings table (preserves omitted fields, applies intentional clears)
    if (isSupabaseConfigured()) {
      const { data: currentRow } = await supabaseAdmin
        .from("global_settings")
        .select("*")
        .eq("id", "primary")
        .maybeSingle();

      const existingHv =
        currentRow?.header_visibility && typeof currentRow.header_visibility === "object"
          ? currentRow.header_visibility
          : {};
      const nextHv = {
        ...existingHv,
        ...(updatePayload.header_visibility && typeof updatePayload.header_visibility === "object"
          ? updatePayload.header_visibility
          : {}),
        ...(requestedLogoSize !== undefined ? { logoSize: requestedLogoSize } : {}),
      };

      const mergedRecord = {
        ...(currentRow || {}),
        ...updatePayload,
        ...(Object.keys(nextHv).length > 0 ? { header_visibility: nextHv } : {}),
        id: "primary",
      };

      const { error: sbErr } = await supabaseAdmin
        .from("global_settings")
        .upsert(mergedRecord, { onConflict: "id" });

      if (sbErr) {
        console.error("Supabase settings upsert failed:", sbErr);
        return NextResponse.json(
          {
            success: false,
            error: { message: `Failed to persist settings to database: ${sbErr.message}`, code: "DB_WRITE_FAILED" },
          },
          { status: 500 }
        );
      }
    } else {
      // Dev-only local store merge preserving omitted fields
      const mergedLocal = {
        ...existing,
        ...(hasKey(["companyName", "company_name"]) ? { companyName: updatePayload.company_name } : {}),
        ...(hasKey(["logoUrl", "logo_url"]) ? { logoUrl: updatePayload.logo_url } : {}),
        ...(requestedLogoSize !== undefined ? { logoSize: requestedLogoSize } : {}),
        ...(hasKey(["faviconUrl", "favicon_url"]) ? { faviconUrl: updatePayload.favicon_url } : {}),
        ...(hasKey(["phone"]) ? { phone: updatePayload.phone } : {}),
        ...(hasKey(["email"]) ? { email: updatePayload.email } : {}),
        ...(hasKey(["address"]) ? { address: updatePayload.address } : {}),
        ...(hasKey(["announcementEnabled", "announcement_enabled"]) ? { announcementEnabled: updatePayload.announcement_enabled } : {}),
        ...(hasKey(["announcementText", "announcement_text"]) ? { announcementText: updatePayload.announcement_text } : {}),
        ...(hasKey(["announcementLink", "announcement_link"]) ? { announcementLink: updatePayload.announcement_link } : {}),
        ...(hasKey(["ctaLabel", "cta_label"]) ? { ctaLabel: updatePayload.cta_label } : {}),
        ...(hasKey(["ctaLink", "cta_link"]) ? { ctaLink: updatePayload.cta_link } : {}),
        ...(hasKey(["socialLinks", "social_links"]) ? { socialLinks: updatePayload.social_links } : {}),
        ...(hasKey(["headerNavigation", "header_navigation", "navLinks", "nav_links"]) ? { navLinks: updatePayload.header_navigation } : {}),
        ...(hasKey(["footerNavigation", "footer_navigation", "footerLinks", "footer_links"]) ? { footerLinks: updatePayload.footer_navigation } : {}),
      };
      writeSettingsToStore(mergedLocal);
    }

    // 4. Revalidate all public pages and admin layout
    try {
      revalidatePath("/");
      revalidatePath("/admin/settings");
      revalidatePath("/admin/settings/header");
      revalidatePath("/admin/settings/navigation");
      revalidatePath("/admin/settings/footer");
    } catch {}

    const actionName = body.headerNavigation ? "NAVIGATION_UPDATE" : (body.footerColumns || body.footerNavigation ? "FOOTER_UPDATE" : (body.logoUrl || body.phone ? "HEADER_UPDATE" : "SETTINGS_UPDATE"));

    await logActivity(
      authResult,
      actionName,
      "SETTINGS",
      "primary",
      "Updated global website branding, navigation, header, or footer configuration in database",
      { fields: Object.keys(updatePayload) }
    );

    return NextResponse.json({
      success: true,
      data: {
        ...existing,
        ...updatePayload,
      },
      message: "Global settings saved successfully to database.",
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Error updating global settings:", error);
    return NextResponse.json(
      { success: false, error: { message: error?.message || "Failed to update global settings.", code: "UPDATE_ERROR" } },
      { status: 500 }
    );
  }
}
