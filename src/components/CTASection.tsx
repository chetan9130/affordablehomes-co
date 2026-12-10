import Link from "next/link";

export default function CTASection() {
  return (
    <section className="store-closing">
      <div className="wrap">
        <h2>Ready to Go Tiny?</h2>
        <p>Browse affordable tiny homes, park models, ADUs, cabins, and house kits nationwide.</p>
        <Link className="store-button" href="/tiny-homes">Shop Tiny Homes Now &rsaquo;</Link>
      </div>
    </section>
  );
}
