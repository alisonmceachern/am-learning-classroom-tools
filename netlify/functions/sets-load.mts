import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { loadSet, STORE_NAME } from "../lib/sets.mts";

// Returns a saved quiz or set of cue cards for a short link.
export default async (req: Request, context: Context) => {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const result = await loadSet(store, context.params.id ?? "");
  const headers: Record<string, string> =
    result.status === 200
      ? { "cache-control": "public, max-age=86400, immutable" } // a saved set never changes
      : { "cache-control": "no-store" };
  return Response.json(result.json, { status: result.status, headers });
};

export const config: Config = {
  path: "/api/sets/:id",
  method: "GET",
};
