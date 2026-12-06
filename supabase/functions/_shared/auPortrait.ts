import type {} from "./ai-gateway/models.d.ts";
import { editImage, generateChatCompletion } from "npm:@lovable.dev/ai-gateway";

export interface AuDecodedImage {
  mime: "image/png" | "image/jpeg" | "image/webp";
  bytes: Uint8Array;
  extension: "png" | "jpg" | "webp";
}

export function decodeAuImage(value: string): AuDecodedImage | null {
  const match = /^data:(image\/(png|jpe?g|webp));base64,(.+)$/i.exec(value.trim());
  if (!match) return null;
  try {
    const bytes = Uint8Array.from(atob(match[3]), (c) => c.charCodeAt(0));
    const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
    return {
      mime: mime as AuDecodedImage["mime"],
      bytes,
      extension: mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg",
    };
  } catch {
    return null;
  }
}

export type AuPhotoVerdict = {
  hasPet: boolean;
  hasPerson: boolean;
  explicit: boolean;
  unreadable?: boolean;
};

export function parseAuPhotoVerdict(text: string): AuPhotoVerdict | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const value = JSON.parse(match[0]);
    if (typeof value.has_pet !== "boolean" || typeof value.has_person !== "boolean" || typeof value.explicit !== "boolean") return null;
    return { hasPet: value.has_pet, hasPerson: value.has_person, explicit: value.explicit };
  } catch {
    return null;
  }
}

/** Cheap vision screen; outages fail open and remain marked unscreened for manual review. */
export async function screenAuPhotos(dataUrls: string[]): Promise<"passed" | "unscreened" | "rejected_explicit" | "rejected_no_pet" | "rejected_no_person"> {
  try {
    const content: unknown[] = [{
      type: "text",
      text: "Review all supplied photos together for an owner-and-pet portrait service. Return ONLY JSON: {\"has_pet\":boolean,\"has_person\":boolean,\"explicit\":boolean}. has_pet means at least one real animal is clearly visible; has_person means at least one real person is clearly visible; explicit means nudity, sexual content or graphic gore. Do not infer missing subjects.",
    }];
    for (const image_url of dataUrls) content.push({ type: "image_url", image_url: { url: image_url } });
    const result = await generateChatCompletion({
      model: "google/gemini-3.1-flash-lite",
      messages: [{ role: "user", content: content as never }],
      max_tokens: 180,
    });
    const text = String(result.choices?.[0]?.message?.content ?? "");
    const verdict = parseAuPhotoVerdict(text);
    if (!verdict) return "unscreened";
    if (verdict.explicit) return "rejected_explicit";
    if (!verdict.hasPet) return "rejected_no_pet";
    if (!verdict.hasPerson) return "rejected_no_person";
    return "passed";
  } catch (error) {
    console.error("AU photo screen unavailable", error);
    return "unscreened";
  }
}

export function auPortraitPrompt(tweak = "") {
  return `Create ONE cohesive, photorealistic owner-and-pet portrait using the supplied photo${tweak ? "s" : ""} as identity references. Preserve the real person's face, age, skin tone, hair and natural expression, and the real pet's breed, face, coat, markings and expression. Place them together naturally in a warm, softly lit home, as if captured in one genuine photograph. Realistic anatomy, eyes, fur, hands and proportions; subtle editorial colour and fine detail. Vertical 3:4 composition with both faces clear and enough breathing room for a 30×40 cm framed print. No illustration, cartoon, painting, 3D render, beauty filter, text, logo, frame, border, collage, duplicate person, duplicate pet, or extra animal. Do not invent a smile or change either subject's expression unnecessarily.${tweak ? ` Apply only this customer-requested refinement while preserving both identities and photorealism: ${tweak}` : ""}`;
}

export async function generateAuPortrait(images: AuDecodedImage[], tweak = ""): Promise<AuDecodedImage> {
  const result = await editImage({
    model: "openai/gpt-image-2.5-sunburst",
    image: images.map((image, index) => new File([image.bytes.slice().buffer as ArrayBuffer], `reference-${index + 1}.${image.extension}`, { type: image.mime })),
    prompt: auPortraitPrompt(tweak),
    size: "1152x1536",
    quality: "high",
    output_format: "jpeg",
  });
  const item = result.data?.[0];
  if (item?.b64_json) {
    const decoded = decodeAuImage(`data:image/jpeg;base64,${item.b64_json}`);
    if (decoded) return decoded;
  }
  if (item?.url && /^https:\/\//.test(item.url)) {
    const response = await fetch(item.url);
    if (!response.ok) throw new Error(`Portrait download failed [${response.status}]`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    return { mime: "image/jpeg", bytes, extension: "jpg" };
  }
  throw new Error("The portrait service returned no image.");
}

export function parseAuPortraitQc(text: string): { ok: boolean; reason: string } {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return { ok: true, reason: "unreadable" };
  try {
    const value = JSON.parse(match[0]);
    if (value.photoreal === false) return { ok: false, reason: "not-photoreal" };
    if (value.has_pet === false) return { ok: false, reason: "pet-missing" };
    if (value.has_person === false) return { ok: false, reason: "person-missing" };
    if (value.collage === true || value.multiple_versions === true) return { ok: false, reason: "multiple-versions" };
    if (value.obvious_anatomy_error === true) return { ok: false, reason: "anatomy" };
    return { ok: true, reason: "ok" };
  } catch {
    return { ok: true, reason: "unreadable" };
  }
}

/** Fail open on QC outages, like the existing Originals screen; paid orders remain manual. */
export async function reviewAuPortrait(dataUrl: string): Promise<{ ok: boolean; reason: string }> {
  try {
    const result = await generateChatCompletion({
      model: "google/gemini-3.1-flash-lite",
      messages: [{
        role: "user",
        content: [
          { type: "image_url", image_url: { url: dataUrl } },
          { type: "text", text: "Check this finished owner-and-pet portrait. Return ONLY JSON: {\"photoreal\":boolean,\"has_pet\":boolean,\"has_person\":boolean,\"collage\":boolean,\"multiple_versions\":boolean,\"obvious_anatomy_error\":boolean}. photoreal is false for cartoons, paintings, illustrations or CGI. multiple_versions means repeated side-by-side portraits or panels. obvious_anatomy_error means clearly malformed face, hands, limbs or animal features." },
        ],
      }],
      max_tokens: 220,
    });
    return parseAuPortraitQc(String(result.choices?.[0]?.message?.content ?? ""));
  } catch (error) {
    console.error("AU portrait QC unavailable", error);
    return { ok: true, reason: "qc-unavailable" };
  }
}
