import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { loadSet, STORE_NAME } from "../lib/sets.mts";

// A short link to a Crossword Maker puzzle: /x/<id> sends the visitor on to the puzzle.
// It only ever redirects to Crossword Maker, never to an address someone supplies.
const CROSSWORD = "https://crossword-maker-app.netlify.app/";

export default async (req: Request, context: Context) => {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const result = await loadSet(store, context.params.id ?? "");
  const code = String(result.json.code ?? "");
  if (result.status !== 200 || result.json.kind !== "x" || !/^[zp][A-Za-z0-9_-]+$/.test(code)) {
    return new Response("We could not find this puzzle. Ask your trainer for the link again.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return new Response(null, {
    status: 302,
    headers: { location: `${CROSSWORD}#${code[0]}=${code.slice(1)}`, "cache-control": "public, max-age=86400" },
  });
};

export const config: Config = {
  path: "/x/:id",
  method: "GET",
};
