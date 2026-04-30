import { useMemo } from "react";
import { colorForLabel } from "../lib/colors";
import type { GraphData, VizSettings } from "../lib/types";

interface FilterPanelProps {
  data: GraphData;
  enabledLabels: Set<string>;
  enabledEdgeTypes: Set<string>;
  showLabels: boolean;
  onToggleLabel: (label: string) => void;
  onToggleEdgeType: (type: string) => void;
  onToggleShowLabels: () => void;
  onEnableAll: () => void;
  onDisableAll: () => void;
  vizSettings: VizSettings;
  onChangeVizSettings: (updater: (prev: VizSettings) => VizSettings) => void;
}

function VizSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[10px] text-foreground/30 mb-1">
        <span>{label}</span>
        <span className="text-foreground/50 tabular-nums font-mono">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 accent-primary cursor-pointer"
      />
    </label>
  );
}

export function FilterPanel({
  data,
  enabledLabels,
  enabledEdgeTypes,
  showLabels,
  onToggleLabel,
  onToggleEdgeType,
  onToggleShowLabels,
  onEnableAll,
  onDisableAll,
  vizSettings,
  onChangeVizSettings,
}: FilterPanelProps) {
  const { labelCounts, edgeTypeCounts } = useMemo(() => {
    const lc = new Map<string, number>();
    for (const n of data.nodes) lc.set(n.label, (lc.get(n.label) ?? 0) + 1);
    const ec = new Map<string, number>();
    for (const e of data.edges) ec.set(e.type, (ec.get(e.type) ?? 0) + 1);
    return {
      labelCounts: [...lc.entries()].sort((a, b) => b[1] - a[1]),
      edgeTypeCounts: [...ec.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [data]);

  return (
    <div className="px-4 py-3 border-b border-border/40 space-y-3">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-foreground/50 uppercase tracking-widest">
          Filters
        </span>
        <div className="flex items-center gap-2">
          <button onClick={onEnableAll} className="text-[10px] text-primary/70 hover:text-primary transition-colors">All</button>
          <span className="text-foreground/15">|</span>
          <button onClick={onDisableAll} className="text-[10px] text-primary/70 hover:text-primary transition-colors">None</button>
        </div>
      </div>

      {/* Node labels */}
      <div>
        <p className="text-[10px] text-foreground/30 mb-1.5">Nodes</p>
        <div className="flex flex-wrap gap-1">
          {labelCounts.map(([label, count]) => {
            const on = enabledLabels.has(label);
            const c = colorForLabel(label);
            return (
              <button
                key={label}
                onClick={() => onToggleLabel(label)}
                className={`inline-flex items-center gap-1 px-1.5 py-[3px] rounded-md text-[10px] font-medium transition-all border ${
                  on ? "border-white/[0.08] bg-white/[0.04]" : "border-transparent opacity-25"
                }`}
              >
                <span className="w-[5px] h-[5px] rounded-full" style={{ backgroundColor: on ? c : "#444" }} />
                <span style={{ color: on ? c : "#555" }}>{label}</span>
                <span className="text-foreground/20 tabular-nums">{count.toLocaleString()}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Edge types */}
      <div>
        <p className="text-[10px] text-foreground/30 mb-1.5">Edges</p>
        <div className="flex flex-wrap gap-1">
          {edgeTypeCounts.map(([type, count]) => {
            const on = enabledEdgeTypes.has(type);
            return (
              <button
                key={type}
                onClick={() => onToggleEdgeType(type)}
                className={`inline-flex items-center gap-1 px-1.5 py-[3px] rounded-md text-[10px] font-medium transition-all border ${
                  on ? "border-white/[0.06] bg-white/[0.03] text-foreground/60" : "border-transparent opacity-20 text-foreground/30"
                }`}
              >
                {type.replace(/_/g, " ").toLowerCase()}
                <span className="text-foreground/15 tabular-nums">{count.toLocaleString()}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Show labels toggle */}
      <button
        onClick={onToggleShowLabels}
        className={`inline-flex items-center gap-1.5 text-[11px] font-medium transition-all ${
          showLabels ? "text-primary" : "text-foreground/30"
        }`}
      >
        <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
          showLabels ? "border-primary bg-primary/20" : "border-foreground/15"
        }`}>
          {showLabels && <span className="text-primary text-[9px]">✓</span>}
        </span>
        Show labels
      </button>

      {/* Visual / 3D viz settings */}
      <div className="pt-2 border-t border-border/30 space-y-2">
        <p className="text-[10px] text-foreground/30 uppercase tracking-widest">Visual</p>
        <button
          onClick={() =>
            onChangeVizSettings((p) => ({ ...p, force3D: !p.force3D }))
          }
          className={`inline-flex items-center gap-1.5 text-[11px] font-medium transition-all ${
            vizSettings.force3D ? "text-primary" : "text-foreground/30"
          }`}
        >
          <span
            className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
              vizSettings.force3D ? "border-primary bg-primary/20" : "border-foreground/15"
            }`}
          >
            {vizSettings.force3D && <span className="text-primary text-[9px]">✓</span>}
          </span>
          3D force layout
        </button>
        <VizSlider
          label="Fog density"
          value={vizSettings.fogDensity}
          min={0} max={0.005} step={0.0001}
          format={(v) => v.toFixed(4)}
          onChange={(v) => onChangeVizSettings((p) => ({ ...p, fogDensity: v }))}
        />
        <VizSlider
          label="Focus radius"
          value={vizSettings.focusRadius}
          min={0} max={5000} step={50}
          format={(v) => (v === 0 ? "off" : `${v.toFixed(0)}u`)}
          onChange={(v) => onChangeVizSettings((p) => ({ ...p, focusRadius: v }))}
        />
        <VizSlider
          label="Focus falloff"
          value={vizSettings.focusFalloff}
          min={0.5} max={4} step={0.1}
          format={(v) => v.toFixed(1)}
          onChange={(v) => onChangeVizSettings((p) => ({ ...p, focusFalloff: v }))}
        />
        <VizSlider
          label="Edge bundling"
          value={vizSettings.bundlingStrength}
          min={0} max={1} step={0.05}
          format={(v) => v.toFixed(2)}
          onChange={(v) => onChangeVizSettings((p) => ({ ...p, bundlingStrength: v }))}
        />
        <VizSlider
          label="Edge segments"
          value={vizSettings.edgeSegments}
          min={1} max={12} step={1}
          format={(v) => (v === 1 ? "straight" : String(v))}
          onChange={(v) => onChangeVizSettings((p) => ({ ...p, edgeSegments: v }))}
        />
      </div>
    </div>
  );
}
