// Loads config.gs and matcher.gs exactly as Apps Script would: plain scripts sharing one
// global scope. No Google services are needed, so the matching logic is testable with node.
// With { withCode: true, globals } it also loads Code.gs against fake Google services
// (see fake-google.mjs), so setupStructure and friends can run under node too.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Returns the shared global scope.
 *   overrides   replaces config values after loading, e.g. { EMAIL_MAP: {...} }
 *   withCode    also load Code.gs
 *   globals     fake Google services (DriveApp, Logger, ...) to define before loading
 */
export function loadOrganizer(overrides = {}, { withCode = false, globals = {} } = {}) {
  const scope = vm.createContext({ console, ...globals });
  const files = ["config.gs", "matcher.gs", ...(withCode ? ["Code.gs"] : [])];
  for (const file of files) {
    vm.runInContext(readFileSync(path.join(dir, file), "utf8"), scope, { filename: file });
  }
  Object.assign(scope, overrides);
  return scope;
}
