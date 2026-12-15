import pugSand from "@/assets/finished-pieces/pug-sand-bookshelf.jpg.asset.json";
import dogSlate from "@/assets/finished-pieces/dog-slate-windowsill.jpg.asset.json";
import goldenSand from "@/assets/finished-pieces/golden-sand-mantel.jpg.asset.json";
import catCharcoal from "@/assets/finished-pieces/cat-charcoal-bedside.jpg.asset.json";
import goldenBone from "@/assets/finished-pieces/golden-bone-desk.jpg.asset.json";
import rabbitBlush from "@/assets/finished-pieces/rabbit-blush-entryway.jpg.asset.json";
import catMarble from "@/assets/finished-pieces/cat-marble-salon.jpg.asset.json";
import cockatielSand from "@/assets/finished-pieces/cockatiel-sand-kitchen.jpg.asset.json";
import { Camera } from "lucide-react";

/**
 * Finished pieces we made, each re-set in a different everyday setting.
 * Never attached to a reviewer or presented as customer photos.
 */
const PIECES = [
  { src: pugSand.url, label: "Pug · Sand", alt: "Sand pug finished sculpture on a bookshelf" },
  { src: dogSlate.url, label: "Dog · Slate Grey", alt: "Slate grey dog finished sculpture on a sunny windowsill" },
  { src: goldenSand.url, label: "Golden retriever · Sand", alt: "Sand golden retriever finished sculpture on a mantel" },
  { src: catCharcoal.url, label: "Cat · Charcoal", alt: "Charcoal cat finished sculpture on a bedside table" },
  { src: goldenBone.url, label: "Golden retriever · Bone White", alt: "Bone white golden retriever finished sculpture on a desk" },
  { src: rabbitBlush.url, label: "Rabbit · Blush", alt: "Blush pink rabbit finished sculpture on an entryway table" },
  { src: catMarble.url, label: "Long-haired cat · Marble", alt: "Marble long-haired cat finished sculpture on a grooming salon counter" },
  { src: cockatielSand.url, label: "Cockatiel · Sand", alt: "Sand cockatiel finished sculpture on a kitchen shelf" },
];

export const RealPiecesGallery = ({ className }: { className?: string }) => (
  <div className={className}>
    <h2 className="text-xl font-light tracking-tight">Finished pieces</h2>
    <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
      <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Pieces we have made, shown in refreshed settings. Dogs, cats, birds, rabbits — any pet.
    </p>
    <div className="mt-5 grid grid-cols-2 gap-px border border-border bg-border md:grid-cols-4">
      {PIECES.map((p) => (
        <figure key={p.src} className="bg-background">
          <img
            src={p.src}
            alt={p.alt}
            loading="lazy"
            decoding="async"
            width={800}
            height={1000}
            className="aspect-[4/5] w-full object-cover"
          />
          <figcaption className="px-3 py-2 text-[11px] text-muted-foreground">{p.label}</figcaption>
        </figure>
      ))}
    </div>
  </div>
);
