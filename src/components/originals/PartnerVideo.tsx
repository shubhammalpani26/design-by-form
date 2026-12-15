import video from "@/assets/finished-pieces/iggy-golden-girl.mp4.asset.json";
import still from "@/assets/finished-pieces/iggy-golden-girl-still.jpg.asset.json";

/** A real partner video, shown as sent — credited, never presented as a review. */
export const PartnerVideo = ({ className }: { className?: string }) => (
  <figure className={className}>
    <video
      src={video.url}
      poster={still.url}
      controls
      playsInline
      preload="none"
      aria-label="Iggy the Golden Girl with her Nyzora sculpture"
      className="aspect-[9/16] w-full border border-border bg-muted/20 object-cover"
    />
    <figcaption className="mt-2 text-xs text-muted-foreground">
      <span className="text-foreground">Iggy the Golden Girl</span> with her sculpture · video by Iggy's family, who received a complimentary piece
    </figcaption>
  </figure>
);
