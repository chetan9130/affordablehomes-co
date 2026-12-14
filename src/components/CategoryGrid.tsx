import Link from "next/link";
import Image from "next/image";
import { PublicCollection, HomeTypeCategoryItem, getCategoryFallbackImage } from "@/lib/publicData";

export interface CategoryItem {
  id: string;
  name: string;
  image: string;
  href: string;
  productCount?: number;
  tagline?: string;
}

interface CategoryGridProps {
  categories?: (HomeTypeCategoryItem | CategoryItem)[];
  collections?: PublicCollection[];
}

export default function CategoryGrid({ categories, collections }: CategoryGridProps) {
  let displayItems: CategoryItem[] = [];

  if (categories && categories.length > 0) {
    displayItems = categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      image: cat.image,
      href: cat.href,
      productCount: cat.productCount,
      tagline: cat.tagline,
    }));
  } else if (collections && collections.length > 0) {
    // Sort collections by relevance: prioritize primary home categories, then by product count
    const sortedCollections = collections.slice().sort((a, b) => {
      const aIsPrimary = /modular|prefab|cabin|barndo|kit|turnkey|affordable|log home|adu|tiny|house plans/i.test(a.name);
      const bIsPrimary = /modular|prefab|cabin|barndo|kit|turnkey|affordable|log home|adu|tiny|house plans/i.test(b.name);
      if (aIsPrimary && !bIsPrimary) return -1;
      if (!aIsPrimary && bIsPrimary) return 1;
      return (b.productCount || 0) - (a.productCount || 0);
    });

    displayItems = sortedCollections.slice(0, 10).map((col) => {
      let img = col.image || col.bannerImage;
      if (!img || img.includes("placeholder") || /modularcabins-logo|affordablehomes-logo|tinyhomes-logo|newmodularlogo/.test(img) || img.includes("finallogo") || img.includes("unsplash.com")) {
        img = getCategoryFallbackImage(col.name, col.name, col.slug);
      }

      return {
        id: col.id,
        name: col.name,
        image: img,
        href: `/${(col.slug || col.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`,
        productCount: col.productCount,
      };
    });
  }

  const styles = [
    { name: "Tiny Homes", image: "tiny", href: "/tiny-homes", desc: "Space-smart, stylish, and affordable homes designed for simple living.", action: "Explore Tiny Homes" },
    { name: "Park Models", image: "park", href: "/park-models", desc: "Larger, luxury-ready models perfect for full-time or vacation living.", action: "Explore Park Models" },
    { name: "ADUs", image: "adu", href: "/adus", desc: "Add flexible, functional living space to your property with a stylish ADU.", action: "Explore ADUs" },
    { name: "Tiny Cabins", image: "cabin", href: "/cabins", desc: "Cozy, durable cabins built for getaways, rentals, or year-round living.", action: "Explore Cabins" },
    { name: "House Kits", image: "kit", href: "/budget-house-kits", desc: "Build your own tiny home with high-quality, easy-to-assemble house kits.", action: "Explore House Kits" },
    { name: "Container Homes", image: "container", href: "/buildings?search=container", desc: "Modern, rugged, and affordable homes built from shipping containers.", action: "Explore Containers" },
  ];

  return (
    <section className="store-styles wrap">
      <h2 className="store-heading">Explore <em>Tiny Home Styles</em></h2>
      <div className="style-grid">
        {styles.map(style => (
          <Link key={style.image} href={style.href} className="style-card">
            <Image src={`/images/style-${style.image}.webp`} width={626} height={418} alt={style.name} />
            <div><h3>{style.name}</h3><p>{style.desc}</p><strong>{style.action} &rsaquo;</strong></div>
          </Link>
        ))}
      </div>
      {displayItems.length > 0 && <details className="store-more"><summary>All home categories</summary>
        <div>{displayItems.map(cat => <Link href={cat.href} key={cat.id}>{cat.name}</Link>)}</div>
      </details>}
    </section>
  );
}
