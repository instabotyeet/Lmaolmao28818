import React from 'react';
import { Monitor, Sliders, Sparkles, Sun, Video } from 'lucide-react';
import { ResolutionPreset } from '../../types';
import { SliderRow } from './SliderRow';

export interface RenderingTabProps {
  resolutionPreset: ResolutionPreset;
  onResolutionPresetChange: (preset: ResolutionPreset) => void;
  customResolutionScale: number;
  customTargetFps: number;
  onCustomResolutionChange: (scale: number, fps: number) => void;
  autoOptimizeHighPoly: boolean;
  onToggleAutoOptimize: () => void;
  shadowsEnabled: boolean;
  onToggleShadows: () => void;
  onOpenExportTab: () => void;
}

const TRUE_NATIVE_FPS_OPTIONS: { id: ResolutionPreset; label: string }[] = [
  { id: 'true_native_25', label: '25 FPS' },
  { id: 'true_native_30', label: '30 FPS' },
  { id: 'true_native_35', label: '35 FPS' },
  { id: 'true_native_40', label: '40 FPS' },
  { id: 'true_native_45', label: '45 FPS' },
  { id: 'true_native_60', label: '60 FPS' },
];

export const RenderingTab: React.FC<RenderingTabProps> = React.memo((props) => {
  const {
    resolutionPreset,
    onResolutionPresetChange,
    customResolutionScale,
    customTargetFps,
    onCustomResolutionChange,
    autoOptimizeHighPoly,
    onToggleAutoOptimize,
    shadowsEnabled,
    onToggleShadows,
    onOpenExportTab,
  } = props;

  const isTrueNativeActive = resolutionPreset.startsWith('true_native_');
  const isAdjusterActive = !isTrueNativeActive;
  const deviceDpr = typeof window !== 'undefined' ? +(window.devicePixelRatio || 1).toFixed(2) : 1;
  const effectiveScale = Math.max(0.5, Number((deviceDpr * customResolutionScale).toFixed(2)));
  const scalePct = Math.round(customResolutionScale * 100);

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex items-center justify-between pb-1.5 border-b border-white/20">
        <div>
          <h3 className="metallic-title-plate font-bold neon-cyan uppercase tracking-wider text-[10.5px]">
            <Monitor className="w-3.5 h-3.5" /> Viewport Rendering Quality
          </h3>
          <p className="text-[9.5px] neon-ui opacity-75 mt-1">
            Metaphor: Resolution is like photo sharpness; FPS is like how many flipbook pages flip each second.
          </p>
        </div>
      </div>

      {/* Resolution Adjuster (Directly above True Phone Native Res) */}
      <div
        className={`p-2 rounded-lg border bg-[#090b0f]/80 space-y-2 transition-colors ${
          isAdjusterActive ? 'border-white' : 'border-white/25'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <span className="metallic-title-plate font-bold text-[10.5px] neon-cyan">
            <Sliders className="w-3 h-3" /> Resolution Adjuster
          </span>
          <button
            onClick={() => onResolutionPresetChange('custom')}
            className={`min-h-[22px] px-2 rounded border text-[9.5px] font-bold font-mono-tabular transition-colors ${
              isAdjusterActive
                ? 'border-white bg-zinc-800/90 neon-cyan'
                : 'border-white/30 bg-[#0d1016] neon-ui hover:border-white/60'
            }`}
          >
            {isAdjusterActive ? `Active · ${scalePct}% (${effectiveScale}x)` : 'Use Adjuster'}
          </button>
        </div>

        <p className="text-[9px] neon-ui opacity-75 leading-snug">
          Dial any exact render sharpness and frame rate target for your phone without fixed presets.
        </p>

        <div className="flex flex-col gap-1.5">
          <SliderRow
            label="Resolution Scale"
            description="Metaphor: Like zooming photo pixel clarity from light battery-saver (40%) up to crisp native (100%)."
            value={scalePct}
            defaultValue={75}
            min={40}
            max={100}
            step={5}
            unit="%"
            onChange={(pct) => {
              if (!isAdjusterActive) onResolutionPresetChange('custom');
              onCustomResolutionChange(pct / 100, customTargetFps);
            }}
          />
          <SliderRow
            label="Target FPS Cap"
            description="Metaphor: Sets how smooth or battery-friendly the stage updates each second (20 to 60 FPS)."
            value={customTargetFps}
            defaultValue={30}
            min={20}
            max={60}
            step={5}
            unit=" FPS"
            rose
            onChange={(fps) => {
              if (!isAdjusterActive) onResolutionPresetChange('custom');
              onCustomResolutionChange(customResolutionScale, fps);
            }}
          />
        </div>
      </div>

      {/* True Phone Native Res Option (Uncapped 1:1 Phone Display DPR + 25/30/35/40/45/60 FPS) */}
      <div
        className={`p-2 rounded-lg border bg-[#090b0f]/80 space-y-1.5 transition-colors ${
          isTrueNativeActive ? 'border-white' : 'border-white/25'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="metallic-title-plate font-bold text-[10.5px] neon-cyan">
            True Phone Native Res
          </span>
          <span
            className={`text-[9px] px-1.5 py-0.5 rounded border font-mono-tabular ${
              isTrueNativeActive ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
            }`}
          >
            {deviceDpr}x TRUE DPR
          </span>
        </div>
        <p className="text-[9px] neon-ui opacity-75 leading-snug">
          Uses your phone&apos;s exact full physical screen sharpness ({deviceDpr}x) with zero downscaling, plus your chosen speed cap.
        </p>
        <div className="grid grid-cols-3 gap-1">
          {TRUE_NATIVE_FPS_OPTIONS.map((opt) => {
            const active = resolutionPreset === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => onResolutionPresetChange(opt.id)}
                className={`min-h-[26px] px-2 rounded border text-[10px] font-semibold font-mono-tabular transition-colors ${
                  active
                    ? 'border-white bg-zinc-800/90 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui hover:border-white/60'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optimization & Shadow Switches */}
      <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/25 space-y-1.5">
        <div className="metallic-title-plate text-[10px] font-semibold neon-cyan">
          <Sparkles className="w-3 h-3" /> Speed &amp; Polygon Guard
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onToggleAutoOptimize}
            className={`min-h-[28px] px-2 rounded border text-[10px] font-semibold flex items-center justify-center gap-1 transition-colors ${
              autoOptimizeHighPoly ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>Auto-Optimize: {autoOptimizeHighPoly ? 'ON' : 'OFF'}</span>
          </button>
          <button
            onClick={onToggleShadows}
            className={`min-h-[28px] px-2 rounded border text-[10px] font-semibold flex items-center justify-center gap-1 transition-colors ${
              shadowsEnabled ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
            }`}
          >
            <Sun className="w-3 h-3" />
            <span>Shadows: {shadowsEnabled ? 'ON' : 'OFF'}</span>
          </button>
        </div>
        <p className="text-[9.5px] neon-ui opacity-75 leading-snug">
          Auto-Optimize removes hidden duplicate mesh corners on heavy models so dance motion stays smooth.
        </p>
      </div>

      <button
        onClick={onOpenExportTab}
        className="w-full min-h-[30px] px-2.5 rounded-lg border border-white/60 bg-zinc-900/90 hover:border-white neon-cyan text-[10.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
      >
        <Video className="w-3.5 h-3.5" />
        <span>Go to Video Export &amp; Snapshots</span>
      </button>
    </div>
  );
});
