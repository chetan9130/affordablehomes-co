import Link from "next/link";

export default function CTASection() {
  return (
    <section className="store-closing">
      <div className="wrap">
        <h2>Ready to Build Your Dream Home?</h2>
        <p>Browse affordable prefab, modular, and family homes delivered nationwide from AffordableHomes.co.</p>
        <Link className="store-button" href="/buildings">Explore Homes Now &rsaquo;</Link>
      </div>
    </section>
  );
}
