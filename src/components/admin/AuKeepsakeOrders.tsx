import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, PackageCheck, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { aud, formatAuDispatch } from "@/lib/auKeepsake";

async function invoke(body: any) {
  const { data, error } = await supabase.functions.invoke("au-keepsake-admin", { body });
  if (error) {
    const context = (error as any).context;
    let details = error.message;
    if (context) { try { const parsed = await context.json(); details = parsed.error || details; } catch { /* ignore */ } }
    throw new Error(details);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export function AuKeepsakeOrders() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [sending, setSending] = useState<{ id: string; target: "keepsake" | "sculpture" } | null>(null);
  const [tracking, setTracking] = useState("");
  const { data, isLoading, isFetching, refetch } = useQuery({ queryKey: ["admin-au-keepsake-orders"], queryFn: async () => (await invoke({ action: "list" })).orders as any[] });
  const mutation = useMutation({
    mutationFn: (body: any) => invoke(body),
    onSuccess: (result, body) => {
      if (body.action === "download" && result.downloadUrl) window.open(result.downloadUrl, "_blank", "noopener,noreferrer");
      if (body.action === "mark_sent") { setSending(null); setTracking(""); toast({ title: "Marked as sent", description: "The AU fulfilment status has been updated." }); }
      void qc.invalidateQueries({ queryKey: ["admin-au-keepsake-orders"] });
    },
    onError: (error) => toast({ title: "Action failed", description: (error as Error).message, variant: "destructive" }),
  });
  return <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5" aria-labelledby="au-orders-title">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 id="au-orders-title" className="text-xl font-semibold">Australia keepsake pre-orders</h3><p className="mt-1 text-sm text-muted-foreground">Manual Printful keepsake fulfilment and Slant 3D sculpture fulfilment. Nothing is submitted automatically.</p></div><Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button></div>
    {isLoading && <div className="py-8 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div>}
    {data?.length === 0 && <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No Australia keepsake orders yet.</p>}
    <div className="space-y-4">{data?.map((order) => {
      const address = order.shipping_address?.address ?? {};
      const hasSculpture = Boolean(order.sculpture_preview_url);
      return <article key={order.id} className="rounded-xl border border-border p-4">
        <div className="grid gap-5 lg:grid-cols-[150px_1fr_1fr]">
          <div><img src={order.preview_image_url} alt="Approved customer design" className="aspect-[4/5] w-full rounded-lg border border-border object-contain" />{hasSculpture && <img src={order.sculpture_preview_url} alt="Sculpture add-on preview" className="mt-2 aspect-square w-full rounded-lg border border-border object-contain" />}</div>
          <div className="space-y-3 text-sm"><div><p className="text-xs uppercase tracking-wide text-muted-foreground">{order.id}</p><h4 className="mt-1 text-lg font-semibold">{order.customer_name}</h4><p>{order.customer_email} · {order.customer_phone}</p></div><div><p className="font-semibold">{aud(Number(order.total_aud))} AUD · <span className={order.status === "paid" ? "text-green-700" : "text-amber-700"}>{order.status}</span></p><p className="text-muted-foreground">Design path: {order.design_path === "ai" ? "AI portrait" : "Photo as is"}</p><p className="text-muted-foreground">Approved dispatch estimate: {order.dispatch_estimate ? formatAuDispatch(order.dispatch_estimate) : "Not set"}</p></div><div className="space-y-1">{order.items.map((item: any, index: number) => <p key={`${item.key}-${index}`}><strong>{item.name} × {item.quantity}</strong> — {item.detail}</p>)}</div><p className="text-xs text-muted-foreground">Placed {new Date(order.created_at).toLocaleString()} {order.paid_at && `· Paid ${new Date(order.paid_at).toLocaleString()}`}</p></div>
          <div className="space-y-3 text-sm"><div><p className="font-semibold">Australian delivery address</p><p>{order.customer_name}<br />{address.line1}{address.line2 && <>, {address.line2}</>}<br />{address.city}, {address.state} {address.postal_code}<br />Australia</p></div><Button variant="outline" size="sm" onClick={() => mutation.mutate({ action: "download", orderId: order.id })} disabled={mutation.isPending}><Download className="mr-2 h-4 w-4" />Download highest-resolution design</Button>
            <div className="rounded-lg bg-muted/50 p-3"><p className="font-semibold">Keepsakes: {order.keepsake_fulfillment_status}</p>{order.keepsake_sent_at && <p className="text-xs text-muted-foreground">Sent {new Date(order.keepsake_sent_at).toLocaleString()} {order.tracking_number && `· ${order.tracking_number}`}</p>}{order.status === "paid" && order.keepsake_fulfillment_status !== "sent" && <Button size="sm" className="mt-2" onClick={() => { setSending({ id: order.id, target: "keepsake" }); setTracking(order.tracking_number ?? ""); }}><PackageCheck className="mr-2 h-4 w-4" />Mark keepsakes as sent</Button>}</div>
            {hasSculpture && <div className="rounded-lg bg-muted/50 p-3"><p className="font-semibold">Sculpture: {order.sculpture_fulfillment_status}</p><p className="text-xs text-muted-foreground">Place manually with Slant 3D only after your own approval.</p>{order.sculpture_sent_at && <p className="text-xs text-muted-foreground">Sent {new Date(order.sculpture_sent_at).toLocaleString()} {order.sculpture_tracking_number && `· ${order.sculpture_tracking_number}`}</p>}{order.status === "paid" && order.sculpture_fulfillment_status !== "sent" && <Button size="sm" variant="outline" className="mt-2" onClick={() => { setSending({ id: order.id, target: "sculpture" }); setTracking(order.sculpture_tracking_number ?? ""); }}><PackageCheck className="mr-2 h-4 w-4" />Mark sculpture as sent</Button>}</div>}
          </div>
        </div>
        {sending?.id === order.id && <div className="mt-4 flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-end"><div className="flex-1"><label htmlFor={`tracking-${order.id}`} className="text-xs font-medium">Tracking ID (optional)</label><Input id={`tracking-${order.id}`} value={tracking} onChange={(e) => setTracking(e.target.value)} className="mt-1" /></div><Button onClick={() => mutation.mutate({ action: "mark_sent", orderId: order.id, target: sending.target, trackingNumber: tracking.trim() })} disabled={mutation.isPending}>Confirm {sending.target} sent</Button><Button variant="ghost" onClick={() => setSending(null)}>Cancel</Button></div>}
      </article>;
    })}</div>
    <p className="text-xs text-muted-foreground">Design download links expire after one hour. Use the downloaded file for manual upscaling and Printful placement.</p>
  </section>;
}
