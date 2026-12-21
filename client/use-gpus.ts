import { useRpc, useSettings } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { readGpus } from "../shared/gpu";
import { nvidiaCards } from "./gpu-model";
import { watchGpus } from "./gpu-poll";
import { defaultWidgetSettings, widgetSettings, type WidgetSettings } from "./widget-model";

export function usePreferences() {
  const state = typeof useSettings === "function" ? useSettings(widgetSettings) : undefined;
  return state?.status === "ready" ? state.values : defaultWidgetSettings;
}

export function useGpus(host: string, refresh: WidgetSettings["refresh"], enabled = true, nvidiaOnly = false) {
  const read = useRpc(readGpus);
  const [active, setActive] = useState(() => !AppState.currentState || AppState.currentState === "active");
  useEffect(() => {
    const listener = AppState.addEventListener("change", state => setActive(state === "active"));
    return () => listener.remove();
  }, []);
  const running = active && enabled;
  const query = useQuery({
    queryKey: ["paseo-gpu", "gpu", host],
    queryFn: () => read({ interval: refresh }),
    enabled: running,
    staleTime: Number(refresh) * 1000 - 100,
    retry: false,
  });
  const { refetch } = query;
  const idle = nvidiaOnly && query.data && !nvidiaCards(query.data.cards).length;
  const interval = idle ? 30_000 : Number(refresh) * 1000;
  useEffect(() => {
    if (!running) return;
    return watchGpus(host, {
      interval,
      refresh: () => { void refetch({ cancelRefetch: false }); },
    });
  }, [host, running, interval, refetch]);
  return query;
}
