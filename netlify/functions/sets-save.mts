import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { saveSet, STORE_NAME } from "../lib/sets.mts";

// Saves a quiz or a set of cue cards and returns a short id for its link.
export default async (req: Request, context: Context) => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const result = await saveSet(store, body);
  // The Presentation Planner runs on another address and saves crossword links from there.
  return Response.json(result.json, { status: result.status, headers: { "access-control-allow-origin": "*" } });
};

export const config: Config = {
  path: "/api/sets",
  method: "POST",
  // Generous enough for a whole class saving at once on one network.
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 120 },
};
