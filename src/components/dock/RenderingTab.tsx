import React from 'react';
import { Cpu, Monitor, RotateCcw, Sliders, Sparkles, Sun, Video } from 'lucide-react';
import { ResolutionPreset } from '../../types';
import {
  AdvancedRenderConfig,
  PostFxPrecisionTier,
  QUALITY_PROFILE_PRESETS,
  RenderQualityPresetId,
  ShaderComplexityTier,
  ShadowQualityTier,
  TextureResolutionTier,
} from '../../mmd/AdvancedRenderConfig';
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
  advancedRender: AdvancedRenderConfig;
  onAdvancedRenderChange: (next: AdvancedRenderConfig) => void;
}

const TRUE_NATIVE_FPS_OPTIONS: { id: ResolutionPreset; label: string }[] = [
  { id: 'true_native_25', label: '25 FPS' },
  { id: 'true_native_30', label: '30 FPS' },
  { id: 'true_native_35', label: '35 FPS' },
  { id: 'true_native_40', label: '40 FPS' },
  { id: 'true_native_45', label: '45 FPS' },
  { id: 'true_native_60', label: '60 FPS' },
];

const QUALITY_PRESETS: { id: RenderQualityPresetId; label: string }[] = [
  { id: 'low_battery', label: 'Battery' },
  { id: 'balanced_mobile', label: 'Balanced' },
  { id: 'high_studio', label: 'High Studio' },
  { id: 'ultra_cinema', label: 'Ultra' },
];

const COMPLEXITY_TIERS: { id: ShaderComplexityTier; label: string }[] = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'standard', label: 'Standard' },
  { id: 'full', label: 'Full' },
];

const TEXTURE_TIERS: { id: TextureResolutionTier; label: string }[] = [
  { id: '512', label: '512' },
  { id: '1024', label: '1024' },
  { id: '2048', label: '2048' },
  { id: 'native', label: 'Native' },
];

const SHADOW_TIERS: { id: ShadowQualityTier; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: '512', label: '512' },
  { id: '1024', label: '1024' },
  { id: '2048', label: '2048' },
];

const POSTFX_PRECISION_TIERS: { id: PostFxPrecisionTier; label: string }[] = [
  { id: 'fast_rgba8', label: 'RGBA8 Fast' },
  { id: 'balanced', label: 'HalfFloat' },
  { id: 'cinema_hdr', label: 'HDR Studio' },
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
    advancedRender,
    onAdvancedRenderChange,
  } = props;

  const isTrueNativeActive = resolutionPreset.startsWith('true_native_');
  const isAdjusterActive = !isTrueNativeActive;
  const deviceDpr = typeof window !== 'undefined' ? +(window.devicePixelRatio || 1).toFixed(2) : 1;
  const effectiveScale = Math.max(0.5, Number((deviceDpr * customResolutionScale).toFixed(2)));
  const scalePct = Math.round(customResolutionScale * 100);
  const q = advancedRender.quality;
  const qDef = QUALITY_PROFILE_PRESETS[q.presetId] ?? QUALITY_PROFILE_PRESETS.balanced_mobile;

  const patchQuality = (patch: Partial<typeof q>) => {
    onAdvancedRenderChange({
      ...advancedRender,
      quality: { ...q, ...patch },
    });
  };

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

      {/* Shader & Mobile GPU Quality Profile (11 Adjustable Properties) */}
      <div className="p-2 rounded-lg border border-white/25 bg-[#090b0f]/80 space-y-2">
        <div className="flex items-center justify-between gap-1.5">
          <span className="metallic-title-plate font-bold text-[10px] neon-cyan flex items-center gap-1">
            <Cpu className="w-3 h-3" /> Mobile Shader &amp; GPU Quality
          </span>
          <button
            onClick={() =>
              onAdvancedRenderChange({
                ...advancedRender,
                quality: { ...QUALITY_PROFILE_PRESETS.balanced_mobile },
              })
            }
            className="min-h-[22px] px-1.5 rounded border border-white/30 bg-[#0d1016] neon-ui text-[9px] font-semibold flex items-center gap-0.5"
          >
            <RotateCcw className="w-2.5 h-2.5" /> Reset
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {QUALITY_PRESETS.map((qp) => (
            <button
              key={qp.id}
              onClick={() =>
                onAdvancedRenderChange({
                  ...advancedRender,
                  quality: { ...QUALITY_PROFILE_PRESETS[qp.id] },
                })
              }
              className={`min-h-[22px] px-1.5 rounded border text-[9.5px] font-semibold transition-colors ${
                q.presetId === qp.id
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui hover:border-white/55'
              }`}
            >
              {qp.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5 pt-1 border-t border-white/15">
          <div className="text-[9px] neon-ui opacity-75">Shader Complexity Variant</div>
          <div className="grid grid-cols-3 gap-1">
            {COMPLEXITY_TIERS.map((ct) => (
              <button
                key={ct.id}
                onClick={() => patchQuality({ shaderComplexity: ct.id })}
                className={`min-h-[22px] px-1.5 rounded border text-[9.5px] font-semibold ${
                  q.shaderComplexity === ct.id
                    ? 'border-white bg-zinc-800/90 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui'
                }`}
              >
                {ct.label}
              </button>
            ))}
          </div>

          <div className="text-[9px] neon-ui opacity-75">Texture Resolution Ceiling &amp; Shadow Cap</div>
          <div className="grid grid-cols-4 gap-1">
            {TEXTURE_TIERS.map((tt) => (
              <button
                key={`tex-${tt.id}`}
                onClick={() => patchQuality({ textureResolutionTier: tt.id })}
                className={`min-h-[22px] px-1.5 rounded border text-[9.5px] font-semibold font-mono-tabular ${
                  q.textureResolutionTier === tt.id
                    ? 'border-white bg-zinc-800/90 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui'
                }`}
              >
                {tt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-1">
            {SHADOW_TIERS.map((st) => (
              <button
                key={`qs-${st.id}`}
                onClick={() => patchQuality({ shadowQuality: st.id })}
                className={`min-h-[22px] px-1.5 rounded border text-[9.5px] font-semibold font-mono-tabular ${
                  q.shadowQuality === st.id
                    ? 'border-white bg-zinc-800/90 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui'
                }`}
              >
                Shd {st.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1">
            {POSTFX_PRECISION_TIERS.map((pf) => (
              <button
                key={pf.id}
                onClick={() => patchQuality({ postFxPrecision: pf.id })}
                className={`min-h-[22px] px-1.5 rounded border text-[9.5px] font-semibold ${
                  q.postFxPrecision === pf.id
                    ? 'border-white bg-zinc-800/90 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui'
                }`}
              >
                {pf.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => patchQuality({ dynamicResolutionEnabled: !q.dynamicResolutionEnabled })}
              className={`min-h-[24px] px-2 rounded border text-[9.5px] font-semibold ${
                q.dynamicResolutionEnabled
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              Dynamic Res: {q.dynamicResolutionEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => patchQuality({ outlinePassEnabled: !q.outlinePassEnabled })}
              className={`min-h-[24px] px-2 rounded border text-[9.5px] font-semibold ${
                q.outlinePassEnabled
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              Outline Pass: {q.outlinePassEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <SliderRow
            label="Dynamic Res Target FPS"
            value={q.dynamicResTargetFps}
            defaultValue={qDef.dynamicResTargetFps}
            min={24}
            max={60}
            step={2}
            unit=" FPS"
            onChange={(v) => patchQuality({ dynamicResTargetFps: v })}
          />
          <SliderRow
            label="Dynamic Res Min Scale"
            value={Math.round(q.dynamicResMinScale * 100)}
            defaultValue={Math.round(qDef.dynamicResMinScale * 100)}
            min={40}
            max={95}
            step={5}
            unit="%"
            onChange={(v) => patchQuality({ dynamicResMinScale: v / 100 })}
          />
          <SliderRow
            label="Texture Anisotropy"
            value={q.maxAnisotropy}
            defaultValue={qDef.maxAnisotropy}
            min={1}
            max={8}
            step={1}
            unit="x"
            onChange={(v) => patchQuality({ maxAnisotropy: v })}
          />
          <SliderRow
            label="Specular Anti-Aliasing"
            value={q.specularAntialiasing}
            defaultValue={qDef.specularAntialiasing}
            min={0}
            max={1.5}
            step={0.05}
            onChange={(v) => patchQuality({ specularAntialiasing: v })}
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

