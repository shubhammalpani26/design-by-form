export interface AuPhoto { dataUrl: string; name: string; width: number; height: number }
export interface AuDesign {
  previewId: string;
  previewUrl: string;
  designPath: "upload" | "ai";
  petName: string;
  lowResolution: boolean;
  width?: number | null;
  height?: number | null;
  approvedAt?: string | null;
  dispatchEstimate?: string | null;
  sculpturePreviewId?: string | null;
  sculpturePreviewUrl?: string | null;
}
export interface AuCheckoutDetails {
  name: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postcode: string;
}
export const emptyAuCheckoutDetails: AuCheckoutDetails = { name: "", email: "", phone: "", line1: "", line2: "", city: "", state: "", postcode: "" };
