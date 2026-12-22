import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { expired, ACT_STORE } from "../lib/acts.mts";

// Runs once a day and deletes "Send to phones" activities that are more than 30 days old.
export default async () => {
  const store = getStore({ name: ACT_STORE, consistency: "strong" });
  const { blobs } = await store.list();
  const now = Date.now();
  let removed = 0;
  for (const { key } of blobs) {
    if (expired(key, now)) { await store.delete(key); removed++; }
  }
  console.log(`Activities checked: ${blobs.length}, removed: ${removed}`);
};

export const config: Config = {
  schedule: "@daily",
};
