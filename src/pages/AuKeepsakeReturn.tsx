import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SEOHead } from "@/components/SEOHead";
import { clearAuDraft } from "@/lib/auDraft";
import { trackAuPurchase } from "@/lib/auMeta";
import { aud, formatAuDispatch } from "@/lib/auKeepsake";

export default function AuKeepsakeReturn() {
  const [params] = useSearchParams();
  const orderId = params.get("order");
  const started = useRef(false);
  const [state, setState] = useState<{ status: string; order?: any; error?: string }>({ status: "loading" });
  useEffect(() => {
    if (!orderId || started.current) return;
    started.current = true;
    let active = true;
    let settled = false;
    const check = async () => {
      try {
        const { data, error } = await supabase.functions.invoke("au-keepsake-checkout", { body: { action: "confirm", orderId, paymentId: params.get("payment_id") || undefined, signature: params.get("signature") || undefined } });
        if (!active) return;
        if (error || data?.error) { settled = true; setState({ status: "error", error: data?.error || "We couldn't verify this payment yet." }); return; }
        const order = data.order;
        if (order.status === "paid") {
          settled = true;
          setState({ status: "paid", order });
          await clearAuDraft();
          if (!sessionStorage.getItem(`au-purchase-${order.id}`)) {
            sessionStorage.setItem(`au-purchase-${order.id}`, "1");
            trackAuPurchase(order.id, order.totalAud, order.items.reduce((sum: number, item: any) => sum + item.quantity, 0));
          }
        } else if (order.status === "failed") { settled = true; setState({ status: "failed", order }); }
        else setState({ status: "pending", order });
      } catch { if (active) { settled = true; setState({ status: "error", error: "We couldn't verify this payment yet. Your card status is checked again when you refresh." }); } }
    };
    void check();
    const timer = window.setInterval(() => { if (!settled) void check(); }, 6000);
    return () => { active = false; window.clearInterval(timer); };
  }, [orderId]);
  const order = state.order;
  return <div className="min-h-dvh bg-au-paper px-4 py-10 text-au-ink">
    <SEOHead title="Your Nyzora Australia pre-order" description="Your Australian keepsake pre-order confirmation." canonical="https://nyzora.ai/au/pet-keepsakes/return" noIndex />
    <main className="mx-auto max-w-xl">
      {state.status === "loading" && <div className="rounded-2xl border border-au-line bg-au-card p-8 text-center" role="status"><Loader2 className="mx-auto h-8 w-8 animate-spin text-au-brand" /><h1 className="mt-4 font-au-display text-3xl">Confirming your payment</h1><p className="mt-2 text-au-mute">Please keep this page open. We verify the paid amount and currency before confirming your order.</p></div>}
      {state.status === "pending" && <div className="rounded-2xl border border-au-line bg-au-card p-8 text-center" role="status"><Loader2 className="mx-auto h-8 w-8 animate-spin text-au-brand" /><h1 className="mt-4 font-au-display text-3xl">Payment is still processing</h1><p className="mt-2 text-au-mute">Refresh this page in a moment. If Razorpay confirms the A$ payment, your confirmation will appear here and by email.</p></div>}
      {(state.status === "failed" || state.status === "error") && <div className="rounded-2xl border border-destructive/30 bg-au-card p-8 text-center"><AlertCircle className="mx-auto h-8 w-8 text-destructive" /><h1 className="mt-4 font-au-display text-3xl">{state.status === "failed" ? "Payment wasn't completed" : "We couldn't confirm payment yet"}</h1><p className="mt-2 text-au-mute">{state.error || "No fulfilment has started. Return to your saved design and try the A$ payment again."}</p><Button asChild className="mt-5 rounded-full bg-au-brand text-au-brand-foreground"><Link to="/au/pet-keepsakes">Return to my keepsakes</Link></Button></div>}
      {state.status === "paid" && order && <div className="overflow-hidden rounded-2xl border border-au-line bg-au-card">
        <div className="bg-au-brand p-7 text-center text-au-brand-foreground"><CheckCircle2 className="mx-auto h-10 w-10" /><h1 className="mt-3 font-au-display text-4xl">Pre-order confirmed</h1><p className="mt-2">Confirmation sent to {order.emailMasked}. Your approved design is attached to this order.</p></div>
        <div className="p-5 sm:p-7"><img src={order.previewImageUrl} alt="Your approved keepsake design" className="mx-auto max-h-72 rounded-xl border border-au-line object-contain" /><h2 className="mt-6 font-au-display text-2xl">Order and design summary</h2><div className="mt-4 space-y-3">{order.items.map((item: any) => <div key={item.key} className="flex justify-between gap-4 border-b border-au-line pb-3 text-sm"><span><strong>{item.name} × {item.quantity}</strong><br /><span className="text-au-mute">{item.detail}</span></span><span>{aud(item.amountAud)}</span></div>)}</div><div className="mt-4 flex justify-between text-xl font-semibold"><span>Paid</span><span>{aud(order.totalAud)} AUD</span></div><div className="mt-5 rounded-xl bg-au-brand/10 p-4 text-sm leading-6"><strong>Keepsake dispatch estimate:</strong> {formatAuDispatch(order.dispatchEstimate)} from design approval.<br />{order.sculptureAdded && <>Your sculpture ships separately with an estimated dispatch of 7–8 business days after payment.</>}</div><p className="mt-4 text-sm text-au-mute">Order reference: {order.id}</p><Button asChild className="mt-6 w-full rounded-full bg-au-accent text-au-accent-foreground"><Link to="/au/pet-keepsakes">Back to Nyzora Australia</Link></Button></div>
      </div>}
      {!orderId && <div className="rounded-2xl bg-au-card p-8 text-center"><h1 className="font-au-display text-3xl">Order not found</h1><Button asChild className="mt-5 rounded-full bg-au-brand text-au-brand-foreground"><Link to="/au/pet-keepsakes">Return to keepsakes</Link></Button></div>}
    </main>
  </div>;
}
