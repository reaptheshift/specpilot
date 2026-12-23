import { availableParallelism, totalmem } from "node:os";

/** How many agents /autopilot may run at once when nobody chose. */
export const DEFAULT_AGENTS = 10;
export const MAX_AGENTS = 50;

export const AGENT_PROFILES = [
  { value: "light", label: "Light", sr: { label: "Malo" }, agents: 4 },
  { value: "normal", label: "Normal", sr: { label: "Normalno" }, agents: DEFAULT_AGENTS },
  { value: "high", label: "High", sr: { label: "Mnogo" }, agents: 20 },
  { value: "max", label: "Max", sr: { label: "Najviše" }, agents: 30 },
];

/**
 * About how many agents this computer runs comfortably. Every agent in flight works in its own copy of the
 * project and installs, checks and builds it: count about one CPU core and 2 GB of memory each, and keep
 * 4 GB for everything else. A rough guide, not a limit.
 */
export function machineEstimate(): { agents: number; cores: number; memoryGb: number } {
  const cores = availableParallelism();
  const memoryGb = Math.round(totalmem() / 2 ** 30);
  return { agents: Math.max(2, Math.min(cores, Math.floor((memoryGb - 4) / 2))), cores, memoryGb };
}

/** `--agents`: a profile name or a number from 1 to MAX_AGENTS. */
export function parseAgents(value: string): number | null {
  const profile = AGENT_PROFILES.find((p) => p.value === value.toLowerCase());
  if (profile) return profile.agents;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= MAX_AGENTS ? n : null;
}
