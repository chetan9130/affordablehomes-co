import type { Metadata } from "next";
import localFont from "next/font/local";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Script from "next/script";
import CartDrawer from "@/components/CartDrawer";
import { CartProvider } from "@/context/CartContext";
import { CustomerAuthProvider } from "@/context/CustomerAuthContext";
import { ConfirmDialogProvider } from "@/context/ConfirmDialogContext";
import { getPublicGlobalSettings } from "@/lib/settings";
import { getPublicPages, getMegaMenuCatalog } from "@/lib/publicData";
import { getRobotsMetadata, PRODUCTION_CANONICAL_HOST } from "@/lib/seo";
import LocomotiveScrollProvider from "@/components/LocomotiveScrollProvider";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import "./globals.css";

export const revalidate = 300;

const archivo = localFont({
  src: "./fonts/archivo.woff2",
  weight: "100 900",
  variable: "--font-archivo-next",
  display: "swap",
});

const manrope = localFont({
  src: "./fonts/manrope.woff2",
  weight: "200 800",
  variable: "--font-manrope-next",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicGlobalSettings();
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.NEXT_PUBLIC_SITE_URL || "modularcabins.com";
  const robots = getRobotsMetadata(host);

  const companyName = settings.companyName || "ModularCabins.com";
  const title = settings.defaultSeoTitle || `${companyName} | Turnkey Modular Cabins, Timber Cabins, A-Frames & Cabin Kits`;
  const description = settings.defaultMetaDescription || "Browse turnkey modular cabins, timber cabins, A-frames, ADUs, and custom cabin kits delivered nationwide from ModularCabins.com.";
  const siteUrl = PRODUCTION_CANONICAL_HOST;
  const logoUrl = settings.logoUrl || "/modularcabins-logo.png";
  const faviconUrl = settings.faviconUrl || "/favicon.png?v=7";

  return {
    metadataBase: new URL(siteUrl),
    robots,
    title: {
      default: title,
      template: "%s",
    },
    description,
    applicationName: companyName,
    keywords: [
      companyName,
      "Tiny Homes",
      "Park Models",
      "ADUs",
      "Compact Cabins",
      "DIY House Kits",
      "Modular Homes",
      "Prefab Homes",
      "Barndominiums",
      "Floor Plans",
    ],
    icons: {
      icon: [
        { url: faviconUrl, type: "image/png" },
        { url: "/favicon-32x32.png?v=7", sizes: "32x32", type: "image/png" },
        { url: "/favicon-16x16.png?v=7", sizes: "16x16", type: "image/png" },
        { url: "/favicon.ico?v=7" },
      ],
      shortcut: faviconUrl,
      apple: [
        { url: "/apple-touch-icon.png?v=7", sizes: "180x180", type: "image/png" },
      ],
    },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: companyName,
      images: [
        {
          url: logoUrl,
          width: 1200,
          height: 630,
          alt: `${companyName} Logo`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [logoUrl],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, pages, megaMenuCatalog] = await Promise.all([
    getPublicGlobalSettings(),
    getPublicPages(),
    getMegaMenuCatalog(),
  ]);

  return (
    <html lang="en" className={`${archivo.variable} ${manrope.variable}`}>
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://code.tidio.co" />
        <link rel="dns-prefetch" href="https://code.tidio.co" />
      </head>
      <body className={`min-h-screen flex flex-col bg-white text-[#0f172a] antialiased selection:bg-[#38bdf8] selection:text-[#0f172a] ${manrope.className}`}>
        <CustomerAuthProvider>
          <CartProvider>
            <ConfirmDialogProvider>
              <LocomotiveScrollProvider>
                <Navbar initialSettings={settings} customPages={pages} megaMenuCatalog={megaMenuCatalog} />
                <main className="flex-1">
                  {children}
                </main>
                <Footer initialSettings={settings} customPages={pages} />
                <CartDrawer />
                <Script
                  src="//code.tidio.co/hnehqsvmi7ef3rcnmbydqpmvafzzhydf.js"
                  strategy="lazyOnload"
                />
                {/* Enable mouse-wheel scrolling inside the Tidio chat iframe */}
                <Script id="tidio-wheel-scroll" strategy="lazyOnload">{`
                  (function() {
                    function enableTidioWheelScroll() {
                      var iframe = document.querySelector('#tidio-chat-iframe');
                      if (!iframe) return;
                      iframe.addEventListener('mouseenter', function() {
                        iframe.style.pointerEvents = 'auto';
                      });
                      // Forward host wheel events into the iframe's scrollable content
                      var container = iframe.parentElement;
                      if (container) {
                        container.style.overflowY = 'auto';
                        container.style.overscrollBehavior = 'contain';
                      }
                    }
                    // Poll until Tidio injects its iframe (usually within 2-3s)
                    var attempts = 0;
                    var poll = setInterval(function() {
                      attempts++;
                      var iframe = document.querySelector('#tidio-chat-iframe');
                      if (iframe) {
                        enableTidioWheelScroll();
                        clearInterval(poll);
                      } else if (attempts > 60) {
                        clearInterval(poll);
                      }
                    }, 500);
                  })();
                `}</Script>
              </LocomotiveScrollProvider>
            </ConfirmDialogProvider>
          </CartProvider>
        </CustomerAuthProvider>
        {/* GA4 — activates when NEXT_PUBLIC_GA_MEASUREMENT_ID env var is set */}
        <GoogleAnalytics />
      </body>
    </html>
  );
}

