import { useEffect, useState } from "react";
import blankMug from "@/assets/au-keepsakes/au-blank-white-mug.jpg.asset.json";

export type AuFrame = "black" | "white" | "oak";
const frameClass: Record<AuFrame, string> = {
  black: "bg-au-frame-black",
  white: "bg-au-frame-white",
  oak: "bg-au-frame-oak",
};

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Artwork could not be loaded"));
    image.src = source;
  });
}

/** Cylindrical slice mapping, curved edges and side shading make the artwork
 * read as a fired print on the mug rather than a rectangle over a photo. */
async function curvedMugArtwork(source: string): Promise<string> {
  const image = await loadImage(source);
  const width = 560;
  const height = 400;
  const targetRatio = width / height;
  const sourceRatio = image.naturalWidth / image.naturalHeight;
  const cropWidth = sourceRatio > targetRatio ? image.naturalHeight * targetRatio : image.naturalWidth;
  const cropHeight = sourceRatio > targetRatio ? image.naturalHeight : image.naturalWidth / targetRatio;
  const cropX = (image.naturalWidth - cropWidth) / 2;
  const cropY = (image.naturalHeight - cropHeight) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  const maxAngle = 1.08;
  for (let x = 0; x < width; x++) {
    const normalized = (x + 0.5) / width * 2 - 1;
    const angle = Math.asin(normalized * Math.sin(maxAngle));
    const sourceX = cropX + (angle + maxAngle) / (2 * maxAngle) * cropWidth;
    const curve = 17 * (1 - normalized * normalized);
    context.drawImage(image, sourceX, cropY, Math.max(0.5, cropWidth / width), cropHeight, x, curve, 1.2, height - curve * 1.25);
  }
  context.globalCompositeOperation = "source-atop";
  const shade = context.createLinearGradient(0, 0, width, 0);
  shade.addColorStop(0, "rgba(20,20,20,0.28)");
  shade.addColorStop(0.14, "rgba(20,20,20,0.06)");
  shade.addColorStop(0.38, "rgba(255,255,255,0.08)");
  shade.addColorStop(0.72, "rgba(20,20,20,0.03)");
  shade.addColorStop(1, "rgba(20,20,20,0.3)");
  context.fillStyle = shade; context.fillRect(0, 0, width, height);
  const glaze = context.createLinearGradient(0, 0, 0, height);
  glaze.addColorStop(0, "rgba(255,255,255,0.13)");
  glaze.addColorStop(0.3, "rgba(255,255,255,0)");
  glaze.addColorStop(1, "rgba(20,20,20,0.07)");
  context.fillStyle = glaze; context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "destination-out";
  const soften = context.createLinearGradient(0, 0, width, 0);
  soften.addColorStop(0, "rgba(0,0,0,0.2)");
  soften.addColorStop(0.035, "rgba(0,0,0,0)");
  soften.addColorStop(0.965, "rgba(0,0,0,0)");
  soften.addColorStop(1, "rgba(0,0,0,0.2)");
  context.fillStyle = soften; context.fillRect(0, 0, width, height);
  return canvas.toDataURL("image/png");
}

export function AuKeepsakeMockups({ image, frame, petName, showPrint, showMug }: { image: string; frame: AuFrame; petName?: string; showPrint: boolean; showMug: boolean }) {
  const [wrapped, setWrapped] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setWrapped(null);
    if (showMug) void curvedMugArtwork(image).then((result) => { if (active) setWrapped(result); }).catch(() => undefined);
    return () => { active = false; };
  }, [image, showMug]);

  return <div className={`grid grid-cols-1 gap-4 ${showPrint && showMug ? "sm:grid-cols-2" : ""}`} aria-label="Your design on the selected keepsakes">
    {showPrint && <div className="rounded-2xl border border-au-line bg-au-product p-5">
      <div className={`mx-auto aspect-[3/4] w-[72%] p-2 shadow-medium ${frameClass[frame]}`}>
        <div className="h-full w-full bg-au-frame-mat p-4 sm:p-5">
          <img src={image} alt={`${petName || "Your"} framed print preview`} className="h-full w-full object-cover" />
        </div>
      </div>
      <p className="mt-4 text-center text-xs font-semibold text-au-ink">30×40 cm · {frame.charAt(0).toUpperCase() + frame.slice(1)} frame</p>
    </div>}
    {showMug && <div className="rounded-2xl border border-au-line bg-au-product p-5">
      <div className="relative mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-xl bg-au-card">
        <img src={blankMug.url} alt="Plain white ceramic mug" className="absolute inset-0 h-full w-full object-cover" />
        <img src={wrapped ?? image} alt={`${petName || "Your"} design printed on the mug`} className={`absolute left-[23%] top-[32%] h-[34%] w-[40%] object-cover mix-blend-multiply ${wrapped ? "" : "rounded-[8%] opacity-90"}`} />
      </div>
      <p className="mt-4 text-center text-xs font-semibold text-au-ink">Photo mug · your design</p>
    </div>}
  </div>;
}
