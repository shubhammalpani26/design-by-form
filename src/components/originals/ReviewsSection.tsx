import { Link } from "react-router-dom";
import { StarRating } from "./StarRating";
import { useOriginalsReviews } from "./useOriginalsReviews";
import { BadgeCheck, Gift } from "lucide-react";
import { reviewDisclosure } from "@/lib/reviewDisplay";

export const ReviewsSection = () => {
  const { reviews, count, isLoading } = useOriginalsReviews();

  // Nothing to show until real reviews exist — never announce that there are none.
  if (isLoading || count === 0) return null;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-light tracking-tight">Reviews</h2>
        <Link to="/reviews" className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground hover:text-foreground">
          All reviews
        </Link>
      </div>

      <ul className="mt-6 divide-y divide-border border-t border-border">
        {reviews.map((r) => {
          const disclosure = reviewDisclosure(r);
          return (
            <li key={r.id} className="py-5">
              <div className="flex items-center gap-3">
                <StarRating value={r.rating} />
                {r.title && <p className="text-sm">{r.title}</p>}
              </div>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{r.body}</p>
              {r.photo_url && (
                <img
                  src={r.photo_url}
                  alt={`Piece received by ${r.author_name}`}
                  loading="lazy"
                  className="mt-3 h-28 w-28 object-cover border border-border"
                />
              )}
              <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{r.author_name}</span>
                {r.author_location && <span>· {r.author_location}</span>}
                {r.verified_purchase && (
                  <span className="inline-flex items-center gap-1 text-foreground">
                    <BadgeCheck className="h-3.5 w-3.5" /> Verified purchase
                  </span>
                )}
                {disclosure && (
                  <span className="inline-flex items-center gap-1 border border-border px-1.5 py-0.5">
                    <Gift className="h-3 w-3" /> {disclosure}
                  </span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
