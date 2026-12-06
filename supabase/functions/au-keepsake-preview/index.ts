import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@4";
import { GatewayError } from "npm:@lovable.dev/ai-gateway";
import {
  decodeAuImage,
  generateAuPortrait,
  reviewAuPortrait,
  screenAuPhotos,
} from "../_shared/auPortrait.ts";
import { auDispatchEstimate } from "../_shared/auKeepsake.ts";
import { auPreviewAllowance, hashAuIp, requestIp } from "../_shared/auPreviewUsage.ts";
import { imageSize } from "../_shared/previewQc.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_IMAGE_BYTES = 16 * 1024 * 1024;
const Action = z.enum(["upload", "generate", "approve", "link_sculpture", "usage"]);
const RequestSchema = z.object({
  action: Action,
  petName: z.string().trim().max(40).optional(),
  tweak: z.string().trim().max(500).optional(),
  sourceImage: z.string().max(24_000_000).optional(),
  sourceImages: z.array(z.string().max(24_000_000)).max(3).optional(),
  width: z.number().int().positive().max(20000).optional(),
  height: z.number().int().positive().max(20000).optional(),
  previewId: z.string().uuid().optional(),
  sculpturePreviewId: z.string().uuid().optional(),
});

type Identity = { userId: string | null; ipHash: string };

async function identityFor(req: Request, admin: ReturnType<typeof createClient>): Promise<Identity> {
  let userId: string | null = null;
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (token) {
    const { data } = await admin.auth.getUser(token);
    userId = data?.user?.id ?? null;
  }
  return { userId, ipHash: await hashAuIp(requestIp(req)) };
}

function owns(row: { user_id: string | null; ip_hash: string | null }, identity: Identity) {
  return Boolean((identity.userId && row.user_id === identity.userId) || row.ip_hash === identity.ipHash);
}

async function storePrivate(admin: ReturnType<typeof createClient>, bytes: Uint8Array, mime: string, extension: string) {
  const path = `source/${crypto.randomUUID()}.${extension}`;
  const { error } = await admin.storage.from("au-keepsake-uploads").upload(path, bytes, {
    contentType: mime,
    upsert: false,
  });
  if (error) throw new Error(`Could not save the photo: ${error.message}`);
  return path;
}

async function storePublicPreview(admin: ReturnType<typeof createClient>, bytes: Uint8Array, mime: string, extension: string) {
  const path = `au-keepsakes/preview/${crypto.randomUUID()}.${extension}`;
  const { error } = await admin.storage.from("product-images").upload(path, bytes, {
    contentType: mime,
    upsert: false,
  });
  if (error) throw new Error(`Could not save the preview: ${error.message}`);
  return admin.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Please check the photo and details, then try again." }, 400);
    const body = parsed.data;
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const identity = await identityFor(req, admin);
    const petName = String(body.petName ?? "").trim().slice(0, 40);

    if (body.action === "usage") {
      const allowance = await auPreviewAllowance(admin, identity);
      return json({ remaining: allowance.remaining, used: allowance.used, limit: 4 });
    }

    if (body.action === "upload") {
      if (!body.sourceImage) return json({ error: "Choose a photo first." }, 400);
      const decoded = decodeAuImage(body.sourceImage);
      if (!decoded) return json({ error: "Use a JPG, PNG or WebP photo." }, 400);
      if (decoded.bytes.byteLength > MAX_IMAGE_BYTES) return json({ error: "That photo is over 16 MB. Choose a smaller file." }, 400);
      const measured = imageSize(decoded.bytes);
      const width = measured?.w ?? body.width ?? null;
      const height = measured?.h ?? body.height ?? null;
      const longEdge = width && height ? Math.max(width, height) : 0;
      const lowResolution = longEdge > 0 && longEdge < 3500;
      const designFilePath = await storePrivate(admin, decoded.bytes, decoded.mime, decoded.extension);
      const previewUrl = await storePublicPreview(admin, decoded.bytes, decoded.mime, decoded.extension);
      const { data: row, error } = await admin.from("au_keepsake_previews").insert({
        user_id: identity.userId,
        ip_hash: identity.ipHash,
        design_path: "upload",
        pet_name: petName,
        source_paths: [designFilePath],
        design_file_path: designFilePath,
        preview_image_url: previewUrl,
        image_width: width,
        image_height: height,
        low_resolution: lowResolution,
        photo_screen: "not_screened_print_as_is",
      }).select("id").single();
      if (error || !row) throw new Error(`Could not save this design: ${error?.message ?? "unknown error"}`);
      return json({
        previewId: row.id,
        previewUrl,
        designPath: "upload",
        petName,
        width,
        height,
        lowResolution,
        longEdge,
      });
    }

    if (body.action === "generate") {
      const sourceImages = body.sourceImages ?? [];
      if (!sourceImages.length) return json({ error: "Add at least one clear photo of you and your pet." }, 400);
      const decoded = sourceImages.map(decodeAuImage);
      if (decoded.some((image) => !image)) return json({ error: "Use JPG, PNG or WebP photos only." }, 400);
      const images = decoded.filter(Boolean) as NonNullable<ReturnType<typeof decodeAuImage>>[];
      if (images.some((image) => image.bytes.byteLength > MAX_IMAGE_BYTES)) {
        return json({ error: "One of those photos is over 16 MB. Choose a smaller file." }, 400);
      }
      const allowance = await auPreviewAllowance(admin, identity);
      if (!allowance.allowed) return json({
        error: "You've used today's four design previews. Please come back tomorrow — your approved design is still saved.",
        code: "PREVIEW_LIMIT",
      }, 429);

      const photoScreen = await screenAuPhotos(sourceImages);
      const sourcePaths: string[] = [];
      for (const image of images) sourcePaths.push(await storePrivate(admin, image.bytes, image.mime, image.extension));
      if (photoScreen.startsWith("rejected")) {
        await admin.from("au_keepsake_previews").insert({
          user_id: identity.userId,
          ip_hash: identity.ipHash,
          design_path: "ai",
          pet_name: petName,
          source_paths: sourcePaths,
          design_file_path: sourcePaths[0],
          preview_image_url: "",
          photo_screen: photoScreen,
        });
        const message = photoScreen === "rejected_explicit"
          ? "We can't use those photos. Please choose clear, family-friendly photos of you and your pet."
          : photoScreen === "rejected_no_person"
            ? "We found your pet, but not you. Add a clear photo that includes you, or one of you and one of your pet."
            : "We couldn't find a pet in those photos. Add a clear pet photo and try again.";
        return json({ error: message, code: photoScreen }, 400);
      }

      const portrait = await generateAuPortrait(images, String(body.tweak ?? "").trim());
      const portraitDataUrl = `data:image/jpeg;base64,${btoa(Array.from(portrait.bytes, (byte) => String.fromCharCode(byte)).join(""))}`;
      const qc = await reviewAuPortrait(portraitDataUrl);
      const designFilePath = await storePrivate(admin, portrait.bytes, portrait.mime, portrait.extension);
      const previewUrl = await storePublicPreview(admin, portrait.bytes, portrait.mime, portrait.extension);
      const dimensions = imageSize(portrait.bytes);
      const { data: row, error } = await admin.from("au_keepsake_previews").insert({
        user_id: identity.userId,
        ip_hash: identity.ipHash,
        design_path: "ai",
        pet_name: petName,
        source_paths: sourcePaths,
        design_file_path: designFilePath,
        preview_image_url: previewUrl,
        image_width: dimensions?.w ?? 1152,
        image_height: dimensions?.h ?? 1536,
        low_resolution: false,
        tweak: String(body.tweak ?? "").trim(),
        photo_screen: qc.ok ? photoScreen : "rejected_qc",
      }).select("id").single();
      if (error || !row) throw new Error(`Could not save this portrait: ${error?.message ?? "unknown error"}`);
      if (!qc.ok) return json({
        error: "That version didn't pass our photo check. Try again or tweak the design — nothing has been added to your order.",
        code: "QC_REJECTED",
      }, 502);
      return json({
        previewId: row.id,
        previewUrl,
        designPath: "ai",
        petName,
        remaining: allowance.remaining === null ? null : Math.max(0, allowance.remaining - 1),
        photoScreen,
      });
    }

    if (!body.previewId || !UUID.test(body.previewId)) return json({ error: "Preview not found." }, 400);
    const { data: preview } = await admin.from("au_keepsake_previews")
      .select("id, user_id, ip_hash, approved_at, design_path")
      .eq("id", body.previewId).maybeSingle();
    if (!preview || !owns(preview, identity)) {
      return json({ error: "We couldn't find that preview on this device." }, 404);
    }

    if (body.action === "approve") {
      const approvedAt = preview.approved_at ?? new Date().toISOString();
      const { error } = await admin.from("au_keepsake_previews").update({
        ...(preview.approved_at ? {} : { approved_at: approvedAt }),
        pet_name: petName,
      }).eq("id", preview.id);
      if (error) return json({ error: "We couldn't approve that design. Please try again." }, 500);
      return json({ ok: true, approvedAt, dispatchEstimate: auDispatchEstimate(new Date(approvedAt)) });
    }

    if (body.action === "link_sculpture") {
      if (!body.sculpturePreviewId || !UUID.test(body.sculpturePreviewId)) return json({ error: "Sculpture preview not found." }, 400);
      const { data: sculpture } = await admin.from("originals_previews")
        .select("id, user_id, ip_hash, personalization, preview_image_url, photo_screen")
        .eq("id", body.sculpturePreviewId).maybeSingle();
      const flow = (sculpture?.personalization as Record<string, unknown> | null)?.flow;
      if (!sculpture?.preview_image_url || flow !== "au_keepsake" || !owns(sculpture, identity)) {
        return json({ error: "We couldn't connect that sculpture preview. Please create it again." }, 404);
      }
      if (typeof sculpture.photo_screen === "string" && sculpture.photo_screen.startsWith("rejected")) {
        return json({ error: "That photo can't be used for a sculpture." }, 400);
      }
      const { error } = await admin.from("au_keepsake_previews").update({
        sculpture_preview_id: sculpture.id,
        sculpture_preview_url: sculpture.preview_image_url,
      }).eq("id", preview.id);
      if (error) return json({ error: "We couldn't save the sculpture preview. Please try again." }, 500);
      return json({ ok: true, sculpturePreviewId: sculpture.id, sculpturePreviewUrl: sculpture.preview_image_url });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("AU portrait gateway error", { code: error.code, status: error.httpStatus, outcome: error.outcome, ids: error.ids });
      const status = error.code === "RATE_LIMIT" ? 429 : error.code === "PAYMENT_REQUIRED" ? 503 : 502;
      return json({ error: "The portrait studio is busy just now. Your photos are safe — please try again shortly." }, status);
    }
    console.error("au-keepsake-preview error", error);
    return json({ error: error instanceof Error && error.message.startsWith("Could not save") ? error.message : "We couldn't create that preview. Please try again." }, 500);
  }
});
