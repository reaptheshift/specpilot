type Level = "info" | "warn" | "error";
type Data = Record<string, unknown>;

export interface Logger {
  info(event: string, data?: Data): void;
  warn(event: string, data?: Data): void;
  error(event: string, data?: Data): void;
}

const write: Record<Level, (line: string) => void> = {
  info: (line) => console.info(line),
  warn: (line) => console.warn(line),
  error: (line) => console.error(line),
};

/** Errors don't serialize to JSON by themselves; keep their name, message and stack. */
function serialize(_key: string, value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  return value;
}

/**
 * One JSON line per event, scoped by module: createLogger("users.createUser").
 * Keep this API (info / warn / error) if the body is swapped for Pino later.
 * Never log secrets or tokens.
 */
export function createLogger(scope: string): Logger {
  const log = (level: Level) => (event: string, data?: Data) =>
    write[level](
      JSON.stringify(
        { level, scope, event, ...data, time: new Date().toISOString() },
        serialize,
      ),
    );
  return { info: log("info"), warn: log("warn"), error: log("error") };
}
