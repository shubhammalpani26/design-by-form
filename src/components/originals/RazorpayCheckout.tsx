import { metaTrackingContext } from "@/lib/metaPixel";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { checkoutErrors, type CheckoutDetails } from "@/lib/originalsCheckoutValidation";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ShieldCheck } from "lucide-react";
import { ApplePayButton, type ApplePayOrder } from "./ApplePayButton";


export interface RazorpayLine {
  skuSlug: string;
  sizeKey: string;
  previewId: string | null;
  quantity: number;
  /** Identical extra copy at 35% off — re-priced server-side. */
  secondCopy?: boolean;
}

interface Props {
  items: RazorpayLine[];
  returnUrl: string;
  totalUsd: number;
  onPaying?: () => void;
  onCheckoutEvent?: (event: string, metadata: Record<string, unknown>) => void;
  stickyMobile?: boolean;
}

const US_STATES: { code: string; name: string }[] = [
  ["AL","Alabama"],["AK","Alaska"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],
  ["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],
  ["FL","Florida"],["GA","Georgia"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],
  ["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],
  ["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],
  ["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],
  ["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],
  ["NC","North Carolina"],["ND","North Dakota"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],
  ["PA","Pennsylvania"],["RI","Rhode Island"],["SC","South Carolina"],["SD","South Dakota"],
  ["TN","Tennessee"],["TX","Texas"],["UT","Utah"],["VT","Vermont"],["VA","Virginia"],
  ["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"],
].map(([code, name]) => ({ code, name }));

/** +1 (315) 555-0134 as you type. */
function formatUsPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^1/, "").slice(0, 10);
  if (!digits) return "";
  const a = digits.slice(0, 3), b = digits.slice(3, 6), c = digits.slice(6, 10);
  let out = "+1";
  if (a) out += ` (${a}`;
  if (a.length === 3) out += ")";
  if (b) out += ` ${b}`;
  if (c) out += `-${c}`;
  return out;
}

const RAZORPAY_SDK = "https://checkout.razorpay.com/v1/checkout.js";

let standardCtor: any = null;

function loadRazorpay(): Promise<any> {
  // The Apple Pay flow loads a different Razorpay bundle onto the same global,
  // so hold our own reference instead of trusting window.Razorpay.
  if (standardCtor) return Promise.resolve(standardCtor);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = RAZORPAY_SDK;
    script.async = true;
    script.onload = () => {
      standardCtor = (window as any).Razorpay;
      resolve(standardCtor);
    };
    script.onerror = () => reject(new Error("Could not load the payment window."));
    document.body.appendChild(script);
  });
}


/**
 * Razorpay does not collect a shipping address for us, so we take the buyer's
 * details here, create the order server-side, then open Razorpay Checkout. The
 * signed handoff is verified server-side before the buyer sees a confirmation.
 */
export function RazorpayCheckout({ items, returnUrl, totalUsd, onPaying, onCheckoutEvent, stickyMobile = false }: Props) {
  const { toast } = useToast();
  const formRef = useRef<HTMLDivElement>(null);
  const [formVisible, setFormVisible] = useState(false);
  useEffect(() => {
    const form = formRef.current;
    if (!stickyMobile || !form) return;
    const observer = new IntersectionObserver(([entry]) => setFormVisible(entry.isIntersecting));
    observer.observe(form);
    return () => observer.disconnect();
  }, [stickyMobile]);
  const [values, setValues] = useState({
    name: "", email: "", phone: "", line1: "", line2: "", city: "", state: "", postalCode: "",
  });
  const [busy, setBusy] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; discountUsd: number; internalTest: boolean } | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  // Optional bits stay folded away so the form reads as five fields, not nine.
  const [showApt, setShowApt] = useState(false);
  const [editPlace, setEditPlace] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof CheckoutDetails, string>>>({});
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const paying = useRef(false);
  const manualPlace = useRef(false);


  const set = (key: keyof typeof values, v: string) => {
    if (key === "city" || key === "state") manualPlace.current = true;
    if (key === "postalCode") manualPlace.current = false;
    setValues((p) => ({ ...p, [key]: v }));
    setFieldErrors((p) => ({ ...p, [key]: undefined }));
    setPaymentError(null);
  };

  // ZIP drives city + state so the buyer types five digits instead of three fields.
  useEffect(() => {
    const zip = values.postalCode.replace(/\D/g, "").slice(0, 5);
    if (zip.length !== 5) { setLookupFailed(false); setLookingUp(false); return; }
    let cancelled = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4000);
    setLookingUp(true);
    setLookupFailed(false);
    fetch(`https://api.zippopotam.us/us/${zip}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || manualPlace.current) return;
        if (!d?.places?.length) { setLookupFailed(true); return; }
        const place = d.places[0];
        setValues((p) => ({
          ...p,
          city: place["place name"] ?? p.city,
          state: place["state abbreviation"] ?? p.state,
        }));
      })
      .catch(() => { if (!cancelled) setLookupFailed(true); })
      .finally(() => { window.clearTimeout(timeout); if (!cancelled) setLookingUp(false); });
    return () => { cancelled = true; window.clearTimeout(timeout); controller.abort(); };
  }, [values.postalCode]);

  const missingLabel = (): string | null => {
    const errors = Object.values(checkoutErrors(values));
    return errors.length ? errors.join(" ") : null;
  };

  const validate = () => {
    const errors = checkoutErrors(values);
    setFieldErrors(errors);
    const keys = Object.keys(errors);
    if (!keys.length) return true;
    if (errors.city || errors.state) setEditPlace(true);
    const ids: Record<string, string> = { name: "rp-name", email: "rp-email", phone: "rp-phone", line1: "rp-line1", city: "rp-city", state: "rp-state", postalCode: "rp-zip" };
    requestAnimationFrame(() => {
      const field = document.getElementById(ids[keys[0]]);
      field?.scrollIntoView({ behavior: "smooth", block: "center" });
      field?.focus({ preventScroll: true });
    });
    onCheckoutEvent?.("checkout_validation_failed", { fields: keys });
    return false;
  };

  const fieldError = (key: keyof CheckoutDetails) => fieldErrors[key]
    ? <p role="alert" className="mt-1 text-xs text-destructive">{fieldErrors[key]}</p> : null;

  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code) return;
    setPromoBusy(true);
    setPromoError(null);
    try {
      const { data, error } = await supabase.functions.invoke("originals-promo", {
        body: { code, subtotalUsd: totalUsd },
      });
      if (error || data?.error) throw new Error(data?.error || "That code isn't valid.");
      setPromo({
        code: data.code,
        discountUsd: Number(data.discountUsd) || 0,
        internalTest: data.internalTest === true,
      });
      toast({
        title: data.internalTest ? "Internal test mode" : "Promo applied",
        description: data.internalTest
          ? "No payment will be taken. Manufacturing will wait for your approval."
          : `You saved $${Number(data.discountUsd).toFixed(2)}.`,
      });
    } catch (e) {
      setPromo(null);
      setPromoError((e as Error).message);
    } finally {
      setPromoBusy(false);
    }
  };

  const payableUsd = Math.max(0, Math.round((totalUsd - (promo?.discountUsd ?? 0)) * 100) / 100);

  /** Server-side order creation shared by the card window and Apple Pay. */
  const createOrder = async (): Promise<ApplePayOrder | null> => {
    if (!validate()) return null;
    const { data, error } = await supabase.functions.invoke("razorpay-checkout", {
      body: { items, returnUrl, customer: values, promoCode: promo?.code ?? null, tracking: metaTrackingContext() },
    });
    if (error || data?.error || !data?.providerOrderId) {
      let detail = data?.error;
      if (!detail && error?.context instanceof Response) {
        const body = await error.context.json().catch(() => null);
        detail = body?.error;
      }
      throw new Error(detail || "Payment couldn't open. Your details are saved here — please try again.");
    }
    return data as ApplePayOrder;
  };

  const buildReturnUrl = (order: ApplePayOrder, paymentId: string, signature: string) => {
    const sep = returnUrl.includes("?") ? "&" : "?";
    const params = new URLSearchParams({ payment_id: paymentId, signature });
    return `${returnUrl}${sep}group=${order.groupId}&order=${order.orderId}&provider=razorpay&${params.toString()}`;
  };



  const pay = async () => {
    if (paying.current || !validate()) return;
    paying.current = true;
    setPaymentError(null);
    onCheckoutEvent?.("payment_attempt", {});
    setBusy(true);
    try {
      if (promo?.internalTest) {
        const order = await createOrder();
        if (!order) {
          setBusy(false);
          return;
        }
        onPaying?.();
        window.location.href = `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}group=${order.groupId}&order=${order.orderId}&provider=internal_test`;
        return;
      }
      const [Razorpay, data] = await Promise.all([
        loadRazorpay(),
        createOrder(),
      ]);
      if (!data) { setBusy(false); return; }

      const sep = returnUrl.includes("?") ? "&" : "?";
      const back = `${returnUrl}${sep}group=${data.groupId}&order=${data.orderId}&provider=razorpay`;

      const rzp = new Razorpay({
        key: data.keyId,
        order_id: data.providerOrderId,
        amount: data.amount,
        currency: data.currency,
        name: "Nyzora",
        description: data.description,
        prefill: { ...data.prefill, method: "card" },
        notes: { group_id: data.groupId },
        theme: { color: "#111111" },
        // International storefront: cards + PayPal (shown only if PayPal is
        // activated on the Razorpay account), no India-specific rails.
        method: { card: true, upi: false, netbanking: false, wallet: true, paylater: false, emi: false },
        config: {
          display: {
            blocks: {
              card: { name: "Pay by card", instruments: [{ method: "card" }] },
              paypal: { name: "Pay with PayPal", instruments: [{ method: "wallet", wallets: ["paypal"] }] },
            },
            sequence: ["block.card", "block.paypal"],
            preferences: { show_default_blocks: false },
          },
        },
        handler: (response: any) => {
          const params = new URLSearchParams({
            payment_id: response?.razorpay_payment_id ?? "",
            signature: response?.razorpay_signature ?? "",
          });
          window.location.href = `${back}&${params.toString()}`;
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });


      rzp.on("payment.failed", (resp: any) => {
        setBusy(false);
        toast({
          title: "Payment failed",
          description: resp?.error?.description ?? "Please try another card.",
          variant: "destructive",
        });
      });

      rzp.open();
      onPaying?.();
    } catch (e) {
      setPaymentError((e as Error).message);
      onCheckoutEvent?.("payment_open_failed", { stage: "handoff" });
      toast({ title: "Payment didn't start", description: (e as Error).message, variant: "destructive" });
      setBusy(false);
    } finally {
      paying.current = false;
    }
  };

  return (
    <div ref={formRef} className={stickyMobile ? "space-y-4 pb-[calc(6rem+var(--bottom-banner-h,0px))] md:pb-0" : "space-y-4"}>
      {!promo?.internalTest && (
        <div className="flex items-start gap-3 border-y border-border bg-muted/40 px-3 py-4 text-foreground">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-base font-semibold">Secure, encrypted checkout</p>
            <p className="mt-1 text-sm">Visa · Mastercard · Amex · PayPal</p>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="rp-email" className="text-xs text-muted-foreground">Email</Label>
          <Input id="rp-email" type="email" inputMode="email" autoComplete="email" value={values.email}
            onChange={(e) => set("email", e.target.value)} className="mt-1 rounded-none" />
          {fieldError("email")}
          <p className="mt-1 text-[11px] text-muted-foreground">
            If you get interrupted, we'll email you one link to finish. That's it.
          </p>
        </div>
        <div>
          <Label htmlFor="rp-name" className="text-xs text-muted-foreground">Full name</Label>
          <Input id="rp-name" autoComplete="shipping name" value={values.name}
            onChange={(e) => set("name", e.target.value)} className="mt-1 rounded-none" />
          {fieldError("name")}
        </div>
        <div>
          <Label htmlFor="rp-phone" className="text-xs text-muted-foreground">Phone (optional)</Label>
          <Input id="rp-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+1 (315) 555-0134"
            value={values.phone} onChange={(e) => set("phone", formatUsPhone(e.target.value))}
            className="mt-1 rounded-none" />
          {fieldError("phone")}
          <p className="mt-1 text-[11px] text-muted-foreground">Optional here. Card checkout may ask for your mobile number; adding it now saves a step.</p>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="rp-zip" className="text-xs text-muted-foreground">ZIP code</Label>
          <div className="mt-1 flex items-center gap-3">
            <Input id="rp-zip" inputMode="numeric" autoComplete="shipping postal-code" placeholder="10001"
              value={values.postalCode}
              onChange={(e) => set("postalCode", e.target.value.replace(/[^\d-]/g, "").slice(0, 10))}
              className="w-32 shrink-0 rounded-none" />
            <span className="min-w-0 text-sm text-muted-foreground" aria-live="polite">
              {lookingUp ? (
                "Finding your town…"
              ) : values.city && values.state && !editPlace && !lookupFailed ? (
                <>
                  <span className="text-foreground">{values.city}, {values.state}</span>
                  <button type="button" onClick={() => setEditPlace(true)}
                    className="ml-2 text-xs underline underline-offset-4 hover:text-foreground">
                    Change
                  </button>
                </>
              ) : null}
            </span>
          </div>
          {fieldError("postalCode")}
          <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setEditPlace((v) => !v)}>
            {editPlace ? "Hide city and state" : "Enter city and state yourself"}
          </Button>
          {lookingUp && <p className="mt-1 text-xs text-muted-foreground">You can enter your city and state while we check.</p>}
        </div>
        {(editPlace || lookupFailed) && (
          <>
            <div>
              <Label htmlFor="rp-city" className="text-xs text-muted-foreground">City</Label>
              <Input id="rp-city" autoComplete="shipping address-level2" value={values.city}
                onChange={(e) => set("city", e.target.value)} className="mt-1 rounded-none" />
              {fieldError("city")}
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">State</Label>
              <Select value={values.state} onValueChange={(v) => set("state", v)}>
                <SelectTrigger id="rp-state" className="mt-1 rounded-none" aria-label="State">
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {US_STATES.map((s) => (
                    <SelectItem key={s.code} value={s.code}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldError("state")}
            </div>
          </>
        )}
        <div className="sm:col-span-2">
          <Label htmlFor="rp-line1" className="text-xs text-muted-foreground">Street address</Label>
          <Input id="rp-line1" autoComplete="shipping address-line1" value={values.line1}
            onChange={(e) => set("line1", e.target.value)} className="mt-1 rounded-none" />
          {fieldError("line1")}
          {!showApt && !values.line2 && (
            <button type="button" onClick={() => setShowApt(true)}
              className="mt-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
              + Apartment or suite
            </button>
          )}
        </div>
        {(showApt || values.line2) && (
          <div className="sm:col-span-2">
            <Label htmlFor="rp-line2" className="text-xs text-muted-foreground">Apartment, suite</Label>
            <Input id="rp-line2" autoComplete="shipping address-line2" value={values.line2}
              onChange={(e) => set("line2", e.target.value)} className="mt-1 rounded-none" autoFocus={showApt} />
          </div>
        )}
      </div>

      {/* ---- Promo code (always visible: partner and follower codes are a main channel) ---- */}
      <div className="border border-border p-3">
        <Label htmlFor="rp-promo" className="text-[11px] tracking-[0.2em] uppercase text-muted-foreground">
          Promo code
        </Label>
        <div className="mt-2 flex gap-2">
          <Input
            id="rp-promo"
            value={promoInput}
            placeholder="Enter code"
            onChange={(e) => { setPromoInput(e.target.value.toUpperCase()); setPromoError(null); }}
            className="rounded-none uppercase"
          />
          {promo ? (
            <Button type="button" variant="outline" className="rounded-none"
              onClick={() => { setPromo(null); setPromoInput(""); setPromoError(null); }}>
              Remove
            </Button>
          ) : (
            <Button type="button" variant="outline" className="rounded-none"
              disabled={promoBusy || !promoInput.trim()} onClick={() => void applyPromo()}>
              {promoBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
            </Button>
          )}
        </div>
        {promoError && <p className="mt-2 text-xs text-destructive">{promoError}</p>}
        {promo && (
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {promo.code} applied — −${promo.discountUsd.toFixed(2)}
          </p>
        )}
      </div>

      <div className="space-y-1 text-sm tabular-nums">
        <div className="flex justify-between text-muted-foreground">
          <span>Subtotal</span><span>${totalUsd.toFixed(2)} USD</span>
        </div>
        {promo && (
          <div className="flex justify-between text-muted-foreground">
            <span>Discount</span><span>−${promo.discountUsd.toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between text-muted-foreground">
          <span>Shipping</span><span>Free</span>
        </div>
        <div className="flex justify-between border-t border-border pt-1 font-medium">
          <span>Total</span><span>${payableUsd.toFixed(2)} USD</span>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        We ship within the USA only. Free shipping is included in the price. All prices and charges
        are in US dollars (USD).
      </p>

      {!promo?.internalTest && (
        <ApplePayButton
          createOrder={createOrder}
          buildReturnUrl={buildReturnUrl}
          onPaying={onPaying}
          onError={(description) =>
            toast({ title: "Apple Pay failed", description, variant: "destructive" })
          }
          disabled={busy}
          ready={!missingLabel()}
          orderKey={JSON.stringify({ values, promo: promo?.code ?? null, items, totalUsd })}
        />
      )}

      {paymentError && <p role="alert" className="border border-destructive/40 p-3 text-sm text-destructive">{paymentError}</p>}
      <Button type="button" size="lg" className="w-full rounded-none h-12" disabled={busy || promoBusy} onClick={() => void pay()}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        {promo?.internalTest ? "Create inspection order — $0" : `Pay $${payableUsd.toFixed(2)} USD`}
      </Button>
      {stickyMobile && formVisible && createPortal(
        <div className="fixed inset-x-0 bottom-[var(--bottom-banner-h,0px)] z-40 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
          <Button type="button" size="lg" className="h-12 w-full rounded-none" disabled={busy || promoBusy} onClick={() => void pay()}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
            {promo?.internalTest ? "Create inspection order — $0" : `Pay $${payableUsd.toFixed(2)} USD`}
          </Button>
        </div>, document.body,
      )}


      <div className="flex items-start justify-center gap-2 text-sm font-medium text-foreground">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="min-w-0 text-center">
          {promo?.internalTest
            ? "Admin test: no charge and no manufacturing until manual approval."
            : "Secure, encrypted checkout"}
        </p>
      </div>
      {!promo?.internalTest && (
        <p className="text-center text-xs text-muted-foreground">
          You see the preview before you pay · free remake if it's not right
        </p>
      )}
    </div>
  );
}

