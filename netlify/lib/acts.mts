// Shared logic for "Send to phones": a Spot On or Pinpoint activity (pictures plus a few words)
// kept for 30 days so a group can open it from a short link or QR code.
// The id starts with the day it was saved, so an old activity can be refused and cleaned up without opening it.

export interface ActStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
  delete(key: string): Promise<unknown>;
}

export const ACT_STORE = "shared-activities";
export const KEEP_DAYS = 30;
export const MAX_BODY = 4_500_000; // characters; Netlify refuses bodies much larger than this
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no look-alikes (0/o, 1/l/i)
const ID_PATTERN = /^[a-z2-9]{12}$/;
const DAY = 86_400_000;
// Photos and pages only. The tools make JPEGs, so nothing else is accepted.
const PICTURE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

type Result = { status: number; json: Record<string, unknown> };

function dayCode(day: number): string {
  let s = "";
  for (let i = 0; i < 4; i++) { s = ALPHABET[day % ALPHABET.length] + s; day = Math.floor(day / ALPHABET.length); }
  return s;
}
export function dayOf(id: string): number {
  let day = 0;
  for (const ch of id.slice(0, 4)) day = day * ALPHABET.length + ALPHABET.indexOf(ch);
  return day;
}
export function expired(id: string, now: number): boolean {
  return Math.floor(now / DAY) - dayOf(id) > KEEP_DAYS;
}
function newId(now: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let id = dayCode(Math.floor(now / DAY));
  for (const b of bytes) id += ALPHABET[b % ALPHABET.length];
  return id;
}

const text = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const pct = (v: unknown) => Math.min(100, Math.max(0, Number(v) || 0));

// Keep only the fields the tools use, so nothing else can be stored.
function tidy(kind: unknown, data: any): Record<string, unknown> | null {
  if (!data || typeof data !== "object") return null;
  if (kind === "spot") {
    if (typeof data.img !== "string" || !PICTURE.test(data.img) || !Array.isArray(data.s) || data.s.length < 1 || data.s.length > 20) return null;
    return { t: text(data.t, 80), a: text(data.a, 160), img: data.img,
      s: data.s.map((p: any) => [pct(p?.[0]), pct(p?.[1]), text(p?.[2], 60), text(p?.[3], 200)]) };
  }
  if (kind === "pin") {
    if (!Array.isArray(data.p) || data.p.length < 1 || data.p.length > 30 || !data.p.every((u: unknown) => typeof u === "string" && PICTURE.test(u))) return null;
    if (!Array.isArray(data.q) || data.q.length < 1 || data.q.length > 15) return null;
    const q = data.q.map((x: any) => [text(x?.[0], 240), Math.trunc(Number(x?.[1])), pct(x?.[2]), pct(x?.[3]), pct(x?.[4]), pct(x?.[5]), text(x?.[6], 240)]);
    if (q.some((x: any[]) => !(x[1] >= 0 && x[1] < data.p.length))) return null;
    return { t: text(data.t, 80), p: data.p, q };
  }
  return null;
}

export async function saveAct(store: ActStore, raw: string, now: number): Promise<Result> {
  if (raw.length > MAX_BODY) return { status: 413, json: { error: "too large" } };
  let body: any;
  try { body = JSON.parse(raw); } catch { return { status: 400, json: { error: "bad request" } }; }
  const data = tidy(body?.kind, body?.data);
  if (!data) return { status: 400, json: { error: "bad request" } };
  for (let i = 0; i < 3; i++) {
    const id = newId(now);
    if ((await store.get(id)) !== null) continue;
    await store.set(id, JSON.stringify({ kind: body.kind, data }));
    return { status: 200, json: { id, days: KEEP_DAYS } };
  }
  return { status: 500, json: { error: "could not save" } };
}

export async function loadAct(store: ActStore, id: string, now: number): Promise<Result> {
  if (!ID_PATTERN.test(id)) return { status: 404, json: { error: "not found" } };
  if (expired(id, now)) { await store.delete(id); return { status: 404, json: { error: "expired" } }; }
  const value = await store.get(id);
  if (value === null) return { status: 404, json: { error: "not found" } };
  return { status: 200, json: JSON.parse(value) };
}
