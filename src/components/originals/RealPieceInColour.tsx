import { OfferPrice } from "@/components/originals/OfferPrice";
import { useState } from "react";
import { Camera } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { findOriginalsColor } from "@/lib/originalsColors";
import pug from "@/assets/real-pieces-polished/pug-sand-console.jpg.asset.json";
import greyDog from "@/assets/real-pieces-polished/dog-slate-stone.jpg.asset.json";
import blackCat from "@/assets/real-pieces-polished/cat-charcoal-mantel.jpg.asset.json";
import creamGolden from "@/assets/real-pieces-polished/golden-bone-travertine.jpg.asset.json";
import rabbit from "@/assets/real-pieces-polished/rabbit-blush-oak.jpg.asset.json";
import marbleCat from "@/assets/real-pieces-polished/cat-marble-stone.jpg.asset.json";

/** One finished-piece reference per colour, with the workshop setting refreshed. */
const REAL_BY_COLOUR: Record<string, { src: string; pet: string }> = {
  bone: { src: creamGolden.url, pet: "golden retriever" },
  charcoal: { src: blackCat.url, pet: "cat" },
  marble: { src: marbleCat.url, pet: "long-haired cat" },
  slate: { src: greyDog.url, pet: "dog" },
  sand: { src: pug.url, pet: "pug" },
  blush: { src: rabbit.url, pet: "rabbit" },
};

interface Props {
  colorKey: string;
  sizeLabel: string;
  price: number;
  /** Regular price, shown crossed out when an offer lowers `price`. */
  regular?: number;
}

export const RealPieceInColour = ({ colorKey, sizeLabel, price, regular }: Props) => {
  const [open, setOpen] = useState(false);
  const colour = findOriginalsColor(colorKey);
  const real = REAL_BY_COLOUR[colour.key];
  if (!real) return null;

  return (
    <>
      <div className="mt-3 flex items-center gap-3 border border-border p-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`See a real finished piece in ${colour.label}`}
          className="shrink-0 border border-border bg-muted/20"
        >
          <img
            src={real.src}
            alt={`Real finished ${real.pet} sculpture in ${colour.label}`}
            width={64}
            height={80}
            loading="lazy"
            decoding="async"
            className="h-20 w-16 object-contain"
          />
        </button>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate">{sizeLabel} · {colour.label}</span>
            <OfferPrice regular={regular ?? price} price={price} />
          </p>
          <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
            <Camera className="mt-px h-3 w-3 shrink-0" />
            A real finished piece in {colour.label}, shown in a refreshed setting. Yours is made the same way.
          </p>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-light">A real piece in {colour.label}</DialogTitle>
          </DialogHeader>
          <img
            src={real.src}
            alt={`Real finished ${real.pet} sculpture in ${colour.label}`}
            className="w-full object-contain"
          />
          <p className="text-xs text-muted-foreground">
            Based on a real finished piece, with the setting and lighting refreshed. You'll see the fine layer lines of a real print up close.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
};
