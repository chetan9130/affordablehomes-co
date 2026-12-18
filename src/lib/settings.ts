import { brandCopy } from "./brand";
import { supabaseAdmin, isSupabaseConfigured } from "./supabase";

export interface PublicGlobalSettings {
  companyName: string;
  logoUrl: string;
  logoSize?: number;
  faviconUrl: string;
  phone: string;
  email: string;
  address: string;
  businessHours?: string;
  socialLinks: Record<string, string>;
  announcementEnabled: boolean;
  announcementText: string;
  announcementLink: string;
  navLinks: Array<{ label: string; href: string }>;
  footerText: string;
  footerLinks: Array<{ label: string; href: string }>;
  defaultSeoTitle: string;
  defaultMetaDescription: string;
  ctaLabel: string;
  ctaLink: string;
}

export const DEFAULT_SETTINGS: PublicGlobalSettings = {
  companyName: "AffordableHomes.co",
  logoUrl: "/affordablehomes-logo.png",
  logoSize: 88,
  faviconUrl: "/favicon.png?v=15",
  phone: "+1 (812) 595-4033",
  email: "amishbuiltbuildings@gmail.com",
  address: "Factory Headquarters, IN & Nationwide Delivery",
  businessHours: "Mon – Fri: 8:00 AM – 6:00 PM EST",
  socialLinks: {
    facebook: "https://facebook.com/affordablehomes",
    instagram: "https://instagram.com/affordablehomes",
    youtube: "https://youtube.com/@affordablehomes",
    tiktok: "https://tiktok.com/@affordablehomes",
    twitter: "",
    linkedin: "",
  },
  announcementEnabled: true,
  announcementText: "Limited-Time Offer: Save up to $15,000 on Select Prefab & Modular Homes!",
  announcementLink: "/buildings",
  navLinks: [
    { label: "Modular Homes", href: "/modular-homes" },
    { label: "Prefab Homes", href: "/prefab-homes" },
    { label: "Barndominiums", href: "/barndominiums" },
    { label: "House Kits", href: "/house-kits" },
    { label: "Tiny Homes", href: "/tiny-homes" },
    { label: "Park Models", href: "/park-models" },
    { label: "Cabins", href: "/cabins" },
    { label: "ADUs & Granny Pods", href: "/adus" },
    { label: "A-Frames", href: "/a-frame-homes" },
    { label: "Commercial", href: "/commercial-modular-buildings" },
  ],
  footerText: "AffordableHomes.co leads the American prefabricated housing movement with precision-engineered modular residences, family homes, and rapid-deployment cabin kits.",
  footerLinks: [
    { label: "Modular Homes", href: "/modular-homes" },
    { label: "Cabins", href: "/cabins" },
    { label: "Barndominiums", href: "/barndominiums" },
    { label: "ADUs", href: "/adus" },
    { label: "Floor Plans", href: "/floor-plans" },
    { label: "Video Gallery", href: "/videos" },
    { label: "Quote Wizard", href: "/quote" },
  ],
  defaultSeoTitle: "AffordableHomes.co | Find Your Dream Home at a Price You Can Afford",
  defaultMetaDescription: "Affordable prefab, modular, and family homes across the country — quality, comfort, and value for every stage of life at AffordableHomes.co.",
  ctaLabel: "Request Consultation",
  ctaLink: "/quote",
};

let inMemorySettings: PublicGlobalSettings = { ...DEFAULT_SETTINGS };

export function readSettingsFromStore(): PublicGlobalSettings {
  try {
    if (typeof window === "undefined") {
      const fs = require("fs");
      const path = require("path");
      const dataDir = path.join(process.cwd(), "src", "data");
      const settingsFile = path.join(dataDir, "custom_settings.json");
      if (fs.existsSync(settingsFile)) {
        const data = fs.readFileSync(settingsFile, "utf-8");
        const parsed = JSON.parse(data);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          socialLinks: { ...DEFAULT_SETTINGS.socialLinks, ...(parsed?.socialLinks || {}) },
        };
      }
    }
  } catch {}
  return inMemorySettings;
}

export function writeSettingsToStore(settings: Partial<PublicGlobalSettings>): PublicGlobalSettings {
  try {
    const current = readSettingsFromStore();
    const updated: PublicGlobalSettings = {
      ...current,
      ...settings,
      socialLinks: {
        ...current.socialLinks,
        ...(settings.socialLinks || {}),
      },
    };
    inMemorySettings = updated;
    if (typeof window === "undefined") {
      const fs = require("fs");
      const path = require("path");
      const dataDir = path.join(process.cwd(), "src", "data");
      const settingsFile = path.join(dataDir, "custom_settings.json");
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      fs.writeFileSync(settingsFile, JSON.stringify(updated, null, 2), "utf-8");
    }
    return updated;
  } catch (error) {
    console.error("Error writing settings:", error);
    return inMemorySettings;
  }
}

export async function getPublicGlobalSettings(): Promise<PublicGlobalSettings> {
  const localSettings = readSettingsFromStore();

  try {
    if (!isSupabaseConfigured()) {
      return localSettings;
    }

    const { data: raw, error } = await supabaseAdmin
      .from("global_settings")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (error || !raw) return localSettings;

    let socialLinks = localSettings.socialLinks;
    try {
      const rawSocial = raw.social_links || raw.socialLinks;
      if (rawSocial) {
        const parsed = typeof rawSocial === "string" ? JSON.parse(rawSocial) : rawSocial;
        socialLinks = { ...localSettings.socialLinks, ...parsed };
      }
    } catch {}

    let navLinks = localSettings.navLinks;
    try {
      const rawNav = raw.header_navigation || raw.nav_links || raw.navLinks;
      if (rawNav) {
        navLinks = typeof rawNav === "string" ? JSON.parse(rawNav) : rawNav;
      }
    } catch {}

    let footerLinks = localSettings.footerLinks;
    try {
      const rawFoot = raw.footer_navigation || raw.footer_links || raw.footerLinks;
      if (rawFoot) {
        footerLinks = typeof rawFoot === "string" ? JSON.parse(rawFoot) : rawFoot;
      }
    } catch {}

    let parsedHeaderVisibility: Record<string, any> = {};
    try {
      const rawHv = raw.header_visibility || raw.headerVisibility;
      if (rawHv) {
        parsedHeaderVisibility = typeof rawHv === "string" ? JSON.parse(rawHv) : rawHv;
      }
    } catch {}

    const rawLogoSize = Number(
      raw.logo_size ?? raw.logoSize ?? parsedHeaderVisibility?.logoSize ?? localSettings.logoSize ?? 80
    );
    const logoSize = Number.isFinite(rawLogoSize) && rawLogoSize >= 28 && rawLogoSize <= 96 ? rawLogoSize : 80;

    const merged: PublicGlobalSettings = {
      companyName: raw.company_name || raw.companyName || localSettings.companyName,
      logoUrl: raw.logo_url || raw.logoUrl || localSettings.logoUrl,
      logoSize,
      faviconUrl: raw.favicon_url || raw.faviconUrl || localSettings.faviconUrl,
      phone: raw.phone || localSettings.phone,
      email: raw.email || localSettings.email || "amishbuiltbuildings@gmail.com",
      address: raw.address || localSettings.address,
      businessHours: raw.business_hours || raw.businessHours || localSettings.businessHours,
      socialLinks: socialLinks || localSettings.socialLinks,
      announcementEnabled: raw.announcement_enabled ?? raw.announcementEnabled ?? localSettings.announcementEnabled,
      announcementText: raw.announcement_text || raw.announcementText || localSettings.announcementText,
      announcementLink: raw.announcement_link || raw.announcementLink || localSettings.announcementLink,
      navLinks: navLinks || localSettings.navLinks,
      footerText: raw.footer_text || raw.footerText || localSettings.footerText,
      footerLinks: footerLinks || localSettings.footerLinks,
      defaultSeoTitle: raw.default_seo_title || raw.defaultSeoTitle || localSettings.defaultSeoTitle,
      defaultMetaDescription: raw.default_meta_description || raw.default_seo_desc || raw.defaultMetaDescription || localSettings.defaultMetaDescription,
      ctaLabel: raw.cta_label || raw.ctaLabel || localSettings.ctaLabel,
      ctaLink: raw.cta_link || raw.ctaLink || localSettings.ctaLink,
    };

    const companyName = brandCopy(merged.companyName);
    const legacyIdentity = companyName !== merged.companyName;
    const isLegacyLogo =
      legacyIdentity ||
      !merged.logoUrl ||
      /modularcabins-logo|tinyhomes-logo|newmodularlogo|affordable-houses-logo|^\/logo\.png$/i.test(merged.logoUrl);
    return {
      ...merged,
      companyName,
      logoSize: isLegacyLogo ? DEFAULT_SETTINGS.logoSize : merged.logoSize,
      logoUrl: isLegacyLogo ? "/affordablehomes-logo.png" : merged.logoUrl,
      faviconUrl: legacyIdentity ? "/favicon.png?v=11" : merged.faviconUrl,
      announcementText: brandCopy(merged.announcementText),
      defaultSeoTitle: legacyIdentity ? DEFAULT_SETTINGS.defaultSeoTitle : brandCopy(merged.defaultSeoTitle),
      defaultMetaDescription: legacyIdentity ? DEFAULT_SETTINGS.defaultMetaDescription : brandCopy(merged.defaultMetaDescription),
      footerText: brandCopy(merged.footerText),
      navLinks: merged.navLinks.map(link => ({ ...link, label: brandCopy(link.label || "") })),
      footerLinks: merged.footerLinks.map(link => ({ ...link, label: brandCopy(link.label || "") })),
    };
  } catch (error) {
    console.warn("Could not fetch global settings from Supabase, using local settings:", error);
    return localSettings;
  }
}
