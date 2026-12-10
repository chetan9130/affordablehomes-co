import { Coins, Star, Truck, Wrench } from "lucide-react";

export default function TrustBar() {
  return (
    <ul className="store-benefits">
      {[
        { icon: Truck, label: "Nationwide Delivery" },
        { icon: Coins, label: "Budget-Friendly Options" },
        { icon: Wrench, label: "Turnkey + DIY Choices" },
        { icon: Star, label: "Hundreds of Models" },
      ].map(({ icon: Icon, label }) => (
        <li key={label}><Icon aria-hidden="true" /><span>{label}</span></li>
      ))}
    </ul>
  );
}
