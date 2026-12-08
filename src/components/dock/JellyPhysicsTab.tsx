import React, { useCallback, useMemo } from 'react';
import { Lock, Power, RotateCcw, Unlock, Waves, Zap } from 'lucide-react';
import {
  JellySnakePhysicsConfig,
  JellySnakePresetId,
  TapJiggleZone,
  ZZZPartKey,
} from '../../types';
import {
  createJellySnakePresetConfig,
  JELLY_SNAKE_PRESETS,
  JellySnakeNumericKey,
} from '../../mmd/JellySnakePhysicsEngine';
import {
  clonePartOverrides,
  DEFAULT_ZZZ_PART_OVERRIDES,
} from '../../mmd/ZZZPhysicsEngine';
import { SliderRow } from './SliderRow';

export interface JellyPhysicsTabProps {
  jellySnakePhysics: JellySnakePhysicsConfig;
  classicPhysicsEnabled: boolean;
  classicPhysicsLabel: string;
  physicsFrozen: boolean;
  locked: boolean;
  onChange: (cfg: JellySnakePhysicsConfig) => void;
  onToggleClassicPhysics: () => void;
  onTogglePhysicsFrozen: () => void;
  onToggleLock: () => void;
  onTriggerImpulse: (target: TapJiggleZone) => void;
}

interface JellyPropDef {
  key: JellySnakeNumericKey;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  rose?: boolean;
  testZone?: TapJiggleZone;
}

interface JellyGroupDef {
  id: string;
  title: string;
  subtitle: string;
  borderClass: string;
  titleClass: string;
  items: JellyPropDef[];
}

const JELLY_PROPERTY_GROUPS: JellyGroupDef[] = [
  {
    id: 'snake_core',
    title: '01. Slow Snake U-Wave & Jelly Core',
    subtitle: 'Slow, smooth serpentine U-shaped wave flow & elastic gelatin bounce across the body',
    borderClass: 'border-cyan-400/35',
    titleClass: 'neon-cyan',
    items: [
      {
        key: 'snakeWaveSpeed',
        label: '01. Snake Wave Speed (Slow / Smooth)',
        description:
          'Controls how slow or fast the U-shaped snake wave travels. Keep low (0.25–0.55 Hz) for dreamy, smooth slow motion.',
        min: 0.15,
        max: 1.80,
        step: 0.02,
        unit: ' Hz',
      },
      {
        key: 'snakeWaveAmp',
        label: '02. Snake U-Curve Amplitude',
        description:
          'How deep the S/U-shaped wave bends along skirt, dress, ribbons, hair & torso.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
      },
      {
        key: 'snakeWaveLength',
        label: '03. U-Wave Curve Density',
        description:
          'Controls the wavelength along chains & cloth. Lower = broad sweeping U-arcs; higher = tighter ripples.',
        min: 0.3,
        max: 2.5,
        step: 0.05,
        unit: 'x',
      },
      {
        key: 'jellyBounciness',
        label: '04. Global Jelly Bounciness',
        description:
          'Master elasticity turning everything soft, rubbery & bouncy (body, cloth & hair).',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
        rose: true,
        testZone: 'all',
      },
      {
        key: 'jellySoftness',
        label: '05. Jelly Softness (Slow Gelatin)',
        description:
          'Higher values lower spring stiffness so movement feels heavier, softer and extra pudding-like.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
      },
      {
        key: 'jellyDamping',
        label: '06. Gelatin Damping (After-Wobble)',
        description:
          'Low damping (0.08–0.16) keeps the jelly wobbling slowly for longer; high values settle quickly.',
        min: 0.05,
        max: 0.85,
        step: 0.01,
        unit: '',
      },
      {
        key: 'ambientDriftWave',
        label: '07. Idle Serpentine Drift',
        description:
          'Keeps a gentle slow floating U-wave gliding through skirt, clothes & hair even when standing still.',
        min: 0.0,
        max: 1.5,
        step: 0.05,
        unit: 'x',
      },
    ],
  },
  {
    id: 'cloth_skirt_hair',
    title: '02. Skirt, Clothes & Hair Serpentine Flow',
    subtitle: 'Liquid U-curve undulations across skirts, dresses, tops, sleeves & hair',
    borderClass: 'border-white/25',
    titleClass: 'neon-cyan',
    items: [
      {
        key: 'skirtWaveFlow',
        label: '08. Skirt U-Wave Flow',
        description:
          'Drives slow flowing snake U-waves down skirt bones and lower garments.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
        testZone: 'hips',
      },
      {
        key: 'clothJellyRipple',
        label: '09. Cloth & Dress Jelly Ripple',
        description:
          'Adds soft gelatinous ripple waves across dresses, shirts, skirts, sleeves & ribbons even on models with few cloth bones.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
      },
      {
        key: 'skirtRadialFlare',
        label: '10. Skirt Outward Float & Flare',
        description:
          'Floats the skirt outward in soft curves to avoid clipping into thighs while undulating.',
        min: 0.0,
        max: 2.0,
        step: 0.05,
        unit: 'x',
      },
      {
        key: 'hairSnakeFlow',
        label: '11. Hair Snake Flow',
        description:
          'Glides slow U-shaped waves down twin-tails, bangs & back hair strands.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
      },
    ],
  },
  {
    id: 'body_jelly',
    title: '03. Full-Body Jelly & Bounce',
    subtitle: 'Soft pudding bounce on boobs, ass, thighs & belly plus gravity sag',
    borderClass: 'border-white/25',
    titleClass: 'neon-pink',
    items: [
      {
        key: 'chestJellyBounce',
        label: '12. Boobs Jelly Bounce',
        description:
          'Soft, slow bouncy gelatin motion & subtle U-sway on chest/boobs.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
        rose: true,
        testZone: 'chest',
      },
      {
        key: 'gluteJellyBounce',
        label: '13. Ass Jelly Bounce',
        description:
          'Soft elastic rebound & juicy side wobble on glutes/ass when stepping or swishing.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
        rose: true,
        testZone: 'hips',
      },
      {
        key: 'thighBellyJelly',
        label: '14. Thighs & Belly Jelly',
        description:
          'Gelatin wobble on soft thigh flesh & tummy during footsteps and spins.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
        rose: true,
        testZone: 'thigh_l',
      },
      {
        key: 'gravityJigglePull',
        label: '15. Gravity Jelly Weight',
        description:
          'Adds soft downward weight & elastic sag so jelly feels rich and weighty.',
        min: 0.0,
        max: 1.8,
        step: 0.05,
        unit: 'x',
      },
      {
        key: 'squashVolumeBulge',
        label: '16. Squash & Volume Bulge',
        description:
          'Preserves pudding-like squash-and-stretch volume bulge during deformation.',
        min: 0.0,
        max: 2.0,
        step: 0.05,
        unit: 'x',
      },
      {
        key: 'motionSensitivity',
        label: '17. Motion & Spin Sensitivity',
        description:
          'Scales how strongly dance steps, jumps & spins excite the slow jelly snake wave.',
        min: 0.0,
        max: 2.5,
        step: 0.05,
        unit: 'x',
      },
    ],
  },
];

const JELLY_PART_META: {
  key: ZZZPartKey;
  label: string;
  description: string;
  zone: TapJiggleZone;
  rose?: boolean;
}[] = [
  { key: 'skirt', label: 'Skirt & Clothes', description: 'Slow serpentine U-wave cloth & skirt flow', zone: 'hips' },
  { key: 'boobs', label: 'Boobs', description: 'Elastic jelly bounce & soft chest sway', zone: 'chest', rose: true },
  { key: 'ass', label: 'Ass / Glutes', description: 'Pudding glute wobble & step recoil', zone: 'hips', rose: true },
  { key: 'thighs', label: 'Thighs', description: 'Soft thigh flesh ripple on footsteps', zone: 'thigh_l', rose: true },
  { key: 'belly', label: 'Belly / Waist', description: 'Gentle jelly waist & tummy ripple', zone: 'belly', rose: true },
  { key: 'hair', label: 'Hair', description: 'Slow snake wave gliding through hair chains', zone: 'all' },
  { key: 'arms', label: 'Arms & Sleeves', description: 'Soft sleeve & shoulder follow-through', zone: 'all' },
  { key: 'head', label: 'Head & Ribbons', description: 'Subtle head & ribbon wave bounce', zone: 'all' },
];

export const JellyPhysicsTab: React.FC<JellyPhysicsTabProps> = React.memo(
  ({
    jellySnakePhysics,
    classicPhysicsEnabled,
    classicPhysicsLabel,
    physicsFrozen,
    locked,
    onChange,
    onToggleClassicPhysics,
    onTogglePhysicsFrozen,
    onToggleLock,
    onTriggerImpulse,
  }) => {
    const updateProp = useCallback(
      (key: JellySnakeNumericKey, val: number) => {
        onChange({
          ...jellySnakePhysics,
          [key]: val,
        });
      },
      [jellySnakePhysics, onChange]
    );

    const toggleEnabled = useCallback(() => {
      onChange({
        ...jellySnakePhysics,
        enabled: !jellySnakePhysics.enabled,
      });
    }, [jellySnakePhysics, onChange]);

    const applyPreset = useCallback(
      (presetId: JellySnakePresetId) => {
        onChange(createJellySnakePresetConfig(presetId, jellySnakePhysics.parts, true));
      },
      [jellySnakePhysics.parts, onChange]
    );

    const resetAllToDefault = useCallback(() => {
      onChange(
        createJellySnakePresetConfig(
          jellySnakePhysics.presetId,
          DEFAULT_ZZZ_PART_OVERRIDES,
          jellySnakePhysics.enabled
        )
      );
    }, [jellySnakePhysics.enabled, jellySnakePhysics.presetId, onChange]);

    const togglePartEnabled = useCallback(
      (part: ZZZPartKey) => {
        const nextParts = clonePartOverrides(jellySnakePhysics.parts);
        nextParts[part].enabled = !nextParts[part].enabled;
        onChange({ ...jellySnakePhysics, parts: nextParts });
      },
      [jellySnakePhysics, onChange]
    );

    const updatePartIntensity = useCallback(
      (part: ZZZPartKey, val: number) => {
        const nextParts = clonePartOverrides(jellySnakePhysics.parts);
        nextParts[part].intensity = val;
        onChange({ ...jellySnakePhysics, parts: nextParts });
      },
      [jellySnakePhysics, onChange]
    );

    const setAllParts = useCallback(
      (enabled: boolean) => {
        const nextParts = clonePartOverrides(jellySnakePhysics.parts);
        (Object.keys(nextParts) as ZZZPartKey[]).forEach((k) => {
          nextParts[k].enabled = enabled;
        });
        onChange({ ...jellySnakePhysics, parts: nextParts });
      },
      [jellySnakePhysics, onChange]
    );

    const activePresetMeta = JELLY_SNAKE_PRESETS[jellySnakePhysics.presetId] ?? JELLY_SNAKE_PRESETS.slow_jelly_snake;

    const activePartCount = useMemo(() => {
      return JELLY_PART_META.reduce(
        (acc, item) => acc + (jellySnakePhysics.parts?.[item.key]?.enabled ? 1 : 0),
        0
      );
    }, [jellySnakePhysics.parts]);

    return (
      <div className="space-y-2.5">
        {/* Dedicated Master ON / OFF Switch Card */}
        <div
          className={`p-2.5 rounded-lg border space-y-2 transition-colors ${
            jellySnakePhysics.enabled
              ? 'border-cyan-400/75 bg-[#07131a]/90 shadow-[0_0_14px_rgba(34,211,238,0.14)]'
              : 'border-white/25 bg-[#090b0f]/85'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Waves className="w-3.5 h-3.5 neon-cyan shrink-0" />
                <span className="metallic-title-plate text-[11px] font-bold neon-cyan">
                  Jelly Snake Physics
                </span>
              </div>
              <div className="text-[10px] neon-ui opacity-80 leading-snug mt-1">
                Separate full-body jelly & slow smooth U-wave serpentine engine for skirt, clothes, hair, boobs & ass.
              </div>
            </div>

            <button
              onClick={toggleEnabled}
              aria-pressed={jellySnakePhysics.enabled}
              className={`shrink-0 min-h-[34px] px-3.5 rounded-md text-[11px] font-bold border flex items-center gap-1.5 transition-all active:scale-95 ${
                jellySnakePhysics.enabled
                  ? 'border-cyan-300 bg-cyan-950/85 neon-cyan shadow-[0_0_10px_rgba(34,211,238,0.3)]'
                  : 'border-white/30 bg-[#0d1016] neon-ui opacity-85'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{jellySnakePhysics.enabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Separate Classic Physics Co-existence Toggle */}
          <div className="p-2 rounded-md border border-white/20 bg-[#0b0e14]/90 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold neon-ui">
                Classic Physics ({classicPhysicsLabel})
              </div>
              <div className="text-[9.5px] neon-ui opacity-70 leading-tight">
                {jellySnakePhysics.enabled && classicPhysicsEnabled
                  ? 'Both ON — blended cleanly with Jelly Snake U-waves'
                  : jellySnakePhysics.enabled
                    ? 'Classic OFF — pure slow Jelly Snake mode active'
                    : classicPhysicsEnabled
                      ? 'Classic ON — turn Jelly Snake ON above to use or layer it'
                      : 'Both physics engines OFF'}
              </div>
            </div>
            <button
              onClick={onToggleClassicPhysics}
              className={`shrink-0 min-h-[26px] px-2.5 rounded text-[10px] font-bold border transition-colors ${
                classicPhysicsEnabled
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#090b0f] neon-ui opacity-75'
              }`}
            >
              Classic: {classicPhysicsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Lock, Live Sim, Reset & Impulse Test */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={onToggleLock}
              className={`min-h-[28px] px-2 rounded text-[10px] font-semibold border flex items-center justify-center gap-1 transition-colors ${
                locked ? 'border-white/35 bg-[#0d1016] neon-ui' : 'border-white bg-zinc-800/90 neon-cyan'
              }`}
            >
              {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{locked ? 'Locked' : 'Open'}</span>
            </button>

            <button
              onClick={onTogglePhysicsFrozen}
              className={`min-h-[28px] px-2 rounded text-[10px] font-semibold border transition-colors ${
                physicsFrozen ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui'
              }`}
            >
              {physicsFrozen ? 'Frozen' : 'Live Sim'}
            </button>

            <button
              onClick={resetAllToDefault}
              className="min-h-[28px] px-2 rounded text-[10px] font-semibold border border-white/30 bg-[#0d1016] hover:border-white neon-ui flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            <button
              onClick={() => onTriggerImpulse('all')}
              className="min-h-[26px] px-1.5 rounded bg-zinc-800/85 border border-white/60 neon-cyan text-[9.5px] font-semibold flex items-center justify-center gap-1 active:scale-95"
            >
              <Zap className="w-2.5 h-2.5" />
              <span>Bounce</span>
            </button>
            <button
              onClick={() => onTriggerImpulse('hips')}
              className="min-h-[26px] px-1.5 rounded bg-[#0d1016] border border-white/35 neon-cyan text-[9.5px] font-semibold active:scale-95"
            >
              Skirt Wave
            </button>
            <button
              onClick={() => onTriggerImpulse('chest')}
              className="min-h-[26px] px-1.5 rounded bg-[#0d1016] border border-white/35 neon-pink text-[9.5px] font-semibold active:scale-95"
            >
              Boobs
            </button>
            <button
              onClick={() => onTriggerImpulse('ass_l')}
              className="min-h-[26px] px-1.5 rounded bg-[#0d1016] border border-white/35 neon-pink text-[9.5px] font-semibold active:scale-95"
            >
              Ass
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="p-2.5 rounded-lg border border-white/25 bg-[#090b0f]/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="metallic-title-plate text-[10.5px] font-bold neon-cyan">
                Jelly Snake Presets
              </div>
              <div className="text-[10px] neon-ui opacity-75 leading-snug mt-0.5">
                {activePresetMeta.summary}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(JELLY_SNAKE_PRESETS) as JellySnakePresetId[]).map((pid) => {
              const p = JELLY_SNAKE_PRESETS[pid];
              const active = jellySnakePhysics.presetId === pid;
              return (
                <button
                  key={pid}
                  onClick={() => applyPreset(pid)}
                  className={`p-2 rounded-md border text-left transition-colors ${
                    active
                      ? 'border-cyan-300 bg-cyan-950/60 shadow-[0_0_8px_rgba(34,211,238,0.18)]'
                      : 'border-white/20 bg-[#0d1016] hover:border-white/50'
                  }`}
                >
                  <div className={`text-[10.5px] font-bold ${active ? 'neon-cyan' : 'neon-ui'}`}>
                    {p.label}
                  </div>
                  <div className="text-[9px] neon-ui opacity-70 mt-0.5">
                    Wave {p.values.snakeWaveSpeed.toFixed(2)}Hz · Jelly {p.values.jellyBounciness.toFixed(2)}x
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 17 Sliders in 3 Organized Groups */}
        {JELLY_PROPERTY_GROUPS.map((grp) => (
          <div
            key={grp.id}
            className={`p-2.5 rounded-lg border ${locked ? 'border-white/20' : grp.borderClass} bg-[#090b0f]/80 space-y-2.5`}
          >
            <div>
              <div className={`metallic-title-plate text-[10.5px] font-bold ${grp.titleClass}`}>
                {grp.title}
              </div>
              <div className="text-[10px] neon-ui opacity-75 leading-snug mt-1">
                {grp.subtitle}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {grp.items.map((prop) => {
                const val = jellySnakePhysics[prop.key];
                const zone = prop.testZone;
                return (
                  <SliderRow
                    key={prop.key}
                    label={prop.label}
                    description={prop.description}
                    value={typeof val === 'number' ? val : 1.0}
                    defaultValue={
                      JELLY_SNAKE_PRESETS[jellySnakePhysics.presetId]?.values[prop.key] ??
                      JELLY_SNAKE_PRESETS.slow_jelly_snake.values[prop.key]
                    }
                    min={prop.min}
                    max={prop.max}
                    step={prop.step}
                    unit={prop.unit}
                    rose={prop.rose}
                    locked={locked}
                    testAction={
                      zone
                        ? {
                            label: 'Poke',
                            onClick: () => onTriggerImpulse(zone),
                          }
                        : undefined
                    }
                    onChange={(nextVal) => updateProp(prop.key, nextVal)}
                  />
                );
              })}
            </div>
          </div>
        ))}

        {/* 04. Per-Part Switches & Individual Intensities */}
        <div className="p-2.5 rounded-lg border border-white/25 bg-[#090b0f]/80 space-y-2">
          <div>
            <div className="metallic-title-plate text-[10.5px] font-bold neon-cyan">
              04. Jelly Part Switches ({activePartCount}/8 On)
            </div>
            <div className="text-[10px] neon-ui opacity-75 leading-snug mt-1">
              Enable or tune jelly & serpentine U-waves for each individual area.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setAllParts(true)}
              className="min-h-[26px] px-2 rounded border border-white/45 hover:border-white neon-cyan bg-[#0d1016] text-[10px] font-semibold"
            >
              Enable All Parts
            </button>
            <button
              onClick={() => setAllParts(false)}
              className="min-h-[26px] px-2 rounded border border-white/25 hover:border-white neon-ui bg-[#0d1016] text-[10px] font-semibold"
            >
              Turn All Parts Off
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {JELLY_PART_META.map((item) => {
              const ov = jellySnakePhysics.parts?.[item.key] ?? DEFAULT_ZZZ_PART_OVERRIDES[item.key];
              return (
                <div
                  key={item.key}
                  className={`p-2 rounded-md border space-y-1.5 ${
                    ov.enabled
                      ? 'border-white/35 bg-[#0d1016]'
                      : 'border-white/15 bg-[#0d1016]/60 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className={`text-[11px] font-bold ${ov.enabled ? 'neon-cyan' : 'neon-ui'}`}>
                        {item.label}
                      </div>
                      <div className="text-[10px] neon-ui opacity-75 leading-snug">
                        {item.description}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onTriggerImpulse(item.zone)}
                        className="min-h-[24px] px-2 rounded border border-white/40 hover:border-white neon-cyan bg-[#090b0f] text-[10px] font-semibold"
                      >
                        Poke
                      </button>
                      <button
                        onClick={() => togglePartEnabled(item.key)}
                        className={`min-h-[24px] px-2 rounded border text-[10px] font-semibold transition-colors ${
                          ov.enabled
                            ? 'border-cyan-300 bg-cyan-950/75 neon-cyan'
                            : 'border-white/25 bg-[#090b0f] neon-ui'
                        }`}
                      >
                        {ov.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  {ov.enabled && (
                    <SliderRow
                      label={`${item.label} Power`}
                      description="Scales jelly & wave intensity only for this part."
                      value={ov.intensity}
                      defaultValue={1.0}
                      min={0.2}
                      max={2.0}
                      step={0.05}
                      unit="x"
                      rose={item.rose}
                      locked={locked}
                      onChange={(val) => updatePartIntensity(item.key, val)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
);
