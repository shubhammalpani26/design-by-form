import type { AuCheckoutDetails } from "@/components/au/types";

export interface AuDraft {
  savedAt: number;
  path: "upload" | "ai";
  photos: { dataUrl: string; name: string; width: number; height: number }[];
  design: any;
  printQuantity: number;
  mugQuantity: number;
  frameColor: "black" | "white" | "oak";
  sculptureAdded: boolean;
  checkoutDetails?: AuCheckoutDetails;
}
const DB = "nyzora-au-keepsake";
const STORE = "draft";
const KEY = "current";
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function saveAuDraft(draft: AuDraft) {
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ ...draft, savedAt: Date.now() }, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch { /* best effort */ }
}
export async function loadAuDraft(): Promise<AuDraft | null> {
  try {
    const db = await open();
    const value = await new Promise<AuDraft | null>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve((req.result as AuDraft) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return value && Date.now() - value.savedAt < 48 * 60 * 60 * 1000 ? value : null;
  } catch { return null; }
}
export async function clearAuDraft() {
  try {
    const db = await open();
    await new Promise<void>((resolve) => { const tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).delete(KEY); tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); });
    db.close();
  } catch { /* ignore */ }
}
