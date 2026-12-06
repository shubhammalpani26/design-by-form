/** Pure checks that a rendered pet preview shows ONE sculpture, centred on its base. */

/** Width/height of a PNG or JPEG, or null if unreadable. */
export function imageSize(b: Uint8Array): { w: number; h: number } | null {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) {
    const v = new DataView(b.buffer, b.byteOffset);
    return { w: v.getUint32(16), h: v.getUint32(20) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      const len = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
      }
      i += 2 + len;
    }
  }
  return null;
}

/** Side-by-side duplicates come back as wide panoramas; a single product shot never is. */
export function looksLikeMultiPanel(size: { w: number; h: number } | null): boolean {
  return !!size && size.w / size.h > 1.6;
}

export type QcVerdict = { ok: boolean; reason: string };

/** Parse the vision reviewer's JSON. Unparseable answers pass (fail open). */
export function parseQcVerdict(text: string): QcVerdict {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return { ok: true, reason: "unreadable" };
  try {
    const j = JSON.parse(m[0]);
    const count = Number(j.sculpture_count);
    if (Number.isFinite(count) && count !== 1) return { ok: false, reason: `sculptures=${count}` };
    if (j.centred_on_base === false) return { ok: false, reason: "off-centre" };
    if (j.faces_base_front === false) return { ok: false, reason: "twisted" };
    return { ok: true, reason: "ok" };
  } catch {
    return { ok: true, reason: "unreadable" };
  }
}

export const QC_PROMPT =
  "You are checking a product photo of a pet bust sculpture on a rectangular base. Answer ONLY JSON: " +
  '{"sculpture_count": <number of separate sculptures/busts visible, counting repeated views or panels>, ' +
  '"centred_on_base": <true if the bust\'s chest sits centred left-to-right on the base, not shifted to one side or hanging off an edge>, ' +
  '"faces_base_front": <true if the pet\'s chest/body faces the same direction as the base\'s front face (head may turn a little); false if the body is twisted noticeably away from the base front>}';
