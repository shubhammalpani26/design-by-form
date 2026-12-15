import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PRODUCT_PAGE_MIN_RATING } from "@/lib/reviewDisplay";

export interface OriginalReview {
  id: string;
  author_name: string;
  author_location: string | null;
  rating: number;
  title: string | null;
  body: string;
  photo_url: string | null;
  verified_purchase: boolean;
  complimentary: boolean;
  created_at: string;
}

/**
 * Approved reviews sent in through /reviews (brand_reviews), newest first.
 * Product pages show 4- and 5-star reviews; the full list lives on /reviews.
 */
export const useOriginalsReviews = () => {
  const query = useQuery({
    queryKey: ["brand-reviews", "product-page"],
    queryFn: async (): Promise<OriginalReview[]> => {
      const { data, error } = await supabase
        .from("brand_reviews")
        .select("id, author_name, author_location, rating, title, body, photo_url, verified_purchase, complimentary, created_at")
        .eq("status", "approved")
        .gte("rating", PRODUCT_PAGE_MIN_RATING)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const reviews = query.data ?? [];
  return { ...query, reviews, count: reviews.length };
};
