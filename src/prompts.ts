import * as p from "@clack/prompts";
import type { Writable } from "node:stream";
import { language, t } from "./i18n.js";

/**
 * The key hints under a list ("↑/↓ to navigate • Enter: confirm") are fixed in the prompt library, so in Serbian they
 * are swapped on their way to the terminal. Same length or nearly: the library counted the lines with its own text.
 */
export function inSerbian(chunk: string): string {
  return chunk
    .replace(/(↑\/↓(?:\x1b\[22m)?) to navigate/g, "$1 za kretanje")
    .replace(/Space:((?:\x1b\[22m)?) select/g, "Razmak:$1 izaberi")
    .replace(/(Enter:(?:\x1b\[22m)?) confirm/g, "$1 potvrdi")
    // Nothing picked in a list.
    .replace(/(│(?:\x1b\[\d+m)*  (?:\x1b\[\d+m)*)none(?![\w ])/g, "$1ništa");
}

function output(to: Writable = process.stdout): Writable {
  if (language() !== "sr") return to;
  return new Proxy(to, {
    get(stream, key) {
      if (key === "write") {
        return (chunk: unknown, ...rest: unknown[]) => (stream.write as (...args: unknown[]) => boolean)(typeof chunk === "string" ? inSerbian(chunk) : chunk, ...rest);
      }
      const value = Reflect.get(stream, key, stream);
      return typeof value === "function" ? value.bind(stream) : value;
    },
  });
}

export function select<Value>(opts: p.SelectOptions<Value>): Promise<Value | symbol> {
  return p.select({ ...opts, output: output(opts.output) });
}

export function multiselect<Value>(opts: p.MultiSelectOptions<Value>): Promise<Value[] | symbol> {
  return p.multiselect({ ...opts, output: output(opts.output) });
}

export function confirm(opts: p.ConfirmOptions): Promise<boolean | symbol> {
  return p.confirm({ active: t("Yes", "Da"), inactive: t("No", "Ne"), ...opts });
}
