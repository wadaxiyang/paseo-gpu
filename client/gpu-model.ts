import { z } from "zod";
import type { Gpu } from "../shared/gpu";
import { formatPercent } from "../shared/format";

export const monitorSchema = z.object({
  sidebar: z.enum(["auto", "on", "off"]).default("auto"),
  collapsed: z.boolean().default(false),
  doubleRing: z.boolean().default(true),
  memory: z.boolean().default(true),
  numbers: z.boolean().default(true),
  temperature: z.boolean().default(false),
  columns: z.enum(["auto", "1", "2", "3", "4", "5", "6", "7", "8"]).default("auto"),
  composer: z.enum(["system", "gpu", "all", "hidden"]).default("system"),
  detailed: z.boolean().default(false),
  pillMemory: z.boolean().default(true),
  selection: z.enum(["all", "busiest", "active", "manual"]).default("all"),
  ids: z.array(z.string()).default([]),
  sort: z.enum(["index", "usage"]).default("index"),
});
export type Monitor = z.output<typeof monitorSchema>;
export const defaults = monitorSchema.parse({});

export function nvidiaCards(cards: readonly Gpu[]) {
  return cards.filter(card => card.index !== undefined || /^NVIDIA /i.test(card.name));
}

export function selectCards(cards: readonly Gpu[], options: Monitor) {
  const busy = options.selection === "busiest" || options.sort === "usage";
  const selected = cards.filter(card => {
    if (options.selection === "manual") return options.ids.includes(card.id);
    if (options.selection === "active") return (card.usagePercent ?? 0) > 0 || (card.memory?.usedBytes ?? 0) > 0;
    return true;
  }).sort((a, b) =>
    (busy ? (b.usagePercent ?? -1) - (a.usagePercent ?? -1) : 0)
    || (a.index ?? Infinity) - (b.index ?? Infinity) || a.id.localeCompare(b.id));
  return options.selection === "busiest" ? selected.slice(0, 1) : selected;
}

export function columnsFor(width: number, count: number, options: Monitor) {
  const capacity = Math.max(1, Math.floor(width / (options.memory ? 68 : 56)));
  const requested = options.columns === "auto" ? capacity : Number(options.columns);
  const limit = Math.min(capacity, requested);
  return options.columns === "auto" && count > 0 ? Math.ceil(count / Math.ceil(count / limit)) : Math.min(count || 1, limit);
}

export function memoryPercent(card: Gpu) {
  const m = card.memory;
  return m?.totalBytes && m.usedBytes !== null ? m.usedBytes * 100 / m.totalBytes : null;
}

function gib(bytes: number | null) {
  if (bytes === null) return "—";
  const value = bytes / 1024 ** 3;
  return value > 0 && value < 0.1 ? "<0.1" : String(+value.toFixed(1));
}
export function memoryText(card: Gpu) {
  const m = card.memory;
  return m ? gib(m.usedBytes) + "/" + gib(m.totalBytes) + " GB" : "—";
}

export function gpuLabel(card: Gpu) {
  return "GPU " + (card.index ?? card.id);
}

// A single pill represents the mean compute load and pooled memory of the selection.
// Do not silently substitute zero or aggregate only half of a memory pair.
export function gpuSummary(cards: readonly Gpu[], options: Monitor, compact: boolean) {
  const loads = cards.flatMap(card => card.usagePercent === null ? [] : [card.usagePercent]);
  const load = loads.length ? loads.reduce((sum, next) => sum + next, 0) / loads.length : null;
  const complete = cards.length > 0 && cards.every(card => memoryPercent(card) !== null);
  const used = cards.reduce((sum, card) => sum + (card.memory?.usedBytes ?? 0), 0);
  const total = cards.reduce((sum, card) => sum + (card.memory?.totalBytes ?? 0), 0);
  const percent = complete ? used * 100 / total : null;
  const amount = complete ? gib(used) + "/" + gib(total) + " GB" : "—";
  const detail = options.detailed && !compact;
  const memory = detail && complete ? gib(used) + "G" : formatPercent(percent);
  const text = "GPU " + formatPercent(load) + (options.pillMemory ? " · " + memory : "");
  const label = (cards.length === 1 ? gpuLabel(cards[0]) : "GPU average (" + loads.length + "/" + cards.length + ")")
    + " " + formatPercent(load) + (options.pillMemory ? ", VRAM " + amount + " (" + formatPercent(percent) + ")" : "");
  return { text, label };
}
