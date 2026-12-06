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
