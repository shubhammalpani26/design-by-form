import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Loader2, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { AU_PRICES, AU_STATES, aud, auPhoneIsValid, auPostcodeIsValid, formatAuDispatch } from "@/lib/auKeepsake";
import { metaTrackingContext } from "@/lib/metaPixel";
import type { AuCheckoutDetails, AuDesign } from "./types";

const RAZORPAY_SDK = "https://checkout.razorpay.com/v1/checkout.js";
let razorpayCtor: any = null;
function loadRazorpay(): Promise<any> {
  if (razorpayCtor) return Promise.resolve(razorpayCtor);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SDK}"]`);
    const script = existing ?? document.createElement("script");
    script.src = RAZORPAY_SDK; script.async = true;
    script.onload = () => { razorpayCtor = (window as any).Razorpay; razorpayCtor ? resolve(razorpayCtor) : reject(new Error("The secure payment window could not load.")); };
    script.onerror = () => reject(new Error("The secure payment window could not load. Check your connection and try again."));
    if (!existing) document.body.appendChild(script);
  });
}
async function fnError(error: unknown, fallback: string) {
  const context = (error as { context?: Response })?.context;
  if (context) { try { const body = await context.json(); if (body?.error) return String(body.error); } catch { /* ignore */ } }
  return fallback;
}

export function AuCheckout({ design, printQuantity, mugQuantity, frameColor, sculptureAdded, details, onDetailsChange, onRemove, onBack }: {
  design: AuDesign;
  printQuantity: number;
  mugQuantity: number;
  frameColor: "black" | "white" | "oak";
  sculptureAdded: boolean;
  details: AuCheckoutDetails;
  onDetailsChange: (details: AuCheckoutDetails) => void;
  onRemove: (item: "print" | "mug" | "sculpture") => void;
  onBack: () => void;
}) {
  const { toast } = useToast();
  const formRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef(details);
  const previousPostcodeRef = useRef(details.postcode);
  detailsRef.current = details;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [formVisible, setFormVisible] = useState(true);
  const total = printQuantity * AU_PRICES.print + mugQuantity * AU_PRICES.mug + (sculptureAdded ? AU_PRICES.sculpture : 0);
  const set = (key: keyof AuCheckoutDetails, value: string) => onDetailsChange({ ...details, [key]: value });

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const observer = new IntersectionObserver(([entry]) => setFormVisible(entry.isIntersecting));
    observer.observe(form); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const postcode = details.postcode;
    const postcodeChanged = previousPostcodeRef.current !== postcode;
    previousPostcodeRef.current = postcode;
    if (!postcodeChanged || !auPostcodeIsValid(postcode)) return;
    const requestDetails = detailsRef.current;
    let active = true; setLookingUp(true);
    fetch(`https://api.zippopotam.us/au/${postcode}`).then((r) => r.ok ? r.json() : null).then((data) => {
      if (!active || !data?.places?.length) return;
      const place = data.places[0];
      const current = detailsRef.current;
      if (current.postcode !== postcode) return;
      onDetailsChange({
        ...current,
        city: current.city === requestDetails.city ? place["place name"] ?? current.city : current.city,
        state: current.state === requestDetails.state ? place["state abbreviation"] ?? current.state : current.state,
      });
    }).catch(() => undefined).finally(() => { if (active) setLookingUp(false); });
    return () => { active = false; };
  }, [details.postcode]);

  const missing = () => {
    const fields: [keyof AuCheckoutDetails, string][] = [["name", "full name"], ["email", "email"], ["line1", "street address"], ["city", "suburb or city"], ["state", "state"], ["postcode", "postcode"]];
    const absent = fields.filter(([key]) => !details[key].trim()).map(([, label]) => label);
    if (absent.length) return `Please add your ${absent.join(", ")}.`;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) return "Enter a valid email address.";
    if (details.phone.trim() && !auPhoneIsValid(details.phone)) return "Enter an Australian phone number, such as 0412 345 678, or leave it blank.";
    if (!auPostcodeIsValid(details.postcode)) return "Enter a four-digit Australian postcode.";
    return null;
  };

  const pay = async () => {
    const validation = missing();
    if (validation) { setError(validation); return; }
    setBusy(true); setError(null);
    try {
      const returnUrl = `${window.location.origin}/au/pet-keepsakes/return`;
      const [Razorpay, checkout] = await Promise.all([
        loadRazorpay(),
        supabase.functions.invoke("au-keepsake-checkout", { body: {
          action: "create", previewId: design.previewId, returnUrl, printQuantity, mugQuantity, sculptureAdded, frameColor: printQuantity ? frameColor : null,
          customer: details, tracking: metaTrackingContext(),
        } }),
      ]);
      const { data, error: invokeError } = checkout;
      if (invokeError || data?.error || !data?.providerOrderId) throw new Error(data?.error || await fnError(invokeError, "We couldn't start the A$ payment. No charge was made."));
      if (data.currency !== "AUD") throw new Error("The payment was not in Australian dollars, so it was not opened. No charge was made.");
      const razorpay = new Razorpay({
        key: data.keyId,
        order_id: data.providerOrderId,
        amount: data.amount,
        currency: "AUD",
        name: "Nyzora Australia",
        description: data.description,
        prefill: { ...data.prefill, method: "card" },
        notes: { order_id: data.orderId, flow: "au_keepsake" },
        method: { card: true, upi: false, netbanking: false, wallet: true, paylater: false, emi: false },
        config: { display: { blocks: {
          card: { name: "Pay by card", instruments: [{ method: "card" }] },
          paypal: { name: "Pay with PayPal", instruments: [{ method: "wallet", wallets: ["paypal"] }] },
        }, sequence: ["block.card", "block.paypal"], preferences: { show_default_blocks: false } } },
        handler: (response: any) => {
          const params = new URLSearchParams({ order: data.orderId, provider: "razorpay", payment_id: response?.razorpay_payment_id ?? "", signature: response?.razorpay_signature ?? "" });
          window.location.href = `${returnUrl}?${params.toString()}`;
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      razorpay.on("payment.failed", (response: any) => {
        setBusy(false);
        setError(response?.error?.description || "Payment failed. No order has been fulfilled; please try another card.");
      });
      razorpay.open();
    } catch (cause) {
      setError((cause as Error).message); setBusy(false);
      toast({ title: "Payment didn't start", description: (cause as Error).message, variant: "destructive" });
    }
  };

  const payButton = <Button type="button" onClick={() => void pay()} disabled={busy} className="h-13 min-h-12 w-full rounded-full bg-au-accent text-au-accent-foreground hover:bg-au-accent/90">{busy ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <ShieldCheck className="mr-2 h-5 w-5" />}Pay {aud(total)} AUD</Button>;
  return <div ref={formRef} className="space-y-5 pb-28 md:pb-0">
    <button type="button" onClick={onBack} className="flex min-h-11 items-center text-sm font-medium text-au-brand"><ArrowLeft className="mr-2 h-4 w-4" />Back to keepsakes</button>
    <section className="rounded-2xl border border-au-line bg-au-card p-4" aria-labelledby="au-order-summary">
      <h3 id="au-order-summary" className="font-sans text-2xl font-semibold text-au-ink">Your order</h3>
      <div className="mt-4 flex gap-3"><img src={design.previewUrl} alt="Approved design thumbnail" className="h-24 w-20 rounded-lg border border-au-line object-cover" /><div className="min-w-0 flex-1"><p className="font-semibold text-au-ink">{design.petName || "Your"} approved design</p><p className="mt-1 text-sm text-au-mute">{design.designPath === "ai" ? "AI portrait" : "Your photo, printed as is"}</p><p className="mt-2 text-sm font-semibold text-au-brand">Estimated keepsake dispatch: {formatAuDispatch(design.dispatchEstimate!)}</p></div></div>
      <div className="mt-4 space-y-3 border-t border-au-line pt-4 text-sm text-au-ink">
        {printQuantity > 0 && <div className="flex items-start justify-between gap-3"><span>30×40 cm framed print · {frameColor} frame × {printQuantity}</span><div className="flex shrink-0 items-center gap-2"><span>{aud(printQuantity * AU_PRICES.print)}</span><button type="button" aria-label="Remove framed print" onClick={() => onRemove("print")} className="grid h-9 w-9 place-items-center rounded-full text-au-mute hover:bg-au-paper hover:text-au-ink"><Trash2 className="h-4 w-4" /></button></div></div>}
        {mugQuantity > 0 && <div className="flex items-start justify-between gap-3"><span>Photo mug × {mugQuantity}</span><div className="flex shrink-0 items-center gap-2"><span>{aud(mugQuantity * AU_PRICES.mug)}</span><button type="button" aria-label="Remove photo mug" onClick={() => onRemove("mug")} className="grid h-9 w-9 place-items-center rounded-full text-au-mute hover:bg-au-paper hover:text-au-ink"><Trash2 className="h-4 w-4" /></button></div></div>}
        {sculptureAdded && <div className="flex items-start justify-between gap-3"><span>Hand-finished sculpture × 1<br /><span className="text-xs text-au-mute">Ships separately · estimated dispatch 7–8 business days after payment</span></span><div className="flex shrink-0 items-center gap-2"><span>{aud(AU_PRICES.sculpture)}</span><button type="button" aria-label="Remove sculpture" onClick={() => onRemove("sculpture")} className="grid h-9 w-9 place-items-center rounded-full text-au-mute hover:bg-au-paper hover:text-au-ink"><Trash2 className="h-4 w-4" /></button></div></div>}
        <div className="flex justify-between border-t border-au-line pt-3 text-lg font-semibold"><span>Total</span><span>{aud(total)} AUD</span></div>
      </div>
      <p className="mt-4 rounded-xl bg-au-brand/10 p-3 text-sm leading-6 text-au-ink"><strong>Made to order for you.</strong> Estimated keepsake dispatch: {formatAuDispatch(design.dispatchEstimate!)}.</p>
    </section>

    <section className="rounded-2xl border border-au-line bg-au-card p-4" aria-labelledby="au-delivery-details">
      <div className="flex items-start gap-3 border-b border-au-line pb-4"><ShieldCheck className="h-6 w-6 shrink-0 text-au-brand" /><div><h3 id="au-delivery-details" className="font-semibold text-au-ink">Secure, encrypted checkout</h3><p className="mt-1 text-sm text-au-mute">Visa · Mastercard · Amex · PayPal · charged in Australian dollars</p></div></div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Label htmlFor="au-email">Email</Label><Input id="au-email" type="email" inputMode="email" autoComplete="email" value={details.email} onChange={(e) => set("email", e.target.value)} className="mt-1 h-12 rounded-xl border-au-line bg-au-card text-au-ink" /></div>
        <div><Label htmlFor="au-name">Full name</Label><Input id="au-name" autoComplete="shipping name" value={details.name} onChange={(e) => set("name", e.target.value)} className="mt-1 h-12 rounded-xl border-au-line bg-au-card text-au-ink" /></div>
        <div><Label htmlFor="au-phone">Phone (optional)</Label><Input id="au-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0412 345 678" value={details.phone} onChange={(e) => set("phone", e.target.value)} className="mt-1 h-12 rounded-xl border-au-line bg-au-card text-au-ink" /></div>
        <div><Label htmlFor="au-postcode">Postcode</Label><div className="mt-1 flex items-center gap-2"><Input id="au-postcode" inputMode="numeric" autoComplete="shipping postal-code" placeholder="2000" maxLength={4} value={details.postcode} onChange={(e) => set("postcode", e.target.value.replace(/\D/g, "").slice(0, 4))} className="h-12 rounded-xl border-au-line bg-au-card text-au-ink" />{lookingUp && <Loader2 className="h-4 w-4 animate-spin text-au-brand" />}</div></div>
        <div><Label htmlFor="au-state">State / territory</Label><Select value={details.state} onValueChange={(value) => set("state", value)}><SelectTrigger id="au-state" className="mt-1 h-12 rounded-xl border-au-line bg-au-card text-au-ink"><SelectValue placeholder="Choose state" /></SelectTrigger><SelectContent>{AU_STATES.map(([code, name]) => <SelectItem key={code} value={code}>{name}</SelectItem>)}</SelectContent></Select></div>
        <div className="sm:col-span-2"><Label htmlFor="au-city">Suburb / city</Label><Input id="au-city" autoComplete="shipping address-level2" value={details.city} onChange={(e) => set("city", e.target.value)} className="mt-1 h-12 rounded-xl border-au-line bg-au-card text-au-ink" /></div>
        <div className="sm:col-span-2"><Label htmlFor="au-line1">Street address</Label><Input id="au-line1" autoComplete="shipping address-line1" value={details.line1} onChange={(e) => set("line1", e.target.value)} className="mt-1 h-12 rounded-xl border-au-line bg-au-card text-au-ink" /></div>
        <div className="sm:col-span-2"><Label htmlFor="au-line2">Apartment, unit (optional)</Label><Input id="au-line2" autoComplete="shipping address-line2" value={details.line2} onChange={(e) => set("line2", e.target.value)} className="mt-1 h-12 rounded-xl border-au-line bg-au-card text-au-ink" /></div>
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-au-mute"><MapPin className="h-4 w-4" />Delivery to Australian addresses only.</p>
      {error && <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
      <div className="mt-5 hidden md:block">{payButton}</div>
      <p className="mt-3 text-center text-xs text-au-mute">Payment is processed securely by Razorpay in Australian dollars.</p>
    </section>
    {formVisible && createPortal(<div className="fixed inset-x-0 bottom-[var(--bottom-banner-h,0px)] z-40 border-t border-au-line bg-au-paper px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">{payButton}</div>, document.body)}
  </div>;
}
