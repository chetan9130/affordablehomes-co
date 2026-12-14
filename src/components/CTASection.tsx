import Link from "next/link";

export default function CTASection() {
  return (
    <section className="store-closing">
      <div className="wrap">
        <h2>Ready to Go Tiny?</h2>
        <p>Browse turnkey modular cabins, timber cabins, A-frames, ADUs, and cabin kits nationwide.</p>
        <Link className="store-button" href="/modular-cabins">Shop Modular Cabins Now &rsaquo;</Link>
      </div>
    </section>
  );
}
