import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { loadAct, ACT_STORE } from "../lib/acts.mts";

// Returns a saved Spot On or Pinpoint activity for a short link, until it is 30 days old.
export default async (req: Request, context: Context) => {
  const store = getStore({ name: ACT_STORE, consistency: "strong" });
  const result = await loadAct(store, context.params.id ?? "", Date.now());
  return Response.json(result.json, { status: result.status, headers: { "cache-control": result.status === 200 ? "private, max-age=3600" : "no-store" } });
};

export const config: Config = {
  path: "/api/activities/:id",
  method: "GET",
};
