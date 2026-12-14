import pugSand from "@/assets/real-pieces-polished/pug-sand-console.jpg.asset.json";
import dogSlate from "@/assets/real-pieces-polished/dog-slate-stone.jpg.asset.json";
import goldenSand from "@/assets/real-pieces-polished/golden-sand-walnut.jpg.asset.json";
import catCharcoal from "@/assets/real-pieces-polished/cat-charcoal-mantel.jpg.asset.json";
import goldenBone from "@/assets/real-pieces-polished/golden-bone-travertine.jpg.asset.json";
import rabbitBlush from "@/assets/real-pieces-polished/rabbit-blush-oak.jpg.asset.json";
import catMarble from "@/assets/real-pieces-polished/cat-marble-stone.jpg.asset.json";
import cockatielSand from "@/assets/real-pieces-polished/cockatiel-sand-console.jpg.asset.json";
import { Camera } from "lucide-react";

/** Real finished-piece references, restyled to remove the original workshop setting. */
const PIECES = [
  { src: pugSand.url, label: "Pug · Sand", alt: "Sand pug finished sculpture on a pale oak console" },
  { src: dogSlate.url, label: "Dog · Slate Grey", alt: "Slate grey dog finished sculpture on a stone side table" },
  { src: goldenSand.url, label: "Golden retriever · Sand", alt: "Sand golden retriever finished sculpture on a walnut shelf" },
  { src: catCharcoal.url, label: "Cat · Charcoal", alt: "Charcoal cat finished sculpture on a cream mantel" },
  { src: goldenBone.url, label: "Golden retriever · Bone White", alt: "Bone white golden retriever finished sculpture on a travertine console" },
  { src: rabbitBlush.url, label: "Rabbit · Blush", alt: "Blush pink rabbit finished sculpture on a pale oak table" },
  { src: catMarble.url, label: "Long-haired cat · Marble", alt: "Marble long-haired cat finished sculpture on a stone shelf" },
  { src: cockatielSand.url, label: "Cockatiel · Sand", alt: "Sand cockatiel finished sculpture on a light wood console" },
];

export const RealPiecesGallery = ({ className }: { className?: string }) => (
  <div className={className}>
    <h2 className="text-xl font-light tracking-tight">Real pieces, real photos</h2>
    <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
      <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Real finished pieces, presented in refreshed home settings. Dogs, cats, birds, rabbits — any pet.
    </p>
    <div className="mt-5 grid grid-cols-2 gap-px border border-border bg-border md:grid-cols-4">
      {PIECES.map((p) => (
        <figure key={p.src} className="bg-background">
          <img
            src={p.src}
            alt={p.alt}
            loading="lazy"
            decoding="async"
            width={640}
            height={800}
            className="aspect-[4/5] w-full object-contain"
          />
          <figcaption className="px-3 py-2 text-[11px] text-muted-foreground">{p.label}</figcaption>
        </figure>
      ))}
    </div>
  </div>
);
