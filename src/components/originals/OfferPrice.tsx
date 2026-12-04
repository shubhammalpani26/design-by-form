import { cn } from "@/lib/utils";

interface Props {
  /** Regular list price. */
  regular: number;
  /** Price charged now; shows the regular price crossed out when lower. */
  price: number;
  prefix?: string;
  className?: string;
}

/** "$59 $49" with the regular price struck through while an offer runs. */
export const OfferPrice = ({ regular, price, prefix, className }: Props) => (
  <span className={cn("tabular-nums", className)}>
    {prefix}
    {price < regular && (
      <s className="mr-1.5 text-muted-foreground/70" aria-label={`was $${regular}`}>${regular}</s>
    )}
    ${price}
  </span>
);
