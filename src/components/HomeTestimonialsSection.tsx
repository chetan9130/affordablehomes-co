import Link from "next/link";
import { PublicReview } from "@/lib/publicData";

interface HomeTestimonialsSectionProps {
  initialReviews?: PublicReview[];
}

export default function HomeTestimonialsSection({ initialReviews }: HomeTestimonialsSectionProps) {
  const reviews = (initialReviews && initialReviews.length > 0)
    ? initialReviews.slice(0, 3).map((r) => ({
        stars: "★".repeat(Math.min(5, Math.max(1, r.rating || 5))),
        quote: r.reviewText,
        author: `— ${r.customerName}`,
        location: r.location || "USA",
      }))
    : [];

  if (reviews.length === 0) {
    return null;
  }

  return (
    <section className="store-reviews" id="testimonials">
      <div className="wrap">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4 mb-5 sm:mb-8">
          <div>
            <h2 className="text-xl xs:text-2xl sm:text-4xl font-black tracking-[-1px] sm:tracking-[-1.3px] text-[#1657b2] m-0">
              What Our <em>Customers Say</em>
            </h2>
            <p className="text-xs sm:text-base text-[#475569] mt-1 sm:mt-1.5 mb-0">
              Real stories and verified ratings from modular homeowners nationwide.
            </p>
          </div>
          <Link
            href="/contact"
            className="text-[#1657b2] hover:text-[#11448f] font-extrabold text-xs sm:text-base hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            Contact Our Team →
          </Link>
        </div>

        {/* Testimonial Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
          {reviews.map((rev, idx) => (
            <div
              key={idx}
              className="card p-4 sm:p-6 flex flex-col justify-between bg-white hover:-translate-y-1 transition-all"
            >
              <div>
                <div className="text-[#f5b811] text-xl font-bold tracking-wider mb-3">
                  {rev.stars}
                </div>
                <p className="text-sm sm:text-base text-[#0f172a] font-medium leading-relaxed italic mb-4">
                  &ldquo;{rev.quote}&rdquo;
                </p>
              </div>

              <div className="pt-3 border-t border-[#e2e8f0] flex items-center justify-between">
                <b className="text-sm font-black text-[#0f172a]">
                  {rev.author}
                </b>
                <span className="text-xs text-[#475569] font-medium">
                  {rev.location}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
