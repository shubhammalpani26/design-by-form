import { Minus, Plus } from "lucide-react";
import { AU_PRICES, aud } from "@/lib/auKeepsake";
import type { AuFrame } from "./AuKeepsakeMockups";
import mug from "@/assets/au-keepsakes/au-keepsake-mug.png.asset.json";
import framed from "@/assets/au-keepsakes/au-framed-print.png.asset.json";

function Quantity({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <div className="flex items-center justify-between gap-3">
    <span className="text-sm font-medium text-au-ink">{value > 0 ? "Selected" : "Add to your order"}</span>
    <div className="flex items-center gap-3">
      <button type="button" aria-label={`Decrease ${label} quantity`} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - 1))} className="grid h-11 w-11 place-items-center rounded-full border border-au-line text-au-ink disabled:opacity-40"><Minus className="h-4 w-4" /></button>
      <span className="w-5 text-center font-semibold text-au-ink" aria-live="polite">{value}</span>
      <button type="button" aria-label={`Increase ${label} quantity`} disabled={value >= 10} onClick={() => onChange(Math.min(10, value + 1))} className="grid h-11 w-11 place-items-center rounded-full border border-au-line text-au-ink disabled:opacity-40"><Plus className="h-4 w-4" /></button>
    </div>
  </div>;
}

export function AuKeepsakePicker({ printQuantity, mugQuantity, frameColor, onPrintQuantity, onMugQuantity, onFrameColor }: {
  printQuantity: number;
  mugQuantity: number;
  frameColor: AuFrame;
  onPrintQuantity: (quantity: number) => void;
  onMugQuantity: (quantity: number) => void;
  onFrameColor: (frame: AuFrame) => void;
}) {
  return <div>
    <div className="grid gap-4 sm:grid-cols-2">
      <article className={`overflow-hidden rounded-2xl border-2 bg-au-card ${printQuantity ? "border-au-brand" : "border-au-line"}`}>
        <img src={framed.url} alt="Framed pet portrait in a black frame" className="aspect-[4/3] w-full object-cover" />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-sans text-xl font-semibold text-au-ink">Framed print</h3><p className="mt-1 text-sm text-au-mute">30×40 cm · ready to display</p></div><p className="text-lg font-semibold text-au-brand">{aud(AU_PRICES.print)}</p></div>
          <div className="mt-4"><Quantity label="framed print" value={printQuantity} onChange={onPrintQuantity} /></div>
        </div>
      </article>
      <article className={`overflow-hidden rounded-2xl border-2 bg-au-card ${mugQuantity ? "border-au-brand" : "border-au-line"}`}>
        <img src={mug.url} alt="White ceramic mug with a pet portrait" className="aspect-[4/3] w-full object-cover" />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-sans text-xl font-semibold text-au-ink">Photo mug</h3><p className="mt-1 text-sm text-au-mute">Classic ceramic mug · your design</p></div><p className="text-lg font-semibold text-au-brand">{aud(AU_PRICES.mug)}</p></div>
          <div className="mt-4"><Quantity label="photo mug" value={mugQuantity} onChange={onMugQuantity} /></div>
        </div>
      </article>
    </div>
    {printQuantity + mugQuantity === 0 && <p className="mt-4 text-center text-sm font-medium text-au-accent" role="alert">Choose a framed print or photo mug to continue.</p>}
    {printQuantity > 0 && <fieldset className="mt-5 rounded-2xl border border-au-line bg-au-card p-4"><legend className="px-2 text-sm font-semibold text-au-ink">Choose your frame colour</legend><div className="mt-2 grid grid-cols-3 gap-2">{(["black", "white", "oak"] as AuFrame[]).map((color) => <button key={color} type="button" aria-pressed={frameColor === color} onClick={() => onFrameColor(color)} className={`min-h-11 rounded-full border text-sm font-medium capitalize ${frameColor === color ? "border-au-brand bg-au-brand text-au-brand-foreground" : "border-au-line bg-au-paper text-au-ink"}`}>{color}</button>)}</div></fieldset>}
  </div>;
}
