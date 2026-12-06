import { useEffect, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { AuDesignStudio } from "@/components/au/AuDesignStudio";
import { AuKeepsakePicker } from "@/components/au/AuKeepsakePicker";
import { AuSculptureAddon } from "@/components/au/AuSculptureAddon";
import { AuCheckout } from "@/components/au/AuCheckout";
import { emptyAuCheckoutDetails, type AuCheckoutDetails, type AuDesign, type AuPhoto } from "@/components/au/types";
import type { AuFrame } from "@/components/au/AuKeepsakeMockups";
import { AU_PRICES, addAuWorkingDays, aud } from "@/lib/auKeepsake";
import { trackAuCheckout, trackAuPageView } from "@/lib/auMeta";
import { loadAuDraft, saveAuDraft } from "@/lib/auDraft";
import hero from "@/assets/au-keepsakes/au-cavoodle-hero.png.asset.json";
import mug from "@/assets/au-keepsakes/au-keepsake-mug.png.asset.json";
import framed from "@/assets/au-keepsakes/au-framed-print.png.asset.json";

export default function AuKeepsakeLanding() {
  const [params] = useSearchParams();
  const savedToken = params.get("saved");
  const [hydrated, setHydrated] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [path, setPath] = useState<"upload" | "ai">("upload");
  const [photos, setPhotos] = useState<AuPhoto[]>([]);
  const [design, setDesign] = useState<AuDesign | null>(null);
  const [frameColor, setFrameColor] = useState<AuFrame>("black");
  const [printQuantity, setPrintQuantity] = useState(1);
  const [mugQuantity, setMugQuantity] = useState(0);
  const [sculptureAdded, setSculptureAdded] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutDetails, setCheckoutDetails] = useState<AuCheckoutDetails>(emptyAuCheckoutDetails);

  useEffect(() => { trackAuPageView(); }, []);
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      if (savedToken) {
        const { data, error } = await supabase.functions.invoke("au-keepsake-email", { body: { action: "restore", token: savedToken } });
        if (!active) return;
        if (error || data?.error) setRestoreError(data?.error || "That saved preview couldn't be opened. You can create a new one below.");
        else {
          const restoredPhotos: AuPhoto[] = [];
          for (const [index, url] of (data.sourceImageUrls ?? []).entries()) {
            try {
              const blob = await (await fetch(url)).blob();
              const dataUrl = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
              restoredPhotos.push({ dataUrl, name: `Saved photo ${index + 1}`, width: index === 0 ? data.width ?? 0 : 0, height: index === 0 ? data.height ?? 0 : 0 });
            } catch { /* the saved design still works; only sculpture regeneration needs the source */ }
          }
          setPath(data.designPath); setPhotos(restoredPhotos);
          setDesign({ previewId: data.previewId, previewUrl: data.previewUrl, designPath: data.designPath, petName: data.petName, lowResolution: data.lowResolution, width: data.width, height: data.height, approvedAt: data.approvedAt, dispatchEstimate: data.approvedAt ? addAuWorkingDays(new Date(data.approvedAt)) : null, sculpturePreviewId: data.sculpturePreviewId, sculpturePreviewUrl: data.sculpturePreviewUrl });
        }
      } else {
        const draft = await loadAuDraft();
        if (active && draft) {
          setPath(draft.path); setPhotos(draft.photos ?? []); setDesign(draft.design ?? null); setFrameColor(draft.frameColor ?? "black"); setPrintQuantity(draft.printQuantity ?? 1); setMugQuantity(draft.mugQuantity ?? 0); setSculptureAdded(Boolean(draft.sculptureAdded && draft.design?.sculpturePreviewId)); setCheckoutDetails(draft.checkoutDetails ?? emptyAuCheckoutDetails);
        }
      }
      if (active) setHydrated(true);
    };
    void hydrate();
    return () => { active = false; };
  }, [savedToken]);
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => void saveAuDraft({ savedAt: Date.now(), path, photos, design, printQuantity, mugQuantity, frameColor, sculptureAdded, checkoutDetails }), 400);
    return () => window.clearTimeout(timer);
  }, [hydrated, path, photos, design, printQuantity, mugQuantity, frameColor, sculptureAdded, checkoutDetails]);

  const updateDesign = (next: AuDesign | null) => {
    setDesign(next); setSculptureAdded(false); setCheckoutOpen(false);
  };
  const updatePrintQuantity = (value: number) => {
    setPrintQuantity(value);
    if (value + mugQuantity === 0) { setCheckoutOpen(false); setSculptureAdded(false); }
  };
  const updateMugQuantity = (value: number) => {
    setMugQuantity(value);
    if (value + printQuantity === 0) { setCheckoutOpen(false); setSculptureAdded(false); }
  };
  const approved = Boolean(design?.approvedAt && design.dispatchEstimate);
  const hasKeepsake = printQuantity + mugQuantity > 0;
  const total = printQuantity * AU_PRICES.print + mugQuantity * AU_PRICES.mug + (sculptureAdded ? AU_PRICES.sculpture : 0);
  const beginCheckout = () => {
    if (!design || !approved || !hasKeepsake) return;
    setCheckoutOpen(true); trackAuCheckout(total, printQuantity + mugQuantity + (sculptureAdded ? 1 : 0));
    requestAnimationFrame(() => document.getElementById("au-checkout")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return <div className="min-h-dvh bg-au-paper font-sans text-au-ink">
    <SEOHead title="Pet Keepsakes Australia" description="A photoreal portrait of you and your pet, made into a framed print or mug in Australia. See your design straight away." canonical="https://nyzora.ai/au/pet-keepsakes" />
    <header className="border-b border-au-line"><div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6"><span className="text-xl font-bold tracking-tight">nyzora<span className="text-au-accent">.</span></span><span className="rounded-full border border-au-line px-3 py-1 text-xs font-medium text-au-mute">Australia · A$ pricing</span></div></header>
    <main>
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-2 lg:py-16">
        <div className="order-2 lg:order-1"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-au-accent">A portrait of the two of you</p><h1 className="mt-4 font-sans text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-6xl">You and your pet, made into a keepsake</h1><p className="mt-5 max-w-xl text-lg leading-8 text-au-mute">A photoreal portrait of you and your pet, made into a framed print or mug.</p><p className="mt-3 font-semibold text-au-brand">See your design straight away — no waiting days for a proof.</p><Button onClick={() => document.getElementById("au-choose")?.scrollIntoView({ behavior: "smooth" })} className="mt-6 h-13 rounded-full bg-au-accent px-6 text-au-accent-foreground hover:bg-au-accent/90">Create yours<ArrowDown className="ml-2 h-5 w-5" /></Button><p className="mt-5 text-sm font-medium text-au-ink">Made in Australia · Ships within 7 working days</p><p className="mt-1 text-xs text-au-mute">from when you approve your design</p></div>
        <div className="order-1 lg:order-2"><img src={hero.url} alt="A woman smiling beside her cavoodle" className="aspect-[4/3] w-full rounded-[2rem] border border-au-line object-cover shadow-medium lg:aspect-[5/4]" /></div>
      </section>

      <section className="border-y border-au-line bg-au-card"><div className="mx-auto max-w-6xl px-4 py-8 sm:px-6"><div className="grid gap-5 sm:grid-cols-2"><article className="overflow-hidden rounded-2xl border border-au-line bg-au-paper"><img src={framed.url} alt="Framed pet portrait in a black frame" className="aspect-[4/3] w-full object-cover" /><div className="flex items-end justify-between gap-3 p-5"><div><h2 className="font-sans text-2xl font-semibold">Framed print</h2><p className="mt-1 text-sm text-au-mute">30×40 cm · black, white or oak frame</p></div><p className="text-xl font-semibold text-au-brand">{aud(AU_PRICES.print)}</p></div></article><article className="overflow-hidden rounded-2xl border border-au-line bg-au-paper"><img src={mug.url} alt="White ceramic mug with a pet portrait" className="aspect-[4/3] w-full object-cover" /><div className="flex items-end justify-between gap-3 p-5"><div><h2 className="font-sans text-2xl font-semibold">Photo mug</h2><p className="mt-1 text-sm text-au-mute">Classic ceramic mug · your design</p></div><p className="text-xl font-semibold text-au-brand">{aud(AU_PRICES.mug)}</p></div></article></div></div></section>

      <section id="au-choose" className="scroll-mt-4 px-4 py-10 sm:px-6 sm:py-14"><div className="mx-auto max-w-4xl"><div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-au-accent">01 · Choose your keepsake</p><h2 className="mt-2 font-sans text-3xl font-semibold sm:text-4xl">What would you like to make?</h2><p className="mx-auto mt-3 max-w-2xl text-au-mute">Choose one or both now, then add your photo to see your design on your selection.</p></div><div className="mt-7"><AuKeepsakePicker printQuantity={printQuantity} mugQuantity={mugQuantity} frameColor={frameColor} onPrintQuantity={updatePrintQuantity} onMugQuantity={updateMugQuantity} onFrameColor={setFrameColor} /></div></div></section>

      <section id="au-create" className="scroll-mt-4 border-t border-au-line bg-au-card px-4 py-10 sm:px-6 sm:py-14"><div className="mx-auto max-w-4xl"><div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-au-accent">02 · Your design</p><h2 className="mt-2 font-sans text-3xl font-semibold sm:text-4xl">Start with your photos</h2><p className="mx-auto mt-3 max-w-2xl text-au-mute">Use your favourite photo exactly as it is, or let AI create a photoreal owner-and-pet portrait.</p></div>{restoreError && <p className="mt-5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{restoreError}</p>}<div className="mt-7"><AuDesignStudio path={path} onPath={setPath} photos={photos} onPhotos={setPhotos} design={design} onDesign={updateDesign} frame={frameColor} showPrint={printQuantity > 0} showMug={mugQuantity > 0} onApproved={(approvedAt, dispatchEstimate) => setDesign((current) => current ? { ...current, approvedAt, dispatchEstimate } : current)} /></div></div></section>

      {approved && design && <section className="border-t border-au-line bg-au-card px-4 py-10 sm:px-6"><div className="mx-auto max-w-4xl">
        {hasKeepsake && <div><div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-au-accent">03 · Something extra</p></div><div className="mt-4"><AuSculptureAddon design={design} photos={photos} added={sculptureAdded} onAdded={setSculptureAdded} onDesign={setDesign} /></div></div>}
        {hasKeepsake && !checkoutOpen && <div className="sticky bottom-3 z-20 mt-6 rounded-2xl border border-au-line bg-au-paper p-3 shadow-medium"><div className="mb-2 flex items-center justify-between px-2 text-sm"><span className="text-au-mute">Order total</span><strong>{aud(total)} AUD</strong></div><Button onClick={beginCheckout} className="h-14 w-full rounded-full bg-au-accent text-lg text-au-accent-foreground hover:bg-au-accent/90">Continue to checkout<ArrowRight className="ml-2 h-5 w-5" /></Button><p className="mt-2 text-center text-xs text-au-mute">Estimated keepsake dispatch: {new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short" }).format(new Date(`${design.dispatchEstimate}T00:00:00+11:00`))} · sculpture ships separately</p></div>}
      </div></section>}

      {checkoutOpen && design && <section id="au-checkout" className="scroll-mt-4 border-t border-au-line px-4 py-10 sm:px-6"><div className="mx-auto max-w-2xl"><div className="mb-6 text-center"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-au-accent">04 · Checkout</p><h2 className="mt-2 font-sans text-3xl font-semibold">Delivery & payment</h2></div><AuCheckout design={design} printQuantity={printQuantity} mugQuantity={mugQuantity} frameColor={frameColor} sculptureAdded={sculptureAdded} details={checkoutDetails} onDetailsChange={setCheckoutDetails} onRemove={(item) => { if (item === "print") updatePrintQuantity(0); else if (item === "mug") updateMugQuantity(0); else setSculptureAdded(false); }} onBack={() => setCheckoutOpen(false)} /></div></section>}

      <section className="border-t border-au-line bg-au-card px-4 py-10 sm:px-6"><div className="mx-auto max-w-3xl"><h2 className="text-center font-sans text-3xl font-semibold">Good to know</h2><Accordion type="single" collapsible className="mt-5"><AccordionItem value="preorder"><AccordionTrigger className="text-left text-au-ink">Is this a pre-order?</AccordionTrigger><AccordionContent className="leading-6 text-au-mute">Yes. Your keepsake is made to order after you approve the design and pay. We don't hold it in stock.</AccordionContent></AccordionItem><AccordionItem value="ship"><AccordionTrigger className="text-left text-au-ink">When will it ship?</AccordionTrigger><AccordionContent className="leading-6 text-au-mute">Keepsakes are made in Australia and ship within 7 working days from design approval. Checkout shows a dated dispatch estimate, not a promised delivery date. The optional sculpture is made in the USA and ships separately, with its own 7–8-business-day dispatch estimate after payment.</AccordionContent></AccordionItem><AccordionItem value="refunds"><AccordionTrigger className="text-left text-au-ink">What are the refund and remake terms?</AccordionTrigger><AccordionContent className="leading-6 text-au-mute">Because each piece is made from your approved design, change-of-mind cancellations aren't available once production begins. If it arrives damaged, faulty or clearly different from what you ordered, contact us with photos so we can arrange a remake or refund as appropriate. Nothing in these terms limits your rights under Australian Consumer Law. See our <Link className="underline" to="/au/pet-keepsakes/terms">Keepsake terms</Link> for the full policy.</AccordionContent></AccordionItem><AccordionItem value="photos"><AccordionTrigger className="text-left text-au-ink">What photo works best?</AccordionTrigger><AccordionContent className="leading-6 text-au-mute">Choose a sharp, well-lit photo with faces and features clearly visible. If your photo needs a little help, we’ll enhance it and check the result with you before anything is made.</AccordionContent></AccordionItem></Accordion></div></section>
    </main>
    <footer className="border-t border-au-line px-4 py-8 text-center text-sm text-au-mute"><p>Questions? <a className="font-medium text-au-brand underline" href="mailto:contact@nyzora.ai">contact@nyzora.ai</a></p><div className="mt-3 flex justify-center gap-5"><Link to="/au/pet-keepsakes/terms" className="underline">Terms</Link><Link to="/privacy-policy" className="underline">Privacy</Link></div><p className="mt-4 text-xs">Made-to-order keepsakes for Australian pet lovers · A$ pricing</p></footer>
  </div>;
}
