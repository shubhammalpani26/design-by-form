import nyraNalaa from "@/assets/au-keepsakes/au-nyra-nalaa-console.jpg.asset.json";
import nalaa from "@/assets/au-keepsakes/au-nalaa-coffee-table.jpg.asset.json";
import nyra from "@/assets/au-keepsakes/au-nyra-studio-engraved.jpg.asset.json";
import { Camera } from "lucide-react";

/**
 * Owner-approved, wire-free finished-piece photos shared with the AU gallery.
 * Never substitute TT-table photos or present these as customer reviews.
 */
const PIECES = [
  { src: nyraNalaa.url, label: "Nyra & Nalaa", alt: "Nyra and Nalaa sculptures displayed together on a console" },
  { src: nalaa.url, label: "Nalaa", alt: "Nalaa sculpture displayed on a coffee table" },
  { src: nyra.url, label: "Nyra", alt: "Nyra sculpture with engraved name in a studio photograph" },
];

export const RealPiecesGallery = ({ className }: { className?: string }) => (
  <div className={className}>
    <h2 className="text-xl font-light tracking-tight">Real pieces, real photos</h2>
    <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
      <Camera className="h-3.5 w-3.5 shrink-0" /> Finished sculptures, photographed as they are. Dogs, cats, birds, rabbits — any pet.
    </p>
    <div className="mt-5 grid grid-cols-2 gap-px border border-border bg-border md:grid-cols-3">
      {PIECES.map((p, i) => (
        <figure key={i} className="bg-background">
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
