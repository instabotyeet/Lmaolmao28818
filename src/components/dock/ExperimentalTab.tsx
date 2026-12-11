import React from 'react';
import { Lock, RotateCcw, Sparkles, Unlock } from 'lucide-react';
import {
  EffectTargetScope,
  ExperimentalBodyPart,
  ExperimentalSettings,
} from '../../types';
import { DEFAULT_EXPERIMENTAL_SETTINGS } from '../../mmd/StageThemes';
import {
  AdvancedRenderConfig,
  COLOR_GRADING_PRESETS,
  ColorGradingPresetId,
  DEFAULT_DEPTH_POST_FX_CONFIG,
  ToneMappingModeId,
} from '../../mmd/AdvancedRenderConfig';
import { SliderRow } from './SliderRow';

export interface ExperimentalTabProps {
  experimental: ExperimentalSettings;
  onExperimentalChange: (next: ExperimentalSettings) => void;
  advancedRender: AdvancedRenderConfig;
  onAdvancedRenderChange: (next: AdvancedRenderConfig) => void;
  locked: boolean;
  onToggleLock: () => void;
}

const TARGET_SCOPES: { id: EffectTargetScope; label: string }[] = [
  { id: 'scene', label: 'Whole Scene' },
  { id: 'model', label: 'Model Focus' },
  { id: 'body_part', label: 'Body Part' },
  { id: 'stage_floor', label: 'Stage & Floor' },
];

const BODY_PART_OPTIONS: { id: ExperimentalBodyPart; label: string }[] = [
  { id: 'all', label: 'Core Body' },
  { id: 'chest', label: 'Chest' },
  { id: 'ass', label: 'Ass / Hips' },
  { id: 'thighs', label: 'Thighs' },
  { id: 'head', label: 'Head / Hair' },
];

const TONE_MAP_MODES: { id: ToneMappingModeId; label: string }[] = [
  { id: 'aces_filmic', label: 'ACES' },
  { id: 'neutral_pbr', label: 'Neutral' },
  { id: 'reinhard2', label: 'Reinhard' },
  { id: 'cinema_filmic', label: 'Cinema' },
];

const COLOR_PRESETS: { id: ColorGradingPresetId; label: string }[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'anime_pop', label: 'Anime Pop' },
  { id: 'warm_film', label: 'Warm Film' },
  { id: 'cool_cinema', label: 'Cool' },
  { id: 'vivid_stage', label: 'Vivid' },
];

export const ExperimentalTab: React.FC<ExperimentalTabProps> = React.memo(
  ({
    experimental,
    onExperimentalChange,
    advancedRender,
    onAdvancedRenderChange,
    locked,
    onToggleLock,
  }) => {
    const cg = advancedRender.colorGrading;
    const cgDef = COLOR_GRADING_PRESETS[cg.colorPresetId] ?? COLOR_GRADING_PRESETS.natural;
    const dfx = advancedRender.depthFx;
    const dfxDef = DEFAULT_DEPTH_POST_FX_CONFIG;

    const patchColorGrading = (patch: Partial<typeof cg>) => {
      onAdvancedRenderChange({
        ...advancedRender,
        colorGrading: { ...cg, ...patch },
      });
    };

    const patchDepthFx = (patch: Partial<typeof dfx>) => {
      onAdvancedRenderChange({
        ...advancedRender,
        depthFx: { ...dfx, ...patch },
      });
    };

    const resetAllExperimental = () => {
      onExperimentalChange({ ...DEFAULT_EXPERIMENTAL_SETTINGS });
      onAdvancedRenderChange({
        ...advancedRender,
        colorGrading: { ...COLOR_GRADING_PRESETS.natural },
        depthFx: { ...DEFAULT_DEPTH_POST_FX_CONFIG },
      });
    };

    return (
      <div className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/20">
          <div className="min-w-0">
            <h3 className="metallic-title-plate font-bold uppercase text-[10.5px]">
              Post-Processing &amp; Experimental FX
            </h3>
            <p className="text-[9.5px] neon-ui/75 mt-1">
              Every post-processing layer can be toggled ON/OFF cleanly at any time
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={resetAllExperimental}
              className="min-h-[22px] px-1.5 rounded border border-white/40 bg-[#0d1016] neon-ui text-[9.5px] font-semibold flex items-center gap-0.5"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset
            </button>
            <button
              onClick={onToggleLock}
              className={`min-h-[22px] px-2 rounded text-[10px] font-semibold border flex items-center gap-1 ${
                locked ? 'border-white/30 bg-[#0d1016] neon-ui' : 'border-white bg-zinc-800/85 neon-cyan'
              }`}
            >
              {locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
              <span>{locked ? 'Locked' : 'Unlocked'}</span>
            </button>
          </div>
        </div>

        {/* 1. Tone Mapping, Color Grading & Vignette (16 Props) */}
        <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
          <div className="flex items-center justify-between gap-2">
            <span className="metallic-title-plate font-semibold text-[10px]">
              Tone Mapping, Color Grading &amp; Vignette
            </span>
            <button
              onClick={() =>
                onAdvancedRenderChange({
                  ...advancedRender,
                  colorGrading: { ...COLOR_GRADING_PRESETS.natural },
                })
              }
              className="min-h-[22px] px-1.5 rounded border border-white/30 bg-[#0d1016] neon-ui text-[9px] font-semibold flex items-center gap-0.5"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset
            </button>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
            {COLOR_PRESETS.map((cp) => (
              <button
                key={cp.id}
                onClick={() =>
                  onAdvancedRenderChange({
                    ...advancedRender,
                    colorGrading: { ...COLOR_GRADING_PRESETS[cp.id] },
                  })
                }
                className={`shrink-0 whitespace-nowrap min-h-[22px] px-2 rounded text-[9.5px] font-semibold border ${
                  cg.colorPresetId === cp.id
                    ? 'border-white bg-zinc-800/85 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui'
                }`}
              >
                {cp.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-1">
            {TONE_MAP_MODES.map((tm) => (
              <button
                key={tm.id}
                onClick={() => patchColorGrading({ toneMappingMode: tm.id })}
                className={`min-h-[22px] px-1.5 rounded text-[9.5px] font-semibold border ${
                  cg.toneMappingMode === tm.id
                    ? 'border-white bg-zinc-800/85 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui'
                }`}
              >
                {tm.label}
              </button>
            ))}
          </div>

          <div className={locked ? 'pointer-events-none opacity-75' : ''}>
            <SliderRow
              label="Master Exposure"
              value={cg.exposure}
              defaultValue={cgDef.exposure}
              min={0.5}
              max={2.2}
              step={0.02}
              locked={locked}
              onChange={(v) => patchColorGrading({ exposure: v })}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/15">
            <span className="text-[9.5px] font-bold neon-ui">Color Grading LUT Controls</span>
            <button
              onClick={() => patchColorGrading({ colorGradingEnabled: !cg.colorGradingEnabled })}
              className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                cg.colorGradingEnabled
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {cg.colorGradingEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {cg.colorGradingEnabled && (
            <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
              <SliderRow label="Color Temperature" value={cg.temperature} defaultValue={cgDef.temperature} min={-0.6} max={0.6} step={0.02} locked={locked} onChange={(v) => patchColorGrading({ temperature: v })} />
              <SliderRow label="Green/Magenta Tint" value={cg.tint} defaultValue={cgDef.tint} min={-0.6} max={0.6} step={0.02} locked={locked} onChange={(v) => patchColorGrading({ tint: v })} />
              <SliderRow label="Saturation" value={cg.saturation} defaultValue={cgDef.saturation} min={0.3} max={1.8} step={0.02} locked={locked} onChange={(v) => patchColorGrading({ saturation: v })} />
              <SliderRow label="Skin-Safe Vibrance" value={cg.vibrance} defaultValue={cgDef.vibrance} min={-0.5} max={0.8} step={0.02} rose locked={locked} onChange={(v) => patchColorGrading({ vibrance: v })} />
              <SliderRow label="Filmic Contrast" value={cg.contrast} defaultValue={cgDef.contrast} min={0.65} max={1.5} step={0.02} locked={locked} onChange={(v) => patchColorGrading({ contrast: v })} />
              <SliderRow label="Shadow Lift" value={cg.shadowLift} defaultValue={cgDef.shadowLift} min={-0.15} max={0.15} step={0.005} locked={locked} onChange={(v) => patchColorGrading({ shadowLift: v })} />
              <SliderRow label="Highlight Gain" value={cg.highlightGain} defaultValue={cgDef.highlightGain} min={0.65} max={1.5} step={0.02} locked={locked} onChange={(v) => patchColorGrading({ highlightGain: v })} />
              <SliderRow label="Midtone Gamma" value={cg.gamma} defaultValue={cgDef.gamma} min={0.75} max={1.35} step={0.01} locked={locked} onChange={(v) => patchColorGrading({ gamma: v })} />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/15">
            <span className="text-[9.5px] font-bold neon-ui">Lens Vignette</span>
            <button
              onClick={() => patchColorGrading({ vignetteEnabled: !cg.vignetteEnabled })}
              className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                cg.vignetteEnabled
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {cg.vignetteEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {cg.vignetteEnabled && (
            <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
              <SliderRow label="Vignette Darkness" value={cg.vignetteIntensity} defaultValue={cgDef.vignetteIntensity} min={0} max={1.0} step={0.02} locked={locked} onChange={(v) => patchColorGrading({ vignetteIntensity: v })} />
              <SliderRow label="Vignette Feather" value={cg.vignetteSmoothness} defaultValue={cgDef.vignetteSmoothness} min={0.15} max={1.0} step={0.02} locked={locked} onChange={(v) => patchColorGrading({ vignetteSmoothness: v })} />
              <SliderRow label="Vignette Roundness" value={cg.vignetteRoundness} defaultValue={cgDef.vignetteRoundness} min={0.25} max={1.2} step={0.02} locked={locked} onChange={(v) => patchColorGrading({ vignetteRoundness: v })} />
            </div>
          )}
        </div>

        {/* 2. Depth FX: DoF, SSAO-lite & SSR-lite (14 Props) */}
        <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
          <div className="flex items-center justify-between gap-2">
            <span className="metallic-title-plate font-semibold text-[10px]">
              Depth FX: Bokeh DoF, SSAO &amp; SSR
            </span>
            <button
              onClick={() =>
                onAdvancedRenderChange({
                  ...advancedRender,
                  depthFx: { ...DEFAULT_DEPTH_POST_FX_CONFIG },
                })
              }
              className="min-h-[22px] px-1.5 rounded border border-white/30 bg-[#0d1016] neon-ui text-[9px] font-semibold flex items-center gap-0.5"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset
            </button>
          </div>

          {/* DoF */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9.5px] font-bold neon-ui">Depth of Field (Bokeh)</span>
            <button
              onClick={() => patchDepthFx({ dofEnabled: !dfx.dofEnabled })}
              className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                dfx.dofEnabled ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {dfx.dofEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {dfx.dofEnabled && (
            <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
              <SliderRow label="Focus Distance" value={dfx.dofFocusDistance} defaultValue={dfxDef.dofFocusDistance} min={0.5} max={12.0} step={0.05} unit="m" locked={locked} onChange={(v) => patchDepthFx({ dofFocusDistance: v })} />
              <SliderRow label="In-Focus Range" value={dfx.dofFocalRange} defaultValue={dfxDef.dofFocalRange} min={0.2} max={5.0} step={0.05} unit="m" locked={locked} onChange={(v) => patchDepthFx({ dofFocalRange: v })} />
              <SliderRow label="Bokeh Blur Strength" value={dfx.dofBlurStrength} defaultValue={dfxDef.dofBlurStrength} min={0} max={1.5} step={0.03} rose locked={locked} onChange={(v) => patchDepthFx({ dofBlurStrength: v })} />
              <SliderRow label="Foreground Edge Shield" value={dfx.dofBokehEdge} defaultValue={dfxDef.dofBokehEdge} min={0} max={1.0} step={0.02} locked={locked} onChange={(v) => patchDepthFx({ dofBokehEdge: v })} />
            </div>
          )}

          {/* SSAO-lite */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/15">
            <span className="text-[9.5px] font-bold neon-ui">Screen-Space AO (Half-Res)</span>
            <button
              onClick={() => patchDepthFx({ ssaoEnabled: !dfx.ssaoEnabled })}
              className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                dfx.ssaoEnabled ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {dfx.ssaoEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {dfx.ssaoEnabled && (
            <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
              <SliderRow label="SSAO Intensity" value={dfx.ssaoIntensity} defaultValue={dfxDef.ssaoIntensity} min={0} max={1.8} step={0.03} locked={locked} onChange={(v) => patchDepthFx({ ssaoIntensity: v })} />
              <SliderRow label="SSAO Sample Radius" value={dfx.ssaoRadius} defaultValue={dfxDef.ssaoRadius} min={0.1} max={1.8} step={0.03} locked={locked} onChange={(v) => patchDepthFx({ ssaoRadius: v })} />
              <SliderRow label="SSAO Depth Bias" value={dfx.ssaoBias} defaultValue={dfxDef.ssaoBias} min={0.005} max={0.15} step={0.005} locked={locked} onChange={(v) => patchDepthFx({ ssaoBias: v })} />
            </div>
          )}

          {/* SSR-lite */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/15">
            <span className="text-[9.5px] font-bold neon-ui">Screen-Space Reflections (Half-Res)</span>
            <button
              onClick={() => patchDepthFx({ ssrEnabled: !dfx.ssrEnabled })}
              className={`min-h-[20px] px-2 rounded text-[9px] font-bold border ${
                dfx.ssrEnabled ? 'border-white bg-zinc-800/85 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {dfx.ssrEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {dfx.ssrEnabled && (
            <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
              <SliderRow label="SSR Reflection Gain" value={dfx.ssrIntensity} defaultValue={dfxDef.ssrIntensity} min={0} max={1.5} step={0.03} locked={locked} onChange={(v) => patchDepthFx({ ssrIntensity: v })} />
              <SliderRow label="SSR Ray Steps" value={dfx.ssrMaxSteps} defaultValue={dfxDef.ssrMaxSteps} min={2} max={8} step={1} locked={locked} onChange={(v) => patchDepthFx({ ssrMaxSteps: v })} />
              <SliderRow label="SSR Horizon Cutoff" value={dfx.ssrRoughnessCutoff} defaultValue={dfxDef.ssrRoughnessCutoff} min={0.1} max={0.9} step={0.02} locked={locked} onChange={(v) => patchDepthFx({ ssrRoughnessCutoff: v })} />
              <SliderRow label="SSR Screen Edge Fade" value={dfx.ssrEdgeFade} defaultValue={dfxDef.ssrEdgeFade} min={0.05} max={0.65} step={0.02} locked={locked} onChange={(v) => patchDepthFx({ ssrEdgeFade: v })} />
            </div>
          )}
        </div>

        {/* 3. High-Poly Auto Optimization */}
        <div className="space-y-1.5 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
          <div className="flex items-center justify-between gap-2">
            <span className="metallic-title-plate font-semibold text-[10px]">Auto-Optimize High-Poly Models</span>
            <button
              onClick={() =>
                onExperimentalChange({
                  ...experimental,
                  autoOptimizeHighPoly: !experimental.autoOptimizeHighPoly,
                })
              }
              className={`min-h-[22px] px-2.5 rounded text-[9.5px] font-bold border ${
                experimental.autoOptimizeHighPoly
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {experimental.autoOptimizeHighPoly ? 'ON' : 'OFF'}
            </button>
          </div>
          <p className="text-[9.5px] neon-ui/75">
            Metaphor: Like packing loose luggage tightly — merges identical duplicate vertices on heavy PMX models to boost FPS without changing shape.
          </p>
        </div>

        {/* 4. Experimental Bloom */}
        <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
          <div className="flex items-center justify-between gap-2">
            <span className="metallic-title-plate font-semibold text-[10px]">Experimental Bloom Glow (Pro)</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() =>
                  onExperimentalChange({
                    ...experimental,
                    bloomIntensity: DEFAULT_EXPERIMENTAL_SETTINGS.bloomIntensity,
                    bloomRadius: DEFAULT_EXPERIMENTAL_SETTINGS.bloomRadius,
                    bloomThreshold: DEFAULT_EXPERIMENTAL_SETTINGS.bloomThreshold,
                    bloomSoftKnee: DEFAULT_EXPERIMENTAL_SETTINGS.bloomSoftKnee,
                    bloomClamp: DEFAULT_EXPERIMENTAL_SETTINGS.bloomClamp,
                    bloomSaturation: DEFAULT_EXPERIMENTAL_SETTINGS.bloomSaturation,
                    bloomScatterMix: DEFAULT_EXPERIMENTAL_SETTINGS.bloomScatterMix,
                    bloomFloorReaction: DEFAULT_EXPERIMENTAL_SETTINGS.bloomFloorReaction,
                    bloomModelPreserve: DEFAULT_EXPERIMENTAL_SETTINGS.bloomModelPreserve,
                    bloomTintMix: DEFAULT_EXPERIMENTAL_SETTINGS.bloomTintMix,
                    bloomTint: DEFAULT_EXPERIMENTAL_SETTINGS.bloomTint,
                    bloomTarget: DEFAULT_EXPERIMENTAL_SETTINGS.bloomTarget,
                    bloomBodyPart: DEFAULT_EXPERIMENTAL_SETTINGS.bloomBodyPart,
                  })
                }
                title="Reset Bloom Defaults"
                className="min-h-[22px] px-1.5 rounded border border-white/30 bg-[#0d1016] neon-ui text-[9px] font-semibold flex items-center gap-0.5"
              >
                <RotateCcw className="w-2.5 h-2.5" /> Reset
              </button>
              <button
                onClick={() =>
                  onExperimentalChange({ ...experimental, bloomEnabled: !experimental.bloomEnabled })
                }
                className={`min-h-[22px] px-2.5 rounded text-[9.5px] font-bold border ${
                  experimental.bloomEnabled
                    ? 'border-white bg-zinc-800/85 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
                }`}
              >
                {experimental.bloomEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {experimental.bloomEnabled && (
            <div className="space-y-2 pt-1 border-t border-white/15">
              <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                <span className="text-[9.5px] neon-ui shrink-0">Apply To:</span>
                {TARGET_SCOPES.map((sc) => (
                  <button
                    key={`bl-${sc.id}`}
                    onClick={() => onExperimentalChange({ ...experimental, bloomTarget: sc.id })}
                    className={`shrink-0 min-h-[20px] px-2 rounded text-[9.5px] font-semibold border ${
                      experimental.bloomTarget === sc.id
                        ? 'border-white bg-zinc-800/85 neon-cyan'
                        : 'border-white/25 bg-[#0d1016] neon-ui'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              {experimental.bloomTarget === 'body_part' && (
                <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                  <span className="text-[9.5px] neon-cyan shrink-0">Body Part:</span>
                  {BODY_PART_OPTIONS.map((bp) => (
                    <button
                      key={`blbp-${bp.id}`}
                      onClick={() => onExperimentalChange({ ...experimental, bloomBodyPart: bp.id })}
                      className={`shrink-0 min-h-[20px] px-2 rounded text-[9.5px] font-semibold border ${
                        (experimental.bloomBodyPart ?? 'all') === bp.id
                          ? 'border-white bg-zinc-800/85 neon-cyan'
                          : 'border-white/25 bg-[#0d1016] neon-ui'
                      }`}
                    >
                      {bp.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 px-1 py-0.5 rounded border border-white/20 bg-[#0d1016]">
                <span className="text-[9.5px] neon-ui">
                  Bloom Halo Tint Color{' '}
                  <span className="opacity-70">(tints outer glow aura)</span>
                </span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <span className="text-[9px] font-mono neon-cyan uppercase">
                    {experimental.bloomTint}
                  </span>
                  <input
                    type="color"
                    value={experimental.bloomTint}
                    disabled={locked}
                    onChange={(e) =>
                      onExperimentalChange({ ...experimental, bloomTint: e.target.value })
                    }
                    className="w-6 h-5 rounded border border-white/35 bg-transparent cursor-pointer"
                  />
                </label>
              </div>

              <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
                <SliderRow label="1. Bloom Intensity" description="Metaphor: Dimmer knob on concert glow — controls overall light halo brightness." value={experimental.bloomIntensity} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomIntensity} min={0.05} max={2.5} step={0.05} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomIntensity: v })} />
                <SliderRow label="2. Bloom Spread Radius" description="Metaphor: Mist distance — sets how far the light halo stretches from bright edges." value={experimental.bloomRadius} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomRadius} min={0.05} max={1.2} step={0.02} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomRadius: v })} />
                <SliderRow label="3. Brightness Cutoff" description="Metaphor: VIP bouncer for light — high lets only bright trims glow; low glows everything." value={experimental.bloomThreshold} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomThreshold} min={0.05} max={0.98} step={0.02} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomThreshold: v })} />
                <SliderRow label="4. Soft Knee Feather" description="Metaphor: Smooth gradient edge vs hard sticker cut — melts glow transitions naturally." value={experimental.bloomSoftKnee} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomSoftKnee} min={0} max={1.0} step={0.02} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomSoftKnee: v })} />
                <SliderRow label="5. Highlight Clamp Ceiling" description="Metaphor: Surge protector — stops ultra-bright white spots from blinding the screen." value={experimental.bloomClamp} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomClamp} min={0.5} max={5.0} step={0.1} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomClamp: v })} />
                <SliderRow label="6. Glow Color Saturation" description="Metaphor: Glow colour booster — preserves light hue vividness." value={experimental.bloomSaturation} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomSaturation} min={0.2} max={2.2} step={0.05} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomSaturation: v })} />
                <SliderRow label="7. Halo Scatter Balance" description="Metaphor: Crisp laser sparkle (low) vs dreamy wide stadium haze (high)." value={experimental.bloomScatterMix} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomScatterMix} min={0} max={1.0} step={0.02} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomScatterMix: v })} />
                <SliderRow label="8. Stage & Floor Glow Boost" description="Metaphor: Polish on the dance floor — amplifies floor strips and stage fog." value={experimental.bloomFloorReaction} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomFloorReaction} min={0} max={2.5} step={0.05} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomFloorReaction: v })} />
                <SliderRow label="9. Model Skin Protection" description="Metaphor: Lens shield on the dancer — keeps skin and face crisp while rims glow." value={experimental.bloomModelPreserve} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomModelPreserve} min={0} max={1.0} step={0.02} locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomModelPreserve: v })} />
                <SliderRow label="10. Tint Color Strength" description="Metaphor: Colored gel filter — blends your chosen halo tint color over outer glow rings." value={experimental.bloomTintMix} defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.bloomTintMix} min={0} max={1.0} step={0.02} rose locked={locked} onChange={(v) => onExperimentalChange({ ...experimental, bloomTintMix: v })} />
              </div>
            </div>
          )}
        </div>

        {/* 5. Experimental Motion Blur */}
        <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
          <div className="flex items-center justify-between gap-2">
            <span className="metallic-title-plate font-semibold text-[10px]">Experimental Motion Blur</span>
            <button
              onClick={() =>
                onExperimentalChange({
                  ...experimental,
                  motionBlurEnabled: !experimental.motionBlurEnabled,
                })
              }
              className={`min-h-[22px] px-2.5 rounded text-[9.5px] font-bold border ${
                experimental.motionBlurEnabled
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {experimental.motionBlurEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {experimental.motionBlurEnabled && (
            <div className="space-y-2 pt-1 border-t border-white/15">
              <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                <span className="text-[9.5px] neon-ui shrink-0">Apply To:</span>
                {TARGET_SCOPES.map((sc) => (
                  <button
                    key={`mb-${sc.id}`}
                    onClick={() => onExperimentalChange({ ...experimental, motionBlurTarget: sc.id })}
                    className={`shrink-0 min-h-[20px] px-2 rounded text-[9.5px] font-semibold border ${
                      experimental.motionBlurTarget === sc.id
                        ? 'border-white bg-zinc-800/85 neon-cyan'
                        : 'border-white/25 bg-[#0d1016] neon-ui'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              {experimental.motionBlurTarget === 'body_part' && (
                <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                  <span className="text-[9.5px] neon-cyan shrink-0">Body Part:</span>
                  {BODY_PART_OPTIONS.map((bp) => (
                    <button
                      key={`mbbp-${bp.id}`}
                      onClick={() => onExperimentalChange({ ...experimental, motionBlurBodyPart: bp.id })}
                      className={`shrink-0 min-h-[20px] px-2 rounded text-[9.5px] font-semibold border ${
                        (experimental.motionBlurBodyPart ?? 'all') === bp.id
                          ? 'border-white bg-zinc-800/85 neon-cyan'
                          : 'border-white/25 bg-[#0d1016] neon-ui'
                      }`}
                    >
                      {bp.label}
                    </button>
                  ))}
                </div>
              )}

              <div className={locked ? 'pointer-events-none opacity-75' : ''}>
                <SliderRow
                  label="Motion Blur Strength"
                  description="Metaphor: Like a movie camera shutter streak when panning or dancing rapidly."
                  value={experimental.motionBlurStrength}
                  defaultValue={DEFAULT_EXPERIMENTAL_SETTINGS.motionBlurStrength}
                  min={0.05}
                  max={2.0}
                  step={0.05}
                  rose
                  locked={locked}
                  onChange={(v) => onExperimentalChange({ ...experimental, motionBlurStrength: v })}
                />
              </div>
            </div>
          )}
        </div>

        {/* 6. Stage Shader Applier */}
        <div className="space-y-1.5 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
          <div className="flex items-center justify-between gap-2">
            <span className="metallic-title-plate font-semibold text-[10px]">
              <Sparkles className="w-3 h-3" /> Stage Shader Applier (Beta)
            </span>
            <button
              onClick={() =>
                onExperimentalChange({
                  ...experimental,
                  stageShaderApplier: !experimental.stageShaderApplier,
                })
              }
              className={`min-h-[22px] px-2.5 rounded text-[9.5px] font-bold border ${
                experimental.stageShaderApplier
                  ? 'border-white bg-zinc-800/85 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {experimental.stageShaderApplier ? 'ON' : 'OFF'}
            </button>
          </div>
          <p className="text-[9.5px] neon-ui/75">
            Metaphor: Gives floor and walls subtle reactive sheen &amp; colour bounce tuned for mobile stability.
          </p>
        </div>
      </div>
    );
  }
);

