import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, RefreshCw, Sparkles, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trackAuKeepsakeEvent } from "@/lib/auMeta";
import { AuKeepsakeMockups, type AuFrame } from "./AuKeepsakeMockups";
import type { AuDesign, AuPhoto } from "./types";

async function fnError(error: unknown, fallback: string) {
  const context = (error as { context?: Response })?.context;
  if (context) {
    try { const body = await context.json(); if (body?.error) return String(body.error); } catch { /* ignore */ }
  }
  return fallback;
}
async function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("We couldn't read that photo. Try another one."));
    reader.readAsDataURL(file);
  });
}
async function imageDimensions(dataUrl: string) {
  const image = new Image();
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("We couldn't read that image.")); image.src = dataUrl; });
  return { width: image.naturalWidth, height: image.naturalHeight };
}
async function preparePhoto(file: File, forAi: boolean): Promise<AuPhoto> {
  const original = await readFile(file);
  const dimensions = await imageDimensions(original);
  if (!forAi || Math.max(dimensions.width, dimensions.height) <= 2400) return { dataUrl: original, name: file.name, ...dimensions };
  const image = new Image(); image.src = original;
  await new Promise<void>((resolve) => { if (image.complete) resolve(); else image.onload = () => resolve(); });
  const scale = 2400 / Math.max(dimensions.width, dimensions.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(dimensions.width * scale); canvas.height = Math.round(dimensions.height * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { dataUrl: canvas.toDataURL("image/jpeg", 0.9), name: file.name, ...dimensions };
}

interface Props {
  path: "upload" | "ai";
  onPath: (path: "upload" | "ai") => void;
  photos: AuPhoto[];
  onPhotos: (photos: AuPhoto[]) => void;
  design: AuDesign | null;
  onDesign: (design: AuDesign | null) => void;
  frame: AuFrame;
  showPrint: boolean;
  showMug: boolean;
}

export function AuDesignStudio({ path, onPath, photos, onPhotos, design, onDesign, frame, showPrint, showMug }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const studioRef = useRef<HTMLDivElement>(null);
  const [petName, setPetName] = useState(design?.petName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingLowRes, setPendingLowRes] = useState<AuPhoto | null>(null);
  const [tweak, setTweak] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    void supabase.functions.invoke("au-keepsake-preview", { body: { action: "usage" } }).then(({ data }) => {
      if (typeof data?.remaining === "number") setRemaining(data.remaining);
    });
  }, []);
  useEffect(() => { if (design?.petName) setPetName(design.petName); }, [design?.previewId]);

  const resetDesign = () => { onDesign(null); setError(null); };
  const choosePath = (next: "upload" | "ai") => { onPath(next); onPhotos([]); resetDesign(); setPendingLowRes(null); };
  const openPicker = () => inputRef.current?.click();

  const uploadAsIs = async (photo: AuPhoto) => {
    setBusy(true); setError(null); setPendingLowRes(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("au-keepsake-preview", {
        body: { action: "upload", sourceImage: photo.dataUrl, petName: petName.trim(), width: photo.width, height: photo.height },
      });
      if (invokeError || data?.error) throw new Error(data?.error || await fnError(invokeError, "We couldn't save that photo."));
      onPhotos([photo]);
      onDesign({ previewId: data.previewId, previewUrl: data.previewUrl, designPath: "upload", petName: petName.trim(), lowResolution: data.lowResolution, width: data.width, height: data.height });
      trackAuKeepsakeEvent("preview_generated", "upload");
      requestAnimationFrame(() => studioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (cause) { setError((cause as Error).message); } finally { setBusy(false); }
  };

  const generate = async (change = "") => {
    if (!photos.length) { setError("Add at least one clear photo first."); return; }
    if (remaining === 0) { setError("You've used today's four design previews. Please come back tomorrow — your approved design is still saved."); return; }
    setBusy(true); setError(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("au-keepsake-preview", {
        body: { action: "generate", sourceImages: photos.map((p) => p.dataUrl), petName: petName.trim(), tweak: change },
      });
      if (invokeError || data?.error) throw new Error(data?.error || await fnError(invokeError, "We couldn't create that portrait."));
      onDesign({ previewId: data.previewId, previewUrl: data.previewUrl, designPath: "ai", petName: petName.trim(), lowResolution: false });
      if (typeof data.remaining === "number") setRemaining(data.remaining); else setRemaining((value) => value === null ? null : Math.max(0, value - 1));
      setTweak("");
      trackAuKeepsakeEvent("preview_generated", "ai");
    } catch (cause) { setError((cause as Error).message); } finally { setBusy(false); }
  };

  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    try {
      const selected = Array.from(files).slice(0, path === "ai" ? 3 : 1);
      for (const file of selected) {
        if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) throw new Error("Use JPG, PNG or WebP photos only.");
        if (file.size > 25 * 1024 * 1024) throw new Error("One of those files is over 25 MB. Choose a smaller photo.");
      }
      const prepared = [] as AuPhoto[];
      for (const file of selected) prepared.push(await preparePhoto(file, path === "ai"));
      if (path === "upload") {
        const photo = prepared[0];
        if (Math.max(photo.width, photo.height) < 3500) setPendingLowRes(photo);
        else await uploadAsIs(photo);
      } else {
        onPhotos(prepared); resetDesign();
      }
    } catch (cause) { setError((cause as Error).message); }
    if (inputRef.current) inputRef.current.value = "";
  };

  return <div ref={studioRef} className="scroll-mt-5">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="group" aria-label="Choose your design path">
      <button type="button" onClick={() => choosePath("upload")} aria-pressed={path === "upload"} className={`flex min-h-24 items-center gap-3 rounded-2xl border-2 p-4 text-left ${path === "upload" ? "border-au-brand bg-au-paper" : "border-au-line bg-au-paper"}`}>
        <Upload className="h-6 w-6 shrink-0 text-au-brand" aria-hidden="true" /><span><span className="block font-semibold">Print my photo</span><span className="mt-1 block text-sm text-au-mute">Upload a favourite photo — we print it as is.</span></span>
      </button>
      <button type="button" onClick={() => choosePath("ai")} aria-pressed={path === "ai"} className={`flex min-h-24 items-center gap-3 rounded-2xl border-2 p-4 text-left ${path === "ai" ? "border-au-brand bg-au-paper" : "border-au-line bg-au-paper"}`}>
        <Sparkles className="h-6 w-6 shrink-0 text-au-brand" aria-hidden="true" /><span><span className="block font-semibold">Let AI design it</span><span className="mt-1 block text-sm text-au-mute">A photoreal portrait of you and your pet from your photos.</span></span>
      </button>
    </div>

    <div className="mt-4 rounded-2xl border border-au-line bg-au-paper p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="au-pet-name" className="text-au-ink">Pet's name</Label><Input id="au-pet-name" value={petName} maxLength={40} onChange={(e) => { setPetName(e.target.value); if (design && !design.approvedAt) onDesign({ ...design, petName: e.target.value }); }} placeholder="e.g. Archie" className="mt-1 h-12 rounded-xl border-au-line bg-au-card text-au-ink" /></div>
        <div className="flex items-end"><p className="text-xs leading-5 text-au-mute">{path === "upload" ? "Choose a clear, bright photo with the faces easy to see." : "One photo of you together works, or use separate photos of you and your pet (up to 3)."}</p></div>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple={path === "ai"} className="sr-only" aria-label={path === "ai" ? "Upload owner and pet photos" : "Upload your high-quality photo"} onChange={(e) => void pick(e.target.files)} />
      {photos.length > 0 && <div className="mt-4 flex gap-2 overflow-x-auto pb-1">{photos.map((photo, index) => <div key={`${photo.name}-${index}`} className="relative h-24 w-24 shrink-0"><img src={photo.dataUrl} alt={`Uploaded reference ${index + 1}`} className="h-full w-full rounded-xl border border-au-line object-cover" />{path === "ai" && <button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => { onPhotos(photos.filter((_, i) => i !== index)); resetDesign(); }} className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-au-ink text-au-card"><X className="h-4 w-4" /></button>}</div>)}</div>}
      {pendingLowRes && <div className="mt-4 rounded-xl border border-au-line bg-au-card p-4"><p className="font-semibold text-au-ink">You can use this photo</p><p className="mt-1 text-sm leading-6 text-au-mute">Continue with this photo to see your keepsake, or choose a different one if you prefer.</p><div className="mt-3 flex flex-col gap-2 sm:flex-row"><Button type="button" onClick={() => void uploadAsIs(pendingLowRes)} disabled={busy} className="rounded-full bg-au-brand text-au-brand-foreground hover:bg-au-brand/90">Use this photo</Button><Button type="button" variant="outline" onClick={openPicker} className="rounded-full border-au-line text-au-ink">Choose another photo</Button></div></div>}
      {!design && !pendingLowRes && <div className="mt-4 flex flex-col gap-2 sm:flex-row"><Button type="button" onClick={openPicker} disabled={busy} className="h-12 flex-1 rounded-full bg-au-accent text-au-accent-foreground hover:bg-au-accent/90"><ImagePlus className="mr-2 h-5 w-5" />{path === "ai" ? "Upload your photos" : photos.length ? "Choose a different photo" : "Upload your photo"}</Button>{path === "ai" && photos.length > 0 && <Button type="button" onClick={() => void generate()} disabled={busy || remaining === 0} className="h-12 flex-1 rounded-full bg-au-brand text-au-brand-foreground hover:bg-au-brand/90">{busy ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Sparkles className="mr-2 h-5 w-5" />}Create my portrait</Button>}</div>}
      {path === "ai" && <p className="mt-3 text-xs text-au-mute">{remaining === null ? "Four AI design previews per visitor each day." : remaining === 0 ? "Today's four design previews are used. Your saved design remains available." : `${remaining} of today's 4 AI design previews remaining. Sculpture previews count too.`}</p>}
      {busy && <div className="mt-4 rounded-xl bg-au-brand p-4 text-au-brand-foreground" role="status"><Loader2 className="mr-2 inline h-5 w-5 animate-spin" />{path === "ai" ? "Creating your photoreal portrait. This can take a minute — please keep this page open." : "Saving your full-resolution photo and preparing your keepsakes…"}</div>}
      {error && <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</div>}
    </div>

    {design && <div className="mt-5 space-y-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-au-accent">Your instant preview</p><h3 className="mt-1 font-sans text-2xl font-semibold text-au-ink">Your {showPrint && showMug ? "keepsakes" : showPrint ? "framed print" : "photo mug"}</h3><p className="mt-1 text-sm text-au-mute">Happy with it? Continue below to choose delivery and pay.</p></div>
      <AuKeepsakeMockups image={design.previewUrl} frame={frame} petName={design.petName} showPrint={showPrint} showMug={showMug} />
      {design.designPath === "ai" && <div className="rounded-2xl border border-au-line bg-au-paper p-4"><Label htmlFor="au-tweak" className="text-au-ink">Want a small change?</Label><Textarea id="au-tweak" value={tweak} onChange={(e) => setTweak(e.target.value)} maxLength={500} placeholder="e.g. Move us slightly closer together" className="mt-2 rounded-xl border-au-line bg-au-card text-au-ink" /><Button type="button" variant="outline" onClick={() => void generate(tweak)} disabled={busy || !tweak.trim() || remaining === 0} className="mt-3 w-full rounded-full border-au-line text-au-ink">{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Re-render with this change</Button></div>}
      <button type="button" onClick={() => { resetDesign(); onPhotos([]); setPendingLowRes(null); }} className="mx-auto block min-h-11 text-sm text-au-mute underline underline-offset-4">Start with a different design</button>
    </div>}
  </div>;
}
