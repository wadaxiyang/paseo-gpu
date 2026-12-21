import { useSettings, type PluginHostProps, type PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { Icon, SidebarRow } from "@getpaseo/plugin/client/ui";
import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { Gpu } from "../shared/gpu";
import { formatPercent } from "../shared/format";
import { columnsFor, defaults, gpuLabel, gpuSummary, memoryPercent, memoryText, nvidiaCards, selectCards, type Monitor } from "./gpu-model";
import { useGpus } from "./use-gpus";
import { widgetSettings } from "./widget-model";
import { Gauge } from "./widget-view";

export function GpuGrid({ theme, cards, options, onPress, empty }: {
  theme: PluginHostProps["theme"]; cards: Gpu[]; options: Monitor; onPress?: (card: Gpu) => void; empty?: string;
}) {
  const [width, setWidth] = useState(280);
  const colors = theme.colors;
  const columns = columnsFor(width, cards.length, options);
  const horizontal = columns === 1 && width >= 145;
  const caption = { color: colors.foregroundMuted, fontSize: 11, lineHeight: 14 };
  if (!cards.length) return <Text style={[caption, { padding: 8 }]}>{empty ?? "No matching GPUs"}</Text>;
  return <ScrollView nestedScrollEnabled style={{ maxHeight: 222, flexGrow: 0 }} testID="machine-gpu-grid"
    contentContainerStyle={{ paddingVertical: 4 }}>
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 4 }}>
      {cards.map(card => {
        const idle = card.usagePercent === 0 && (memoryPercent(card) ?? 0) < 5;
        const memory = memoryText(card);
        const temp = card.temperatureC === null ? "—" : card.temperatureC + "°C";
        return <Pressable key={card.id} accessibilityRole="button" disabled={!onPress}
          accessibilityLabel={`${gpuLabel(card)}, ${card.name}, ${formatPercent(card.usagePercent)}, VRAM ${memory}, ${temp}`}
          onPress={() => onPress?.(card)} style={({ pressed }) => ({
            width: `${100 / columns}%`, alignItems: "center", justifyContent: "center", borderRadius: 9,
            gap: horizontal ? 12 : 2, paddingVertical: 3, flexDirection: horizontal ? "row" : "column",
            backgroundColor: pressed ? colors.surface2 : "transparent", opacity: idle && !pressed ? 0.68 : 1,
          })}>
          <Gauge colors={colors} color={colors.accent} value={card.usagePercent}
            memory={options.doubleRing ? memoryPercent(card) : undefined} />
          {options.numbers || options.memory || options.temperature ? <View style={{ alignItems: horizontal ? "flex-start" : "center", maxWidth: "100%" }}>
            {options.numbers ? <Text numberOfLines={1} style={[caption, { color: colors.foreground, fontWeight: "600" }]}>{gpuLabel(card)}</Text> : null}
            {options.memory ? <Text numberOfLines={1} adjustsFontSizeToFit style={[caption, { fontSize: memory.length > 11 ? 9 : 10, fontVariant: ["tabular-nums"] }]}>{memory}</Text> : null}
            {options.temperature ? <Text style={caption}>{temp}</Text> : null}
          </View> : null}
        </Pressable>;
      })}
    </View>
  </ScrollView>;
}

export function GpuSidebar({ host, theme, currentScreen, openScreen }: PluginSidebarItemProps) {
  const settings = useSettings(widgetSettings);
  const values = settings.status === "ready" ? settings.values : undefined;
  const options = values?.monitor ?? defaults;
  const enabled = !!values && options.sidebar !== "off";
  const query = useGpus(host.id, values?.refresh ?? "2", enabled, true);
  const cards = query.isError ? [] : nvidiaCards(query.data?.cards ?? []);
  const selected = selectCards(cards, options);
  const visible = enabled && (options.sidebar === "on" || cards.length > 0 || query.isError);
  const collapsed = options.collapsed;
  const colors = theme.colors;
  const toggle = () => {
    if (settings.status === "ready") void settings.save({
      ...settings.values, monitor: { ...options, collapsed: !collapsed },
    }, settings.revision);
  };
  const empty = query.isError ? "GPU offline" : !query.data ? "Reading GPUs…"
    : !cards.length ? "NVIDIA unavailable" : options.selection === "active" ? "No active GPUs" : "No GPUs selected or online";
  const summary = gpuSummary(selected, { ...options, pillMemory: options.memory }, true);
  const caption = !selected.length ? "GPU —" : collapsed ? summary.text : "GPU × " + selected.length;
  return <>
    <SidebarRow icon="Activity" active={currentScreen?.screenId === "main"} onPress={() => openScreen({ screenId: "main" })}
      trailing={visible ? <Pressable accessibilityRole="button" accessibilityLabel={collapsed ? "Expand GPUs" : "Collapse GPUs"}
        accessibilityState={{ expanded: !collapsed }} onPress={event => { event.stopPropagation(); toggle(); }}
        style={{ flexDirection: "row", alignItems: "center", minHeight: 28, paddingHorizontal: 5, gap: 6 }}>
        <Text numberOfLines={1} style={{ color: colors.foregroundMuted, fontSize: 11 }}>
          {caption}
        </Text>
        <Icon icon={collapsed ? "ChevronRight" : "ChevronDown"} size={14} color={colors.foregroundMuted} />
      </Pressable> : undefined} />
    {visible && !collapsed ? <View style={{ paddingHorizontal: 6, paddingBottom: 4 }}>
      <GpuGrid theme={theme} cards={selected} options={options} empty={empty}
        onPress={card => openScreen({ screenId: "main", params: { gpu: card.id } })} />
    </View> : null}
  </>;
}
