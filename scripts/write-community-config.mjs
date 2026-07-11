import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const supabaseUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
const supabasePublishableKey = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();

if (Boolean(supabaseUrl) !== Boolean(supabasePublishableKey)) {
  throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together.");
}
if (supabaseUrl && !supabaseUrl.startsWith("https://")) {
  throw new Error("SUPABASE_URL must use HTTPS.");
}
if (supabasePublishableKey && !supabasePublishableKey.startsWith("sb_publishable_")) {
  throw new Error("Use a Supabase Publishable key (sb_publishable_...), never a Secret key.");
}

const config = { supabaseUrl, supabasePublishableKey };
await writeFile(
  resolve(root, "docs", "community-config.js"),
  `window.COMMUNITY_VOTE_CONFIG = Object.freeze(${JSON.stringify(config)});\n`,
  "utf8",
);

console.log(supabaseUrl ? "Community voting config enabled." : "Community voting config disabled (no deployment values supplied).");
