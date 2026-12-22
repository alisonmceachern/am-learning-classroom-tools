import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { saveAct, ACT_STORE } from "../lib/acts.mts";

// "Send to phones": saves a Spot On or Pinpoint activity for 30 days and returns a short id for its link.
export default async (req: Request, context: Context) => {
  const store = getStore({ name: ACT_STORE, consistency: "strong" });
  const result = await saveAct(store, await req.text(), Date.now());
  return Response.json(result.json, { status: result.status });
};

export const config: Config = {
  path: "/api/activities",
  method: "POST",
  // These are large, so far fewer are allowed per minute than quizzes and cue cards.
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 10 },
};
