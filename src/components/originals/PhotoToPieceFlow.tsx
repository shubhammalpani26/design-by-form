import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getStripeEnvironment } from "@/lib/stripe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import type { OriginalSku } from "@/data/originalsSkus";
import { FOOTNOTE_MAX, HEADING_MAX } from "@/data/originalsSkus";
import { Camera, Loader2, Plus, RefreshCw, ShieldCheck, ShoppingBag, Truck, Factory, ArrowRight, Wand2, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StarRating } from "./StarRating";
import { useOriginalsReviews } from "./useOriginalsReviews";
import { COMPLIMENTARY_NOTE } from "@/lib/reviewDisplay";
import { PhotoPrivacyNotice } from "./PhotoPrivacyNotice";
import { MadeToOrderPolicy } from "./MadeToOrderPolicy";
import { PreviewShareButton } from "./PreviewShareButton";
import { RealPieceInColour } from "./RealPieceInColour";
import { PreviewHelpActions } from "./PreviewHelpActions";
import { HoldbackLeaveDialog, HoldbackQuestion, holdbackDone, markHoldbackDone } from "./HoldbackQuestion";
import { OriginalsCheckout } from "./OriginalsCheckout";
import { RazorpayCheckout } from "./RazorpayCheckout";
import { PAYMENT_PROVIDER } from "@/lib/payments";
import { EXPERIMENTS, getVariant, trackExperiment } from "@/lib/experiments";
import { useOriginalsCart, cartLineTotal, cartCheckoutLine } from "@/lib/originalsCart";
import { useOriginalsQuotes } from "@/lib/originalsQuote";
import { ORIGINALS_COLORS, findOriginalsColor } from "@/lib/originalsColors";
import { trackCustomize, trackInitiateCheckout, trackViewContent } from "@/lib/metaPixel";
import { clearDraft, loadDraft, saveDraft } from "@/lib/originalsDraft";
import { actualWeightLabel } from "@/lib/originalsWeight";
import { suggestColorFromPhoto } from "@/lib/suggestColorFromPhoto";
import { shippingPromise } from "@/lib/shipBy";
import { HOLIDAY_OFFER, holidayOffUsd, salePrice, secondCopyFor } from "@/lib/originalsOffers";
import { OfferPrice } from "@/components/originals/OfferPrice";
import { previewRecovery } from "@/lib/originalsPreviewRecovery";



const MAX_BYTES = 25 * 1024 * 1024;

/** One-tap corrections buyers ask for most, per flow. */
/** Single-material colours — the piece is printed in one filament, never two-tone. */
const COLORS = ORIGINALS_COLORS;

const colorClause = (key: string) => {
  const c = findOriginalsColor(key);
  return ` The entire piece is printed in one uniform ${c.prompt} satin PLA filament — one solid material throughout, sculpture and plinth exactly the same colour, no two-tone, no colour gradient, no contrasting base, no painted or metallic accents. Fine, regular horizontal FDM layer lines must remain visibly readable across the pet and plinth under the studio light; do not smooth them into stone, ceramic, resin or a matte CG surface. The raised lettering reads through its own soft shadow only.`;
};

const TWEAK_CHIPS: Record<"photo" | "template", string[]> = {
  photo: [
    "Turn the head slightly toward the camera.",
    "Make the ears and muzzle more like my photo.",
    "Make the engraved name larger and more prominent.",
  ],
  template: [
    "Make the engraving larger and more prominent.",
    "Give the form a softer, more sculptural curve.",
    "Shift the angle so the front face reads straight on.",
  ],
};

async function fileToDataUrl(file: File) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file"));
    reader.readAsDataURL(file);
  });
}

/**
 * Phone photos are 4–12 MB — far bigger than the model needs and big enough to
 * blow the request limit. Downscale to a long edge of 1400px JPEG before upload.
 */
async function preparePhotoDataUrl(file: File) {
  const original = await fileToDataUrl(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode failed"));
      el.src = original;
    });
    const maxEdge = 1400;
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return original;
    ctx.drawImage(img, 0, 0, w, h);
    const out = canvas.toDataURL("image/jpeg", 0.85);
    return out.length > 64 && out.length < original.length ? out : original;
  } catch {
    return original;
  }
}


async function readFnError(error: unknown, fallback: string) {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === "function") {
    try {
      const body = await ctx.json();
      if (body?.error) return String(body.error);
    } catch { /* ignore */ }
  }
  return fallback;
}

interface Props {
  sku: OriginalSku;
  /** Tells the page whether a photo is chosen, so it can hide its own upload button. */
  onPhotoChange?: (hasPhoto: boolean) => void;
}

export interface PhotoToPieceFlowHandle {
  /** Opens the phone's photo picker. Call from a tap handler. */
  openPicker: () => void;
}

export const PhotoToPieceFlow = forwardRef<PhotoToPieceFlowHandle, Props>(({ sku, onPhotoChange }, ref) => {
  const { toast } = useToast();
  const cart = useOriginalsCart();
  const fileRef = useRef<HTMLInputElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const pendingTweakRef = useRef<string | null>(null);
  useImperativeHandle(ref, () => ({ openPicker: () => fileRef.current?.click() }), []);
  const { reviews } = useOriginalsReviews();
  const topReview = reviews[0];

  const progressVariant = useMemo(() => getVariant("render_progress"), []);
  const revealVariant = useMemo(() => getVariant("reveal_screen"), []);
  const waitingLines = EXPERIMENTS.render_progress[progressVariant];
  const reveal = EXPERIMENTS.reveal_screen[revealVariant];

  const [photo, setPhoto] = useState<{ dataUrl: string; name: string } | null>(null);
  useEffect(() => { onPhotoChange?.(Boolean(photo)); }, [photo, onPhotoChange]);
  const [heading, setHeading] = useState("");
  const [footnote, setFootnote] = useState("");
  const [mode, setMode] = useState<"photo" | "template">(sku.photo ? "photo" : "template");
  const [optionsOpened, setOptionsOpened] = useState(!sku.photo);
  // Name, date and colour stay open once a photo is uploaded — shoppers
  // shouldn't have to hunt for them.
  const showOptions = optionsOpened || !!photo;
  const setShowOptions = setOptionsOpened;
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);
  const [preview, setPreview] = useState<{ url: string; id: string | null; remaining: number } | null>(null);
  // Every render made for this photo in this session, so buyers can flip back
  // to an earlier version they preferred. Whichever is showing gets made.
  const [versions, setVersions] = useState<{ url: string; id: string | null; remaining: number }[]>([]);
  const versionIdx = preview ? versions.findIndex((v) => v.url === preview.url) : -1;
  
  const [showTweak, setShowTweak] = useState(false);
  const [tweak, setTweak] = useState("");
  const [tweakDetails, setTweakDetails] = useState<{ heading: string; footnote: string } | null>(null);
  const editHeading = mode === "photo" ? heading : values.heading || "";
  const editFootnote = mode === "photo" ? footnote : values.footnote || "";
  const letteringChanged = tweakDetails !== null &&
    (editHeading !== tweakDetails.heading || editFootnote !== tweakDetails.footnote);
  const [basketOpen, setBasketOpen] = useState(false);
  // Bounded iteration: two adjustments max, then the piece is the piece.
  const MAX_TWEAKS = 2;
  const [tweakCount, setTweakCount] = useState(0);
  const [refining, setRefining] = useState(false);
  const [colorKey, setColorKey] = useState<string>(COLORS[0].key);
  const colorPickedRef = useRef(false);
  // Petite is pre-picked the moment a preview appears (see below); shoppers can
  // change it but never have to.
  const [sizeKey, setSizeKey] = useState<string | null>(null);
  const [secondCopy, setSecondCopy] = useState(false);
  const sizeRef = useRef<HTMLDivElement | null>(null);
  const recoveryRef = useRef<HTMLDivElement | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [razorpayOpen, setRazorpayOpen] = useState(false);
  const [savedCheckout, setSavedCheckout] = useState(false);
  const [savedSecret, setSavedSecret] = useState<string | null>(null);
  const [savedLoading, setSavedLoading] = useState(false);
  const checkoutRef = useRef<HTMLDivElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [restored, setRestored] = useState(false);
  const payingRef = useRef(false);

  // Scroll only after React has mounted the checkout summary and its ref.
  useEffect(() => {
    if (!razorpayOpen && !clientSecret) return;
    const timer = window.setTimeout(() => {
      checkoutRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [razorpayOpen, clientSecret]);


  // ---- Draft persistence: never lose an upload or a render on reload/back ----
  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams(window.location.search);
    const savedToken = qs.get("saved");
    const accountPreviewId = qs.get("preview");
    void loadDraft(sku.slug).then(async (d) => {
      if (cancelled) return;
      if (d) {
        if (d.photo) setPhoto(d.photo);
        if (d.mode) setMode(d.mode);
        if (d.heading) setHeading(d.heading);
        if (d.footnote) setFootnote(d.footnote);
        if (d.values) setValues(d.values);
        if (d.colorKey) { setColorKey(d.colorKey); colorPickedRef.current = true; }
        // A returning visitor who saved a name/date should see those fields
        // expanded, not hidden behind the "+ Add" toggle.
        if (d.heading || d.footnote || (d.values && Object.keys(d.values).length)) setShowOptions(true);
        if (d.sizeKey && sku.sizes.some((s) => s.key === d.sizeKey)) setSizeKey(d.sizeKey);
        if (d.preview) { setPreview(d.preview); setVersions([d.preview]); }
      }
      // Opened from the "Email me my preview" link or "Your previews": reopen that exact preview.
      if (savedToken || accountPreviewId) {
        const url = new URL(window.location.href);
        url.searchParams.delete("saved");
        url.searchParams.delete("preview");
        window.history.replaceState(window.history.state, "", url.toString());
        try {
          const { data } = savedToken
            ? await supabase.functions.invoke("originals-preview-email", {
                body: { action: "restore", token: savedToken },
              })
            : await supabase.functions.invoke("originals-my-previews", {
                body: { action: "restore", previewId: accountPreviewId },
              });
          if (!cancelled && data?.previewId && data.skuSlug === sku.slug && d?.preview?.id !== data.previewId) {
            const p = { url: String(data.previewUrl), id: String(data.previewId), remaining: 0 };
            if (!data.sourceImageUrl) setPhoto(null);
            setMode(data.mode === "template" ? "template" : "photo");
            setHeading(data.heading || "");
            setFootnote(data.footnote || "");
            if (data.heading || data.footnote) setShowOptions(true);
            if (data.colorKey && COLORS.some((c) => c.key === data.colorKey)) {
              setColorKey(data.colorKey);
              colorPickedRef.current = true;
            }
            if (data.sizeKey && sku.sizes.some((s) => s.key === data.sizeKey)) setSizeKey(data.sizeKey);
            setPreview(p);
            setVersions([p]);
          }
          // Restore the original photo whenever this device doesn't already hold it
          // (also when the on-device draft has the same preview but lost the photo),
          // so "Re-render with this change" works on a reopened preview.
          if (!cancelled && data?.previewId && data.skuSlug === sku.slug && data.sourceImageUrl
              && !(d?.photo && d?.preview?.id === data.previewId)) {
            try {
              const res = await fetch(String(data.sourceImageUrl));
              if (!res.ok) throw new Error("photo fetch failed");
              const blob = await res.blob();
              const dataUrl = await new Promise<string>((resolve, reject) => {
                const fr = new FileReader();
                fr.onload = () => resolve(String(fr.result));
                fr.onerror = () => reject(new Error("read failed"));
                fr.readAsDataURL(blob);
              });
              if (!cancelled) setPhoto({ dataUrl, name: "pet photo" });
            } catch { /* photo stays empty; a tweak will ask to re-upload */ }
          }
          if (!cancelled && data?.previewId) {
            trackExperiment("reveal_screen", getVariant("reveal_screen"), savedToken ? "email_return" : "account_return", { skuSlug: sku.slug });
            window.setTimeout(() => revealRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
          }
        } catch { /* fall back to whatever the draft had */ }
      }
      if (!cancelled) setRestored(true);
    });
    return () => { cancelled = true; };
  }, [sku.slug]);

  useEffect(() => {
    if (!restored) return;
    const hasAnything = photo || preview || heading || footnote || Object.keys(values).length;
    if (!hasAnything) return;
    const id = window.setTimeout(() => {
      void saveDraft({
        skuSlug: sku.slug,
        savedAt: Date.now(),
        mode,
        photo,
        heading,
        footnote,
        values,
        colorKey,
        sizeKey,
        preview,
      });
    }, 400);
    return () => window.clearTimeout(id);
  }, [restored, sku.slug, mode, photo, heading, footnote, values, colorKey, sizeKey, preview]);

  // Back button should step out of the payment panel, not off the page.
  useEffect(() => {
    const open = razorpayOpen || Boolean(clientSecret);
    if (!open) return;
    window.history.pushState({ nyzoraCheckout: true }, "");
    const onPop = () => {
      setRazorpayOpen(false);
      setClientSecret(null);
      requestAnimationFrame(() => revealRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Don't rewind while we're handing off to the payment window.
      if (!payingRef.current && window.history.state?.nyzoraCheckout) window.history.back();
    };

  }, [razorpayOpen, clientSecret]);

  // Pressing Back after seeing a preview asks the optional "What's holding
  // you back?" question once, instead of leaving straight away. A second
  // Back (or "Leave") goes on as normal. Closing the tab is never blocked.
  const [leaveAskOpen, setLeaveAskOpen] = useState(false);
  const [leaveAsked, setLeaveAsked] = useState(false);
  const previewRef = useRef(preview);
  previewRef.current = preview;
  const leaveGuardRef = useRef(false);
  const [hasPreview, setHasPreview] = useState(false);
  useEffect(() => { if (preview) setHasPreview(true); }, [preview]);
  useEffect(() => {
    if (!hasPreview || leaveGuardRef.current || holdbackDone()) return;
    leaveGuardRef.current = true;
    window.history.pushState({ nyzoraHoldback: true }, "");
    const onPop = () => {
      const st = window.history.state;
      // Still on our own entries (e.g. Back just closed the payment panel).
      if (st?.nyzoraHoldback || st?.nyzoraCheckout) return;
      window.removeEventListener("popstate", onPop);
      if (!previewRef.current || holdbackDone() || payingRef.current) {
        window.history.back();
        return;
      }
      markHoldbackDone();
      setLeaveAsked(true);
      setLeaveAskOpen(true);
      trackExperiment("reveal_screen", revealVariant, "holdback_shown", { skuSlug: sku.slug, metadata: { via: "back" } });
    };
    window.addEventListener("popstate", onPop);
    // Listener lives until it fires or the page unmounts; refining, flipping
    // versions or starting over must not drop it (the dummy entry stays).
    return () => {
      window.removeEventListener("popstate", onPop);
      leaveGuardRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPreview]);




  const selectedSize = sku.sizes.find((s) => s.key === sizeKey) ?? sku.sizes[1] ?? sku.sizes[0];
  // Mid size is our silent head start — checked the moment the render lands.
  const defaultSizeKey = (sku.sizes[1] ?? sku.sizes[0])?.key ?? null;
  // Prices are confirmed against a real manufacturing quote for the chosen size.
  const { priceFor: quotedPriceFor, gramsFor, unprintable, checkFor, renderRejected } = useOriginalsQuotes(
    sku.slug,
    preview?.id ?? null,
    sizeKey,
    defaultSizeKey,
  );
  // During the Christmas offer, fixed-price pet pieces always show the offer
  // price (the server charges the same), even if an older quote said list.
  const priceFor = (key: string, listUsd: number) =>
    holidayOffUsd(sku.slug) > 0 ? salePrice(sku.slug, listUsd) : quotedPriceFor(key, listUsd);
  const selectedPrice = priceFor(selectedSize.key, selectedSize.price);
  // The print check runs silently in the background. It never makes the buyer
  // wait — checkout is only ever stopped by a size we've *proven* unmakeable.



  const displayName =
    mode === "photo"
      ? heading.trim()
      : (values.heading || "").trim();

  useEffect(() => {
    trackExperiment("render_progress", progressVariant, "flow_view", { skuSlug: sku.slug });
    trackExperiment("reveal_screen", revealVariant, "flow_view", { skuSlug: sku.slug });
    trackViewContent(sku.slug, sku.price);
  }, [progressVariant, revealVariant, sku.slug, sku.price]);


  useEffect(() => {
    if (!loading) return;
    setLineIndex(0);
    const id = setInterval(() => setLineIndex((i) => Math.min(i + 1, waitingLines.length - 1)), 4500);
    return () => clearInterval(id);
  }, [loading, waitingLines.length]);

  // Pre-pick the entry size once a preview exists so the price and checkout
  // button sit right under the preview — visitors can still change it.
  useEffect(() => {
    if (preview && !sizeKey && sku.sizes[0]) setSizeKey(sku.sizes[0].key);
  }, [preview, sizeKey, sku.sizes]);

  // A session is priced for one size/preview — drop it if either changes.
  useEffect(() => {
    setClientSecret(null);
  }, [sizeKey, preview?.id, cart.count, cart.total]);

  const pickFile = useCallback(async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      toast({ title: "Use a JPG, PNG or WebP photo", variant: "destructive" });
      return;
    }
    if (file.size > MAX_BYTES) {
      toast({ title: "That photo is over 25 MB", description: "Try a smaller one.", variant: "destructive" });
      return;
    }
    const dataUrl = await preparePhotoDataUrl(file);
    setPhoto({ dataUrl, name: file.name });
    // A fresh photo picked while a preview shows (not for a re-render) starts a new preview.
    if (!pendingTweakRef.current) { setPreview(null); setShowTweak(false); setTweak(""); }
    // Bring the "See it made" button into view, e.g. after picking from the page's top button.
    requestAnimationFrame(() => {
      const btn = goRef.current;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) btn.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    // Default the colour to the pet's coat unless the shopper already chose one.
    if (!colorPickedRef.current) {
      const suggested = await suggestColorFromPhoto(dataUrl);
      if (suggested) setColorKey(suggested);
    }

    trackExperiment("render_progress", progressVariant, "photo_selected", { skuSlug: sku.slug });
  }, [toast]);

  const generate = async (tweakText = "", overrideColor?: string) => {
    if (mode === "photo" && (!sku.photo || !photo)) {
      // A reopened preview whose photo couldn't be restored must say so —
      // silently doing nothing looks like a broken button.
      if (tweakText.trim() && sku.photo) {
        // Ask for the photo right here and apply the change once it's picked.
        pendingTweakRef.current = tweakText;
        fileRef.current?.click();
        toast({
          title: "Choose your pet's photo once more",
          description: "We'll apply your change as soon as it's picked — your current preview stays as it is.",
        });
      }
      return;
    }
    const activeColor = overrideColor ?? colorKey;
    const workingPreview = preview;
    const workingColor = colorKey;
    const isTweak = Boolean(tweakText.trim());
    const isRefine = isTweak || Boolean(overrideColor);
    if (isRefine) {
      setRefining(true);
    } else {
      setLoading(true);
      setPreview(null);
    }
    const startedAt = Date.now();
    setErrorMsg(null);
    trackExperiment("render_progress", progressVariant, "generate_start", { skuSlug: sku.slug });
    try {
      const personalization = mode === "photo" ? { heading, footnote } : values;
      const basePrompt =
        mode === "photo" && sku.photo
          ? sku.photo.promptTemplate({ heading, footnote })
          : sku.promptTemplate(values);
      const withColor = `${basePrompt}${colorClause(activeColor)}`;
      // The function appends the revision after its mandatory product rules so
      // a long base prompt cannot truncate the customer's requested change.
      const prompt = withColor;
      const { data, error } = await supabase.functions.invoke("originals-preview", {
        body: {
          skuSlug: sku.slug,
          prompt,
          personalization: {
            ...personalization,
            color: activeColor,
            colorLabel: findOriginalsColor(activeColor).label,
            filament: findOriginalsColor(activeColor).filament,
            filamentId: findOriginalsColor(activeColor).filamentId,
            ...(isTweak ? { tweak: tweakText.trim() } : {}),
          },
          ...(mode === "photo" && photo ? { sourceImage: photo.dataUrl } : {}),
          ...(isRefine && workingPreview?.id ? { revisionOf: workingPreview.id } : {}),
        },
      });
      if (error) throw new Error(await readFnError(error, "We couldn't render that one. Try a clearer photo."));
      if (typeof data?.previewUrl !== "string" || !data.previewUrl) throw new Error("That change couldn't be made. Please try again.");
      // A revision like "Name is Hampton" renames the pet on the server; keep
      // the name box in step so it matches the render and the lettering.
      if (mode === "photo" && typeof data?.heading === "string" && data.heading !== heading) {
        setHeading(data.heading);
      }
      const next = { url: data.previewUrl, id: data.previewId ?? null, remaining: data.remaining ?? 0 };
      setColorKey(activeColor);
      setPreview(next);
      setTweakDetails(null);
      setVersions((prev) => (isRefine ? [...prev, next] : [next]));
      if (isTweak) {
        setShowTweak(false);
        setTweak("");
        setTweakCount((n) => n + 1);
        trackExperiment("reveal_screen", revealVariant, "tweak_success", { skuSlug: sku.slug });
      }
      trackExperiment("render_progress", progressVariant, "generate_success", {
        skuSlug: sku.slug,
        metadata: { seconds: Math.round((Date.now() - startedAt) / 1000) },
      });
      trackExperiment("reveal_screen", revealVariant, "reveal_view", { skuSlug: sku.slug });
      trackCustomize(sku.slug);

      setTimeout(() => revealRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    } catch (e) {
      const raw = (e as Error).message || "";
      // Photo rejections (no pet, explicit) and preview limits are the system
      // working as intended — log them separately so the outage alert only
      // fires on genuine render failures.
      const recovery = previewRecovery(raw, Boolean(workingPreview));
      trackExperiment("render_progress", progressVariant, recovery.rejected ? "generate_rejected" : "generate_error", {
        skuSlug: sku.slug, metadata: { reason: recovery.reason, revision: isRefine, keptPreview: Boolean(workingPreview) },
      });
      if (workingPreview) {
        setPreview(workingPreview);
        setColorKey(workingColor);
        setShowTweak(false);
        setLimitReached(recovery.limit);
        setErrorMsg(recovery.keptPreviewMessage);
        requestAnimationFrame(() => recoveryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        return;
      }
      if (recovery.redirect) {
        // Draft (photo, details, renders) is already saved, so it survives the round trip.
        toast({ title: "Sign in to keep going", description: "Your photo and previews are saved." });
        const returnTo = window.location.pathname + window.location.search;
        window.location.href = `/auth?returnTo=${encodeURIComponent(returnTo)}`;
        return;
      }
      const isLimit = recovery.limit;
      setLimitReached(isLimit);
      setErrorMsg(
        isLimit
          ? "You've used your free previews for today. They reset in 24 hours — or order now and we'll send your render for approval before anything is printed."
          : raw || "We couldn't render that one. Try a clearer, well-lit photo of their face."
      );
      toast({ title: "Couldn't make that one", description: raw, variant: "destructive" });
    } finally {
      setLoading(false);
      setRefining(false);
    }
  };

  const currentLine = () => ({
    skuSlug: sku.slug,
    sizeKey: sizeKey ?? selectedSize.key,
    sizeLabel: selectedSize.label,
    price: selectedPrice,
    productName: sku.name ?? "Nyzora Original",
    previewId: preview?.id ?? null,
    previewUrl: preview?.url ?? null,
    personName: displayName || undefined,
    ...(secondCopy ? { secondCopy: true, quantity: 2 } : {}),
  });

  // A re-render asked for the photo again: run it once the photo is back.
  useEffect(() => {
    const t = pendingTweakRef.current;
    if (!t || !photo || !preview) return;
    pendingTweakRef.current = null;
    void generate(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo]);

  const resetForAnother = () => {
    void clearDraft(sku.slug);
    setPreview(null);
    setClientSecret(null);
    setRazorpayOpen(false);
    setPhoto(null);
    setShowOptions(!sku.photo);
    setHeading("");
    setFootnote("");
    setValues({});
    setShowTweak(false);
    setTweak("");
    setTweakCount(0);
    setSecondCopy(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const addAnother = () => {
    if (!requireSize()) return;
    cart.add(currentLine());
    toast({ title: "Saved to your order", description: "It's in the order bar at the bottom of the screen — make another piece and pay for everything at once." });
    trackExperiment("reveal_screen", revealVariant, "add_to_cart", { skuSlug: sku.slug });
    resetForAnother();
  };

  // A size that passed the maker check while the chosen/default one didn't.
  const makeableSize = unprintable
    ? sku.sizes.find((s) => s.key !== sizeKey && checkFor(s.key).state === "confirmed") ?? null
    : null;

  // Shoppers aren't 3D modellers: when no size can be made we apply the
  // sturdier fix ourselves, once per photo. If that still fails, the only ask
  // is a different photo.
  const autoFixedRef = useRef<Set<string>>(new Set());
  const sizesStillChecking = sku.sizes.some((s) => checkFor(s.key).state === "checking");
  const canAutoFix = autoFixedRef.current.size < 1 && tweakCount < MAX_TWEAKS;

  const changePhoto = (via: string) => {
    setPreview(null);
    setClientSecret(null);
    setPhoto(null);
    setShowTweak(false);
    setTweak("");
    autoFixedRef.current = new Set();
    trackExperiment("reveal_screen", revealVariant, "change_photo", { skuSlug: sku.slug, metadata: { via } });
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Open within the tap itself — iPhone Safari blocks pickers opened after a delay.
    fileRef.current?.click();
  };

  const runAutoFix = () => {
    if (!preview?.id) return;
    autoFixedRef.current.add(preview.id);
    trackExperiment("reveal_screen", revealVariant, "auto_fix", { skuSlug: sku.slug });
    void generate(
      "Make it sturdier for production: thicker, chunkier ears, tail and paws blended into the body, no thin or spread-out parts, solid base. Keep the pet's likeness and pose.",
    );
  };

  useEffect(() => {
    if (!unprintable || makeableSize || sizesStillChecking || refining || loading) return;
    if (!preview?.id || autoFixedRef.current.has(preview.id) || !canAutoFix) return;
    runAutoFix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unprintable, makeableSize, sizesStillChecking, refining, loading, preview?.id, canAutoFix]);

  /** The "can't be made" button always does something useful — never a dead end. */
  const fixUnprintable = () => {
    if (makeableSize) {
      setSizeKey(makeableSize.key);
      trackExperiment("reveal_screen", revealVariant, "size_select", { skuSlug: sku.slug, metadata: { sizeKey: makeableSize.key, via: "unprintable_fix" } });
      return;
    }
    if (canAutoFix) {
      runAutoFix();
      return;
    }
    if (mode === "photo") changePhoto("unprintable_fix");
  };

  const secondCopyPrice = secondCopyFor(sku.slug, selectedPrice);
  const basketLines = [
    ...cart.items.map(cartCheckoutLine),
    { skuSlug: sku.slug, sizeKey: sizeKey ?? selectedSize.key, previewId: preview?.id ?? null, quantity: 1, secondCopy },
  ];
  const basketCount = cart.count + 1 + (secondCopy ? 1 : 0);
  const basketTotal = cart.total + selectedPrice + (secondCopy ? secondCopyPrice : 0);

  const requireSize = () => {
    if (sizeKey) return true;
    toast({ title: "Pick a size first", description: "Choose the size you'd like and we'll confirm the price." });
    sizeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  };

  const checkout = async () => {
    if (!requireSize()) return;
    setCheckingOut(true);
    trackExperiment("reveal_screen", revealVariant, "checkout_click", {
      skuSlug: sku.slug,
      metadata: { sizeKey, price: selectedPrice, pieces: basketCount, version: versionIdx + 1, versions: versions.length },
    });
    trackInitiateCheckout(sku.slug, basketTotal, basketCount);

    if (PAYMENT_PROVIDER === "razorpay") {
      setRazorpayOpen(true);
      setCheckingOut(false);
      trackExperiment("reveal_screen", revealVariant, "checkout_opened", { skuSlug: sku.slug });
      return;
    }
    try {
      const { data, error } = await supabase.functions.invoke("originals-checkout", {
        body: {
          items: basketLines,
          returnUrl: `${window.location.origin}/originals/checkout/return`,
          environment: getStripeEnvironment(),
        },
      });
      if (error) throw new Error(await readFnError(error, "Checkout is temporarily unavailable."));
      if (!data?.clientSecret) throw new Error("Checkout is temporarily unavailable.");
      trackExperiment("reveal_screen", revealVariant, "checkout_opened", { skuSlug: sku.slug });
      setClientSecret(data.clientSecret);
      setCheckingOut(false);
    } catch (e) {
      toast({ title: "Checkout didn't open", description: (e as Error).message, variant: "destructive" });
      setCheckingOut(false);
    }
  };

  // Pay for the saved pieces only — no need to finish (or keep) the current piece.
  const checkoutSaved = async () => {
    if (!cart.items.length) return;
    trackExperiment("reveal_screen", revealVariant, "checkout_click", {
      skuSlug: sku.slug,
      metadata: { pieces: cart.count, price: cart.total, savedOnly: true },
    });
    trackInitiateCheckout(sku.slug, cart.total, cart.count);
    if (PAYMENT_PROVIDER === "razorpay") {
      setSavedCheckout(true);
      return;
    }
    setSavedLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("originals-checkout", {
        body: {
          items: cart.items.map(cartCheckoutLine),
          returnUrl: `${window.location.origin}/originals/checkout/return`,
          environment: getStripeEnvironment(),
        },
      });
      if (error) throw new Error(await readFnError(error, "Checkout is temporarily unavailable."));
      if (!data?.clientSecret) throw new Error("Checkout is temporarily unavailable.");
      setSavedSecret(data.clientSecret);
      setSavedCheckout(true);
    } catch (e) {
      toast({ title: "Checkout didn't open", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSavedLoading(false);
    }
  };

  return (
    <div className="border border-foreground/15 bg-muted/10">
      {/* ---- Step 1: the photo ---- */}
      {/* Always mounted: the page's top button and re-render ask open it even while a preview shows. */}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = ""; }}
      />
      {!preview && (
        <div className="p-4 md:p-6">
          <p className="text-[11px] tracking-[0.3em] uppercase text-muted-foreground">
            {mode === "photo" ? "Make it from your photo" : "Make it from a template"}
          </p>
          <h2 className="mt-2 text-xl md:text-2xl font-light tracking-tight">
            {mode === "photo" ? "Upload one photo. See it come to life." : "Fill in the details. See it come to life."}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Free, in about a minute. No account, no card — you only pay if you love it.
          </p>
          <p className="mt-3 border border-border bg-background px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            {holidayOffUsd(sku.slug) > 0 && <span className="block font-medium text-foreground">{HOLIDAY_OFFER.label}</span>}
            {sku.sizes.map((s) => (
              <span key={s.key} className="text-foreground">{s.label} <OfferPrice regular={s.price} price={salePrice(sku.slug, s.price)} /> · </span>
            ))}free US shipping · ships in 7–8 business days · you see the preview before you pay
          </p>

          {mode === "photo" && sku.photo && (
          <>
           <Button
            type="button"
             variant="outline"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); void pickFile(e.dataTransfer.files?.[0]); }}
             className="mt-4 h-auto w-full min-w-0 whitespace-normal rounded-none border-dashed border-foreground/25 bg-background p-0 font-normal hover:border-foreground/50 hover:bg-background"
          >
            {photo ? (
              <div className="flex items-center gap-4 p-4 text-left">
                <img src={photo.dataUrl} alt="Your uploaded photo" className="h-20 w-20 object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">Your photo</p>
                  <p className="text-xs text-muted-foreground">Tap to choose a different photo</p>
                </div>
                <span
                  role="button"
                  aria-label="Remove photo"
                  title="Remove photo"
                  onClick={(e) => { e.stopPropagation(); setPhoto(null); if (fileRef.current) fileRef.current.value = ""; }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center border border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </span>
              </div>
            ) : (
               <div className="flex w-full min-w-0 flex-col items-center gap-2 px-4 py-5 md:py-10">
                <Camera className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm">{sku.photo.label}</span>
                <span className="max-w-full text-center text-xs leading-relaxed text-muted-foreground sm:max-w-[18rem]">{sku.photo.hint}</span>
              </div>
            )}
           </Button>

          <PhotoPrivacyNotice className="mt-3" />
           {!showOptions && (
             <Button type="button" variant="link" onClick={() => setShowOptions(true)} className="mt-2 h-auto max-w-full whitespace-normal p-0 text-left text-xs text-muted-foreground">
               <Plus className="mr-1 h-3 w-3" /> Add a name, date or colour before previewing
             </Button>
           )}
          </>
          )}

          {mode === "photo" && showOptions && (
          <div className="mt-4 grid grid-cols-2 gap-3">

            <div>
              <Label htmlFor="heading" className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
                Heading (optional)
              </Label>
              <Input id="heading" className="mt-2 rounded-none" placeholder="MILO" maxLength={HEADING_MAX}
                value={heading} onChange={(e) => setHeading(e.target.value)} />
              <p className="mt-1 text-[10px] text-muted-foreground tabular-nums">
                Leave blank for a clean plinth · {heading.length}/{HEADING_MAX}
              </p>
            </div>
            <div>
              <Label htmlFor="footnote" className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
                Footnote (optional)
              </Label>
              <Input id="footnote" className="mt-2 rounded-none" placeholder="2014 — 2024" maxLength={FOOTNOTE_MAX}
                value={footnote} onChange={(e) => setFootnote(e.target.value)} />
              <p className="mt-1 text-[10px] text-muted-foreground tabular-nums">
                A date or short line · {footnote.length}/{FOOTNOTE_MAX}
              </p>
            </div>
          </div>
          )}

          {mode !== "photo" && (
          <div className="mt-4 space-y-3">

            {sku.fields.map((f) => (
              <div key={f.key}>
                <Label htmlFor={f.key} className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
                  {f.label}
                </Label>
                {f.options ? (
                  <select
                    id={f.key}
                    className="mt-2 h-10 w-full rounded-none border border-input bg-background px-3 text-sm"
                    value={values[f.key] || ""}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  >
                    <option value="">{f.placeholder}</option>
                    {f.options.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id={f.key}
                    className="mt-2 rounded-none"
                    placeholder={f.placeholder}
                    maxLength={f.maxLength}
                    value={values[f.key] || ""}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  />
                )}
                {(f.hint || f.maxLength) && !f.options && (
                  <p className="mt-1 text-[10px] text-muted-foreground tabular-nums">
                    {f.hint}
                    {f.maxLength ? ` · ${(values[f.key] || "").length}/${f.maxLength}` : ""}
                  </p>
                )}
              </div>
            ))}
          </div>
          )}

          {(mode !== "photo" || showOptions) && (
          <div className="mt-4">

            <p className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">Colour</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {COLORS.map((c) => {
                const active = c.key === colorKey;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => { colorPickedRef.current = true; setColorKey(c.key); }}
                    aria-pressed={active}
                    className={`flex items-center gap-2 border px-2.5 py-1.5 text-xs transition-colors ${active ? "border-foreground" : "border-border hover:border-foreground/40"}`}
                  >
                    <span
                      className="h-4 w-4 border border-foreground/20"
                      style={{ backgroundColor: c.swatch }}
                      aria-hidden
                    />
                    {c.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Made in one solid colour — pick the one that suits your space.
            </p>
          </div>
          )}


          <Button
            ref={goRef}
            size="lg"
            className="mt-5 w-full rounded-none h-12"
            disabled={loading}
            onClick={() => {
              // No photo yet: this button opens the photo picker instead of doing nothing.
              if (mode === "photo" && !photo) {
                fileRef.current?.click();
                return;
              }
              void generate();
            }}
          >
            {loading ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {waitingLines[lineIndex]}</>
            ) : mode === "photo" && !photo ? (
              <><Camera className="mr-2 h-4 w-4" /> Choose a photo to start</>
            ) : (
              <>See {displayName || "it"} made — free <ArrowRight className="ml-2 h-4 w-4" /></>
            )}
          </Button>
          {errorMsg && (
            <div className="mt-3 border border-foreground/20 bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
              {errorMsg}
              {limitReached && (
                <a
                  href="#collection"
                  className="mt-2 block underline underline-offset-4 text-muted-foreground hover:text-foreground"
                >
                  See the finished pieces in the meantime
                </a>
              )}
            </div>
          )}
          {sku.photo && (
            <button
              type="button"
              onClick={() => setMode(mode === "photo" ? "template" : "photo")}
              className="mt-3 w-full text-xs tracking-[0.15em] uppercase text-muted-foreground hover:text-foreground underline underline-offset-4"
            >
              {mode === "photo" ? "No photo handy? Use a template instead" : "Use my own photo instead"}
            </button>
          )}
          {loading && (
            <p role="status" className="mt-4 text-center text-xs text-muted-foreground">
              Making your piece from your photo…
            </p>
          )}
        </div>
      )}

      {/* ---- Step 2: the reveal ---- */}
      {preview && (
        <div ref={revealRef} className="p-5 md:p-6">
          <p className="text-[11px] tracking-[0.3em] uppercase text-muted-foreground">{reveal.eyebrow}</p>
          <h2 className="mt-2 text-2xl font-light tracking-tight">
            {reveal.headline(displayName || "your piece")}
          </h2>

           <div className="mt-4">
             <div className="border border-border bg-muted/20">
              <div className="relative">
                <img
                  src={preview.url}
                  alt="Your personalized piece"
                  className={`w-full object-contain transition ${refining || renderRejected ? "opacity-30 blur-[3px]" : ""}`}
                />
                {mode === "photo" && photo && (
                  <figure className="absolute left-2 top-2 w-[30%] max-w-[140px] border border-border bg-background p-1 shadow-sm">
                    <img src={photo.dataUrl} alt="Your original photo" className="aspect-square w-full object-cover" />
                    <figcaption className="mt-1 text-center text-[10px] tracking-[0.15em] uppercase text-muted-foreground">
                      Your photo
                    </figcaption>
                  </figure>
                )}
                {refining && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Adjusting your piece…
                  </div>
                )}
                {!refining && renderRejected && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/70 p-4 text-center">
                    <p className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
                      This one won't hold up
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Adjust one thing and we'll make you a new version.
                    </p>
                  </div>
                )}
              </div>
              {versions.length > 1 && versionIdx >= 0 && !refining && (
                <div className="flex items-center justify-center gap-4 border-t border-border py-1.5 text-xs text-muted-foreground">
                  <button
                    type="button"
                    aria-label="Previous version"
                    disabled={versionIdx === 0}
                    className="px-2 py-1 disabled:opacity-30 hover:text-foreground"
                    onClick={() => {
                      setPreview(versions[versionIdx - 1]);
                      trackExperiment("reveal_screen", revealVariant, "version_flip", { skuSlug: sku.slug, metadata: { to: versionIdx } });
                    }}
                  >‹</button>
                  <span className="tabular-nums">{versionIdx + 1} of {versions.length}</span>
                  <button
                    type="button"
                    aria-label="Next version"
                    disabled={versionIdx === versions.length - 1}
                    className="px-2 py-1 disabled:opacity-30 hover:text-foreground"
                    onClick={() => {
                      setPreview(versions[versionIdx + 1]);
                      trackExperiment("reveal_screen", revealVariant, "version_flip", { skuSlug: sku.slug, metadata: { to: versionIdx + 2 } });
                    }}
                  >›</button>
                </div>
              )}
            </div>
              <div className="mt-3 border border-border bg-background p-2 text-xs text-muted-foreground">
                <span>Your piece is made to order from this preview, in the colour you choose. Small differences from the preview are normal. {sku.photo ? "If it arrives damaged, or clearly isn't your pet, we remake it free." : "If it arrives damaged, or clearly isn't right, we remake it free."}</span>
              </div>
          <div className="mt-3">
            {!showTweak ? (
              <div className="flex flex-col gap-2">
                {unprintable ? null : (tweakCount < MAX_TWEAKS) ? (
                  <button
                    type="button"
                    disabled={refining}
                    onClick={() => {
                      setShowTweak(true);
                      setTweakDetails((current) => current ?? { heading: editHeading, footnote: editFootnote });
                      trackExperiment("reveal_screen", revealVariant, "tweak_open", { skuSlug: sku.slug });
                    }}
                    className="flex-1 border border-foreground/40 px-3 py-2.5 text-left text-sm hover:border-foreground disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <Wand2 className="h-4 w-4 shrink-0" />
                      Not quite right? Change something — free
                    </span>
                    <span className="mt-0.5 block pl-6 text-xs text-muted-foreground">
                      {sku.photo ? "Ears, pose, fur, the name" : "The lettering, layout, details"} — tell us and we'll redo it{tweakCount > 0 ? ` (${MAX_TWEAKS - tweakCount} left)` : ""}.
                    </span>
                  </button>
                ) : (
                  <p className="text-xs tracking-[0.15em] uppercase text-muted-foreground/70">
                    This is the one
                  </p>
                )}
                {mode === "photo" && (
                  <button
                    type="button"
                    disabled={refining}
                    onClick={() => changePhoto("reveal_link")}
                    className="self-start text-xs tracking-[0.15em] uppercase text-muted-foreground/70 hover:text-foreground underline underline-offset-4"
                  >
                    Use a different photo
                  </button>
                )}
              </div>
            ) : (
              <div className="border border-border p-4">
                <p className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
                  Tell us what to change
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="tweak-heading" className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">Heading (optional)</Label>
                    <Input id="tweak-heading" className="mt-2 rounded-none" placeholder="MILO"
                      maxLength={mode === "photo" ? HEADING_MAX : sku.fields.find((f) => f.key === "heading")?.maxLength ?? HEADING_MAX}
                      disabled={refining} value={editHeading}
                      onChange={(e) => mode === "photo" ? setHeading(e.target.value) : setValues((v) => ({ ...v, heading: e.target.value }))} />
                  </div>
                  <div>
                    <Label htmlFor="tweak-footnote" className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">Footnote (optional)</Label>
                    <Input id="tweak-footnote" className="mt-2 rounded-none" placeholder="2014 — 2024"
                      maxLength={FOOTNOTE_MAX} disabled={refining} value={editFootnote}
                      onChange={(e) => mode === "photo" ? setFootnote(e.target.value) : setValues((v) => ({ ...v, footnote: e.target.value }))} />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {TWEAK_CHIPS[mode === "photo" ? "photo" : "template"].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setTweak((t) => (t.trim() ? `${t.trim()} ${chip}` : chip))}
                      className="border border-border px-3 py-1.5 text-xs hover:border-foreground/50"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <Textarea
                  className="mt-3 rounded-none"
                  rows={2}
                  maxLength={300}
                  placeholder="e.g. turn the head slightly to the left and make the name larger"
                  value={tweak}
                  onChange={(e) => setTweak(e.target.value)}
                />
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Button
                    className="h-auto min-h-10 flex-1 whitespace-normal rounded-none py-2.5"
                    disabled={(!tweak.trim() && !letteringChanged) || refining}
                    onClick={() => void generate(tweak.trim() || "Apply the supplied engraving details. Keep the pet, pose, layout and colour unchanged.")}
                  >
                    {refining ? <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4 shrink-0" />}
                    {refining ? "Adjusting…" : "Re-render with this change"}
                  </Button>
                  <Button
                    variant="outline"
                    className="shrink-0 rounded-none"
                    disabled={refining}
                    onClick={() => { setShowTweak(false); setTweak(""); }}
                  >
                    Cancel
                  </Button>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Keeps your photo and details — only the change you describe is applied.
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground/80">
                  Your current preview is kept — you can flip back to it anytime.
                </p>
              </div>
            )}
          </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Sending this to someone you'd gift it to? Share the preview.
            </p>
            <PreviewShareButton
              previewUrl={preview.url}
              pieceName={displayName}
              skuSlug={sku.slug}
              onShared={() => trackExperiment("reveal_screen", revealVariant, "share", { skuSlug: sku.slug })}
            />
          </div>

          <div className="mt-5" ref={sizeRef}>
            <p className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
              {sizeKey ? reveal.sizePrompt : "Choose your size to continue"}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {sku.sizes.map((s) => {
                const active = s.key === sizeKey;
                const state = checkFor(s.key).state;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => { setSizeKey(s.key); trackExperiment("reveal_screen", revealVariant, "size_select", { skuSlug: sku.slug, metadata: { sizeKey: s.key, price: priceFor(s.key, s.price) } }); }}
                    className={`border p-3 text-left transition-colors ${state === "unprintable" ? "border-destructive/40 opacity-60" : active ? "border-foreground bg-foreground/5" : sizeKey ? "border-border hover:border-foreground/40" : "border-foreground/30 hover:border-foreground/60"}`}
                  >
                    <span className="block text-sm">{s.label}</span>
                    <span className="block text-xs text-muted-foreground">{s.size}</span>
                    {actualWeightLabel(gramsFor(s.key), sku.slug, s.key) && (
                      <span className="block text-[11px] text-muted-foreground/80">
                        {actualWeightLabel(gramsFor(s.key), sku.slug, s.key)}
                      </span>
                    )}
                    <OfferPrice className="mt-1 block text-sm" regular={s.price} price={priceFor(s.key, s.price)} />

                    {state === "unprintable" && (
                      <span className="mt-1 block text-[10px] tracking-[0.1em] uppercase text-destructive">
                        Not available
                      </span>
                    )}
                    {s.note && <span className="mt-1 block text-[10px] tracking-[0.1em] uppercase text-muted-foreground">{s.note}</span>}
                  </button>
                );
              })}
            </div>
            {/* Real finished-piece photos are all pet busts — only show them on pet (photo-based) pieces. */}
            {sku.photo && (
              <RealPieceInColour colorKey={colorKey} sizeLabel={selectedSize.label} price={selectedPrice} regular={selectedSize.price} />
            )}
          </div>

          {unprintable && (
            <div className="mt-4 border border-destructive/40 bg-destructive/5 p-3">
              <p className="text-[11px] tracking-[0.2em] uppercase text-destructive">
                {makeableSize
                  ? "Not available in this size"
                  : refining || sizesStillChecking || canAutoFix
                    ? "Making it sturdier for you"
                    : "Please try a different photo"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {makeableSize
                  ? `This shape holds up best at the ${makeableSize.label} size. Choose ${makeableSize.label} to continue.`
                  : refining || sizesStillChecking || canAutoFix
                    ? "A few thin parts wouldn't hold up when made. We're automatically making a sturdier version and re-checking it — nothing for you to do."
                    : "This photo's pose has parts too delicate to make. A clear, front-facing photo of your pet usually works — your preview is free."}
              </p>
            </div>
          )}




          <div>
            {clientSecret || razorpayOpen ? (
              <div className="mt-5 border-t border-border pt-5">
                <div ref={checkoutRef} className="flex scroll-mt-20 items-start justify-between gap-3 md:scroll-mt-24">
                  <p className="min-w-0 text-sm font-semibold text-foreground">
                    Secure checkout · {basketCount === 1 ? selectedSize.label : `${basketCount} pieces`} · ${basketTotal}
                  </p>
                  <button
                    type="button"
                    onClick={() => { setClientSecret(null); setRazorpayOpen(false); }}
                    className="text-[11px] tracking-[0.15em] uppercase text-muted-foreground hover:text-foreground"
                  >
                    Change
                  </button>
                </div>

                {cart.items.length > 0 && (
                  <div className="mt-4 border border-border">
                    <p className="border-b border-border px-3 py-2 text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
                      Also in this order
                    </p>
                    {cart.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 border-b border-border/60 px-3 py-2 last:border-b-0">
                        {item.previewUrl && (
                          <img src={item.previewUrl} alt="" className="h-12 w-12 border border-border object-contain" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">
                            {item.productName}
                            {item.personName ? ` · ${item.personName}` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">{item.sizeLabel} × {item.quantity}{item.secondCopy ? " · 2nd copy 35% off" : ""}</p>
                        </div>
                        <span className="text-sm tabular-nums">${cartLineTotal(item)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-4 border border-border bg-secondary/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                  <p className="text-foreground">{shippingPromise()}</p>
                  <p className="mt-1">Free remake if it's not right · Made to order in the USA · Packed safely, free US shipping</p>
                </div>

                <div className="mt-4">
                  {clientSecret ? (
                    <OriginalsCheckout key={clientSecret} clientSecret={clientSecret} />
                  ) : (
                    <RazorpayCheckout
                      stickyMobile
                      items={basketLines.map((l) => ({ ...l, quantity: l.quantity ?? 1 }))}
                      returnUrl={`${window.location.origin}/originals/checkout/return`}
                      totalUsd={basketTotal}
                      onCheckoutEvent={(event, metadata) => trackExperiment("reveal_screen", revealVariant, event, { skuSlug: sku.slug, metadata })}
                      onPaying={() => { payingRef.current = true; trackExperiment("reveal_screen", revealVariant, "payment_reached", { skuSlug: sku.slug, metadata: { price: basketTotal, pieces: basketCount } }); }}
                    />

                  )}
                </div>
                <Button type="button" variant="outline" size="lg"
                  className="mt-4 h-auto min-h-12 w-full whitespace-normal rounded-none py-2.5"
                  onClick={addAnother}>
                  <Plus className="mr-2 h-4 w-4 shrink-0" />
                  Add this piece & make another before paying
                </Button>
              </div>
            ) : (
              <>
                {cart.items.length > 0 && (
                  <div className="mt-5 border border-border">
                    <p className="border-b border-border px-3 py-2 text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
                      Also in this order
                    </p>
                    {cart.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 border-b border-border/60 px-3 py-2 last:border-b-0">
                        {item.previewUrl && (
                          <img src={item.previewUrl} alt="" className="h-12 w-12 border border-border object-contain" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">
                            {item.productName}
                            {item.personName ? ` · ${item.personName}` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">{item.sizeLabel}{item.secondCopy ? " · 2nd copy 35% off" : ""}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            className="h-7 w-7 border border-border text-sm hover:border-foreground/50"
                            onClick={() => cart.setQuantity(item.id, item.quantity - 1)}
                          >
                            −
                          </button>
                          <span className="w-6 text-center text-sm tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            className="h-7 w-7 border border-border text-sm hover:border-foreground/50 disabled:opacity-40"
                            disabled={item.secondCopy}
                            onClick={() => cart.setQuantity(item.id, item.quantity + 1)}
                          >
                            +
                          </button>
                        </div>
                        <span className="w-14 text-right text-sm tabular-nums">${cartLineTotal(item)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {cart.items.length > 0 && (
                  <p className="mt-5 border border-border bg-secondary/40 px-3 py-2 text-center text-xs tracking-[0.1em] uppercase text-muted-foreground">
                    {cart.count} {cart.count === 1 ? "piece" : "pieces"} saved · ${cart.total} so far — pay once at checkout
                  </p>
                )}

                {preview && !unprintable && (
                  <button
                    type="button"
                    onClick={() => setSecondCopy((v) => !v)}
                    aria-pressed={secondCopy}
                    className={`mt-5 flex w-full items-center gap-3 border px-3 py-3 text-left transition-colors ${secondCopy ? "border-foreground bg-secondary/40" : "border-border hover:border-foreground/50"}`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center border text-xs ${secondCopy ? "border-foreground bg-foreground text-background" : "border-foreground/40"}`}>
                      {secondCopy ? "✓" : ""}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm">Add a 2nd identical copy for ${secondCopyPrice} — save 35%</span>
                      <span className="block text-xs text-muted-foreground">Same piece, same box. Perfect for gifting.</span>
                    </span>
                  </button>
                )}

                <div className="mt-4 border border-border bg-secondary/40 px-3 py-2.5 text-center text-xs leading-relaxed text-muted-foreground">
                  Free remake if it's not right · Made to order in the USA · Packed safely, free US shipping
                </div>

                {errorMsg && (
                  <div ref={recoveryRef} role="status" className="mt-4 scroll-mt-20 border border-border bg-muted/40 p-3 text-sm">
                    <p>{errorMsg}</p>
                    {limitReached && <a className="mt-2 inline-block underline underline-offset-4" href={`/auth?returnTo=${encodeURIComponent(window.location.pathname)}`}>Sign in for more changes</a>}
                  </div>
                )}

                <Button
                  type="button"
                  size="lg"
                  className="mt-4 w-full rounded-none h-12"
                  disabled={checkingOut || refining || (!sizeKey && !unprintable)}
                  onClick={(e) => {
                    e.preventDefault();
                    if (unprintable) {
                      fixUnprintable();
                      return;
                    }
                    void checkout();
                  }}
                >
                  {checkingOut || refining ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {unprintable
                    ? makeableSize
                      ? `Choose ${makeableSize.label} — $${priceFor(makeableSize.key, makeableSize.price)}`
                      : refining || sizesStillChecking
                        ? "Fixing it for you…"
                        : canAutoFix
                          ? "Fix it for me"
                          : "Upload a different photo"
                    : !sizeKey
                    ? "Choose a size to continue"
                    : basketCount > 1
                        ? `Check out ${basketCount} pieces — $${basketTotal}`
                        : reveal.cta(selectedPrice)}
                </Button>
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  You see the preview before you pay · {shippingPromise()}
                </p>

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={addAnother}
                  disabled={!sizeKey || !!unprintable}
                  className="mt-3 h-auto min-h-12 w-full whitespace-normal rounded-none py-2.5"
                >
                  <Plus className="mr-2 h-4 w-4 shrink-0" />
                  Add this piece & make another
                </Button>
                <p className="mt-2 text-xs text-center text-muted-foreground">
                  Want more than one pet? Add each piece to your order — one payment, one shipment.
                </p>
                <HoldbackQuestion
                  key={sku.slug}
                  skuSlug={sku.slug}
                  hidden={leaveAsked}
                  onEvent={(event, metadata) => trackExperiment("reveal_screen", revealVariant, event, { skuSlug: sku.slug, metadata })}
                />
                <HoldbackLeaveDialog
                  open={leaveAskOpen}
                  skuSlug={sku.slug}
                  onEvent={(event, metadata) => trackExperiment("reveal_screen", revealVariant, event, { skuSlug: sku.slug, metadata })}
                  onStay={() => setLeaveAskOpen(false)}
                  onLeave={() => { setLeaveAskOpen(false); window.history.back(); }}
                />
              </>
            )}
          </div>

          <PreviewHelpActions
            previewId={preview.id}
            skuSlug={sku.slug}
            petName={displayName}
            pieceName={sku.photo ? undefined : sku.name}
            colorKey={colorKey}
            colorLabel={findOriginalsColor(colorKey).label}
            sizeKey={sizeKey}
            sizeLabel={selectedSize.label}
            onEvent={(event) => trackExperiment("reveal_screen", revealVariant, event, { skuSlug: sku.slug })}
          />

          {/* ---- Not quite right? inline tweaks ---- */}
          <div className="mt-5">
            <p className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">Colour</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {COLORS.map((c) => {
                const active = c.key === colorKey;
                return (
                  <button
                    key={c.key}
                    type="button"
                    disabled={refining}
                    onClick={() => {
                      if (c.key === colorKey) return;
                      colorPickedRef.current = true;
                      trackExperiment("reveal_screen", revealVariant, "color_change", { skuSlug: sku.slug });
                      void generate("", c.key);
                    }}
                    aria-pressed={active}
                    className={`flex items-center gap-2 border px-2.5 py-1.5 text-xs transition-colors disabled:opacity-50 ${active ? "border-foreground" : "border-border hover:border-foreground/40"}`}
                  >
                    <span className="h-4 w-4 border border-foreground/20" style={{ backgroundColor: c.swatch }} aria-hidden />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>



          {topReview ? (
            <div className="mt-5 border border-border p-4">
              <div className="flex items-center gap-2">
                <StarRating value={topReview.rating} />
              </div>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">"{topReview.body}"</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {topReview.author_name}
                {topReview.author_location ? ` · ${topReview.author_location}` : ""}
                {topReview.verified_purchase ? " · Verified purchase" : ""}
                {topReview.complimentary ? ` · ${COMPLIMENTARY_NOTE}` : ""}
              </p>
            </div>
          ) : (
            <p className="mt-5 border border-border p-4 text-xs text-muted-foreground leading-relaxed">
              If it arrives damaged or defective, we remake it free — no return postage to pay.
            </p>
          )}

          <MadeToOrderPolicy className="mt-5" isPet={!!sku.photo} />

          <button
            type="button"
            onClick={() => { setPreview(null); }}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 text-xs tracking-[0.15em] uppercase text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className="h-3 w-3" />
            Try another{preview.remaining > 0 ? ` · ${preview.remaining} free left today` : ""}
          </button>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-border pt-5 text-[10px] tracking-[0.15em] uppercase text-muted-foreground">
            <div className="flex flex-col gap-1.5"><Factory className="h-4 w-4" /> Made in the USA</div>
            <div className="flex flex-col gap-1.5"><Truck className="h-4 w-4" /> 7–8 business day ship</div>
            <div className="flex flex-col gap-1.5"><ShieldCheck className="h-4 w-4" /> Remake if it's not right</div>
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            Made from a dense matte polymer, precision 3D-printed as one solid part in the USA — a single
            matte colour with the fine layer lines of a real print. Designed by our AI, checked by our
            engineers, made by a real workshop and shipped to your door.
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            Your render is a design preview — the finished print is a solid single-colour piece with visible
            3D-print layer lines, so texture and tone will differ slightly. That's what makes it one of a kind.
          </p>
        </div>
      )}

      {/* Phone: keep Buy in reach from the moment the render appears. */}
      {preview && !unprintable && sizeKey && cart.count === 0 && !basketOpen && !razorpayOpen && !clientSecret && (
        <div
          style={{ bottom: "var(--bottom-banner-h, 0px)" }}
          className="fixed inset-x-0 z-[101] border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
        >
          <Button
            type="button"
            size="lg"
            className="h-12 w-full rounded-none"
            disabled={checkingOut || refining}
            onClick={() => void checkout()}
          >
            {checkingOut || refining ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {reveal.cta(selectedPrice)}
          </Button>
        </div>
      )}

      {cart.count > 0 && !basketOpen && !razorpayOpen && !clientSecret && (
        <button
          type="button"
          onClick={() => setBasketOpen(true)}
          style={{ bottom: "var(--bottom-banner-h, 0px)" }}
          className="fixed inset-x-0 z-[101] flex items-center justify-between gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur"
        >
          <span className="inline-flex min-w-0 items-center gap-2 text-left text-[10px] tracking-[0.1em] uppercase sm:text-[11px] sm:tracking-[0.15em]">
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span className="truncate">Your order · {cart.count} {cart.count === 1 ? "piece" : "pieces"} · ${cart.total}</span>
          </span>
          <span className="text-[11px] tracking-[0.15em] uppercase text-muted-foreground underline underline-offset-4">
            Review
          </span>
        </button>
      )}

      <Dialog open={basketOpen} onOpenChange={setBasketOpen}>
        <DialogContent className="max-h-[85dvh] w-[calc(100vw-24px)] max-w-md overflow-y-auto rounded-none p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="pr-7 text-left text-sm tracking-[0.16em] uppercase font-normal sm:text-center sm:tracking-[0.2em]">
              Your order · {cart.count} {cart.count === 1 ? "piece" : "pieces"}
            </DialogTitle>
          </DialogHeader>
          <div className="divide-y divide-border border border-border">
            {cart.items.map((item) => (
              <div key={item.id} className="relative grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3 gap-y-2 px-3 py-3 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto_auto] sm:items-center sm:py-2">
                {item.previewUrl ? (
                  <img src={item.previewUrl} alt="" className="h-12 w-12 border border-border object-contain sm:h-14 sm:w-14" />
                ) : (
                  <div className="h-12 w-12 border border-border bg-muted sm:h-14 sm:w-14" aria-hidden />
                )}
                <div className="min-w-0 pr-6 sm:pr-0">
                  <p className="text-sm leading-snug line-clamp-2">
                    {item.personName || item.productName}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {item.personName ? `${item.productName} · ` : ""}{item.sizeLabel} · ${item.price}{item.secondCopy ? ` + 2nd copy $${cartLineTotal(item) - item.price}` : ""}
                  </p>
                </div>
                <div className="col-start-2 flex items-center gap-1 sm:col-start-auto">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    className="h-7 w-7 border border-border text-sm hover:border-foreground/50"
                    onClick={() => cart.setQuantity(item.id, item.quantity - 1)}
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-sm tabular-nums">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    className="h-7 w-7 border border-border text-sm hover:border-foreground/50 disabled:opacity-40"
                    disabled={item.secondCopy}
                    onClick={() => cart.setQuantity(item.id, item.quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Remove piece"
                  className="absolute right-3 mt-1 text-muted-foreground hover:text-foreground sm:static sm:ml-1 sm:mt-0"
                  onClick={() => cart.remove(item.id)}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <p className="px-2 text-center text-xs leading-relaxed text-muted-foreground">
            Total ${cart.total} · one payment, one shipment · free US shipping
          </p>
          {savedCheckout && cart.items.length > 0 ? (
            <div className="space-y-3">
              {savedSecret ? (
                <OriginalsCheckout key={savedSecret} clientSecret={savedSecret} />
              ) : (
                <RazorpayCheckout
                  items={cart.items.map(cartCheckoutLine)}
                  returnUrl={`${window.location.origin}/originals/checkout/return`}
                  totalUsd={cart.total}
                  onCheckoutEvent={(event, metadata) => trackExperiment("reveal_screen", revealVariant, event, { skuSlug: sku.slug, metadata: { ...metadata, savedOnly: true } })}
                  onPaying={() => { payingRef.current = true; trackExperiment("reveal_screen", revealVariant, "payment_reached", { skuSlug: sku.slug, metadata: { price: cart.total, pieces: cart.count, savedOnly: true } }); }}
                />
              )}
              <button
                type="button"
                className="w-full text-center text-[11px] tracking-[0.15em] uppercase text-muted-foreground hover:text-foreground"
                onClick={() => { setSavedCheckout(false); setSavedSecret(null); }}
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <Button
                type="button"
                className="w-full rounded-none h-11"
                disabled={savedLoading || cart.items.length === 0}
                onClick={checkoutSaved}
              >
                {savedLoading ? "Opening checkout…" : `Check out ${cart.count === 1 ? "this piece" : `these ${cart.count} pieces`} — $${cart.total}`}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full rounded-none h-11"
                onClick={() => setBasketOpen(false)}
              >
                {preview ? "Back to my current piece" : "Keep browsing"}
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
});
PhotoToPieceFlow.displayName = "PhotoToPieceFlow";
