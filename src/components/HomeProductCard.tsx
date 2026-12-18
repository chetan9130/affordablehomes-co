"use client";

import Link from "next/link";
import Image from "next/image";
import { Phone } from "lucide-react";
import ShareButton from "@/components/ShareButton";
import { getProductUrl } from "@/utils/productUrls";

export interface ProductItem {
  id: string;
  slug?: string;
  name: string;
  badge?: string;
  image: string;
  bedrooms: number;
  bathrooms: number;
  sqft?: number;
  meta?: string;
  price: string | number;
  category?: string;
}

interface HomeProductCardProps {
  product: ProductItem;
}

export default function HomeProductCard({ product }: HomeProductCardProps) {
  const formattedPrice = typeof product.price === "number"
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(product.price)
    : product.price;

  const metaString = product.meta || (
    product.sqft 
      ? `${product.bedrooms} Bed | ${product.bathrooms} Bath | ${new Intl.NumberFormat("en-US").format(product.sqft)} Sq Ft`
      : `${product.bedrooms} Bed | ${product.bathrooms} Bath`
  );

  const href = product.slug ? getProductUrl(product) : `/buildings`;
  const isShelter =
    product.category === "Bomb Shelters" ||
    Boolean(product.image && product.image.includes("/shelter-plans/")) ||
    product.name.toLowerCase().includes("bombshelter") ||
    product.name.toLowerCase().includes("bunker");

  const isBlueBadge = Boolean(
    product.badge && /quick|sip|energy|install included|trending/i.test(product.badge)
  );

  return (
    <div className="card overflow-hidden group hover:-translate-y-1 transition-all flex flex-col justify-between relative bg-white border border-[#e2e8f0]">
      {/* Optional Badge */}
      {product.badge && (
        <span
          className={`absolute top-3 left-3 z-10 px-2.5 py-1 rounded-md text-[10.5px] font-black uppercase shadow-sm tracking-wide ${
            isBlueBadge
              ? "bg-[#1d63c4] text-white"
              : "bg-[#f7c61f] text-[#0f172a]"
          }`}
        >
          {product.badge}
        </span>
      )}

      {/* Product Image (Clickable) */}
      <Link
        href={href}
        className={`relative h-[170px] sm:h-[185px] w-full overflow-hidden block ${
          isShelter ? "bg-[#f8f9fa] p-2" : "bg-gray-100"
        }`}
      >
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 33vw, 20vw"
          className={
            isShelter
              ? "object-contain p-1 transition-transform duration-500 ease-out group-hover:scale-105"
              : "object-cover transition-transform duration-500 ease-out group-hover:scale-108"
          }
        />

        {/* Share Button Overlay */}
        <div className="absolute top-2.5 right-2.5 z-10" onClick={(e) => e.stopPropagation()}>
          <ShareButton
            variant="icon"
            item={{
              title: product.name,
              url: href,
              description: `${product.name} - ${metaString}. Starting at ${formattedPrice}`,
              image: product.image,
              category: product.badge || "Modular Home",
              price: formattedPrice,
            }}
            buttonTitle={`Share ${product.name}`}
          />
        </div>
      </Link>

      {/* Card Body */}
      <div className="p-3.5 flex-1 flex flex-col justify-between font-sans">
        <div>
          <h3 className="font-sans text-base sm:text-[17px] font-black text-[#0f172a] mb-1 group-hover:text-[#1657b2] transition-colors line-clamp-2 min-h-[44px] sm:min-h-[50px] leading-snug">
            {product.name}
          </h3>
          <div className="font-sans text-[13px] text-[#475569] font-medium">
            {metaString}
          </div>
          <div className="font-sans text-[20px] sm:text-[22px] text-[#e5a400] font-black my-2.5 flex items-baseline gap-1">
            <span className="text-[#e5a400]">{formattedPrice}</span>
          </div>
        </div>

        {/* Action Buttons: View Details, Get Quote & Call Icon in AffordableHomes.co Theme */}
        <div className="pt-2 flex items-center gap-1.5 min-w-0 font-sans">
          <Link
            href={href}
            className="flex-1 min-w-0 h-8.5 px-2 text-[11px] font-extrabold rounded-md text-center justify-center bg-white hover:bg-[#eff6ff] text-[#0f172a] hover:text-[#1657b2] border border-[#cbd5e1] hover:border-[#1657b2] transition-all duration-200 shadow-2xs flex items-center whitespace-nowrap font-sans"
          >
            <span>View Details</span>
          </Link>
          <Link
            href={`/quote?model=${encodeURIComponent(product.slug || product.id)}`}
            className="shrink-0 h-8.5 px-2.5 text-[11px] font-black rounded-md text-center justify-center bg-[#f7c61f] hover:bg-[#e5b308] text-[#0f172a] transition-all duration-200 shadow-xs flex items-center whitespace-nowrap font-sans"
          >
            <span>Get Quote</span>
          </Link>
          <a
            href="tel:8125954033"
            title="Call 812-595-4033"
            aria-label="Call 812-595-4033"
            className="w-8.5 h-8.5 shrink-0 rounded-md bg-[#1657b2] hover:bg-[#11448f] text-white transition-all duration-200 shadow-xs flex items-center justify-center"
          >
            <Phone className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

