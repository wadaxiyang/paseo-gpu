import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

// Paseo compiles the TS entries at install time. Ship the sources and validate
// the same package contents as upstream's release job.
mkdirSync("dist", { recursive: true });
const filename = execFileSync("npm", ["pack", "--silent", "--pack-destination", "dist"], { encoding: "utf8" }).trim();
execFileSync(process.execPath, ["scripts/check-package.mjs", join("dist", filename)], { stdio: "inherit" });
