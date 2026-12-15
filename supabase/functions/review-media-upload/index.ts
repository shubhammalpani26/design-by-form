import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

/**
 * Hands a shopper (signed in or not) a one-time upload link for a single review
 * photo or video. The server picks the storage path, so browsers never need a
 * write rule on the bucket and cannot choose where a file lands.
 */
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const EXTENSIONS = {
  photo: { jpg: "image/", jpeg: "image/", png: "image/", webp: "image/", heic: "image/", heif: "image/" },
  video: { mp4: "video/", mov: "video/", webm: "video/", m4v: "video/" },
} as const;
const MAX_BYTES = { photo: 15 * 1024 * 1024, video: 100 * 1024 * 1024 } as const;

const Body = z.object({
  kind: z.enum(["photo", "video"]),
  extension: z.string().trim().toLowerCase().regex(/^[a-z0-9]{2,5}$/),
  contentType: z.string().trim().toLowerCase().max(100),
  size: z.number().int().positive(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid upload request.", fields: parsed.error.flatten().fieldErrors }, 400);
    const { kind, extension, contentType, size } = parsed.data;

    const prefix = (EXTENSIONS[kind] as Record<string, string>)[extension];
    if (!prefix || !contentType.startsWith(prefix)) {
      return json({ error: kind === "photo" ? "Please choose a JPG, PNG, WebP or HEIC photo." : "Please choose an MP4, MOV or WebM video." }, 400);
    }
    if (size > MAX_BYTES[kind]) {
      return json({ error: kind === "photo" ? "Photos must be under 15 MB." : "Videos must be under 100 MB." }, 400);
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const path = `reviews/${kind}/${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const { data, error } = await admin.storage.from("product-images").createSignedUploadUrl(path);
    if (error || !data) {
      console.error("review-media-upload: could not create upload link", error?.message);
      return json({ error: "Could not prepare the upload. Please try again." }, 500);
    }
    const publicUrl = admin.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    return json({ path, token: data.token, publicUrl });
  } catch (e) {
    console.error("review-media-upload failed", e instanceof Error ? e.message : e);
    return json({ error: "Could not prepare the upload. Please try again." }, 500);
  }
});
