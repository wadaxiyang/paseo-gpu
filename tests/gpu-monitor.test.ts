import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { columnsFor, defaults, gpuSummary, memoryPercent, memoryText, nvidiaCards, selectCards } from "../client/gpu-model";
import { watchGpus } from "../client/gpu-poll";
import { widgetSettings } from "../client/widget-model";
import { readGpus, type Gpu } from "../shared/gpu";
import { parseNvidiaGpus, readGpusHandler, readLinuxGpus } from "../server/gpu";
import { tryRun } from "../server/exec";

vi.mock("../server/exec", () => ({ tryRun: vi.fn() }));

const rows = [
  "00000000:07:00.0, 0, 0, 40960, 34, 39, 2, NVIDIA A100",
  "00000000:09:00.0, 82, 9626, 40960, 60, 238.2, 0, NVIDIA A100",
  "00000000:02:00.0, 0, 4096, 20480, 47, 55, 1, NVIDIA A100",
  "00000000:05:00.0, [N/A], [N/A], 40960, [N/A], [N/A], 3, NVIDIA A100",
];
const cards = readGpus.output.parse({ cards: parseNvidiaGpus(rows.join("\n")) }).cards;
const indices = (list: Gpu[]) => list.map(card => card.index);
afterEach(() => { vi.useRealTimers(); });

describe("resident NVIDIA monitors", () => {
  it("accepts legacy device preferences and validates new choices", () => {
    const stored = { layout: "history", gpu: "busiest", refresh: "5" };
    expect(widgetSettings.schema.parse(stored)).toEqual(stored);
    expect(widgetSettings.schema.parse({ refresh: "10", monitor: {} }).monitor).toEqual(defaults);
    expect(widgetSettings.schema.safeParse({ monitor: { columns: "0" } }).success).toBe(false);
    expect(readGpus.input.safeParse({ interval: "0" }).success).toBe(false);
  });

  it.each([[1, 1], [2, 2], [4, 4], [8, 4], [16, 4]])("wraps %i cards into %i columns", (count, columns) => {
    expect(columnsFor(292, count, defaults)).toBe(columns);
    expect(columnsFor(180, count, { ...defaults, columns: "8" })).toBe(Math.min(count, 2));
    expect(columnsFor(120, count, defaults)).toBe(1);
    expect(columnsFor(800, count, { ...defaults, columns: "2" })).toBe(Math.min(count, 2));
  });

  it("matches the four-card and eight-card client captures", () => {
    const all = parseNvidiaGpus(readFileSync(new URL("./fixtures/nvidia-a100.csv", import.meta.url), "utf8"));
    expect(all).toHaveLength(8);
    expect(gpuSummary(all.slice(0, 4), defaults, true).text).toBe("GPU 59% · 49%");
    expect(gpuSummary(all, defaults, true).text).toBe("GPU 50% · —");
  });

  it("uses NVIDIA indices for labels and PCI identities for selection after reordering", () => {
    expect(indices(selectCards(cards, defaults))).toEqual([0, 1, 2, 3]);
    const manual = { ...defaults, selection: "manual" as const, ids: [cards[1].id, cards[3].id] };
    expect(indices(selectCards([...cards].reverse(), manual))).toEqual([0, 3]);
    expect(indices(selectCards(cards.slice(2), manual))).toEqual([3]);
    expect(indices(selectCards(cards, { ...defaults, selection: "active" }))).toEqual([0, 1]);
    expect(indices(selectCards(cards, { ...defaults, selection: "busiest" }))).toEqual([0]);
    expect(indices(selectCards(cards, { ...defaults, sort: "usage" }))).toEqual([0, 1, 2, 3]);
    expect(nvidiaCards([{ ...cards[0], index: undefined, name: "AMD" }])).toEqual([]);
    expect(indices(cards)).toEqual([2, 0, 1, 3]);
  });

  it("separates compute, pooled memory, missing data and real zero", () => {
    expect(memoryPercent(cards[1])).toBeCloseTo(23.5, 1);
    expect(memoryText(cards[1])).toBe("9.4/40 GB");
    expect(memoryText(cards[3])).toBe("—/40 GB");
    expect(memoryPercent(cards[3])).toBeNull();
    expect(gpuSummary(cards.slice(1, 3), defaults, false).text).toBe("GPU 41% · 22%");
    expect(gpuSummary([cards[0]], defaults, false).text).toBe("GPU 0% · 0%");
    expect(gpuSummary([cards[3]], defaults, true).text).toBe("GPU — · —");
    expect(gpuSummary([], defaults, false).text).toBe("GPU — · —");
    expect(gpuSummary(cards, { ...defaults, pillMemory: false }, false).text).toBe("GPU 27%");
    expect(gpuSummary([cards[1]], { ...defaults, detailed: true }, false).text).toBe("GPU 82% · 9.4G");
    expect(gpuSummary([cards[1]], { ...defaults, detailed: true }, true).text).toBe("GPU 82% · 24%");
  });

  it("returns an empty inventory without a driver or DRM, then recovers", async () => {
    const query = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce("").mockResolvedValue(rows.join("\n"));
    for (const size of [0, 0, 4]) expect(await readLinuxGpus("/nonexistent-drm", query)).toHaveLength(size);
  });

  it("shares one timer, follows the shortest interval, and stops after unmount", () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const stop = Array.from({ length: 12 }, () => watchGpus("host", { interval: 2000, refresh }));
    vi.advanceTimersByTime(10000);
    expect(refresh).toHaveBeenCalledTimes(5);
    const fast = watchGpus("host", { interval: 1000, refresh });
    vi.advanceTimersByTime(5000);
    fast();
    vi.advanceTimersByTime(2000);
    for (const release of stop) release();
    vi.advanceTimersByTime(30000);
    expect(refresh).toHaveBeenCalledTimes(11);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.skipIf(process.platform !== "linux")("coalesces concurrent callers on the daemon for each configured rate", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const run = vi.mocked(tryRun).mockResolvedValue(rows.join("\n"));
    for (const interval of ["1", "2", "5", "10"] as const) {
      run.mockClear();
      vi.advanceTimersByTime(11000);
      const readers = await Promise.all(Array.from({ length: 16 }, () => readGpusHandler({ interval })));
      expect(new Set(readers).size).toBe(1);
      vi.advanceTimersByTime(Number(interval) * 1000 - 100);
      expect(await readGpusHandler({ interval })).toBe(readers[0]);
      expect(run).toHaveBeenCalledTimes(1);
      expect(run).toHaveBeenCalledWith("nvidia-smi", [
        "--query-gpu=pci.bus_id,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,index,name",
        "--format=csv,noheader,nounits",
      ], 1500);
      vi.advanceTimersByTime(100);
      expect(await readGpusHandler({ interval })).not.toBe(readers[0]);
      expect(run).toHaveBeenCalledTimes(2);
    }
  });
});
