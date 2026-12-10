import Link from "next/link";
import { Wallet, Coins, ChartNoAxesColumnIncreasing, House, ChevronRight } from "lucide-react";
import { BuildingModel } from "@/data/models";
import { BudgetTierItem, computeBudgetTiers } from "@/lib/publicData";

interface BudgetSectionProps {
  products?: BuildingModel[];
  tiers?: BudgetTierItem[];
}

export default function BudgetSection({ products, tiers }: BudgetSectionProps) {
  const budgetTiers: BudgetTierItem[] = tiers && tiers.length > 0 ? tiers : computeBudgetTiers(products);

  return (
    <section className="store-budget wrap">
      <h2>Shop by <em>Budget</em></h2>
      {budgetTiers.map((tier, i) => {
        const Icon = [Wallet, Coins, ChartNoAxesColumnIncreasing, House][i % 4];
        return <Link key={tier.id} href={tier.href}><Icon aria-hidden="true" /><strong>{tier.range}</strong><ChevronRight size={14} /></Link>;
      })}
    </section>
  );
}
