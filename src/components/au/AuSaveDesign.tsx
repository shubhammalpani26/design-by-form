import { useEffect, useRef, useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

async function fnError(error: unknown, fallback: string) {
  const context = (error as { context?: Response })?.context;
  if (context) {
    try { const body = await context.json(); if (body?.error) return String(body.error); } catch { /* use fallback */ }
  }
  return fallback;
}

/** Appears only on an exit attempt; never takes space in the preview itself. */
export function AuSaveDesign({ active, previewId, petName }: { active: boolean; previewId: string; petName: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState("");
  const askedRef = useRef(false);
  const exitShownRef = useRef(false);
  const guardRef = useRef(false);
  const backExitRef = useRef(false);
  const sentToRef = useRef("");
  sentToRef.current = sentTo;

  useEffect(() => {
    if (!active || askedRef.current) return;
    askedRef.current = true;
    guardRef.current = true;
    window.history.pushState({ ...window.history.state, auSaveDesign: true }, "");
    const onPop = () => {
      if (window.history.state?.auSaveDesign) return;
      guardRef.current = false;
      if (sentToRef.current || exitShownRef.current) { window.history.back(); return; }
      exitShownRef.current = true;
      backExitRef.current = true;
      setOpen(true);
    };
    const onMouseLeave = (event: MouseEvent) => {
      if (event.clientY > 0 || sentToRef.current || exitShownRef.current) return;
      exitShownRef.current = true;
      backExitRef.current = false;
      setOpen(true);
    };
    window.addEventListener("popstate", onPop);
    document.documentElement.addEventListener("mouseleave", onMouseLeave);
    return () => {
      askedRef.current = false;
      window.removeEventListener("popstate", onPop);
      document.documentElement.removeEventListener("mouseleave", onMouseLeave);
      if (guardRef.current && window.history.state?.auSaveDesign) {
        guardRef.current = false;
        window.history.back();
      }
    };
  }, [active]);

  const stay = () => {
    setOpen(false);
    setError(null);
    if (!window.history.state?.auSaveDesign) {
      window.history.pushState({ ...window.history.state, auSaveDesign: true }, "");
      guardRef.current = true;
    }
  };
  const leave = () => {
    setOpen(false);
    guardRef.current = false;
    window.history.go(backExitRef.current ? -1 : -2);
  };
  const save = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter a valid email address."); return; }
    setBusy(true); setError(null);
    const { data, error: invokeError } = await supabase.functions.invoke("au-keepsake-email", { body: { action: "save", previewId, email: email.trim() } });
    setBusy(false);
    if (invokeError || !data?.ok) { setError(data?.error || await fnError(invokeError, "We couldn't save that email. Please try again.")); return; }
    setSentTo(email.trim());
  };

  return <Dialog open={open} onOpenChange={(next) => { if (!next) stay(); }}>
    <DialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl border-au-line bg-au-paper p-5 text-au-ink sm:p-6" onOpenAutoFocus={(event) => event.preventDefault()}>
      <DialogHeader className="text-left">
        <DialogTitle className="pr-7 font-sans text-2xl font-semibold">{sentTo ? "Your design is saved" : `Save ${petName.trim() ? `${petName.trim()}’s` : "my"} design`}</DialogTitle>
        <DialogDescription className="pt-1 leading-6 text-au-mute">{sentTo ? `We emailed a private link to ${sentTo}. It will work for 48 hours from when you saved it.` : "Get a private link by email. Your design will be saved for 48 hours, with one gentle reminder while it’s available."}</DialogDescription>
      </DialogHeader>
      {!sentTo && <div>
        <Label htmlFor="au-save-email" className="text-au-ink">Email address</Label>
        <Input id="au-save-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@email.com" className="mt-2 h-12 rounded-xl border-au-line bg-au-card text-au-ink" onKeyDown={(event) => { if (event.key === "Enter") void save(); }} />
        {error && <p className="mt-2 text-sm text-destructive" role="alert">{error}</p>}
        <Button type="button" onClick={() => void save()} disabled={busy} className="mt-3 h-12 w-full rounded-full bg-au-accent text-au-accent-foreground hover:bg-au-accent/90">{busy ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Mail className="mr-2 h-5 w-5" />}Save my design</Button>
      </div>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={stay} className="h-11 flex-1 rounded-full border-au-line text-au-ink">Keep browsing</Button>
        <Button type="button" variant="ghost" onClick={leave} className="h-11 flex-1 rounded-full text-au-mute">Leave this page</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
