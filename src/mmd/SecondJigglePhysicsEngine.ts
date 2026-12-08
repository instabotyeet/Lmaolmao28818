import * as THREE from 'three';
import {
  JigglePartToggles,
  JigglePhysicsSample,
  LoadedMMDModel,
  SecondJiggleConfig,
  SecondJiggleCustomPreset,
  SecondJigglePresetId,
  TapJiggleZone,
} from '../types';
import { JiggleShaderUniforms } from './ShaderLibrary';
import { isBreastBone, isGluteBone } from './PMXParser';
import { clonePartOverrides, DEFAULT_ZZZ_PART_OVERRIDES } from './ZZZPhysicsEngine';

const STORAGE_KEY_SECOND_PHYSICS = 'mmd_studio_softbody50_physics_v1';
const STORAGE_KEY_SECOND_CUSTOM_PRESETS = 'mmd_studio_softbody50_custom_presets_v1';

// Zero-GC pre-allocated math scratch objects
const _chestPos = new THREE.Vector3();
const _hipPos = new THREE.Vector3();
const _chestQuat = new THREE.Quaternion();
const _hipQuat = new THREE.Quaternion();
const _invQuat = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();
const _velVec = new THREE.Vector3();
const _accVec = new THREE.Vector3();
const _spikeVec = new THREE.Vector3();
const _angVelVec = new THREE.Vector3();
const _angAccVec = new THREE.Vector3();
const _gravLocal = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _sbEuler = new THREE.Euler();
const _sbQuat = new THREE.Quaternion();
const _pelvisEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _waistEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _thighPosL = new THREE.Vector3();
const _thighPosR = new THREE.Vector3();
const _windVec = new THREE.Vector3();
const _rotMatTmp = new THREE.Matrix4();

function readWorldPosAndQuat(mat: THREE.Matrix4, outPos: THREE.Vector3, outQuat: THREE.Quaternion): void {
  const e = mat.elements;
  outPos.set(e[12], e[13], e[14]);
  const sxSq = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
  if (Math.abs(sxSq - 1.0) <= 1e-4) {
    outQuat.setFromRotationMatrix(mat);
    return;
  }
  const sySq = e[4] * e[4] + e[5] * e[5] + e[6] * e[6];
  const szSq = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
  const invSx = sxSq > 1e-12 ? 1 / Math.sqrt(sxSq) : 1;
  const invSy = sySq > 1e-12 ? 1 / Math.sqrt(sySq) : 1;
  const invSz = szSq > 1e-12 ? 1 / Math.sqrt(szSq) : 1;
  const re = _rotMatTmp.elements;
  re[0] = e[0] * invSx;
  re[1] = e[1] * invSx;
  re[2] = e[2] * invSx;
  re[3] = 0;
  re[4] = e[4] * invSy;
  re[5] = e[5] * invSy;
  re[6] = e[6] * invSy;
  re[7] = 0;
  re[8] = e[8] * invSz;
  re[9] = e[9] * invSz;
  re[10] = e[10] * invSz;
  re[11] = 0;
  re[12] = 0;
  re[13] = 0;
  re[14] = 0;
  re[15] = 1;
  outQuat.setFromRotationMatrix(_rotMatTmp);
}

export type SecondNumericKey = Exclude<
  keyof SecondJiggleConfig,
  'enabled' | 'presetId' | 'parts'
>;

export const SECOND_PRESETS: Record<
  SecondJigglePresetId,
  {
    label: string;
    summary: string;
    values: Record<SecondNumericKey, number>;
  }
> = {
  silk_smooth: {
    label: 'Silk Soft-Body',
    summary: 'Silky anisotropic multi-axis bounce with gentle breathing, natural lift, and clean after-ripples.',
    values: {
      masterStrength: 1.05,
      baseFrequency: 2.15,
      dampingRatio: 0.195,
      linearSensitivity: 1.45,
      angularSensitivity: 1.40,
      transientPunch: 1.15,
      substepPrecision: 3,
      maxDisplacement: 1.45,
      verticalStiffnessRatio: 0.88,
      horizontalStiffnessRatio: 1.02,
      depthStiffnessRatio: 1.10,
      squashStretchGain: 1.25,
      poissonVolumeBulge: 1.15,
      gravityWeight: 0.98,
      reboundAsymmetry: 1.12,
      chestBounce: 1.45,
      chestDamping: 1.05,
      chestSwayLateral: 1.25,
      chestCleavagePinch: 1.12,
      chestUpwardLiftBias: 0.05,
      chestPhaseOffset: 0.24,
      chestRippleAmp: 1.32,
      chestRippleFreq: 1.12,
      gluteBounce: 1.40,
      gluteDamping: 1.05,
      gluteSpreadX: 1.22,
      gluteStepImpact: 1.25,
      gluteRippleAmp: 1.28,
      pelvisCounterSway: 0.95,
      waistTwistInertia: 0.92,
      gluteGravityPull: 0.88,
      thighSoftness: 1.32,
      thighStepShock: 1.15,
      thighVolumeBulge: 1.10,
      bellyJiggle: 1.05,
      bellyBreathDepth: 0.98,
      bellyBreathRate: 0.92,
      hairFlow: 0.85,
      hairChainLag: 1.25,
      hairAirDrag: 1.35,
      skirtFlare: 0.85,
      skirtCentrifugal: 0.65,
      armFollowThrough: 0.92,
      headFollowThrough: 0.78,
      chestColliderCushion: 1.05,
      hipColliderCushion: 1.05,
      skirtLegCollision: 1.12,
      windTurbulence: 0.12,
      touchPokePower: 1.15,
      cameraSwipeInertia: 1.05,
    },
  },
  ultra_jelly: {
    label: 'Ultra Jelly 50',
    summary: 'Deep fluid wobble with big lateral sway, long ripple harmonics, extra thigh/belly softness, and lively camera-swipe shake.',
    values: {
      masterStrength: 1.35,
      baseFrequency: 2.75,
      dampingRatio: 0.095,
      linearSensitivity: 1.55,
      angularSensitivity: 1.48,
      transientPunch: 1.50,
      substepPrecision: 3,
      maxDisplacement: 1.35,
      verticalStiffnessRatio: 0.84,
      horizontalStiffnessRatio: 0.88,
      depthStiffnessRatio: 0.98,
      squashStretchGain: 1.62,
      poissonVolumeBulge: 1.38,
      gravityWeight: 1.05,
      reboundAsymmetry: 1.12,
      chestBounce: 1.98,
      chestDamping: 0.82,
      chestSwayLateral: 1.52,
      chestCleavagePinch: 1.42,
      chestUpwardLiftBias: -0.04,
      chestPhaseOffset: 0.42,
      chestRippleAmp: 1.85,
      chestRippleFreq: 1.36,
      gluteBounce: 1.92,
      gluteDamping: 0.84,
      gluteSpreadX: 1.50,
      gluteStepImpact: 1.68,
      gluteRippleAmp: 1.75,
      pelvisCounterSway: 1.18,
      waistTwistInertia: 1.15,
      gluteGravityPull: 1.02,
      thighSoftness: 1.65,
      thighStepShock: 1.70,
      thighVolumeBulge: 1.35,
      bellyJiggle: 1.32,
      bellyBreathDepth: 1.25,
      bellyBreathRate: 1.05,
      hairFlow: 1.55,
      hairChainLag: 1.25,
      hairAirDrag: 1.15,
      skirtFlare: 1.52,
      skirtCentrifugal: 1.72,
      armFollowThrough: 1.05,
      headFollowThrough: 0.88,
      chestColliderCushion: 0.92,
      hipColliderCushion: 0.92,
      skirtLegCollision: 1.05,
      windTurbulence: 0.24,
      touchPokePower: 1.48,
      cameraSwipeInertia: 1.50,
    },
  },
  anime_bounce: {
    label: 'Anime Expressive',
    summary: 'Snappy high-energy anime bounce with upbeat asymmetric recoil, perky lift, and big spin skirt flare.',
    values: {
      masterStrength: 1.18,
      baseFrequency: 4.10,
      dampingRatio: 0.130,
      linearSensitivity: 1.42,
      angularSensitivity: 1.45,
      transientPunch: 1.75,
      substepPrecision: 3,
      maxDisplacement: 1.22,
      verticalStiffnessRatio: 1.02,
      horizontalStiffnessRatio: 0.96,
      depthStiffnessRatio: 1.18,
      squashStretchGain: 1.42,
      poissonVolumeBulge: 1.18,
      gravityWeight: 0.68,
      reboundAsymmetry: 1.48,
      chestBounce: 1.82,
      chestDamping: 0.92,
      chestSwayLateral: 1.30,
      chestCleavagePinch: 1.25,
      chestUpwardLiftBias: 0.22,
      chestPhaseOffset: 0.30,
      chestRippleAmp: 1.52,
      chestRippleFreq: 1.45,
      gluteBounce: 1.75,
      gluteDamping: 0.95,
      gluteSpreadX: 1.28,
      gluteStepImpact: 1.55,
      gluteRippleAmp: 1.45,
      pelvisCounterSway: 1.05,
      waistTwistInertia: 1.05,
      gluteGravityPull: 0.65,
      thighSoftness: 1.38,
      thighStepShock: 1.48,
      thighVolumeBulge: 1.12,
      bellyJiggle: 1.08,
      bellyBreathDepth: 1.00,
      bellyBreathRate: 1.12,
      hairFlow: 1.72,
      hairChainLag: 1.30,
      hairAirDrag: 1.10,
      skirtFlare: 1.68,
      skirtCentrifugal: 1.92,
      armFollowThrough: 1.00,
      headFollowThrough: 0.85,
      chestColliderCushion: 1.05,
      hipColliderCushion: 1.05,
      skirtLegCollision: 1.15,
      windTurbulence: 0.28,
      touchPokePower: 1.35,
      cameraSwipeInertia: 1.38,
    },
  },
  heavy_realism: {
    label: 'Heavy Weight Physics',
    summary: 'Weighty anatomical simulation with noticeable gravity sag, slower natural frequency, and deep step shock absorption.',
    values: {
      masterStrength: 1.15,
      baseFrequency: 2.45,
      dampingRatio: 0.165,
      linearSensitivity: 1.38,
      angularSensitivity: 1.15,
      transientPunch: 1.18,
      substepPrecision: 4,
      maxDisplacement: 1.18,
      verticalStiffnessRatio: 0.82,
      horizontalStiffnessRatio: 1.08,
      depthStiffnessRatio: 1.15,
      squashStretchGain: 1.48,
      poissonVolumeBulge: 1.32,
      gravityWeight: 1.32,
      reboundAsymmetry: 1.06,
      chestBounce: 1.72,
      chestDamping: 1.02,
      chestSwayLateral: 1.36,
      chestCleavagePinch: 1.18,
      chestUpwardLiftBias: -0.18,
      chestPhaseOffset: 0.20,
      chestRippleAmp: 1.45,
      chestRippleFreq: 1.05,
      gluteBounce: 1.68,
      gluteDamping: 1.04,
      gluteSpreadX: 1.32,
      gluteStepImpact: 1.75,
      gluteRippleAmp: 1.40,
      pelvisCounterSway: 0.95,
      waistTwistInertia: 0.92,
      gluteGravityPull: 1.25,
      thighSoftness: 1.55,
      thighStepShock: 1.82,
      thighVolumeBulge: 1.28,
      bellyJiggle: 1.28,
      bellyBreathDepth: 1.15,
      bellyBreathRate: 0.88,
      hairFlow: 1.18,
      hairChainLag: 0.95,
      hairAirDrag: 0.78,
      skirtFlare: 1.12,
      skirtCentrifugal: 1.25,
      armFollowThrough: 0.78,
      headFollowThrough: 0.65,
      chestColliderCushion: 1.12,
      hipColliderCushion: 1.12,
      skirtLegCollision: 1.12,
      windTurbulence: 0.12,
      touchPokePower: 1.25,
      cameraSwipeInertia: 1.05,
    },
  },
  dancer_tight: {
    label: 'Fast Dance Tight',
    summary: 'Controlled athletic tension for rapid choreography: quick settle, clean silhouette, zero chaotic clipping.',
    values: {
      masterStrength: 0.88,
      baseFrequency: 5.15,
      dampingRatio: 0.245,
      linearSensitivity: 1.05,
      angularSensitivity: 1.08,
      transientPunch: 1.45,
      substepPrecision: 3,
      maxDisplacement: 0.75,
      verticalStiffnessRatio: 1.15,
      horizontalStiffnessRatio: 1.18,
      depthStiffnessRatio: 1.22,
      squashStretchGain: 0.85,
      poissonVolumeBulge: 0.88,
      gravityWeight: 0.55,
      reboundAsymmetry: 1.38,
      chestBounce: 1.15,
      chestDamping: 1.22,
      chestSwayLateral: 0.88,
      chestCleavagePinch: 0.85,
      chestUpwardLiftBias: 0.18,
      chestPhaseOffset: 0.12,
      chestRippleAmp: 0.85,
      chestRippleFreq: 1.32,
      gluteBounce: 1.18,
      gluteDamping: 1.24,
      gluteSpreadX: 0.90,
      gluteStepImpact: 1.10,
      gluteRippleAmp: 0.82,
      pelvisCounterSway: 0.65,
      waistTwistInertia: 0.68,
      gluteGravityPull: 0.52,
      thighSoftness: 0.88,
      thighStepShock: 0.95,
      thighVolumeBulge: 0.78,
      bellyJiggle: 0.68,
      bellyBreathDepth: 0.72,
      bellyBreathRate: 1.18,
      hairFlow: 1.38,
      hairChainLag: 1.02,
      hairAirDrag: 0.92,
      skirtFlare: 1.28,
      skirtCentrifugal: 1.40,
      armFollowThrough: 0.72,
      headFollowThrough: 0.58,
      chestColliderCushion: 1.18,
      hipColliderCushion: 1.18,
      skirtLegCollision: 1.24,
      windTurbulence: 0.22,
      touchPokePower: 1.00,
      cameraSwipeInertia: 0.92,
    },
  },
};

export const SECOND_NUMERIC_BOUNDS: Record<SecondNumericKey, [number, number]> = {
  masterStrength: [0.0, 2.5],
  baseFrequency: [1.0, 9.0],
  dampingRatio: [0.04, 0.9],
  linearSensitivity: [0.0, 2.5],
  angularSensitivity: [0.0, 2.5],
  transientPunch: [0.0, 2.5],
  substepPrecision: [1, 4],
  maxDisplacement: [0.25, 1.8],
  verticalStiffnessRatio: [0.4, 2.0],
  horizontalStiffnessRatio: [0.4, 2.0],
  depthStiffnessRatio: [0.4, 2.0],
  squashStretchGain: [0.0, 2.2],
  poissonVolumeBulge: [0.0, 1.6],
  gravityWeight: [0.0, 1.8],
  reboundAsymmetry: [0.5, 2.2],
  chestBounce: [0.0, 2.5],
  chestDamping: [0.4, 2.0],
  chestSwayLateral: [0.0, 2.2],
  chestCleavagePinch: [0.0, 2.0],
  chestUpwardLiftBias: [-0.6, 1.0],
  chestPhaseOffset: [0.0, 1.5],
  chestRippleAmp: [0.0, 2.5],
  chestRippleFreq: [0.6, 2.2],
  gluteBounce: [0.0, 2.5],
  gluteDamping: [0.4, 2.0],
  gluteSpreadX: [0.0, 2.2],
  gluteStepImpact: [0.0, 2.5],
  gluteRippleAmp: [0.0, 2.5],
  pelvisCounterSway: [0.0, 2.0],
  waistTwistInertia: [0.0, 2.0],
  gluteGravityPull: [0.0, 1.8],
  thighSoftness: [0.0, 2.5],
  thighStepShock: [0.0, 2.5],
  thighVolumeBulge: [0.0, 2.0],
  bellyJiggle: [0.0, 2.2],
  bellyBreathDepth: [0.0, 2.0],
  bellyBreathRate: [0.4, 2.5],
  hairFlow: [0.0, 2.5],
  hairChainLag: [0.0, 1.8],
  hairAirDrag: [0.2, 2.0],
  skirtFlare: [0.0, 2.5],
  skirtCentrifugal: [0.0, 2.5],
  armFollowThrough: [0.0, 2.0],
  headFollowThrough: [0.0, 2.0],
  chestColliderCushion: [0.0, 1.6],
  hipColliderCushion: [0.0, 1.6],
  skirtLegCollision: [0.0, 1.6],
  windTurbulence: [0.0, 2.5],
  touchPokePower: [0.2, 2.5],
  cameraSwipeInertia: [0.0, 2.5],
};

export function createSecondPresetConfig(
  presetId: SecondJigglePresetId = 'silk_smooth',
  parts?: JigglePartToggles,
  enabled = true
): SecondJiggleConfig {
  const preset = SECOND_PRESETS[presetId] || SECOND_PRESETS.silk_smooth;
  return {
    enabled,
    presetId,
    ...preset.values,
    parts: clonePartOverrides(parts),
  };
}

export const DEFAULT_SECOND_CONFIG: SecondJiggleConfig = createSecondPresetConfig('silk_smooth');

export function sanitizeSecondPhysicsConfig(
  raw: Partial<SecondJiggleConfig>,
  fallback: SecondJiggleConfig = DEFAULT_SECOND_CONFIG
): SecondJiggleConfig {
  const presetId: SecondJigglePresetId =
    raw.presetId && raw.presetId in SECOND_PRESETS
      ? raw.presetId
      : fallback.presetId || 'silk_smooth';
  const out: SecondJiggleConfig = {
    ...fallback,
    presetId,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    parts: clonePartOverrides(raw.parts ?? fallback.parts),
  };

  (Object.keys(SECOND_NUMERIC_BOUNDS) as SecondNumericKey[]).forEach((key) => {
    const val = raw[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      const [lo, hi] = SECOND_NUMERIC_BOUNDS[key];
      out[key] = key === 'substepPrecision'
        ? Math.round(THREE.MathUtils.clamp(val, lo, hi))
        : Number(THREE.MathUtils.clamp(val, lo, hi).toFixed(4));
    }
  });

  return out;
}

export function loadSavedSecondPhysics(): SecondJiggleConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SECOND_PHYSICS);
    if (!raw) return createSecondPresetConfig('silk_smooth');
    const parsed = JSON.parse(raw) as Partial<SecondJiggleConfig>;
    return sanitizeSecondPhysicsConfig(parsed, DEFAULT_SECOND_CONFIG);
  } catch {
    return createSecondPresetConfig('silk_smooth');
  }
}

export function saveSecondPhysics(cfg: SecondJiggleConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY_SECOND_PHYSICS, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedCustomSecondPresets(): SecondJiggleCustomPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SECOND_CUSTOM_PRESETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && item.config)
      .map((item) => ({
        id: String(item.id),
        name: String(item.name).slice(0, 48),
        basedOn: item.basedOn && item.basedOn in SECOND_PRESETS ? item.basedOn : 'silk_smooth',
        config: sanitizeSecondPhysicsConfig(item.config),
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

export function saveCustomSecondPresets(list: SecondJiggleCustomPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SECOND_CUSTOM_PRESETS, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportSecondPresetCode(cfg: SecondJiggleConfig, name?: string): string {
  const payload = {
    engine: 'softbody_50',
    ...(name ? { name: name.trim() } : {}),
    ...cfg,
    parts: clonePartOverrides(cfg.parts),
  };
  return JSON.stringify(payload);
}

export function parseSecondPresetCode(
  rawCode: string,
  fallback: SecondJiggleConfig = DEFAULT_SECOND_CONFIG
): { config: SecondJiggleConfig; name?: string } {
  let trimmed = rawCode.trim();
  if (!trimmed) {
    throw new Error('Code box is empty. Paste a preset code first.');
  }
  trimmed = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Invalid preset code. Make sure you copied the full JSON starting with { and ending with }.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid preset code format.');
  }

  const obj = parsed as Partial<SecondJiggleConfig> & {
    name?: unknown;
    values?: Partial<SecondJiggleConfig>;
    config?: Partial<SecondJiggleConfig>;
  };
  const sourceFields =
    obj.config && typeof obj.config === 'object'
      ? obj.config
      : obj.values && typeof obj.values === 'object'
        ? obj.values
        : obj;

  const config = sanitizeSecondPhysicsConfig(sourceFields, fallback);
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 48) : undefined;
  return { config, name };
}

interface SoftBodyNode {
  bone: THREE.Bone;
  restPos: THREE.Vector3;
  angle: THREE.Vector3;
  angVel: THREE.Vector3;
  rippleAngle: THREE.Vector3;
  rippleVel: THREE.Vector3;
  kind: 'chest' | 'hip' | 'hair' | 'skirt' | 'arm' | 'head';
  side: number;
  chainDepth: number;
  parentNode: SoftBodyNode | null;
}

function softLimit(val: number, limit: number): number {
  const lim = Math.max(0.02, limit);
  return (val * lim) / Math.sqrt(lim * lim + val * val);
}

function stepSecondAxis(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  axis: 'x' | 'y' | 'z',
  eq: number,
  omega: number,
  zeta: number,
  asymmetry: number,
  extAccel: number,
  limit: number,
  h: number
): void {
  const x = pos[axis];
  const v = vel[axis];
  const dx = x - eq;
  const returning = dx * v < 0;
  const effOmega = returning ? omega * (0.88 + THREE.MathUtils.clamp(asymmetry, 0.5, 2.2) * 0.18) : omega;
  const kEff = effOmega * effOmega;

  const xPred = x + h * v + h * h * extAccel;
  const alphaTilde = 1.0 / (Math.max(1e-3, kEff) * h * h);
  const xNext = xPred - (xPred - eq) / (1.0 + alphaTilde);
  const decay = Math.exp(-Math.max(0.055, zeta) * effOmega * h);

  const clamped = eq + softLimit(xNext - eq, limit);
  pos[axis] = clamped;
  vel[axis] = ((clamped - x) / h) * decay;
}

function spikeFilter(raw: number, carrier: number, threshold: number, gain: number): number {
  const d = raw - carrier;
  const ad = Math.abs(d);
  if (ad <= threshold) return 0;
  return THREE.MathUtils.clamp((ad - threshold) * Math.sign(d) * gain, -9, 9);
}

export class SecondJigglePhysicsEngine {
  private nodes: SoftBodyNode[] = [];
  private chestRefBone: THREE.Bone | null = null;
  private hipRefBone: THREE.Bone | null = null;
  private pelvisRotBone: THREE.Bone | null = null;
  private waistRotBone: THREE.Bone | null = null;
  private leftThighBone: THREE.Bone | null = null;
  private rightThighBone: THREE.Bone | null = null;
  private rootRef: THREE.Object3D | null = null;

  private hasChestBones = false;
  private hasHipBones = false;

  private prevChestWorld = new THREE.Vector3();
  private prevHipWorld = new THREE.Vector3();
  private prevChestQuat = new THREE.Quaternion();
  private prevHipQuat = new THREE.Quaternion();
  private prevChestVel = new THREE.Vector3();
  private prevHipVel = new THREE.Vector3();
  private prevChestAngVel = new THREE.Vector3();
  private filteredChestVel = new THREE.Vector3();
  private filteredHipVel = new THREE.Vector3();
  private filteredChestAngVel = new THREE.Vector3();
  private carrierChestAccel = new THREE.Vector3();
  private carrierHipAccel = new THREE.Vector3();
  private carrierChestAngAccel = new THREE.Vector3();
  private prevThighPosL = new THREE.Vector3();
  private prevThighPosR = new THREE.Vector3();
  private prevThighVelY = [0, 0];
  private filteredThighVelY = [0, 0];
  private stepShockL = 0;
  private stepShockR = 0;
  private initialized = false;
  private clockSec = 0;

  // Dual-layer oscillators
  private chestDispL = new THREE.Vector3();
  private chestVelL = new THREE.Vector3();
  private chestDispR = new THREE.Vector3();
  private chestVelR = new THREE.Vector3();
  private chestWaveL = new THREE.Vector3();
  private chestWaveVelL = new THREE.Vector3();
  private chestWaveR = new THREE.Vector3();
  private chestWaveVelR = new THREE.Vector3();

  private hipDispL = new THREE.Vector3();
  private hipVelL = new THREE.Vector3();
  private hipDispR = new THREE.Vector3();
  private hipVelR = new THREE.Vector3();
  private hipWaveL = new THREE.Vector3();
  private hipWaveVelL = new THREE.Vector3();
  private hipWaveR = new THREE.Vector3();
  private hipWaveVelR = new THREE.Vector3();

  private thighDispL = new THREE.Vector3();
  private thighVelL = new THREE.Vector3();
  private thighDispR = new THREE.Vector3();
  private thighVelR = new THREE.Vector3();

  private bellyDisp = new THREE.Vector3();
  private bellyVel = new THREE.Vector3();

  private holdDriveActive = false;
  private holdDriveZone: TapJiggleZone = 'all';
  private holdDriveAccel = new THREE.Vector3();
  private holdDriveYaw = 0;
  private substepCap = 4;

  setPerformanceSubstepCap(cap: number) {
    this.substepCap = THREE.MathUtils.clamp(Math.round(cap), 1, 4);
  }

  get springBoneCount(): number {
    return this.nodes.length;
  }

  getTelemetryBones(): THREE.Bone[] {
    const out: THREE.Bone[] = [];
    if (this.chestRefBone) out.push(this.chestRefBone);
    if (this.hipRefBone && this.hipRefBone !== this.chestRefBone) out.push(this.hipRefBone);
    if (this.leftThighBone) out.push(this.leftThighBone);
    if (this.rightThighBone) out.push(this.rightThighBone);
    return out;
  }

  getDrivenBones(): THREE.Bone[] {
    const out: THREE.Bone[] = [];
    for (let i = 0; i < this.nodes.length; i++) {
      out.push(this.nodes[i].bone);
    }
    if (this.pelvisRotBone) out.push(this.pelvisRotBone);
    if (this.waistRotBone && this.waistRotBone !== this.pelvisRotBone) out.push(this.waistRotBone);
    return out;
  }

  attachModel(model: LoadedMMDModel, uniforms?: JiggleShaderUniforms) {
    this.nodes = [];
    this.initialized = false;
    this.chestRefBone = null;
    this.hipRefBone = null;
    this.pelvisRotBone = null;
    this.waistRotBone = null;
    this.leftThighBone = null;
    this.rightThighBone = null;
    this.rootRef = model.root;
    this.hasChestBones = false;
    this.hasHipBones = false;
    this.resetOscillators();

    const boneMap = new Map<THREE.Bone, SoftBodyNode>();

    for (const bone of model.bones) {
      const n = bone.name;
      const low = n.toLowerCase();

      if (!this.chestRefBone && (n === '上半身2' || n === '上半身' || low.includes('upper') || low.includes('spine2') || low.includes('chest'))) {
        if (!isBreastBone(n)) this.chestRefBone = bone;
      }
      if (!this.waistRotBone && (n === '上半身' || low.includes('spine'))) {
        if (!isBreastBone(n)) this.waistRotBone = bone;
      }
      if (!this.hipRefBone && (n === '下半身' || n === '腰' || low.includes('lower') || low.includes('hip') || low.includes('pelvis'))) {
        if (!isGluteBone(n)) this.hipRefBone = bone;
      }
      if (!this.pelvisRotBone && (n === '腰' || n === '下半身' || low.includes('pelvis') || low.includes('hip'))) {
        if (!isGluteBone(n)) this.pelvisRotBone = bone;
      }
      if (!this.leftThighBone && (n === '左足' || low === 'left leg' || (low.includes('thigh') && low.includes('l')))) {
        this.leftThighBone = bone;
      }
      if (!this.rightThighBone && (n === '右足' || low === 'right leg' || (low.includes('thigh') && low.includes('r')))) {
        this.rightThighBone = bone;
      }

      const isBreast = isBreastBone(n);
      const isGlute = isGluteBone(n);
      const isHair = /(髪|hair|twin|tail|しっぽ|尻尾|ahoge|braid|bangs|ツインテ|もみあげ|前髪|後髪|ribbon|リボン)/i.test(n);
      const isSkirt = /(スカート|skirt|cloth|cape|cloak|マント|coat|dress|belt|フリル|袖|sleeve|hem)/i.test(n);
      const isArm = /(腕|ひじ|arm|elbow)/i.test(n) && !/(捩|twist|補助)/i.test(n);
      const isHead = n === '頭' || low === 'head';

      let kind: SoftBodyNode['kind'] | null = null;
      if (isBreast) kind = 'chest';
      else if (isGlute) kind = 'hip';
      else if (isHair) kind = 'hair';
      else if (isSkirt) kind = 'skirt';
      else if (isArm) kind = 'arm';
      else if (isHead) kind = 'head';

      if (!kind) continue;
      if (kind === 'chest') this.hasChestBones = true;
      if (kind === 'hip') this.hasHipBones = true;

      let side = 0;
      if (/(左|\bl\b|_l\b|\.l\b|left)/i.test(n)) side = -1;
      else if (/(右|\br\b|_r\b|\.r\b|right)/i.test(n)) side = 1;

      const node: SoftBodyNode = {
        bone,
        restPos: bone.position.clone(),
        angle: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        rippleAngle: new THREE.Vector3(),
        rippleVel: new THREE.Vector3(),
        kind,
        side,
        chainDepth: 0,
        parentNode: null,
      };
      this.nodes.push(node);
      boneMap.set(bone, node);
    }

    for (const node of this.nodes) {
      let cur: THREE.Object3D | null = node.bone.parent;
      while (cur) {
        const pNode = boneMap.get(cur as THREE.Bone);
        if (pNode && pNode.kind === node.kind) {
          node.parentNode = pNode;
          break;
        }
        cur = cur.parent;
      }
    }

    for (const node of this.nodes) {
      let depth = 0;
      let p = node.parentNode;
      while (p && depth < 10) {
        depth++;
        p = p.parentNode;
      }
      node.chainDepth = depth;
    }

    this.nodes.sort((a, b) => a.chainDepth - b.chainDepth);

    if (uniforms) {
      uniforms.uUseVertexChest.value = this.hasChestBones ? 0.38 : 1.0;
      uniforms.uUseVertexHip.value = this.hasHipBones ? 0.40 : 1.0;
      uniforms.uUseVertexThigh.value = 1.0;
      uniforms.uUseVertexBelly.value = 1.0;
    }
  }

  resetOscillators() {
    this.chestDispL.set(0, 0, 0);
    this.chestVelL.set(0, 0, 0);
    this.chestDispR.set(0, 0, 0);
    this.chestVelR.set(0, 0, 0);
    this.chestWaveL.set(0, 0, 0);
    this.chestWaveVelL.set(0, 0, 0);
    this.chestWaveR.set(0, 0, 0);
    this.chestWaveVelR.set(0, 0, 0);

    this.hipDispL.set(0, 0, 0);
    this.hipVelL.set(0, 0, 0);
    this.hipDispR.set(0, 0, 0);
    this.hipVelR.set(0, 0, 0);
    this.hipWaveL.set(0, 0, 0);
    this.hipWaveVelL.set(0, 0, 0);
    this.hipWaveR.set(0, 0, 0);
    this.hipWaveVelR.set(0, 0, 0);

    this.thighDispL.set(0, 0, 0);
    this.thighVelL.set(0, 0, 0);
    this.thighDispR.set(0, 0, 0);
    this.thighVelR.set(0, 0, 0);
    this.bellyDisp.set(0, 0, 0);
    this.bellyVel.set(0, 0, 0);
    this.stepShockL = 0;
    this.stepShockR = 0;
    this.initialized = false;

    for (const node of this.nodes) {
      node.angle.set(0, 0, 0);
      node.angVel.set(0, 0, 0);
      node.rippleAngle.set(0, 0, 0);
      node.rippleVel.set(0, 0, 0);
    }
  }

  setExternalHoldDrive(
    active: boolean,
    zone: TapJiggleZone,
    accelX: number,
    accelY: number,
    accelZ: number,
    yawDrive = 0
  ) {
    this.holdDriveActive = active;
    this.holdDriveZone = zone;
    this.holdDriveAccel.set(
      THREE.MathUtils.clamp(accelX, -18, 18),
      THREE.MathUtils.clamp(accelY, -18, 18),
      THREE.MathUtils.clamp(accelZ, -18, 18)
    );
    this.holdDriveYaw = THREE.MathUtils.clamp(yawDrive, -12, 12);
  }

  injectImpulse(target: TapJiggleZone = 'all', strength = 1.45) {
    const s = THREE.MathUtils.clamp(strength, 0.25, 3.5);

    if (target === 'chest_l' || target === 'chest' || target === 'all') {
      this.chestVelL.y += 0.25 * s;
      this.chestVelL.z -= 0.17 * s;
      this.chestVelL.x += 0.09 * s;
      this.chestWaveVelL.y += 0.16 * s;
    }
    if (target === 'chest_r' || target === 'chest' || target === 'all') {
      this.chestVelR.y += 0.25 * s;
      this.chestVelR.z -= 0.17 * s;
      this.chestVelR.x -= 0.09 * s;
      this.chestWaveVelR.y += 0.16 * s;
    }
    if (target === 'ass_l' || target === 'hips' || target === 'all') {
      this.hipVelL.y += 0.24 * s;
      this.hipVelL.z += 0.19 * s;
      this.hipVelL.x += 0.11 * s;
      this.hipWaveVelL.y += 0.15 * s;
    }
    if (target === 'ass_r' || target === 'hips' || target === 'all') {
      this.hipVelR.y += 0.24 * s;
      this.hipVelR.z += 0.19 * s;
      this.hipVelR.x -= 0.11 * s;
      this.hipWaveVelR.y += 0.15 * s;
    }
    if (target === 'thigh_l' || target === 'all') {
      this.thighVelL.x += 0.20 * s;
      this.thighVelL.y -= 0.15 * s;
      this.thighVelL.z += 0.13 * s;
    }
    if (target === 'thigh_r' || target === 'all') {
      this.thighVelR.x -= 0.20 * s;
      this.thighVelR.y -= 0.15 * s;
      this.thighVelR.z += 0.13 * s;
    }
    if (target === 'belly' || target === 'all') {
      this.bellyVel.z -= 0.19 * s;
      this.bellyVel.y += 0.13 * s;
    }

    for (const node of this.nodes) {
      if (node.kind === 'chest') {
        const hit =
          target === 'all' ||
          target === 'chest' ||
          (target === 'chest_l' && node.side <= 0) ||
          (target === 'chest_r' && node.side >= 0);
        if (hit) {
          node.angVel.x -= 4.9 * s;
          node.angVel.y += (node.side || 1) * 2.3 * s;
          node.rippleVel.x -= 3.4 * s;
        }
      } else if (node.kind === 'hip') {
        const hit =
          target === 'all' ||
          target === 'hips' ||
          (target === 'ass_l' && node.side <= 0) ||
          (target === 'ass_r' && node.side >= 0);
        if (hit) {
          node.angVel.x += 4.7 * s;
          node.angVel.z += (node.side || 1) * 2.1 * s;
          node.rippleVel.x += 3.1 * s;
        }
      } else if (node.kind === 'hair' || node.kind === 'skirt') {
        if (target === 'all' || target === 'head' || target === 'hips') {
          node.angVel.x += (Math.random() - 0.5) * 4.0 * s;
          node.angVel.z += (Math.random() - 0.5) * 3.6 * s;
        }
      } else if (node.kind === 'arm') {
        if (
          target === 'all' ||
          (target === 'arm_l' && node.side <= 0) ||
          (target === 'arm_r' && node.side >= 0)
        ) {
          node.angVel.x += 2.7 * s;
          node.angVel.z += (node.side || 1) * 2.1 * s;
        }
      } else if (node.kind === 'head') {
        if (target === 'all' || target === 'head') {
          node.angVel.x += 2.4 * s;
          node.angVel.z += (Math.random() - 0.5) * 1.9 * s;
        }
      }
    }
  }

  notifyTimeDiscontinuity() {
    this.initialized = false;
    this.prevChestVel.set(0, 0, 0);
    this.prevHipVel.set(0, 0, 0);
    this.prevChestAngVel.set(0, 0, 0);
    this.filteredChestVel.set(0, 0, 0);
    this.filteredHipVel.set(0, 0, 0);
    this.filteredChestAngVel.set(0, 0, 0);
    this.filteredThighVelY[0] = 0;
    this.filteredThighVelY[1] = 0;
    this.carrierChestAccel.set(0, 0, 0);
    this.carrierHipAccel.set(0, 0, 0);
    this.carrierChestAngAccel.set(0, 0, 0);
  }

  update(
    dt: number,
    config: SecondJiggleConfig,
    uniforms: JiggleShaderUniforms,
    modelHeight = 1.65,
    deferMatrixSync = false
  ) {
    const parts = config.parts || DEFAULT_ZZZ_PART_OVERRIDES;
    const hScale = Math.max(0.3, modelHeight / 1.66);

    if (!config.enabled) {
      uniforms.uChestOffset.value.set(0, 0, 0);
      uniforms.uChestOffsetL.value.set(0, 0, 0);
      uniforms.uChestOffsetR.value.set(0, 0, 0);
      uniforms.uChestWaveL.value.set(0, 0, 0);
      uniforms.uChestWaveR.value.set(0, 0, 0);
      uniforms.uHipOffset.value.set(0, 0, 0);
      uniforms.uHipOffsetL.value.set(0, 0, 0);
      uniforms.uHipOffsetR.value.set(0, 0, 0);
      uniforms.uHipWaveL.value.set(0, 0, 0);
      uniforms.uHipWaveR.value.set(0, 0, 0);
      uniforms.uThighOffsetL.value.set(0, 0, 0);
      uniforms.uThighOffsetR.value.set(0, 0, 0);
      uniforms.uBellyOffset.value.set(0, 0, 0);
      uniforms.uZZZSquashVolume.value.set(0, 0, 1, 0);
      return;
    }

    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    this.clockSec += safeDt;

    const chestRef = this.chestRefBone || this.rootRef;
    const hipRef = this.hipRefBone || this.rootRef;
    if (deferMatrixSync) {
      if (chestRef) readWorldPosAndQuat(chestRef.matrixWorld, _chestPos, _chestQuat);
      if (hipRef) readWorldPosAndQuat(hipRef.matrixWorld, _hipPos, _hipQuat);
      if (this.leftThighBone) _thighPosL.setFromMatrixPosition(this.leftThighBone.matrixWorld);
      if (this.rightThighBone) _thighPosR.setFromMatrixPosition(this.rightThighBone.matrixWorld);
    } else {
      if (chestRef) {
        chestRef.getWorldPosition(_chestPos);
        chestRef.getWorldQuaternion(_chestQuat);
      }
      if (hipRef) {
        hipRef.getWorldPosition(_hipPos);
        hipRef.getWorldQuaternion(_hipQuat);
      }
      if (this.leftThighBone) this.leftThighBone.getWorldPosition(_thighPosL);
      if (this.rightThighBone) this.rightThighBone.getWorldPosition(_thighPosR);
    }

    if (!this.initialized) {
      this.prevChestWorld.copy(_chestPos);
      this.prevHipWorld.copy(_hipPos);
      this.prevChestQuat.copy(_chestQuat);
      this.prevHipQuat.copy(_hipQuat);
      this.prevThighPosL.copy(_thighPosL);
      this.prevThighPosR.copy(_thighPosR);
      this.prevChestVel.set(0, 0, 0);
      this.prevHipVel.set(0, 0, 0);
      this.prevChestAngVel.set(0, 0, 0);
      this.filteredChestVel.set(0, 0, 0);
      this.filteredHipVel.set(0, 0, 0);
      this.filteredChestAngVel.set(0, 0, 0);
      this.filteredThighVelY[0] = 0;
      this.filteredThighVelY[1] = 0;
      this.carrierChestAccel.set(0, 0, 0);
      this.carrierHipAccel.set(0, 0, 0);
      this.carrierChestAngAccel.set(0, 0, 0);
      this.initialized = true;
      return;
    }

    const chestDx = _chestPos.x - this.prevChestWorld.x;
    const chestDy = _chestPos.y - this.prevChestWorld.y;
    const chestDz = _chestPos.z - this.prevChestWorld.z;
    const hipDx = _hipPos.x - this.prevHipWorld.x;
    const hipDy = _hipPos.y - this.prevHipWorld.y;
    const hipDz = _hipPos.z - this.prevHipWorld.z;

    if (
      chestDx * chestDx + chestDy * chestDy + chestDz * chestDz > 0.04 ||
      hipDx * hipDx + hipDy * hipDy + hipDz * hipDz > 0.04
    ) {
      this.prevChestWorld.copy(_chestPos);
      this.prevHipWorld.copy(_hipPos);
      this.prevChestQuat.copy(_chestQuat);
      this.prevHipQuat.copy(_hipQuat);
      this.prevThighPosL.copy(_thighPosL);
      this.prevThighPosR.copy(_thighPosR);
      this.prevChestVel.set(0, 0, 0);
      this.prevHipVel.set(0, 0, 0);
      this.filteredChestVel.set(0, 0, 0);
      this.filteredHipVel.set(0, 0, 0);
      this.filteredChestAngVel.set(0, 0, 0);
      this.carrierChestAccel.set(0, 0, 0);
      this.carrierHipAccel.set(0, 0, 0);
      return;
    }

    const velAlpha = 1.0 - Math.exp(-22.0 * safeDt);
    const carrierAlpha = 1.0 - Math.exp(-12.0 * safeDt);

    _velVec.set(chestDx / safeDt, chestDy / safeDt, chestDz / safeDt);
    this.filteredChestVel.lerp(_velVec, velAlpha);
    _accVec.subVectors(this.filteredChestVel, this.prevChestVel).divideScalar(safeDt);
    this.prevChestVel.copy(this.filteredChestVel);
    this.prevChestWorld.copy(_chestPos);
    _invQuat.copy(_chestQuat).invert();
    _accVec.applyQuaternion(_invQuat);

    _invQuat.copy(this.prevChestQuat).invert();
    _deltaQuat.copy(_chestQuat).multiply(_invQuat);
    if (_deltaQuat.w < 0) {
      _deltaQuat.x = -_deltaQuat.x;
      _deltaQuat.y = -_deltaQuat.y;
      _deltaQuat.z = -_deltaQuat.z;
      _deltaQuat.w = -_deltaQuat.w;
    }
    const sinHalf = Math.sqrt(_deltaQuat.x * _deltaQuat.x + _deltaQuat.y * _deltaQuat.y + _deltaQuat.z * _deltaQuat.z);
    if (sinHalf > 1e-5) {
      const ang = 2.0 * Math.atan2(sinHalf, _deltaQuat.w);
      _angVelVec.set(_deltaQuat.x / sinHalf, _deltaQuat.y / sinHalf, _deltaQuat.z / sinHalf).multiplyScalar(ang / safeDt);
    } else {
      _angVelVec.set(0, 0, 0);
    }
    this.prevChestQuat.copy(_chestQuat);
    this.filteredChestAngVel.lerp(_angVelVec, velAlpha);
    _angAccVec.subVectors(this.filteredChestAngVel, this.prevChestAngVel).divideScalar(safeDt);
    this.prevChestAngVel.copy(this.filteredChestAngVel);

    _invQuat.copy(_chestQuat).invert();
    _angVelVec.copy(this.filteredChestAngVel).applyQuaternion(_invQuat);
    _angAccVec.applyQuaternion(_invQuat);

    this.carrierChestAccel.lerp(_accVec, carrierAlpha);
    this.carrierChestAngAccel.lerp(_angAccVec, carrierAlpha);

    const linSens = THREE.MathUtils.clamp(config.linearSensitivity, 0, 2.5);
    const angSens = THREE.MathUtils.clamp(config.angularSensitivity, 0, 2.5);
    const punchGain = 0.1 + config.transientPunch * 0.19;

    _spikeVec.set(
      spikeFilter(_accVec.x, this.carrierChestAccel.x, 3.8, punchGain),
      spikeFilter(_accVec.y, this.carrierChestAccel.y, 3.6, punchGain),
      spikeFilter(_accVec.z, this.carrierChestAccel.z, 3.8, punchGain)
    );
    const chestAccX = THREE.MathUtils.clamp((this.carrierChestAccel.x + _spikeVec.x) * linSens, -26, 26);
    const chestAccY = THREE.MathUtils.clamp((this.carrierChestAccel.y + _spikeVec.y) * linSens, -26, 26);
    const chestAccZ = THREE.MathUtils.clamp((this.carrierChestAccel.z + _spikeVec.z) * linSens, -26, 26);

    const angAccY = THREE.MathUtils.clamp(
      (this.carrierChestAngAccel.y + spikeFilter(_angAccVec.y, this.carrierChestAngAccel.y, 5.5, punchGain * 0.7)) * angSens,
      -26,
      26
    );
    const chestSpinSq = _angVelVec.y * _angVelVec.y * angSens;
    const spinYaw = THREE.MathUtils.clamp(_angVelVec.y * angSens, -12, 12);

    _velVec.set(hipDx / safeDt, hipDy / safeDt, hipDz / safeDt);
    this.filteredHipVel.lerp(_velVec, velAlpha);
    _accVec.subVectors(this.filteredHipVel, this.prevHipVel).divideScalar(safeDt);
    this.prevHipVel.copy(this.filteredHipVel);
    this.prevHipWorld.copy(_hipPos);
    _invQuat.copy(_hipQuat).invert();
    _accVec.applyQuaternion(_invQuat);
    this.carrierHipAccel.lerp(_accVec, carrierAlpha);

    _invQuat.copy(this.prevHipQuat).invert();
    _deltaQuat.copy(_hipQuat).multiply(_invQuat);
    if (_deltaQuat.w < 0) {
      _deltaQuat.x = -_deltaQuat.x;
      _deltaQuat.y = -_deltaQuat.y;
      _deltaQuat.z = -_deltaQuat.z;
      _deltaQuat.w = -_deltaQuat.w;
    }
    const sinHalfH = Math.sqrt(_deltaQuat.x * _deltaQuat.x + _deltaQuat.y * _deltaQuat.y + _deltaQuat.z * _deltaQuat.z);
    let hipYawRate = 0;
    if (sinHalfH > 1e-5) {
      const angH = 2.0 * Math.atan2(sinHalfH, _deltaQuat.w);
      hipYawRate = (_deltaQuat.y / sinHalfH) * (angH / safeDt) * angSens;
    }
    this.prevHipQuat.copy(_hipQuat);

    const hipAccX = THREE.MathUtils.clamp(
      (this.carrierHipAccel.x + spikeFilter(_accVec.x, this.carrierHipAccel.x, 3.8, punchGain)) * linSens,
      -26,
      26
    );
    const hipAccY = THREE.MathUtils.clamp(
      (this.carrierHipAccel.y + spikeFilter(_accVec.y, this.carrierHipAccel.y, 3.6, punchGain)) * linSens,
      -26,
      26
    );
    const hipAccZ = THREE.MathUtils.clamp(
      (this.carrierHipAccel.z + spikeFilter(_accVec.z, this.carrierHipAccel.z, 3.8, punchGain)) * linSens,
      -26,
      26
    );

    if (this.leftThighBone && this.rightThighBone) {
      const rawVLY = (_thighPosL.y - this.prevThighPosL.y) / safeDt;
      const rawVRY = (_thighPosR.y - this.prevThighPosR.y) / safeDt;
      const tAlpha = 1.0 - Math.exp(-18.0 * safeDt);
      this.filteredThighVelY[0] += (rawVLY - this.filteredThighVelY[0]) * tAlpha;
      this.filteredThighVelY[1] += (rawVRY - this.filteredThighVelY[1]) * tAlpha;
      const aLY = (this.filteredThighVelY[0] - this.prevThighVelY[0]) / safeDt;
      const aRY = (this.filteredThighVelY[1] - this.prevThighVelY[1]) / safeDt;
      this.prevThighVelY[0] = this.filteredThighVelY[0];
      this.prevThighVelY[1] = this.filteredThighVelY[1];
      this.prevThighPosL.copy(_thighPosL);
      this.prevThighPosR.copy(_thighPosR);

      const shockDecay = Math.exp(-9.5 * safeDt);
      this.stepShockL = this.stepShockL * shockDecay + THREE.MathUtils.clamp(aLY * 0.026, -1.35, 1.35);
      this.stepShockR = this.stepShockR * shockDecay + THREE.MathUtils.clamp(aRY * 0.026, -1.35, 1.35);
    }

    _gravLocal.copy(_upVec).multiplyScalar(-9.81 * config.gravityWeight);
    _invQuat.copy(_chestQuat).invert();
    _gravLocal.applyQuaternion(_invQuat);

    const windMag = config.windTurbulence * 4.0;
    const windOsc = 0.68 + 0.36 * Math.sin(this.clockSec * 2.5) + 0.22 * Math.cos(this.clockSec * 6.1);
    _windVec.set(
      Math.cos(0.7) * windMag * windOsc,
      Math.sin(this.clockSec * 3.3) * windMag * 0.18,
      Math.sin(0.7) * windMag * windOsc
    );
    _windVec.applyQuaternion(_invQuat);

    let holdX = 0;
    let holdY = 0;
    let holdZ = 0;
    if (this.holdDriveActive) {
      _spikeVec.copy(this.holdDriveAccel).applyQuaternion(_invQuat);
      holdX = _spikeVec.x;
      holdY = _spikeVec.y;
      holdZ = _spikeVec.z;
    }

    const rawSubSteps = Math.max(1, Math.min(4, Math.round(config.substepPrecision)));
    const subSteps = Math.min(this.substepCap, rawSubSteps);
    const h = safeDt / subSteps;

    const baseOmega = 7.4 + THREE.MathUtils.clamp(config.baseFrequency, 1.0, 9.0) * 2.1;
    const omegaX = baseOmega * THREE.MathUtils.clamp(config.horizontalStiffnessRatio, 0.4, 2.0);
    const omegaY = baseOmega * THREE.MathUtils.clamp(config.verticalStiffnessRatio, 0.4, 2.0);
    const omegaZ = baseOmega * THREE.MathUtils.clamp(config.depthStiffnessRatio, 0.4, 2.0);
    const baseZeta = THREE.MathUtils.clamp(0.065 + config.dampingRatio * 0.90, 0.08, 0.92);
    const asym = THREE.MathUtils.clamp(config.reboundAsymmetry, 0.5, 2.2);
    const maxDisp = THREE.MathUtils.clamp(config.maxDisplacement, 0.25, 1.8);
    const master = THREE.MathUtils.clamp(config.masterStrength, 0, 2.5);

    const chestPart = parts.boobs;
    const glutePart = parts.ass;
    const thighPart = parts.thighs;
    const bellyPart = parts.belly;
    const hairPart = parts.hair;
    const skirtPart = parts.skirt;
    const armPart = parts.arms;
    const headPart = parts.head;

    const chestGain = chestPart.enabled ? config.chestBounce * chestPart.intensity * master : 0;
    const gluteGain = glutePart.enabled ? config.gluteBounce * glutePart.intensity * master : 0;
    const thighGain = thighPart.enabled ? config.thighSoftness * thighPart.intensity * master : 0;
    const bellyGain = bellyPart.enabled ? config.bellyJiggle * bellyPart.intensity * master : 0;
    // Hair, tails, skirts, clothes, arms/sleeves, and head follow-through use their own independent controls (not Master Bounce Strength)
    const hairGain = hairPart.enabled ? config.hairFlow * hairPart.intensity : 0;
    const skirtGain = skirtPart.enabled ? config.skirtFlare * skirtPart.intensity : 0;
    const armGain = armPart.enabled ? 0.54 * config.armFollowThrough * armPart.intensity : 0;
    const headGain = headPart.enabled ? 0.48 * config.headFollowThrough * headPart.intensity : 0;

    const chestZeta = THREE.MathUtils.clamp(baseZeta * config.chestDamping, 0.06, 0.92);
    const gluteZeta = THREE.MathUtils.clamp(baseZeta * config.gluteDamping, 0.06, 0.92);

    // Phase alternation boost for bilateral realism (e.g., walking/breathing asymmetry)
    const phaseWaveL = 1.0 + Math.sin(this.clockSec * 5.2) * 0.14 * config.chestPhaseOffset;
    const phaseWaveR = 1.0 - Math.sin(this.clockSec * 5.2) * 0.14 * config.chestPhaseOffset;

    for (let sIdx = 0; sIdx < subSteps; sIdx++) {
      for (let i = 0; i < this.nodes.length; i++) {
        const node = this.nodes[i];
        let partGain = 0;
        let pOmegaX = omegaX;
        let pOmegaY = omegaY;
        let pOmegaZ = omegaZ;
        let pZeta = baseZeta;
        let maxRad = 0.45 * maxDisp;

        if (node.kind === 'chest') {
          partGain = chestGain * 1.15 * (node.side <= 0 ? phaseWaveL : phaseWaveR);
          pZeta = chestZeta;
          maxRad = 0.56 * maxDisp;
        } else if (node.kind === 'hip') {
          partGain = gluteGain * 1.12;
          pZeta = gluteZeta;
          maxRad = 0.52 * maxDisp;
        } else if (node.kind === 'hair') {
          const lagScale = 1.0 / (1.0 + node.chainDepth * 0.13 * config.hairChainLag);
          partGain = hairGain * (1.0 + node.chainDepth * 0.22 * config.hairChainLag);
          pOmegaX = omegaX * 0.72 * lagScale;
          pOmegaY = omegaY * 0.72 * lagScale;
          pOmegaZ = omegaZ * 0.72 * lagScale;
          pZeta = Math.max(0.06, baseZeta * (0.78 + config.hairAirDrag * 0.22));
          maxRad = (0.48 + node.chainDepth * 0.14) * maxDisp;
        } else if (node.kind === 'skirt') {
          partGain = skirtGain * (1.0 + node.chainDepth * 0.18);
          pOmegaX = omegaX * 0.76;
          pOmegaY = omegaY * 0.76;
          pOmegaZ = omegaZ * 0.76;
          pZeta = Math.max(0.08, baseZeta * 0.94);
          maxRad = (0.46 + node.chainDepth * 0.12) * maxDisp;
        } else if (node.kind === 'arm') {
          partGain = armGain;
          pZeta = Math.max(0.16, baseZeta * 1.35);
          maxRad = 0.24 * maxDisp;
        } else if (node.kind === 'head') {
          partGain = headGain;
          pOmegaY *= 1.06;
          pZeta = Math.max(0.20, baseZeta * 1.42);
          maxRad = 0.18 * maxDisp;
        }

        if (partGain <= 0.001) {
          node.angle.multiplyScalar(Math.exp(-14 * h));
          node.angVel.multiplyScalar(Math.exp(-14 * h));
          node.rippleAngle.multiplyScalar(Math.exp(-14 * h));
          node.rippleVel.multiplyScalar(Math.exp(-14 * h));
          continue;
        }

        const parentFeedX = node.parentNode ? node.parentNode.angVel.x * (0.36 * config.hairChainLag) : 0;
        const parentFeedZ = node.parentNode ? node.parentNode.angVel.z * (0.36 * config.hairChainLag) : 0;

        const isHip = node.kind === 'hip';
        const ax = isHip ? hipAccX : chestAccX;
        const ay = isHip ? hipAccY : chestAccY;
        const az = isHip ? hipAccZ : chestAccZ;
        const sideSign = node.side !== 0 ? node.side : 1;

        const spinMult = node.kind === 'skirt' ? config.skirtCentrifugal * 1.45 : node.kind === 'hair' ? 1.22 : 0.95;
        const spinThrow = (chestSpinSq * 0.24 + Math.abs(hipYawRate) * 0.32) * spinMult;

        const gravTerm =
          node.kind === 'hip'
            ? _gravLocal.y + 9.81 * config.gluteGravityPull
            : _gravLocal.y + 9.81 * config.gravityWeight;

        const latScale = node.kind === 'chest' ? config.chestSwayLateral : node.kind === 'hip' ? config.gluteSpreadX : 1.0;

        const extPitch =
          ((ay - gravTerm) * 1.15 + (az + _windVec.z) * 0.95 - spinThrow * (isHip ? -0.42 : 0.32)) * partGain +
          parentFeedX +
          (this.holdDriveActive ? (-holdY + holdZ) * 0.68 * partGain : 0);

        const extYaw =
          ((ax + _windVec.x) * 1.05 * latScale + angAccY * 0.42 * sideSign + spinYaw * 0.38 * sideSign) * partGain +
          (this.holdDriveActive ? (holdX * 0.65 + this.holdDriveYaw * 0.35) * partGain : 0);

        const extRoll =
          ((-ax - _windVec.x) * 1.15 * latScale + spinThrow * 0.55 * sideSign) * partGain +
          parentFeedZ;

        const gravEqX =
          node.kind === 'chest'
            ? (0.032 * config.gravityWeight - 0.04 * config.chestUpwardLiftBias) * chestGain
            : node.kind === 'hip'
              ? -0.028 * config.gluteGravityPull * gluteGain
              : node.kind === 'skirt'
                ? -0.02 * config.gravityWeight
                : 0;

        stepSecondAxis(node.angle, node.angVel, 'x', gravEqX, pOmegaY, pZeta, asym, extPitch, maxRad, h);
        stepSecondAxis(node.angle, node.angVel, 'y', 0, pOmegaZ * 0.94, pZeta, asym, extYaw, maxRad * 0.78, h);
        stepSecondAxis(node.angle, node.angVel, 'z', 0, pOmegaX * 0.92, pZeta, asym, extRoll, maxRad * 0.85, h);

        // Dedicated per-zone colliders
        if (node.kind === 'chest' && config.chestColliderCushion > 0.01) {
          const minAngle = -0.28 * (1.22 - 0.28 * config.chestColliderCushion);
          if (node.angle.x < minAngle) {
            const pen = minAngle - node.angle.x;
            node.angle.x = minAngle + pen * 0.16;
            node.angVel.y += sideSign * pen * 3.8 * config.chestCleavagePinch;
            if (node.angVel.x < 0) node.angVel.x *= 0.10;
          }
        } else if (node.kind === 'hip' && config.hipColliderCushion > 0.01) {
          const maxIn = 0.24 * (1.22 - 0.28 * config.hipColliderCushion);
          if (node.angle.x > maxIn) {
            const pen = node.angle.x - maxIn;
            node.angle.x = maxIn - pen * 0.16;
            node.angVel.z += sideSign * pen * 3.6;
            if (node.angVel.x > 0) node.angVel.x *= 0.10;
          }
        } else if (node.kind === 'skirt' && config.skirtLegCollision > 0.01) {
          const legGuard = -0.14 * config.skirtLegCollision;
          if (node.angle.x < legGuard) {
            node.angle.x = legGuard;
            if (node.angVel.x < 0) node.angVel.x *= 0.12;
          }
        }

        // Secondary surface ripple wave on bones
        const rippleAmp = node.kind === 'chest' ? config.chestRippleAmp : node.kind === 'hip' ? config.gluteRippleAmp : 0;
        if (rippleAmp > 0.05) {
          const wOmega = pOmegaY * config.chestRippleFreq;
          const wZeta = Math.max(0.16, pZeta * 1.12);
          const wDrive = Math.min(1.8, rippleAmp * 0.28);
          stepSecondAxis(
            node.rippleAngle,
            node.rippleVel,
            'x',
            0,
            wOmega,
            wZeta,
            asym * 0.6,
            (node.angle.x - node.rippleAngle.x) * wOmega * wOmega * wDrive,
            maxRad * 0.36,
            h
          );
          stepSecondAxis(
            node.rippleAngle,
            node.rippleVel,
            'z',
            0,
            wOmega,
            wZeta,
            asym * 0.6,
            (node.angle.z - node.rippleAngle.z) * wOmega * wOmega * wDrive,
            maxRad * 0.32,
            h
          );
        } else {
          node.rippleAngle.set(0, 0, 0);
          node.rippleVel.set(0, 0, 0);
        }
      }

      // GPU Soft-Body Oscillators
      const scalePos = 0.0085 * hScale;
      const chestVertCap = 0.050 * hScale * maxDisp;
      const hipVertCap = 0.054 * hScale * maxDisp;
      const thighVertCap = 0.034 * hScale * maxDisp;
      const bellyVertCap = 0.026 * hScale * maxDisp;

      if (chestGain > 0.001) {
        const chestEffL = Math.min(2.8, chestGain * phaseWaveL) * scalePos;
        const chestEffR = Math.min(2.8, chestGain * phaseWaveR) * scalePos;
        const chestStaticY =
          (-0.0055 * config.gravityWeight + 0.0062 * config.chestUpwardLiftBias) *
          hScale *
          Math.min(1.6, chestGain);
        const pinchPush =
          Math.abs(this.chestDispL.y - this.chestDispR.y) * 0.14 * config.chestCleavagePinch;
        const gravDeltaY = _gravLocal.y + 9.81 * config.gravityWeight;

        const cAccXL = (-chestAccelSignFix(chestAccX) * config.chestSwayLateral + _windVec.x * 0.35 + holdX * holdMask(this.holdDriveActive, this.holdDriveZone, 'chest_l', 'chest')) * chestEffL + (spinYaw * 0.11 + angAccY * 0.06) * chestEffL + pinchPush;
        const cAccYL = (-chestAccY + gravDeltaY * 0.24 + holdY * holdMask(this.holdDriveActive, this.holdDriveZone, 'chest_l', 'chest')) * chestEffL - Math.abs(this.stepShockL) * 0.14 * scalePos * chestGain;
        const cAccZL = (-chestAccZ + _windVec.z * 0.35 + holdZ * holdMask(this.holdDriveActive, this.holdDriveZone, 'chest_l', 'chest')) * chestEffL + chestSpinSq * 0.024 * chestEffL;

        const cAccXR = (-chestAccelSignFix(chestAccX) * config.chestSwayLateral + _windVec.x * 0.35 + holdX * holdMask(this.holdDriveActive, this.holdDriveZone, 'chest_r', 'chest')) * chestEffR - (spinYaw * 0.11 + angAccY * 0.06) * chestEffR - pinchPush;
        const cAccYR = (-chestAccY + gravDeltaY * 0.24 + holdY * holdMask(this.holdDriveActive, this.holdDriveZone, 'chest_r', 'chest')) * chestEffR - Math.abs(this.stepShockR) * 0.14 * scalePos * chestGain;
        const cAccZR = (-chestAccZ + _windVec.z * 0.35 + holdZ * holdMask(this.holdDriveActive, this.holdDriveZone, 'chest_r', 'chest')) * chestEffR + chestSpinSq * 0.024 * chestEffR;

        stepSecondAxis(this.chestDispL, this.chestVelL, 'x', 0, omegaX, chestZeta, asym, cAccXL, chestVertCap * 0.75, h);
        stepSecondAxis(this.chestDispL, this.chestVelL, 'y', chestStaticY, omegaY, chestZeta, asym, cAccYL, chestVertCap, h);
        stepSecondAxis(this.chestDispL, this.chestVelL, 'z', 0, omegaZ, chestZeta, asym, cAccZL, chestVertCap * 0.85, h);

        stepSecondAxis(this.chestDispR, this.chestVelR, 'x', 0, omegaX, chestZeta, asym, cAccXR, chestVertCap * 0.75, h);
        stepSecondAxis(this.chestDispR, this.chestVelR, 'y', chestStaticY, omegaY, chestZeta, asym, cAccYR, chestVertCap, h);
        stepSecondAxis(this.chestDispR, this.chestVelR, 'z', 0, omegaZ, chestZeta, asym, cAccZR, chestVertCap * 0.85, h);

        const cwGain = Math.min(1.6, config.chestRippleAmp * 0.28);
        const cwOmega = omegaY * config.chestRippleFreq;
        const cwZeta = Math.max(0.16, chestZeta * 1.12);
        if (cwGain > 0.02) {
          stepSecondAxis(this.chestWaveL, this.chestWaveVelL, 'x', 0, cwOmega, cwZeta, asym * 0.5, (this.chestDispL.x - this.chestWaveL.x) * cwOmega * cwOmega * cwGain, chestVertCap * 0.38, h);
          stepSecondAxis(this.chestWaveL, this.chestWaveVelL, 'y', 0, cwOmega, cwZeta, asym * 0.5, (this.chestDispL.y - this.chestWaveL.y) * cwOmega * cwOmega * cwGain, chestVertCap * 0.38, h);
          stepSecondAxis(this.chestWaveL, this.chestWaveVelL, 'z', 0, cwOmega, cwZeta, asym * 0.5, (this.chestDispL.z - this.chestWaveL.z) * cwOmega * cwOmega * cwGain, chestVertCap * 0.38, h);

          stepSecondAxis(this.chestWaveR, this.chestWaveVelR, 'x', 0, cwOmega, cwZeta, asym * 0.5, (this.chestDispR.x - this.chestWaveR.x) * cwOmega * cwOmega * cwGain, chestVertCap * 0.38, h);
          stepSecondAxis(this.chestWaveR, this.chestWaveVelR, 'y', 0, cwOmega, cwZeta, asym * 0.5, (this.chestDispR.y - this.chestWaveR.y) * cwOmega * cwOmega * cwGain, chestVertCap * 0.38, h);
          stepSecondAxis(this.chestWaveR, this.chestWaveVelR, 'z', 0, cwOmega, cwZeta, asym * 0.5, (this.chestDispR.z - this.chestWaveR.z) * cwOmega * cwOmega * cwGain, chestVertCap * 0.38, h);
        }
      } else {
        this.chestDispL.multiplyScalar(Math.exp(-16 * h));
        this.chestDispR.multiplyScalar(Math.exp(-16 * h));
        this.chestWaveL.multiplyScalar(Math.exp(-16 * h));
        this.chestWaveR.multiplyScalar(Math.exp(-16 * h));
      }

      if (gluteGain > 0.001) {
        const gluteEff = Math.min(2.8, gluteGain) * scalePos;
        const gluteStaticY = -0.0050 * hScale * config.gluteGravityPull * Math.min(1.6, gluteGain);
        const gluteSpinOutZ = -(chestSpinSq * 0.024 + Math.abs(hipYawRate) * 0.07) * gluteEff;

        const holdL = holdMask(this.holdDriveActive, this.holdDriveZone, 'ass_l', 'hips');
        const holdR = holdMask(this.holdDriveActive, this.holdDriveZone, 'ass_r', 'hips');

        const hAccXL = (-hipAccX * config.gluteSpreadX + holdX * holdL) * gluteEff + hipYawRate * 0.22 * gluteEff;
        const hAccYL = (-hipAccY + holdY * holdL) * gluteEff + this.stepShockL * 0.34 * config.gluteStepImpact * scalePos * gluteGain;
        const hAccZL = (-hipAccZ + holdZ * holdL) * gluteEff + gluteSpinOutZ;

        const hAccXR = (-hipAccX * config.gluteSpreadX + holdX * holdR) * gluteEff - hipYawRate * 0.22 * gluteEff;
        const hAccYR = (-hipAccY + holdY * holdR) * gluteEff + this.stepShockR * 0.34 * config.gluteStepImpact * scalePos * gluteGain;
        const hAccZR = (-hipAccZ + holdZ * holdR) * gluteEff + gluteSpinOutZ;

        stepSecondAxis(this.hipDispL, this.hipVelL, 'x', 0, omegaX, gluteZeta, asym, hAccXL, hipVertCap * 0.75, h);
        stepSecondAxis(this.hipDispL, this.hipVelL, 'y', gluteStaticY, omegaY, gluteZeta, asym, hAccYL, hipVertCap, h);
        stepSecondAxis(this.hipDispL, this.hipVelL, 'z', 0, omegaZ, gluteZeta, asym, hAccZL, hipVertCap * 0.85, h);

        stepSecondAxis(this.hipDispR, this.hipVelR, 'x', 0, omegaX, gluteZeta, asym, hAccXR, hipVertCap * 0.75, h);
        stepSecondAxis(this.hipDispR, this.hipVelR, 'y', gluteStaticY, omegaY, gluteZeta, asym, hAccYR, hipVertCap, h);
        stepSecondAxis(this.hipDispR, this.hipVelR, 'z', 0, omegaZ, gluteZeta, asym, hAccZR, hipVertCap * 0.85, h);

        const hwGain = Math.min(1.6, config.gluteRippleAmp * 0.27);
        const hwOmega = omegaY * config.chestRippleFreq;
        const hwZeta = Math.max(0.16, gluteZeta * 1.12);
        if (hwGain > 0.02) {
          stepSecondAxis(this.hipWaveL, this.hipWaveVelL, 'x', 0, hwOmega, hwZeta, asym * 0.5, (this.hipDispL.x - this.hipWaveL.x) * hwOmega * hwOmega * hwGain, hipVertCap * 0.35, h);
          stepSecondAxis(this.hipWaveL, this.hipWaveVelL, 'y', 0, hwOmega, hwZeta, asym * 0.5, (this.hipDispL.y - this.hipWaveL.y) * hwOmega * hwOmega * hwGain, hipVertCap * 0.35, h);
          stepSecondAxis(this.hipWaveL, this.hipWaveVelL, 'z', 0, hwOmega, hwZeta, asym * 0.5, (this.hipDispL.z - this.hipWaveL.z) * hwOmega * hwOmega * hwGain, hipVertCap * 0.35, h);

          stepSecondAxis(this.hipWaveR, this.hipWaveVelR, 'x', 0, hwOmega, hwZeta, asym * 0.5, (this.hipDispR.x - this.hipWaveR.x) * hwOmega * hwOmega * hwGain, hipVertCap * 0.35, h);
          stepSecondAxis(this.hipWaveR, this.hipWaveVelR, 'y', 0, hwOmega, hwZeta, asym * 0.5, (this.hipDispR.y - this.hipWaveR.y) * hwOmega * hwOmega * hwGain, hipVertCap * 0.35, h);
          stepSecondAxis(this.hipWaveR, this.hipWaveVelR, 'z', 0, hwOmega, hwZeta, asym * 0.5, (this.hipDispR.z - this.hipWaveR.z) * hwOmega * hwOmega * hwGain, hipVertCap * 0.35, h);
        }
      } else {
        this.hipDispL.multiplyScalar(Math.exp(-16 * h));
        this.hipDispR.multiplyScalar(Math.exp(-16 * h));
        this.hipWaveL.multiplyScalar(Math.exp(-16 * h));
        this.hipWaveR.multiplyScalar(Math.exp(-16 * h));
      }

      if (thighGain > 0.001) {
        const thighEff = thighGain * scalePos * 0.85;
        const thShock = config.thighStepShock;
        const thVol = Math.max(0.4, config.thighVolumeBulge);
        stepSecondAxis(this.thighDispL, this.thighVelL, 'x', 0, omegaX * 1.12, baseZeta * 1.04, asym, (-hipAccX + this.stepShockL * 3.8 * thShock) * thighEff * thVol, thighVertCap, h);
        stepSecondAxis(this.thighDispL, this.thighVelL, 'y', 0, omegaY * 1.15, baseZeta * 1.04, asym, (-hipAccY + this.stepShockL * 6.5 * thShock) * thighEff, thighVertCap, h);
        stepSecondAxis(this.thighDispL, this.thighVelL, 'z', 0, omegaZ * 1.12, baseZeta * 1.04, asym, (-hipAccZ + this.stepShockL * 2.5 * thShock) * thighEff * thVol, thighVertCap, h);

        stepSecondAxis(this.thighDispR, this.thighVelR, 'x', 0, omegaX * 1.12, baseZeta * 1.04, asym, (-hipAccX - this.stepShockR * 3.8 * thShock) * thighEff * thVol, thighVertCap, h);
        stepSecondAxis(this.thighDispR, this.thighVelR, 'y', 0, omegaY * 1.15, baseZeta * 1.04, asym, (-hipAccY + this.stepShockR * 6.5 * thShock) * thighEff, thighVertCap, h);
        stepSecondAxis(this.thighDispR, this.thighVelR, 'z', 0, omegaZ * 1.12, baseZeta * 1.04, asym, (-hipAccZ + this.stepShockR * 2.5 * thShock) * thighEff * thVol, thighVertCap, h);
      } else {
        this.thighDispL.multiplyScalar(Math.exp(-16 * h));
        this.thighDispR.multiplyScalar(Math.exp(-16 * h));
      }

      if (bellyGain > 0.001 || config.bellyBreathDepth > 0.02) {
        const breathEqZ =
          Math.sin(this.clockSec * 2.1 * config.bellyBreathRate) *
          0.0048 *
          hScale *
          config.bellyBreathDepth;
        const bellyEff = Math.max(0.05, bellyGain) * scalePos * 0.72;
        const bellyZeta = Math.max(0.10, baseZeta * 1.16);
        stepSecondAxis(this.bellyDisp, this.bellyVel, 'x', 0, omegaX * 0.92, bellyZeta, asym, -chestAccX * bellyEff, bellyVertCap, h);
        stepSecondAxis(this.bellyDisp, this.bellyVel, 'y', 0, omegaY * 0.92, bellyZeta, asym, (-chestAccY + (this.stepShockL + this.stepShockR) * 2.1) * bellyEff, bellyVertCap, h);
        stepSecondAxis(this.bellyDisp, this.bellyVel, 'z', breathEqZ, omegaZ * 0.92, bellyZeta, asym, -chestAccZ * bellyEff, bellyVertCap, h);
      } else {
        this.bellyDisp.multiplyScalar(Math.exp(-16 * h));
      }
    }

    let springNodeChanged = false;
    let pelvisChanged = false;
    let waistChanged = false;
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const rx = node.angle.x + node.rippleAngle.x;
      const ry = node.angle.y;
      const rz = node.angle.z + node.rippleAngle.z;
      if (Math.abs(rx) > 1e-4 || Math.abs(ry) > 1e-4 || Math.abs(rz) > 1e-4) {
        _sbEuler.set(rx, ry, rz, 'YXZ');
        _sbQuat.setFromEuler(_sbEuler);
        node.bone.quaternion.multiply(_sbQuat);
        node.bone.position.copy(node.restPos);
        springNodeChanged = true;
      }
    }

    if (this.pelvisRotBone && gluteGain > 0.05 && config.pelvisCounterSway > 0.02) {
      const hipAvgX = (this.hipDispL.x + this.hipDispR.x) * 0.5 * config.pelvisCounterSway;
      const hipAvgZ = (this.hipDispL.z + this.hipDispR.z) * 0.5 * config.pelvisCounterSway;
      if (Math.abs(hipAvgX) > 1e-4 || Math.abs(hipAvgZ) > 1e-4) {
        _pelvisEuler.set(
          THREE.MathUtils.clamp(hipAvgZ * 0.45, -0.06, 0.06),
          THREE.MathUtils.clamp(hipAvgX * 0.58, -0.07, 0.07),
          THREE.MathUtils.clamp(-hipAvgX * 0.36, -0.05, 0.05)
        );
        _sbQuat.setFromEuler(_pelvisEuler);
        this.pelvisRotBone.quaternion.multiply(_sbQuat);
        pelvisChanged = true;
      }
    }

    if (this.waistRotBone && config.waistTwistInertia > 0.02 && chestGain > 0.05) {
      const chestDiffX = (this.chestDispL.x - this.chestDispR.x) * 0.5 * config.waistTwistInertia;
      const chestAvgZ = (this.chestDispL.z + this.chestDispR.z) * 0.5 * config.waistTwistInertia;
      if (Math.abs(chestDiffX) > 1e-4 || Math.abs(chestAvgZ) > 1e-4) {
        _waistEuler.set(
          THREE.MathUtils.clamp(chestAvgZ * 0.32, -0.04, 0.04),
          THREE.MathUtils.clamp(chestDiffX * 0.65, -0.06, 0.06),
          0
        );
        _sbQuat.setFromEuler(_waistEuler);
        this.waistRotBone.quaternion.multiply(_sbQuat);
        waistChanged = true;
      }
    }

    if (!deferMatrixSync) {
      if (pelvisChanged) {
        this.pelvisRotBone!.updateMatrixWorld(true);
      }
      if (waistChanged && this.waistRotBone !== this.pelvisRotBone) {
        this.waistRotBone!.updateMatrixWorld(true);
      }
      if (springNodeChanged) {
        for (let i = 0; i < this.nodes.length; i++) {
          const b = this.nodes[i].bone;
          b.updateMatrix();
          if (b.parent) b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
          else b.matrixWorld.copy(b.matrix);
        }
      }
    }

    uniforms.uChestOffsetL.value.copy(this.chestDispL);
    uniforms.uChestOffsetR.value.copy(this.chestDispR);
    uniforms.uChestOffset.value.copy(this.chestDispL).add(this.chestDispR).multiplyScalar(0.5);
    uniforms.uChestWaveL.value.copy(this.chestWaveL);
    uniforms.uChestWaveR.value.copy(this.chestWaveR);

    uniforms.uHipOffsetL.value.copy(this.hipDispL);
    uniforms.uHipOffsetR.value.copy(this.hipDispR);
    uniforms.uHipOffset.value.copy(this.hipDispL).add(this.hipDispR).multiplyScalar(0.5);
    uniforms.uHipWaveL.value.copy(this.hipWaveL);
    uniforms.uHipWaveR.value.copy(this.hipWaveR);

    uniforms.uThighOffsetL.value.copy(this.thighDispL);
    uniforms.uThighOffsetR.value.copy(this.thighDispR);
    uniforms.uBellyOffset.value.copy(this.bellyDisp);

    uniforms.uUseVertexChest.value = chestPart.enabled ? (this.hasChestBones ? 0.38 : 1.0) : 0.0;
    uniforms.uUseVertexHip.value = glutePart.enabled ? (this.hasHipBones ? 0.40 : 1.0) : 0.0;
    uniforms.uUseVertexThigh.value = thighPart.enabled ? 1.0 : 0.0;
    uniforms.uUseVertexBelly.value = bellyPart.enabled || config.bellyBreathDepth > 0.02 ? 1.0 : 0.0;

    uniforms.uZZZSquashVolume.value.set(
      config.squashStretchGain,
      config.poissonVolumeBulge,
      Math.max(config.chestColliderCushion, config.hipColliderCushion),
      config.gravityWeight
    );
  }

  getTelemetrySample(out: JigglePhysicsSample, modelHeight: number) {
    const hScale = Math.max(0.25, modelHeight * 0.60241);
    let boneChestL = 0;
    let boneChestR = 0;
    let boneChestPitch = 0;
    let boneChestVel = 0;
    let boneHipL = 0;
    let boneHipR = 0;
    let boneHipVel = 0;

    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.kind === 'chest') {
        const magMm = n.angle.length() * 68 * hScale;
        if (n.side < 0) boneChestL = Math.max(boneChestL, magMm);
        else if (n.side > 0) boneChestR = Math.max(boneChestR, magMm);
        else {
          boneChestL = Math.max(boneChestL, magMm);
          boneChestR = Math.max(boneChestR, magMm);
        }
        if (Math.abs(n.angle.x) > Math.abs(boneChestPitch)) boneChestPitch = n.angle.x;
        boneChestVel = Math.max(boneChestVel, n.angVel.length() * 0.14);
      } else if (n.kind === 'hip') {
        const magMm = n.angle.length() * 75 * hScale;
        if (n.side < 0) boneHipL = Math.max(boneHipL, magMm);
        else if (n.side > 0) boneHipR = Math.max(boneHipR, magMm);
        else {
          boneHipL = Math.max(boneHipL, magMm);
          boneHipR = Math.max(boneHipR, magMm);
        }
        boneHipVel = Math.max(boneHipVel, n.angVel.length() * 0.14);
      }
    }

    const vChestL = this.chestDispL.length() * 1000;
    const vChestR = this.chestDispR.length() * 1000;
    const vHipL = this.hipDispL.length() * 1000;
    const vHipR = this.hipDispR.length() * 1000;

    out.chestDispLMagMm = this.hasChestBones ? Math.max(vChestL, boneChestL) : vChestL;
    out.chestDispRMagMm = this.hasChestBones ? Math.max(vChestR, boneChestR) : vChestR;
    out.chestAvgXMm = (this.chestDispL.x + this.chestDispR.x) * 500;
    out.chestAvgYMm = (this.chestDispL.y + this.chestDispR.y) * 500;
    out.chestAvgZMm = (this.chestDispL.z + this.chestDispR.z) * 500;
    out.chestBonePitchRad = boneChestPitch;
    out.chestVelMag = Math.max(this.chestVelL.length(), this.chestVelR.length(), boneChestVel);

    out.gluteDispLMagMm = this.hasHipBones ? Math.max(vHipL, boneHipL) : vHipL;
    out.gluteDispRMagMm = this.hasHipBones ? Math.max(vHipR, boneHipR) : vHipR;
    out.gluteAvgYMm = (this.hipDispL.y + this.hipDispR.y) * 500;
    out.gluteAvgZMm = (this.hipDispL.z + this.hipDispR.z) * 500;
    out.gluteVelMag = Math.max(this.hipVelL.length(), this.hipVelR.length(), boneHipVel);

    out.thighDispMagMm = Math.max(this.thighDispL.length(), this.thighDispR.length()) * 1000;
    out.hasChestBones = this.hasChestBones;
    out.hasHipBones = this.hasHipBones;
  }
}

function chestAccelSignFix(val: number): number {
  return val;
}

function holdMask(
  active: boolean,
  zone: TapJiggleZone,
  sideZone: TapJiggleZone,
  pairZone: TapJiggleZone
): number {
  if (!active) return 0;
  if (zone === 'all' || zone === pairZone || zone === sideZone) return 1.0;
  return 0.0;
}
