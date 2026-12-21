// One clock per host even when several composers mount at different times.
// React Query owns the data, deduplication of in-flight RPCs and error state.
type Observer = { interval: number; refresh: () => void };
type Clock = { observers: Set<Observer>; timer?: ReturnType<typeof setInterval>; leader?: Observer };
const clocks = new Map<string, Clock>();

function schedule(clock: Clock) {
  let fastest: Observer | undefined;
  for (const entry of clock.observers) {
    if (!fastest || entry.interval < fastest.interval) fastest = entry;
  }
  if (fastest === clock.leader) return;
  clearInterval(clock.timer);
  clock.leader = fastest;
  if (fastest) clock.timer = setInterval(fastest.refresh, fastest.interval);
}

export function watchGpus(host: string, observer: Observer) {
  const clock = clocks.get(host) ?? { observers: new Set<Observer>() };
  clocks.set(host, clock);
  clock.observers.add(observer);
  schedule(clock);
  return () => {
    clock.observers.delete(observer);
    schedule(clock);
    if (!clock.observers.size) clocks.delete(host);
  };
}
