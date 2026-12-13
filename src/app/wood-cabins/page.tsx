import { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { Phone, ArrowRight, Trees } from "lucide-react";
import { getCanonicalUrl, getRobotsMetadata } from "@/lib/seo";

const TITLE = "Wood Cabins | Rustic Series Amish-Built Cabins | AffordableHomes.co";
const DESCRIPTION =
  "Rustic Series wood cabins handcrafted by Old Order Amish builders from solid Southern Yellow Pine timber. Tiny Tim, Carrot Top, El Chapo Muchacho and Big Bertha models.";
const CANONICAL = getCanonicalUrl("/wood-cabins");
const IMG = "https://cdn.shopify.com/s/files/1/0897/2959/7756/files";

interface WoodCabin {
  name: string;
  image: string;
  priceFrom: number;
  priceNote: string;
  details: string[];
}

const CABINS: WoodCabin[] = [
  {
    name: "Tiny Tim Cabin",
    image: `${IMG}/tiny1.webp?v=1738039813`,
    priceFrom: 29900,
    priceNote: "14x20 shell · up to 14x48",
    details: [
      "Ranch-style, one-story layout",
      "6' x 14' covered front porch",
      "Enclosed bathroom with rustic sliding barn door",
    ],
  },
  {
    name: "Carrot Top Cabin",
    image: `${IMG}/carrottop1.jpg?v=1769832743`,
    priceFrom: 30900,
    priceNote: "14x20 shell · up to 14x48",
    details: [
      "Ranch-style, one-story layout",
      "6' deep covered porch along the long side",
      "Enclosed bathroom with rustic sliding barn door",
    ],
  },
  {
    name: "Rustic El Chapo Muchacho Series",
    image: `${IMG}/elchapo.webp?v=1738038151`,
    priceFrom: 29900,
    priceNote: "14x20 shell · up to 14x48",
    details: [
      "Ranch-style, one-story layout",
      "4x6 solid Southern Yellow Pine walls",
      "26-gauge metal roof",
    ],
  },
  {
    name: "Rustic Big Bertha 1.0 Series",
    image: `${IMG}/unnamed_12.jpg?v=1773806869`,
    priceFrom: 64900,
    priceNote: "14x24 shell · up to 14x42",
    details: [
      "1.5-story with lofted sleeping space",
      "Covered porch",
      "4x6 Southern Yellow Pine, R19 ceiling insulation",
    ],
  },
  {
    name: "Rustic Big Bertha 2.0 Series",
    image: `${IMG}/20240606_175901_af5056b0-848a-4561-97dc-5bc4d3bd10df.jpg?v=1738036897`,
    priceFrom: 104900,
    priceNote: "Shell · turnkey option available",
    details: [
      "About 945 sq ft, 3 bedrooms (2 lofted)",
      "14x42 covered porch with porch swing",
      "4x6 treated Southern Yellow Pine, R19 insulation, 26-gauge metal roof",
    ],
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host") || "";
  return {
    title: TITLE,
    description: DESCRIPTION,
    robots: getRobotsMetadata(host),
    alternates: { canonical: CANONICAL },
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: CANONICAL,
      siteName: "AffordableHomes.co",
      images: [{ url: CABINS[0].image, alt: "Rustic Series Wood Cabins" }],
      type: "website",
    },
  };
}

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

export default function WoodCabinsPage() {
  return (
    <main className="bg-[#f7f5ef] min-h-screen">
      <section className="bg-[#242520] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="flex items-center gap-2 text-[#ffab46] text-xs font-bold uppercase tracking-wider mb-3">
            <Trees className="w-4 h-4" />
            Rustic Series
          </div>
          <h1 className="text-3xl sm:text-5xl font-black max-w-3xl">Wood Cabins</h1>
          <p className="mt-4 text-gray-300 max-w-2xl text-sm sm:text-base">
            Handcrafted by Old Order Amish builders using time-honored methods and solid timber
            construction. Practical layouts and covered porches for weekend retreats, full-time
            living, guest houses, or rentals.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {CABINS.map((c) => (
            <article
              key={c.name}
              className="bg-white rounded-2xl border border-[#e3dfd5] overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-gray-100">
                <Image
                  src={c.image}
                  alt={c.name}
                  fill
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="p-5 flex flex-col flex-1">
                <h2 className="text-lg font-black text-[#242520]">{c.name}</h2>
                <p className="mt-1 text-[#ba470c] font-black text-xl">
                  From {usd(c.priceFrom)}
                </p>
                <p className="text-xs text-gray-500">{c.priceNote}</p>
                <ul className="mt-3 space-y-1 text-sm text-gray-700 list-disc pl-5 flex-1">
                  {c.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                <div className="mt-5 flex gap-2">
                  <Link
                    href="/quote"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#ffab46] text-[#242520] font-bold text-sm rounded-xl py-2.5 hover:bg-[#e5a806]"
                  >
                    Get a Quote <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href="tel:+18125954033"
                    aria-label="Call 812-595-4033"
                    className="inline-flex items-center justify-center px-3 rounded-xl border border-[#dfe2e7] text-[#242520] hover:bg-[#f7f5ef]"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-8 text-xs text-gray-500">
          Prices are starting prices for the base size and typically cover a dried-in shell unless
          a turnkey option is noted. Contact us for final pricing, options and delivery.
        </p>
      </section>
    </main>
  );
}
