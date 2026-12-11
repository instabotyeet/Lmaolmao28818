import React, { useCallback, useRef, useState } from 'react';
import { Check, Eye, Grid, Lock, RotateCcw, Sun, Unlock } from 'lucide-react';
import { ShaderId, ShaderParams, StageBackdrop } from '../../types';
import { DEFAULT_PER_SHADER_PARAMS, SHADER_PRESETS } from '../../mmd/ShaderLibrary';
import {
  AdvancedRenderConfig,
  MaterialSlotOverride,
  MaterialSlotSummary,
} from '../../mmd/AdvancedRenderConfig';
import { SliderRow } from './SliderRow';
import { SkinShaderPanel } from './render/SkinShaderPanel';
import { WetCoatPanel } from './render/WetCoatPanel';
import { HairShaderPanel } from './render/HairShaderPanel';
import { ToonOutlinePanel } from './render/ToonOutlinePanel';
import { LightingRigPanel } from './render/LightingRigPanel';
import { MaterialSlotsPanel } from './render/MaterialSlotsPanel';
import { ShaderPerfDocsPanel } from './render/ShaderPerfDocsPanel';

type ShaderSubTab =
  | 'look'
  | 'skin'
  | 'wet'
  | 'hair'
  | 'toon'
  | 'lights'
  | 'materials'
  | 'docs';

const SUB_TABS: { id: ShaderSubTab; label: string }[] = [
  { id: 'look', label: 'Look' },
  { id: 'skin', label: 'Skin' },
  { id: 'wet', label: 'Wet' },
  { id: 'hair', label: 'Hair' },
  { id: 'toon', label: 'Toon' },
  { id: 'lights', label: 'Lights' },
  { id: 'materials', label: 'Materials' },
  { id: 'docs', label: 'Docs' },
];

export interface ShadersTabProps {
  shaderId: ShaderId;
  shaderParams: ShaderParams;
  backdrop: StageBackdrop;
  showGrid: boolean;
  showAxes: boolean;
  shadowsEnabled: boolean;
  fogEnabled: boolean;
  locked: boolean;
  onToggleLock: () => void;
  onSelectShader: (id: ShaderId) => void;
  onShaderChange: (id: ShaderId, params: ShaderParams) => void;
  onResetShader: (id: ShaderId) => void;
  onBackdropChange: (b: StageBackdrop) => void;
  onToggleGrid: () => void;
  onToggleAxes: () => void;
  onToggleShadows: () => void;
  onToggleFog: () => void;
  advancedRender: AdvancedRenderConfig;
  onAdvancedRenderChange: (next: AdvancedRenderConfig) => void;
  materialSlots: MaterialSlotSummary[];
  onMaterialSlotOverride: (materialIndex: number, patch: Partial<MaterialSlotOverride>) => void;
  onResetMaterialOverrides: () => void;
  onAutoDetectMaterialRoles: () => void;
}

const BACKDROP_OPTIONS: { id: StageBackdrop; label: string }[] = [
  { id: 'obsidian', label: 'Dark' },
  { id: 'studio_grid', label: 'Grid' },
  { id: 'midnight_cyclorama', label: 'Night' },
  { id: 'idol_concert', label: 'Concert' },
  { id: 'cyberpunk_arena', label: 'Cyber' },
  { id: 'sakura_shrine', label: 'Sakura' },
  { id: 'transparent_dark', label: 'Alpha' },
];

export const ShadersTab: React.FC<ShadersTabProps> = React.memo((props) => {
  const {
    shaderId,
    shaderParams,
    backdrop,
    showGrid,
    showAxes,
    shadowsEnabled,
    fogEnabled,
    locked,
    onToggleLock,
    onSelectShader,
    onShaderChange,
    onResetShader,
    onBackdropChange,
    onToggleGrid,
    onToggleAxes,
    onToggleShadows,
    onToggleFog,
    advancedRender,
    onAdvancedRenderChange,
    materialSlots,
    onMaterialSlotOverride,
    onResetMaterialOverrides,
    onAutoDetectMaterialRoles,
  } = props;

  const [subTab, setSubTab] = useState<ShaderSubTab>('look');
  const stateRef = useRef({ shaderId, shaderParams });
  stateRef.current = { shaderId, shaderParams };

  const updateField = useCallback(
    <K extends keyof ShaderParams>(key: K, val: ShaderParams[K]) => {
      const cur = stateRef.current;
      onShaderChange(cur.shaderId, { ...cur.shaderParams, [key]: val });
    },
    [onShaderChange]
  );

  // Shared studio controls
  const onSaturation = useCallback((v: number) => updateField('saturation', v), [updateField]);
  const onContrast = useCallback((v: number) => updateField('contrast', v), [updateField]);
  const onLightAzimuth = useCallback((v: number) => updateField('lightAzimuth', v), [updateField]);
  const onLightElevation = useCallback((v: number) => updateField('lightElevation', v), [updateField]);
  const onRim = useCallback((v: number) => updateField('rimIntensity', v), [updateField]);
  const onGloss = useCallback((v: number) => updateField('glossiness', v), [updateField]);
  const onSpec = useCallback((v: number) => updateField('specularIntensity', v), [updateField]);
  const onAoStrength = useCallback((v: number) => updateField('aoStrength', v), [updateField]);
  const onExposure = useCallback((v: number) => updateField('exposure', v), [updateField]);

  // Matte (ex-UE5) controls
  const onMatteVelvet = useCallback((v: number) => updateField('matteVelvet', v), [updateField]);
  const onMatteMicroGrain = useCallback((v: number) => updateField('matteMicroGrain', v), [updateField]);
  const onMatteScatter = useCallback((v: number) => updateField('matteScatter', v), [updateField]);
  const onSssStrength = useCallback((v: number) => updateField('sssStrength', v), [updateField]);

  // Metallic (ex-DLSS5) controls
  const onMetallic = useCallback((v: number) => updateField('metallic', v), [updateField]);
  const onDlssSharp = useCallback((v: number) => updateField('dlssSharpness', v), [updateField]);
  const onDlssClarity = useCallback((v: number) => updateField('dlssClarity', v), [updateField]);
  const onMetalAnisotropy = useCallback((v: number) => updateField('metalAnisotropy', v), [updateField]);
  const onMetalChromeDepth = useCallback((v: number) => updateField('metalChromeDepth', v), [updateField]);

  // Blender Wet & Sugarcoat controls
  const onClearcoat = useCallback((v: number) => updateField('clearcoat', v), [updateField]);
  const onWetSeeThrough = useCallback((v: number) => updateField('wetSeeThrough', v), [updateField]);
  const onRainDensity = useCallback((v: number) => updateField('rainDropletDensity', v), [updateField]);
  const onRainSize = useCallback((v: number) => updateField('rainDropletSize', v), [updateField]);
  const onRainSlide = useCallback((v: number) => updateField('rainSlideSpeed', v), [updateField]);
  const onSugarSparkle = useCallback((v: number) => updateField('sugarcoatSparkle', v), [updateField]);
  const onSugarRough = useCallback((v: number) => updateField('sugarcoatRoughness', v), [updateField]);
  const onWetEdgeFresnel = useCallback((v: number) => updateField('wetEdgeFresnel', v), [updateField]);
  const onWetIor = useCallback((v: number) => updateField('wetRefractionIor', v), [updateField]);
  const onWetAbsorption = useCallback((v: number) => updateField('wetAbsorption', v), [updateField]);

  const activePreset = SHADER_PRESETS.find((s) => s.id === shaderId) ?? SHADER_PRESETS[0];
  const def = DEFAULT_PER_SHADER_PARAMS[shaderId] ?? DEFAULT_PER_SHADER_PARAMS.matte;

  const KEY_TINTS = ['#fff5ea', '#ffffff', '#e0f2fe', '#fce7f3', '#fef3c7'];

  return (
    <div className="space-y-2">
      {/* Sub-Tab Selector + Global Lock */}
      <div className="flex items-center gap-1.5 bg-[#090b0f]/80 p-1 rounded-lg border border-white/25">
        <div className="flex items-center gap-1 overflow-x-auto studio-hscroll flex-1 min-w-0">
          {SUB_TABS.map((t) => {
            const active = subTab === t.id;
            const hasActiveLayer =
              (t.id === 'skin' && advancedRender.skin.enabled) ||
              (t.id === 'wet' && advancedRender.wetCoat.enabled) ||
              (t.id === 'hair' && advancedRender.hair.enabled) ||
              (t.id === 'toon' && (advancedRender.toon.enabled || advancedRender.toon.outlineEnabled));
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`shrink-0 whitespace-nowrap min-h-[24px] px-2 rounded text-[10px] font-semibold border flex items-center gap-1 transition-colors ${
                  active
                    ? 'border-white bg-zinc-800/90 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui hover:border-white/55'
                }`}
              >
                <span>{t.label}</span>
                {hasActiveLayer && (
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
        <button
          onClick={onToggleLock}
          title="Lock sliders so phone scrolling doesn't nudge values"
          className={`shrink-0 whitespace-nowrap min-h-[24px] px-2 rounded text-[10px] font-semibold border flex items-center gap-1 transition-colors ${
            locked ? 'border-white/40 bg-[#0d1016] neon-ui' : 'border-white bg-zinc-800/90 neon-cyan'
          }`}
        >
          {locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
          <span>{locked ? 'Locked' : 'Unlocked'}</span>
        </button>
      </div>

      {subTab === 'look' && (
        <div className="space-y-2">
          {/* Horizontal Shader Selector Strip (Strictly Matte, Metallic & Blender Wet & Sugarcoat) */}
          <div className="flex items-center gap-1 overflow-x-auto studio-hscroll bg-[#090b0f]/80 p-1 rounded-lg border border-white/25">
            {SHADER_PRESETS.map((preset) => {
              const isSelected = shaderId === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => onSelectShader(preset.id)}
                  title={preset.summary}
                  className={`shrink-0 whitespace-nowrap min-h-[28px] px-2.5 rounded text-left border flex items-center gap-1.5 transition-colors ${
                    isSelected
                      ? 'border-white bg-zinc-800/90 neon-cyan'
                      : 'border-white/25 bg-[#0d1016] hover:border-white/65 neon-ui'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0 border border-white/40" style={{ backgroundColor: preset.swatch }} />
                  <span className="text-[10.5px] font-semibold">{preset.name}</span>
                  {isSelected && <Check className="w-3 h-3 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="px-2 py-1 rounded border border-white/20 bg-[#0b0d13]/85 flex items-center justify-between gap-2 text-[9.5px]">
            <span className="neon-ui/85 truncate">{activePreset.summary}</span>
            <span className="shrink-0 whitespace-nowrap font-mono-tabular px-1.5 py-0.5 rounded bg-white/5 border border-white/20 neon-cyan text-[9px]">
              {activePreset.badge}
            </span>
          </div>

          {/* Stage Backdrop & MMD Environment Controls */}
          <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/25 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="metallic-title-plate text-[10px] font-bold uppercase tracking-wider">
                Backdrop &amp; Environment
              </span>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
              {BACKDROP_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => onBackdropChange(b.id)}
                  className={`shrink-0 whitespace-nowrap min-h-[22px] px-2 rounded text-[10px] font-semibold border transition-colors ${
                    backdrop === b.id
                      ? 'border-white bg-zinc-800/90 neon-cyan'
                      : 'border-white/25 bg-[#0d1016] neon-ui hover:border-white/55'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-1 overflow-x-auto studio-hscroll">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={onToggleGrid}
                  className={`shrink-0 whitespace-nowrap min-h-[22px] px-2 rounded text-[9.5px] font-semibold border flex items-center gap-1 transition-colors ${
                    showGrid ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/20 bg-[#0d1016] neon-ui opacity-70'
                  }`}
                >
                  <Grid className="w-2.5 h-2.5" />
                  <span>Grid</span>
                </button>
                <button
                  onClick={onToggleAxes}
                  className={`shrink-0 whitespace-nowrap min-h-[22px] px-2 rounded text-[9.5px] font-semibold border transition-colors ${
                    showAxes ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/20 bg-[#0d1016] neon-ui opacity-70'
                  }`}
                >
                  XYZ Axis
                </button>
                <button
                  onClick={onToggleShadows}
                  className={`shrink-0 whitespace-nowrap min-h-[22px] px-2 rounded text-[9.5px] font-semibold border flex items-center gap-1 transition-colors ${
                    shadowsEnabled ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/20 bg-[#0d1016] neon-ui opacity-70'
                  }`}
                >
                  <Sun className="w-2.5 h-2.5" />
                  <span>Shadow</span>
                </button>
                <button
                  onClick={onToggleFog}
                  className={`shrink-0 whitespace-nowrap min-h-[22px] px-2 rounded text-[9.5px] font-semibold border flex items-center gap-1 transition-colors ${
                    fogEnabled ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/20 bg-[#0d1016] neon-ui opacity-70'
                  }`}
                >
                  <Eye className="w-2.5 h-2.5" />
                  <span>Fog</span>
                </button>
              </div>
            </div>
          </div>

          {/* Per-Shader Independent Settings (>=13 Adjustable Properties Each) */}
          <div className={`bg-[#090b0f]/80 p-2 rounded-lg border ${locked ? 'border-white/25' : 'border-white/65'} space-y-2`}>
            <div className="flex items-center justify-between gap-1.5">
              <span className="metallic-title-plate text-[10px] font-bold uppercase tracking-wider">
                {activePreset.name} Properties
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="flex items-center gap-1">
                  {KEY_TINTS.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => updateField('keyLightTint', hex)}
                      title={`Key Light Tint ${hex}`}
                      className={`w-3.5 h-3.5 rounded-full border ${
                        (shaderParams.keyLightTint || def.keyLightTint).toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-white/35 opacity-75'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <button
                  onClick={() => onResetShader(shaderId)}
                  className="min-h-[22px] px-1.5 rounded bg-[#0d1016] border border-white/45 hover:border-white text-[9.5px] font-medium neon-cyan shrink-0 whitespace-nowrap flex items-center gap-0.5"
                  title="Reset current shader settings to default"
                >
                  <RotateCcw className="w-2.5 h-2.5" /> Reset Look
                </button>
              </div>
            </div>

            <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
              {shaderId === 'matte' && (
                <>
                  <SliderRow label="Velvet Grazing Sheen" description="Soft powdery velvet highlight wrapping grazing edges of fabric and skin." value={shaderParams.matteVelvet ?? def.matteVelvet} defaultValue={def.matteVelvet} min={0} max={1.5} step={0.02} locked={locked} onChange={onMatteVelvet} />
                  <SliderRow label="Micro-Grain Diffusion" description="Subtle organic surface texture diffusion so matte areas feel tactile." value={shaderParams.matteMicroGrain ?? def.matteMicroGrain} defaultValue={def.matteMicroGrain} min={0} max={1.5} step={0.02} locked={locked} onChange={onMatteMicroGrain} />
                  <SliderRow label="Oren-Nayar Wrap Scatter" description="Opens matte shadow wrap across rounded limbs without harsh contrast." value={shaderParams.matteScatter ?? def.matteScatter} defaultValue={def.matteScatter} min={0} max={1.5} step={0.02} locked={locked} onChange={onMatteScatter} />
                  <SliderRow label="Subsurface Warmth" description="Soft warm light glow passing beneath matte porcelain skin." value={shaderParams.sssStrength ?? def.sssStrength} defaultValue={def.sssStrength} min={0} max={1.8} step={0.02} rose locked={locked} onChange={onSssStrength} />
                  <SliderRow label="Micro-Cavity AO" description="Deepens soft contact shadows tucked inside folds and curves." value={shaderParams.aoStrength ?? def.aoStrength} defaultValue={def.aoStrength} min={0} max={1.5} step={0.02} locked={locked} onChange={onAoStrength} />
                  <SliderRow label="Matte Softness / Gloss" description="Powdery flat chalk on left vs gentle satin sheen on right." value={shaderParams.glossiness} defaultValue={def.glossiness} min={0} max={1.0} step={0.02} locked={locked} onChange={onGloss} />
                  <SliderRow label="Diffused Specular" description="Controls soft specular highlight intensity." value={shaderParams.specularIntensity} defaultValue={def.specularIntensity} min={0.1} max={2.0} step={0.04} locked={locked} onChange={onSpec} />
                  <SliderRow label="Soft Rim / Kicker" description="Delicate outline edge light isolating silhouette." value={shaderParams.rimIntensity} defaultValue={def.rimIntensity} min={0} max={1.5} step={0.02} locked={locked} onChange={onRim} />
                </>
              )}

              {shaderId === 'metallic' && (
                <>
                  <SliderRow label="Metallic Chrome" description="Satin alloy on left vs liquid chrome mirror response on right." value={shaderParams.metallic} defaultValue={def.metallic} min={0} max={1.0} step={0.02} locked={locked} onChange={onMetallic} />
                  <SliderRow label="DLSS5 Edge Sharpness" description="Crisp optical edge definition around lashes, buckles & trim." value={shaderParams.dlssSharpness ?? def.dlssSharpness} defaultValue={def.dlssSharpness} min={0} max={1.5} step={0.02} locked={locked} onChange={onDlssSharp} />
                  <SliderRow label="DLSS5 Micro-Clarity" description="Deep local contrast between bright specular peaks and midtones." value={shaderParams.dlssClarity ?? def.dlssClarity} defaultValue={def.dlssClarity} min={0} max={1.5} step={0.02} locked={locked} onChange={onDlssClarity} />
                  <SliderRow label="Anisotropic Brush" description="Directional stretched reflection ribbon across hair, armor & silk." value={shaderParams.metalAnisotropy ?? def.metalAnisotropy} defaultValue={def.metalAnisotropy} min={0} max={1.5} step={0.02} locked={locked} onChange={onMetalAnisotropy} />
                  <SliderRow label="Chrome Mirror Depth" description="Deepens contrast between dark studio reflections and bright softbox horizon." value={shaderParams.metalChromeDepth ?? def.metalChromeDepth} defaultValue={def.metalChromeDepth} min={0} max={1.5} step={0.02} locked={locked} onChange={onMetalChromeDepth} />
                  <SliderRow label="Micro-Cavity AO" description="Sharpens dark ambient occlusion crevices inside armor and seams." value={shaderParams.aoStrength ?? def.aoStrength} defaultValue={def.aoStrength} min={0} max={1.5} step={0.02} locked={locked} onChange={onAoStrength} />
                  <SliderRow label="Chrome Polish Gloss" description="Brushed steel on left vs mirror chrome polish on right." value={shaderParams.glossiness} defaultValue={def.glossiness} min={0} max={1.0} step={0.02} locked={locked} onChange={onGloss} />
                  <SliderRow label="Specular Sparkle" description="Brightness of direct studio specular highlights." value={shaderParams.specularIntensity} defaultValue={def.specularIntensity} min={0.2} max={2.2} step={0.04} locked={locked} onChange={onSpec} />
                  <SliderRow label="Metallic Fresnel Rim" description="Chromatic metal edge glow around the silhouette." value={shaderParams.rimIntensity} defaultValue={def.rimIntensity} min={0} max={1.5} step={0.02} locked={locked} onChange={onRim} />
                </>
              )}

              {shaderId === 'blender_wet_sugarcoat' && (
                <>
                  <SliderRow label="Wet Clearcoat Film" description="Dielectric rain water sheet over skin & outfits (Blender Clearcoat)." value={shaderParams.clearcoat ?? def.clearcoat} defaultValue={def.clearcoat} min={0} max={1.8} step={0.02} locked={locked} onChange={onClearcoat} />
                  <SliderRow label="See-Through Refraction" description="Translucent glass/water depth effect so wet layers look luminous & see-through." value={shaderParams.wetSeeThrough ?? def.wetSeeThrough} defaultValue={def.wetSeeThrough} min={0} max={1.5} step={0.02} rose locked={locked} onChange={onWetSeeThrough} />
                  <SliderRow label="Inner Subsurface Glow" description="Translucent subdermal scattering visible underneath the wet clearcoat." value={shaderParams.sssStrength ?? def.sssStrength} defaultValue={def.sssStrength} min={0} max={1.8} step={0.02} rose locked={locked} onChange={onSssStrength} />
                  <SliderRow label="4K Droplet Density" description="Tiling density of tiny rain particles & water beads from the 4K map." value={shaderParams.rainDropletDensity ?? def.rainDropletDensity} defaultValue={def.rainDropletDensity} min={0.25} max={2.5} step={0.05} locked={locked} onChange={onRainDensity} />
                  <SliderRow label="Water Particle Relief" description="3D spherical refraction height & bead bulge of each rain droplet." value={shaderParams.rainDropletSize ?? def.rainDropletSize} defaultValue={def.rainDropletSize} min={0} max={2.0} step={0.04} locked={locked} onChange={onRainSize} />
                  <SliderRow label="Rain Gravity Slide" description="Animated slow drizzle slide speed of water beads down skin and cloth." value={shaderParams.rainSlideSpeed ?? def.rainSlideSpeed} defaultValue={def.rainSlideSpeed} min={0} max={1.5} step={0.02} locked={locked} onChange={onRainSlide} />
                  <SliderRow label="Sugarcoat Sparkle" description="Crystal micro-sugarcoat diamond glints with prismatic dispersion tint." value={shaderParams.sugarcoatSparkle ?? def.sugarcoatSparkle} defaultValue={def.sugarcoatSparkle} min={0} max={2.0} step={0.04} rose locked={locked} onChange={onSugarSparkle} />
                  <SliderRow label="Coat / Crystal Rough" description="Sharp liquid mirror droplets on left vs frosted sugar sheen on right." value={shaderParams.sugarcoatRoughness ?? def.sugarcoatRoughness} defaultValue={def.sugarcoatRoughness} min={0.02} max={0.45} step={0.01} locked={locked} onChange={onSugarRough} />
                  <SliderRow label="See-Through Edge Fresnel" description="Bright translucent water meniscus edge glow wrapping contours." value={shaderParams.wetEdgeFresnel ?? def.wetEdgeFresnel} defaultValue={def.wetEdgeFresnel} min={0} max={1.8} step={0.02} locked={locked} onChange={onWetEdgeFresnel} />
                  <SliderRow label="Optical IOR (Water/Sugar)" description="Index of refraction from pure water (1.33) up to crystal sugar (1.65)." value={shaderParams.wetRefractionIor ?? def.wetRefractionIor} defaultValue={def.wetRefractionIor} min={1.15} max={1.75} step={0.02} locked={locked} onChange={onWetIor} />
                  <SliderRow label="Wet Absorption" description="Subtle optical darkening of wet skin/cloth while preserving vivid hue." value={shaderParams.wetAbsorption ?? def.wetAbsorption} defaultValue={def.wetAbsorption} min={0} max={1.0} step={0.02} locked={locked} onChange={onWetAbsorption} />
                  <SliderRow label="Micro-Cavity AO" description="Deepens soft contact shadows tucked beneath wet droplets." value={shaderParams.aoStrength ?? def.aoStrength} defaultValue={def.aoStrength} min={0} max={1.5} step={0.02} locked={locked} onChange={onAoStrength} />
                  <SliderRow label="Surface Gloss" description="Overall gloss smoothness of base clearcoat." value={shaderParams.glossiness} defaultValue={def.glossiness} min={0} max={1.0} step={0.02} locked={locked} onChange={onGloss} />
                  <SliderRow label="Droplet Specular" description="Intensity of direct light specular glints inside water beads." value={shaderParams.specularIntensity} defaultValue={def.specularIntensity} min={0.2} max={2.4} step={0.04} locked={locked} onChange={onSpec} />
                  <SliderRow label="Water Rim Backlight" description="Translucent water silhouette rim highlight." value={shaderParams.rimIntensity} defaultValue={def.rimIntensity} min={0} max={1.5} step={0.02} locked={locked} onChange={onRim} />
                </>
              )}

              <SliderRow label="ACES Exposure" description="Opens camera lens brightness for HDR clearcoat & shading range." value={shaderParams.exposure ?? def.exposure} defaultValue={def.exposure} min={0.50} max={1.55} step={0.02} locked={locked} onChange={onExposure} />
              <SliderRow label="Saturation" description="Muted monochrome on left vs rich vivid colors on right." value={shaderParams.saturation} defaultValue={def.saturation} min={0.5} max={2.2} step={0.04} locked={locked} onChange={onSaturation} />
              <SliderRow label="Contrast" description="Soft pastel haze on left vs punchy deep blacks and bright whites on right." value={shaderParams.contrast} defaultValue={def.contrast} min={0.8} max={1.6} step={0.02} locked={locked} onChange={onContrast} />
              <SliderRow label="Light Angle" description="Moves the studio key spotlight around the character in a circle." value={shaderParams.lightAzimuth} defaultValue={def.lightAzimuth} min={-180} max={180} step={5} unit="°" locked={locked} onChange={onLightAzimuth} />
              <SliderRow label="Light Height" description="Raises the spotlight up high or down low for dramatic upward glow." value={shaderParams.lightElevation ?? 44} defaultValue={def.lightElevation} min={10} max={85} step={2} unit="°" locked={locked} onChange={onLightElevation} />
            </div>
          </div>
        </div>
      )}

      {subTab === 'skin' && (
        <SkinShaderPanel
          config={advancedRender.skin}
          locked={locked}
          onChange={(skin) => onAdvancedRenderChange({ ...advancedRender, skin })}
        />
      )}

      {subTab === 'wet' && (
        <WetCoatPanel
          config={advancedRender.wetCoat}
          locked={locked}
          onChange={(wetCoat) => onAdvancedRenderChange({ ...advancedRender, wetCoat })}
        />
      )}

      {subTab === 'hair' && (
        <HairShaderPanel
          config={advancedRender.hair}
          locked={locked}
          onChange={(hair) => onAdvancedRenderChange({ ...advancedRender, hair })}
        />
      )}

      {subTab === 'toon' && (
        <ToonOutlinePanel
          config={advancedRender.toon}
          locked={locked}
          onChange={(toon) => onAdvancedRenderChange({ ...advancedRender, toon })}
        />
      )}

      {subTab === 'lights' && (
        <LightingRigPanel
          config={advancedRender.lighting}
          locked={locked}
          onChange={(lighting) => onAdvancedRenderChange({ ...advancedRender, lighting })}
        />
      )}

      {subTab === 'materials' && (
        <MaterialSlotsPanel
          slots={materialSlots}
          locked={locked}
          onOverrideChange={onMaterialSlotOverride}
          onResetAll={onResetMaterialOverrides}
          onAutoDetect={onAutoDetectMaterialRoles}
        />
      )}

      {subTab === 'docs' && <ShaderPerfDocsPanel />}
    </div>
  );
});

