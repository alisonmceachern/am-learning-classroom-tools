// Shared logic for saving and loading quiz and cue card sets, and short links to crossword puzzles.
// A set is stored as "<kind>:<code>", where code is the same compressed text
// the tools already put in their long links. No names, scores or accounts.

export interface SetStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
}

export const STORE_NAME = "shared-sets";
const MAX_CODE_LENGTH = 100_000;
const ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no look-alikes (0/o, 1/l/i)
export const ID_PATTERN = /^[a-z2-9]{7,11}$/;

type Result = { status: number; json: Record<string, unknown> };

async function idFor(value: string, length: number): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  let id = "";
  for (let i = 0; i < length; i++) id += ID_ALPHABET[digest[i] % ID_ALPHABET.length];
  return id;
}

export async function saveSet(store: SetStore, body: unknown): Promise<Result> {
  const { kind, code } = (body ?? {}) as { kind?: unknown; code?: unknown };
  // q = quiz, d = cue cards, x = a Crossword Maker puzzle (its link is shortened for slides and QR codes)
  if ((kind !== "q" && kind !== "d" && kind !== "x") || typeof code !== "string") return { status: 400, json: { error: "bad request" } };
  if (code.length > MAX_CODE_LENGTH) return { status: 413, json: { error: "too large" } };
  const shape = kind === "x" ? /^[zp][A-Za-z0-9_-]+$/ : /^[zj][A-Za-z0-9_-]+$/;
  if (!shape.test(code)) return { status: 400, json: { error: "bad request" } };

  const value = `${kind}:${code}`;
  // The id comes from the content, so saving the same set twice gives the same link.
  for (const length of [7, 9, 11]) {
    const id = await idFor(value, length);
    const existing = await store.get(id);
    if (existing === value) return { status: 200, json: { id } };
    if (existing === null) {
      await store.set(id, value);
      return { status: 200, json: { id } };
    }
    // A different set already has this id: try a longer one.
  }
  return { status: 500, json: { error: "could not save" } };
}

export async function loadSet(store: SetStore, id: string): Promise<Result> {
  if (!ID_PATTERN.test(id)) return { status: 404, json: { error: "not found" } };
  const value = await store.get(id);
  if (value === null) return { status: 404, json: { error: "not found" } };
  const cut = value.indexOf(":");
  return { status: 200, json: { kind: value.slice(0, cut), code: value.slice(cut + 1) } };
}
