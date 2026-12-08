// Loads config.gs and matcher.gs exactly as Apps Script would: plain scripts sharing one
// global scope. No Google services are needed, so the matching logic is testable with node.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Returns the shared global scope. `overrides` replaces config values, e.g. { EMAIL_MAP: {...} }. */
export function loadOrganizer(overrides = {}) {
  const scope = vm.createContext({ console });
  for (const file of ["config.gs", "matcher.gs"]) {
    vm.runInContext(readFileSync(path.join(dir, file), "utf8"), scope, { filename: file });
  }
  Object.assign(scope, overrides);
  return scope;
}
