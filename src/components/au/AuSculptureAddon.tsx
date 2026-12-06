import { useEffect, useState } from "react";
import { Box, Check, Loader2, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { getSku } from "@/data/originalsSkus";
import { findOriginalsColor } from "@/lib/originalsColors";
import { trackAuKeepsakeEvent } from "@/lib/auMeta";
import nyraNalaa from "@/assets/au-keepsakes/au-nyra-nalaa-console.jpg.asset.json";
import nalaa from "@/assets/au-keepsakes/au-nalaa-coffee-table.jpg.asset.json";
import nyra from "@/assets/au-keepsakes/au-nyra-studio-engraved.jpg.asset.json";
import type { AuDesign, AuPhoto } from "./types";

async function fnError(error: unknown, fallback: string) {
  const context = (error as { context?: Response })?.context;
  if (context) { try { const body = await context.json(); if (body?.error) return String(body.error); } catch { /* ignore */ } }
  return fallback;
}
async function sculptureSource(photo: AuPhoto) {
  const image = new Image(); image.src = photo.dataUrl;
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("We couldn't read that photo for the sculpture.")); });
  const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas"); canvas.width = Math.round(image.naturalWidth * scale); canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function AuSculptureAddon({ design, photos, added, onAdded, onDesign }: {
  design: AuDesign; photos: AuPhoto[]; added: boolean; onAdded: (added: boolean) => void; onDesign: (design: AuDesign) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setError(null); if (added && !design.sculpturePreviewId) onAdded(false); }, [design.previewId]);
  const name = design.petName.trim() || "your pet";

  const showMe = async () => {
    if (!photos[0]) { setError("Re-upload your main photo on this device to create the sculpture preview."); return; }
    setLoading(true); setError(null); onAdded(false);
    trackAuKeepsakeEvent("sculpture_show", design.designPath);
    try {
      const sku = getSku("pet-portrait-sculpture")!;
      const color = findOriginalsColor("bone");
      const sourceImage = await sculptureSource(photos[0]);
      const { data, error: invokeError } = await supabase.functions.invoke("originals-preview", {
        body: {
          channel: "au_keepsake",
          skuSlug: sku.slug,
          sourceImage,
          prompt: sku.photo!.promptTemplate({ heading: design.petName }),
          personalization: { heading: design.petName, color: "bone", colorLabel: color.label, filament: color.filament, filamentId: color.filamentId },
        },
      });
      if (invokeError || data?.error) throw new Error(data?.error || await fnError(invokeError, "We couldn't create the sculpture preview."));
      const { data: linked, error: linkError } = await supabase.functions.invoke("au-keepsake-preview", { body: { action: "link_sculpture", previewId: design.previewId, sculpturePreviewId: data.previewId } });
      if (linkError || linked?.error) throw new Error(linked?.error || await fnError(linkError, "We couldn't save the sculpture preview."));
      onDesign({ ...design, sculpturePreviewId: data.previewId, sculpturePreviewUrl: data.previewUrl });
    } catch (cause) { setError((cause as Error).message); } finally { setLoading(false); }
  };

  return <section className="rounded-2xl border border-au-line bg-au-card p-4 sm:p-5" aria-labelledby="au-sculpture-title">
    <div className="flex items-start gap-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-au-brand/10 text-au-brand"><Box className="h-5 w-5" /></div><div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-au-accent">Premium add-on</p><h3 id="au-sculpture-title" className="mt-1 font-sans text-2xl font-semibold text-au-ink">See {name} as a hand-finished sculpture</h3><p className="mt-2 text-sm leading-6 text-au-mute">Made in the USA from the same pet photo. Shipped separately; estimated dispatch is 7–8 business days after payment, outside the keepsake's 7-working-day promise.</p></div></div>
    {(loading || !design.sculpturePreviewUrl) && <div className="mt-4 grid grid-cols-3 gap-2">{[
      { image: nyraNalaa.url, alt: "Nyra and Nalaa sculptures displayed together on a console" },
      { image: nalaa.url, alt: "Nalaa sculpture displayed on a coffee table" },
      { image: nyra.url, alt: "Nyra sculpture with engraved name and years" },
    ].map((photo) => <img key={photo.image} src={photo.image} alt={photo.alt} className="aspect-[3/4] w-full rounded-xl border border-au-line object-cover" />)}</div>}
    {loading && <div className="mt-4 rounded-xl bg-au-brand p-4 text-au-brand-foreground" role="status"><Loader2 className="mr-2 inline h-5 w-5 animate-spin" />Creating {name}'s sculpture preview. These real finished pieces show the physical object while you wait.</div>}
    {error && <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
    {!design.sculpturePreviewUrl && <Button type="button" onClick={() => void showMe()} disabled={loading} className="mt-4 h-12 w-full rounded-full bg-au-brand text-au-brand-foreground hover:bg-au-brand/90">{loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Box className="mr-2 h-5 w-5" />}Show me</Button>}
    {design.sculpturePreviewUrl && <div className="mt-4"><div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr]"><img src={design.sculpturePreviewUrl} alt={`${name}'s generated sculpture preview`} className="aspect-square w-full rounded-xl border border-au-line bg-au-product object-contain" /><div className="flex flex-col justify-center"><p className="font-semibold text-au-ink">Your sculpture preview</p><p className="mt-1 text-sm text-au-mute">A design preview; the finished single-colour print can vary slightly in texture and tone.</p>{added ? <><div className="mt-4 rounded-xl bg-au-brand p-3 text-sm font-semibold text-au-brand-foreground"><Check className="mr-2 inline h-4 w-4" />Sculpture added · A$139</div><Button type="button" variant="ghost" onClick={() => onAdded(false)} className="mt-2 rounded-full text-au-mute"><Trash2 className="mr-2 h-4 w-4" />Remove sculpture</Button></> : <Button type="button" onClick={() => { onAdded(true); trackAuKeepsakeEvent("sculpture_added", design.designPath); }} className="mt-4 h-12 rounded-full bg-au-accent text-au-accent-foreground hover:bg-au-accent/90"><Plus className="mr-2 h-5 w-5" />Add for A$139</Button>}</div></div></div>}
  </section>;
}
