import React, { useCallback, useRef } from 'react';
import { Check, Eye, Grid, Lock, RotateCcw, Sun, Unlock } from 'lucide-react';
import { ShaderId, ShaderParams, StageBackdrop } from '../../types';
import { DEFAULT_PER_SHADER_PARAMS, SHADER_PRESETS } from '../../mmd/ShaderLibrary';
import { SliderRow } from './SliderRow';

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
  } = props;

  const stateRef = useRef({ shaderId, shaderParams });
  stateRef.current = { shaderId, shaderParams };

  const updateField = useCallback(
    <K extends keyof ShaderParams>(key: K, val: ShaderParams[K]) => {
      const cur = stateRef.current;
      onShaderChange(cur.shaderId, { ...cur.shaderParams, [key]: val });
    },
    [onShaderChange]
  );

  const onMetallic = useCallback((v: number) => updateField('metallic', v), [updateField]);
  const onGloss = useCallback((v: number) => updateField('glossiness', v), [updateField]);
  const onSpec = useCallback((v: number) => updateField('specularIntensity', v), [updateField]);
  const onRim = useCallback((v: number) => updateField('rimIntensity', v), [updateField]);
  const onToonSteps = useCallback((v: number) => updateField('toonSteps', v), [updateField]);
  const onToonSoft = useCallback((v: number) => updateField('toonSoftness', v), [updateField]);
  const onShadowDepth = useCallback((v: number) => updateField('shadowDepth', v), [updateField]);
  const onAnimeWarmth = useCallback((v: number) => updateField('animeWarmth', v), [updateField]);
  const onAnimeHairSpec = useCallback((v: number) => updateField('animeHairSpec', v), [updateField]);
  const onDlssSharp = useCallback((v: number) => updateField('dlssSharpness', v), [updateField]);
  const onDlssClarity = useCallback((v: number) => updateField('dlssClarity', v), [updateField]);
  const onDlssSkinGlow = useCallback((v: number) => updateField('dlssSkinGlow', v), [updateField]);
  const onSssStrength = useCallback((v: number) => updateField('sssStrength', v), [updateField]);
  const onClearcoat = useCallback((v: number) => updateField('clearcoat', v), [updateField]);
  const onAoStrength = useCallback((v: number) => updateField('aoStrength', v), [updateField]);
  const onExposure = useCallback((v: number) => updateField('exposure', v), [updateField]);
  const onBodycamBeam = useCallback((v: number) => updateField('bodycamBeam', v), [updateField]);
  const onBodycamGrit = useCallback((v: number) => updateField('bodycamGrit', v), [updateField]);
  const onBodycamGrain = useCallback((v: number) => updateField('bodycamGrain', v), [updateField]);
  const onSaturation = useCallback((v: number) => updateField('saturation', v), [updateField]);
  const onContrast = useCallback((v: number) => updateField('contrast', v), [updateField]);
  const onLightAzimuth = useCallback((v: number) => updateField('lightAzimuth', v), [updateField]);
  const onLightElevation = useCallback((v: number) => updateField('lightElevation', v), [updateField]);

  const activePreset = SHADER_PRESETS.find((s) => s.id === shaderId);
  const isRealistic = Boolean(activePreset?.realistic);
  const def = DEFAULT_PER_SHADER_PARAMS[shaderId];

  return (
    <div className="space-y-2">
      {/* Horizontal Shader Sector Strip (4 Realistic Shaders + 4 Stylized Shaders) */}
      <div className="flex items-center gap-1 overflow-x-auto studio-hscroll bg-[#090b0f]/80 p-1 rounded-lg border border-white/25">
        {SHADER_PRESETS.map((preset) => {
          const isSelected = shaderId === preset.id;
          return (
            <button
              key={preset.id}
              onClick={() => onSelectShader(preset.id)}
              title={preset.summary}
              className={`shrink-0 whitespace-nowrap min-h-[26px] px-2.5 rounded text-left border flex items-center gap-1.5 transition-colors ${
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

      {/* Per-Shader Independent Settings (Vertical List) */}
      <div className={`bg-[#090b0f]/80 p-2 rounded-lg border ${locked ? 'border-white/25' : 'border-white/65'} space-y-2`}>
        <div className="flex items-center justify-between gap-1.5">
          <span className="metallic-title-plate text-[10px] font-bold uppercase tracking-wider">
            Shader Tuning
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onToggleLock}
              className={`min-h-[24px] px-2 rounded text-[10px] font-semibold border flex items-center gap-1 transition-colors ${
                locked ? 'border-white/40 bg-[#0d1016] neon-ui' : 'border-white bg-zinc-800/90 neon-cyan'
              }`}
            >
              {locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
              <span>{locked ? 'Locked' : 'Unlocked'}</span>
            </button>
            <button
              onClick={() => onResetShader(shaderId)}
              className="min-h-[24px] px-1.5 rounded bg-[#0d1016] border border-white/45 hover:border-white text-[10px] font-medium neon-cyan shrink-0 flex items-center"
              title="Reset current shader settings to default"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>

        <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-75' : ''}`}>
          {isRealistic && (
            <>
              {shaderId === 'bodycam' && (
                <>
                  <SliderRow label="Chest Light Beam" description="Metaphor: Like a shoulder flashlight shining forward from the camera." value={shaderParams.bodycamBeam ?? def.bodycamBeam} defaultValue={def.bodycamBeam} min={0} max={2.0} step={0.05} locked={locked} onChange={onBodycamBeam} />
                  <SliderRow label="Micro-Surface Grit" description="Metaphor: Adds crisp micro-texture detail to cloth and skin." value={shaderParams.bodycamGrit ?? def.bodycamGrit} defaultValue={def.bodycamGrit} min={0} max={1.5} step={0.05} locked={locked} onChange={onBodycamGrit} />
                  <SliderRow label="CMOS ISO Grain" description="Metaphor: Fine low-light camera sensor sparkle for realistic footage." value={shaderParams.bodycamGrain ?? def.bodycamGrain} defaultValue={def.bodycamGrain} min={0} max={1.5} step={0.05} rose locked={locked} onChange={onBodycamGrain} />
                </>
              )}
              {shaderId === 'rtx_studio' && (
                <SliderRow label="Skin SSS Bleed" description="Metaphor: Like warm sunlight passing through fingertips — softens skin translucency." value={shaderParams.sssStrength ?? def.sssStrength} defaultValue={def.sssStrength} min={0} max={1.8} step={0.04} rose locked={locked} onChange={onSssStrength} />
              )}
              {shaderId === 'wet_clearcoat' && (
                <SliderRow label="Clearcoat Wet" description="Metaphor: Like a glossy rain sheen over skin and vinyl." value={shaderParams.clearcoat ?? def.clearcoat} defaultValue={def.clearcoat} min={0} max={1.5} step={0.04} locked={locked} onChange={onClearcoat} />
              )}
              {(shaderId === 'ue5_pbr' || shaderId === 'rtx_studio') && (
                <SliderRow label="Metallic" description="Metaphor: Makes trim look matte like cloth on left or shiny chrome on right." value={shaderParams.metallic} defaultValue={def.metallic} min={0} max={1.0} step={0.02} locked={locked} onChange={onMetallic} />
              )}
              <SliderRow label="Micro-Cavity AO" description="Metaphor: Deepens soft contact shadows tucked inside folds and curves." value={shaderParams.aoStrength ?? def.aoStrength} defaultValue={def.aoStrength} min={0} max={1.5} step={0.04} locked={locked} onChange={onAoStrength} />
              <SliderRow label="Surface Gloss" description="Metaphor: Matte paper on left vs polished satin gleam on right." value={shaderParams.glossiness} defaultValue={def.glossiness} min={0} max={1.0} step={0.02} locked={locked} onChange={onGloss} />
              <SliderRow label={shaderId === 'bodycam' ? 'Sensor Specular' : 'BRDF Specular'} description="Metaphor: Controls how strongly bright studio lamps reflect off curves." value={shaderParams.specularIntensity} defaultValue={def.specularIntensity} min={0.2} max={2.2} step={0.05} locked={locked} onChange={onSpec} />
              <SliderRow label={shaderId === 'bodycam' ? 'CMOS Exposure' : 'ACES Exposure'} description="Metaphor: Like opening a camera shutter wider to brighten or darken the scene." value={shaderParams.exposure ?? def.exposure} defaultValue={def.exposure} min={0.50} max={1.55} step={0.02} locked={locked} onChange={onExposure} />
            </>
          )}

          {shaderId === 'metallic' && (
            <>
              <SliderRow label="Metallic" description="Metaphor: Matte fabric on left vs mirror-like liquid chrome on right." value={shaderParams.metallic} defaultValue={def.metallic} min={0} max={1.0} step={0.02} locked={locked} onChange={onMetallic} />
              <SliderRow label="Glossiness" description="Metaphor: Smooths reflections from brushed aluminum to polished gold." value={shaderParams.glossiness} defaultValue={def.glossiness} min={0} max={1.0} step={0.02} locked={locked} onChange={onGloss} />
              <SliderRow label="Specular" description="Metaphor: Controls sparkle brightness on sharp highlights." value={shaderParams.specularIntensity} defaultValue={def.specularIntensity} min={0.2} max={2.2} step={0.05} locked={locked} onChange={onSpec} />
              <SliderRow label="Fresnel Rim" description="Metaphor: Edge glow hugging the silhouette outline like rim-lighting." value={shaderParams.rimIntensity} defaultValue={def.rimIntensity} min={0} max={1.5} step={0.02} locked={locked} onChange={onRim} />
            </>
          )}

          {shaderId === 'toon' && (
            <>
              <SliderRow label="Cel Steps" description="Metaphor: Number of painted anime shadow bands (few = classic cel, more = smoother)." value={shaderParams.toonSteps} defaultValue={def.toonSteps} min={2} max={5} step={1} locked={locked} onChange={onToonSteps} />
              <SliderRow label="Edge Softness" description="Metaphor: Crisp comic-ink shadow edges vs lightly feathered shading." value={shaderParams.toonSoftness} defaultValue={def.toonSoftness} min={0.01} max={0.25} step={0.01} locked={locked} onChange={onToonSoft} />
              <SliderRow label="Shadow Depth" description="Metaphor: Sets how dark shaded areas drop relative to lit skin." value={shaderParams.shadowDepth} defaultValue={def.shadowDepth} min={0.5} max={2.0} step={0.05} locked={locked} onChange={onShadowDepth} />
              <SliderRow label="Cel Gloss" description="Metaphor: Hair & outfit highlight crispness." value={shaderParams.glossiness} defaultValue={def.glossiness} min={0} max={1.0} step={0.02} locked={locked} onChange={onGloss} />
              <SliderRow label="Specular" description="Metaphor: Brightness of anime gloss spots." value={shaderParams.specularIntensity} defaultValue={def.specularIntensity} min={0} max={2.0} step={0.05} locked={locked} onChange={onSpec} />
            </>
          )}

          {shaderId === 'simple_anime' && (
            <>
              <SliderRow label="Warm Skin" description="Metaphor: Like a warm golden-hour reflector softening skin tones." value={shaderParams.animeWarmth} defaultValue={def.animeWarmth} min={0} max={1.5} step={0.05} rose locked={locked} onChange={onAnimeWarmth} />
              <SliderRow label="Hair/Cloth Sheen" description="Metaphor: Classic anime angel-ring ribbon highlight on hair." value={shaderParams.animeHairSpec} defaultValue={def.animeHairSpec} min={0} max={1.8} step={0.05} locked={locked} onChange={onAnimeHairSpec} />
              <SliderRow label="Highlight Gloss" description="Metaphor: Focuses shine tightly on hair strands and silk." value={shaderParams.glossiness} defaultValue={def.glossiness} min={0} max={1.0} step={0.02} locked={locked} onChange={onGloss} />
              <SliderRow label="Specular" description="Metaphor: Brightness of stylized shine spots." value={shaderParams.specularIntensity} defaultValue={def.specularIntensity} min={0} max={2.0} step={0.05} locked={locked} onChange={onSpec} />
            </>
          )}

          {shaderId === 'dlss5' && (
            <>
              <SliderRow label="Edge Sharpness" description="Metaphor: Like sharpening a portrait lens so lashes and seams stay crisp." value={shaderParams.dlssSharpness} defaultValue={def.dlssSharpness} min={0} max={1.5} step={0.05} locked={locked} onChange={onDlssSharp} />
              <SliderRow label="Micro-Clarity" description="Metaphor: Boosts tiny fabric weave contrast without washing out shadows." value={shaderParams.dlssClarity} defaultValue={def.dlssClarity} min={0} max={1.5} step={0.05} locked={locked} onChange={onDlssClarity} />
              <SliderRow label="Skin Glow" description="Metaphor: Subtle pearlescent beauty-light softness on faces and shoulders." value={shaderParams.dlssSkinGlow} defaultValue={def.dlssSkinGlow} min={0} max={1.5} step={0.05} rose locked={locked} onChange={onDlssSkinGlow} />
              <SliderRow label="Polish Gloss" description="Metaphor: Satin sheen balance over outfits." value={shaderParams.glossiness} defaultValue={def.glossiness} min={0} max={1.0} step={0.02} locked={locked} onChange={onGloss} />
              <SliderRow label="Specular" description="Metaphor: Key reflection sparkle intensity." value={shaderParams.specularIntensity} defaultValue={def.specularIntensity} min={0.2} max={2.0} step={0.05} locked={locked} onChange={onSpec} />
              <SliderRow label="Exposure" description="Metaphor: Overall camera lens brightness." value={shaderParams.exposure ?? def.exposure} defaultValue={def.exposure} min={0.50} max={1.55} step={0.02} locked={locked} onChange={onExposure} />
            </>
          )}

          {shaderId !== 'metallic' && (
            <SliderRow
              label={shaderId === 'toon' ? 'Ink Rim' : shaderId === 'simple_anime' ? 'Soft Rim' : 'Rim / Kicker'}
              description="Metaphor: Backlight outline glowing around hair and shoulders so characters pop off dark backgrounds."
              value={shaderParams.rimIntensity}
              defaultValue={def.rimIntensity}
              min={0}
              max={1.5}
              step={0.02}
              locked={locked}
              onChange={onRim}
            />
          )}
          <SliderRow label="Saturation" description="Metaphor: Black-and-white muted tones on left vs rich vivid colours on right." value={shaderParams.saturation} defaultValue={def.saturation} min={0.5} max={2.2} step={0.04} locked={locked} onChange={onSaturation} />
          <SliderRow label="Contrast" description="Metaphor: Soft pastel haze on left vs punchy deep blacks and bright whites on right." value={shaderParams.contrast} defaultValue={def.contrast} min={0.8} max={1.6} step={0.02} locked={locked} onChange={onContrast} />
          <SliderRow label="Light Angle" description="Metaphor: Moves the studio spotlight around the character in a circle." value={shaderParams.lightAzimuth} defaultValue={def.lightAzimuth} min={-180} max={180} step={5} unit="°" locked={locked} onChange={onLightAzimuth} />
          <SliderRow label="Light Height" description="Metaphor: Raises the spotlight up high like midday sun or down low for dramatic upward glow." value={shaderParams.lightElevation ?? 42} defaultValue={def.lightElevation} min={10} max={85} step={2} unit="°" locked={locked} onChange={onLightElevation} />
        </div>
      </div>
    </div>
  );
});
