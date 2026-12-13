/**
 * Set the storefront theme (same as Admin → Settings → Theme).
 *   npx tsx --env-file=.env scripts/db/set-theme.ts pro
 */
import { dbGetSetting, dbSetSetting } from "@backend/repositories/settings/settings.repo";

const THEMES = ["pro", "market", "fresh", "harvest", "berry", "ocean", "organic"];
const theme = process.argv[2] ?? "pro";
if (!THEMES.includes(theme)) {
  console.error(`Unknown theme "${theme}". Options: ${THEMES.join(", ")}`);
  process.exit(1);
}
console.log("before:", await dbGetSetting("display.theme"));
await dbSetSetting("display.theme", theme, null);
console.log("after: ", await dbGetSetting("display.theme"));
process.exit(0);
