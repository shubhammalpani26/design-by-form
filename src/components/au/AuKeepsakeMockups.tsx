import mugMockup from "@/assets/au-keepsakes/au-keepsake-mug.png.asset.json";

export type AuFrame = "black" | "white" | "oak";
const frameClass: Record<AuFrame, string> = {
  black: "bg-au-frame-black",
  white: "bg-au-frame-white",
  oak: "bg-au-frame-oak",
};

export function AuKeepsakeMockups({ image, frame, petName, showPrint, showMug }: { image: string; frame: AuFrame; petName?: string; showPrint: boolean; showMug: boolean }) {
  return <div className={`grid grid-cols-1 gap-4 ${showPrint && showMug ? "sm:grid-cols-2" : ""}`} aria-label="Your design on the selected keepsakes">
    {showPrint && <div className="rounded-2xl border border-au-line bg-au-product p-5">
      <div className={`mx-auto aspect-[3/4] w-[72%] p-2 shadow-medium ${frameClass[frame]}`}>
        <div className="h-full w-full bg-au-frame-mat p-4 sm:p-5">
          <img src={image} alt={`${petName || "Your"} framed print preview`} className="h-full w-full object-cover" />
        </div>
      </div>
      <p className="mt-4 text-center text-xs font-semibold text-au-ink">30×40 cm · {frame.charAt(0).toUpperCase() + frame.slice(1)} frame</p>
    </div>}
    {showMug && <div className="rounded-2xl border border-au-line bg-au-product p-5">
      <div className="relative mx-auto aspect-[4/3] w-full max-w-[390px] overflow-hidden rounded-xl">
        <img src={mugMockup.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <img src={image} alt={`${petName || "Your"} mug preview`} className="absolute left-[25%] top-[31%] h-[58%] w-[41%] rounded-b-[3%] object-cover" />
      </div>
      <p className="mt-4 text-center text-xs font-semibold text-au-ink">Photo mug · your approved design</p>
    </div>}
  </div>;
}
