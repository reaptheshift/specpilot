import { get as httpGet } from "node:http";
import { get as httpsGet } from "node:https";
import { PACKAGE, updateCheckDisabled } from "./brand.js";

/** Compares two versions by their numbers (1.2.10 > 1.2.9). Pre-release tags are ignored. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => v.split("-")[0].split(".").map((n) => Number.parseInt(n, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

/**
 * The newest published version of create-loxper, or null when it can't be known quickly
 * (offline, a slow registry, CI, or LOXPER_SKIP_UPDATE_CHECK set; the old SPECPILOT_SKIP_UPDATE_CHECK works too). Never throws, never waits long,
 * and leaves no connection open (fetch would keep connecting after a timeout and hold the process).
 */
export function latestVersion(timeoutMs = 1500): Promise<string | null> {
  if (updateCheckDisabled()) return Promise.resolve(null);
  const registry = (process.env.npm_config_registry || "https://registry.npmjs.org/").replace(/\/?$/, "/");
  return new Promise((resolve) => {
    let url: URL;
    try {
      url = new URL(`${PACKAGE}/latest`, registry);
    } catch {
      return resolve(null);
    }
    const request = (url.protocol === "http:" ? httpGet : httpsGet)(url, { headers: { accept: "application/json" } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => {
        try {
          const version = (JSON.parse(body) as { version?: unknown }).version;
          resolve(res.statusCode === 200 && typeof version === "string" ? version : null);
        } catch {
          resolve(null);
        }
      });
    });
    request.on("error", () => resolve(null));
    const timer = setTimeout(() => {
      request.destroy();
      resolve(null);
    }, timeoutMs);
    timer.unref();
    request.on("close", () => clearTimeout(timer));
  });
}
