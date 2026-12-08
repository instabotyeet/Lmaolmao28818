import * as THREE from 'three';
import {
  JigglePartToggles,
  JigglePhysicsSample,
  LoadedMMDModel,
  TapJiggleZone,
  ZZZCustomPreset,
  ZZZPartKey,
  ZZZPhysicsConfig,
  ZZZPresetId,
} from '../types';
import { JiggleShaderUniforms } from './ShaderLibrary';
import { isBreastBone, isGluteBone } from './PMXParser';

const STORAGE_KEY_ZZZ_PHYSICS = 'mmd_studio_zzz_physics_v1';
const STORAGE_KEY_ZZZ_CUSTOM_PRESETS = 'mmd_studio_zzz_custom_presets_v1';

// Pre-allocated math scratch objects (zero GC per frame)
const _chestWorldPos = new THREE.Vector3();
const _hipWorldPos = new THREE.Vector3();
const _chestWorldQuat = new THREE.Quaternion();
const _hipWorldQuat = new THREE.Quaternion();
const _invQuat = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();
const _rootPos = new THREE.Vector3();
const _rawVel = new THREE.Vector3();
const _rawAccel = new THREE.Vector3();
const _transientVec = new THREE.Vector3();
const _rawAngVel = new THREE.Vector3();
const _rawAngAccel = new THREE.Vector3();
const _localGrav = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _jiggleEuler = new THREE.Euler();
const _jiggleQuat = new THREE.Quaternion();
const _hipEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _thighPosL = new THREE.Vector3();
const _thighPosR = new THREE.Vector3();
const _windLocal = new THREE.Vector3();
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

export const DEFAULT_ZZZ_PART_OVERRIDES: JigglePartToggles = {
  boobs: { enabled: true, intensity: 1.0, locked: false },
  ass: { enabled: true, intensity: 1.0, locked: false },
  thighs: { enabled: true, intensity: 1.0, locked: false },
  belly: { enabled: true, intensity: 0.9, locked: false },
  hair: { enabled: true, intensity: 1.0, locked: false },
  skirt: { enabled: true, intensity: 1.0, locked: false },
  arms: { enabled: true, intensity: 0.85, locked: false },
  head: { enabled: true, intensity: 0.75, locked: false },
};

export const ZZZ_PRESETS: Record<
  ZZZPresetId,
  {
    label: string;
    summary: string;
    values: Omit<ZZZPhysicsConfig, 'enabled' | 'presetId' | 'parts'>;
  }
> = {
  zzz_signature: {
    label: 'Signature ZZZ',
    summary: 'Balanced bounce: soft jiggle with a clean, quick snap back (default ZZZ feel).',
    values: {
      stiffness: 2.65,
      damping: 0.185,
      inertia: 1.75,
      impactSnap: 1.05,
      railClamp: 1.05,
      squashStretch: 1.25,
      volumePreserve: 1.15,
      gravitySag: 0.98,
      softnessWave: 1.55,
      chestBounce: 1.45,
      chestRecoil: 1.02,
      gluteBounce: 1.35,
      gluteRecoil: 1.05,
      thighWave: 1.15,
      bellySquish: 0.95,
      hairFlow: 0.95,
      skirtFlare: 0.95,
      centrifugalWhip: 0.55,
      colliderMargin: 0.95,
      windGust: 0.10,
    },
  },
  soft_bouncy: {
    label: 'Soft Bouncy',
    summary: 'Extra soft and jiggly: bigger bounce, softer squish, and longer jelly wobble.',
    values: {
      stiffness: 3.45,
      damping: 0.115,
      inertia: 1.68,
      impactSnap: 1.55,
      railClamp: 1.10,
      squashStretch: 1.45,
      volumePreserve: 1.22,
      gravitySag: 0.92,
      softnessWave: 1.85,
      chestBounce: 2.05,
      chestRecoil: 1.05,
      gluteBounce: 1.95,
      gluteRecoil: 1.10,
      thighWave: 1.55,
      bellySquish: 1.20,
      hairFlow: 1.50,
      skirtFlare: 1.45,
      centrifugalWhip: 1.65,
      colliderMargin: 0.90,
      windGust: 0.22,
    },
  },
  athletic_tight: {
    label: 'Athletic Tight',
    summary: 'Firm and tight: smaller bounce that stops quickly, great for fast action dances.',
    values: {
      stiffness: 5.65,
      damping: 0.245,
      inertia: 1.05,
      impactSnap: 1.75,
      railClamp: 0.72,
      squashStretch: 0.85,
      volumePreserve: 0.90,
      gravitySag: 0.55,
      softnessWave: 0.95,
      chestBounce: 1.20,
      chestRecoil: 1.55,
      gluteBounce: 1.25,
      gluteRecoil: 1.58,
      thighWave: 0.95,
      bellySquish: 0.72,
      hairFlow: 1.40,
      skirtFlare: 1.25,
      centrifugalWhip: 1.35,
      colliderMargin: 1.05,
      windGust: 0.25,
    },
  },
  heavy_gelatin: {
    label: 'Heavy Gelatin',
    summary: 'Heavy and wobbly: deep gravity pull, big stretch, and slow jelly ripples.',
    values: {
      stiffness: 2.85,
      damping: 0.085,
      inertia: 1.95,
      impactSnap: 1.25,
      railClamp: 1.22,
      squashStretch: 1.65,
      volumePreserve: 1.35,
      gravitySag: 1.12,
      softnessWave: 2.15,
      chestBounce: 2.25,
      chestRecoil: 0.88,
      gluteBounce: 2.15,
      gluteRecoil: 0.92,
      thighWave: 1.85,
      bellySquish: 1.45,
      hairFlow: 1.25,
      skirtFlare: 1.20,
      centrifugalWhip: 1.80,
      colliderMargin: 0.88,
      windGust: 0.12,
    },
  },
  turnaround_max: {
    label: 'Menu Turnaround',
    summary: 'Maximum reaction: strong bounce, big skirt & hair spin swing, and lively wobble.',
    values: {
      stiffness: 3.90,
      damping: 0.110,
      inertia: 1.85,
      impactSnap: 1.85,
      railClamp: 1.32,
      squashStretch: 1.55,
      volumePreserve: 1.25,
      gravitySag: 0.88,
      softnessWave: 2.00,
      chestBounce: 2.20,
      chestRecoil: 1.28,
      gluteBounce: 2.05,
      gluteRecoil: 1.30,
      thighWave: 1.65,
      bellySquish: 1.30,
      hairFlow: 1.75,
      skirtFlare: 1.70,
      centrifugalWhip: 2.10,
      colliderMargin: 0.92,
      windGust: 0.35,
    },
  },
};

export function clonePartOverrides(src?: Partial<JigglePartToggles>): JigglePartToggles {
  const out: JigglePartToggles = {
    boobs: { ...DEFAULT_ZZZ_PART_OVERRIDES.boobs },
    ass: { ...DEFAULT_ZZZ_PART_OVERRIDES.ass },
    thighs: { ...DEFAULT_ZZZ_PART_OVERRIDES.thighs },
    belly: { ...DEFAULT_ZZZ_PART_OVERRIDES.belly },
    hair: { ...DEFAULT_ZZZ_PART_OVERRIDES.hair },
    skirt: { ...DEFAULT_ZZZ_PART_OVERRIDES.skirt },
    arms: { ...DEFAULT_ZZZ_PART_OVERRIDES.arms },
    head: { ...DEFAULT_ZZZ_PART_OVERRIDES.head },
  };
  if (src) {
    (Object.keys(out) as ZZZPartKey[]).forEach((k) => {
      if (src[k]) {
        out[k] = {
          enabled: typeof src[k]!.enabled === 'boolean' ? src[k]!.enabled : out[k].enabled,
          intensity: typeof src[k]!.intensity === 'number' ? THREE.MathUtils.clamp(src[k]!.intensity, 0.2, 2.0) : out[k].intensity,
          locked: Boolean(src[k]!.locked),
        };
      }
    });
  }
  return out;
}

export function createZZZPresetConfig(
  presetId: ZZZPresetId = 'zzz_signature',
  parts?: JigglePartToggles,
  enabled = true
): ZZZPhysicsConfig {
  const preset = ZZZ_PRESETS[presetId] || ZZZ_PRESETS.zzz_signature;
  return {
    enabled,
    presetId,
    ...preset.values,
    parts: clonePartOverrides(parts),
  };
}

export const DEFAULT_ZZZ_CONFIG: ZZZPhysicsConfig = createZZZPresetConfig('zzz_signature');

export function loadSavedZZZPhysics(): ZZZPhysicsConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ZZZ_PHYSICS);
    if (!raw) return createZZZPresetConfig('zzz_signature');
    const parsed = JSON.parse(raw) as Partial<ZZZPhysicsConfig>;
    const presetId: ZZZPresetId =
      parsed.presetId && parsed.presetId in ZZZ_PRESETS ? parsed.presetId : 'zzz_signature';
    const base = createZZZPresetConfig(presetId, parsed.parts);
    return {
      ...base,
      ...parsed,
      presetId,
      parts: clonePartOverrides(parsed.parts),
    };
  } catch {
    return createZZZPresetConfig('zzz_signature');
  }
}

export function saveZZZPhysics(cfg: ZZZPhysicsConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY_ZZZ_PHYSICS, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

const NUMERIC_BOUNDS: Record<
  Exclude<keyof ZZZPhysicsConfig, 'enabled' | 'presetId' | 'parts'>,
  [number, number]
> = {
  stiffness: [1.0, 8.0],
  damping: [0.04, 0.85],
  inertia: [0.0, 2.5],
  impactSnap: [0.0, 2.5],
  railClamp: [0.2, 1.5],
  squashStretch: [0.0, 2.0],
  volumePreserve: [0.0, 1.5],
  gravitySag: [0.0, 1.6],
  softnessWave: [0.0, 2.5],
  chestBounce: [0.0, 2.5],
  chestRecoil: [0.5, 2.0],
  gluteBounce: [0.0, 2.5],
  gluteRecoil: [0.5, 2.0],
  thighWave: [0.0, 2.4],
  bellySquish: [0.0, 2.2],
  hairFlow: [0.0, 2.4],
  skirtFlare: [0.0, 2.4],
  centrifugalWhip: [0.0, 2.5],
  colliderMargin: [0.0, 1.5],
  windGust: [0.0, 2.5],
};

export function sanitizeZZZPhysicsConfig(
  raw: Partial<ZZZPhysicsConfig>,
  fallback: ZZZPhysicsConfig = DEFAULT_ZZZ_CONFIG
): ZZZPhysicsConfig {
  const presetId: ZZZPresetId =
    raw.presetId && raw.presetId in ZZZ_PRESETS ? raw.presetId : fallback.presetId || 'zzz_signature';
  const out: ZZZPhysicsConfig = {
    ...fallback,
    presetId,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    parts: clonePartOverrides(raw.parts ?? fallback.parts),
  };

  (Object.keys(NUMERIC_BOUNDS) as (keyof typeof NUMERIC_BOUNDS)[]).forEach((key) => {
    const val = raw[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      const [lo, hi] = NUMERIC_BOUNDS[key];
      out[key] = Number(THREE.MathUtils.clamp(val, lo, hi).toFixed(4));
    }
  });

  return out;
}

export function loadSavedCustomZZZPresets(): ZZZCustomPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ZZZ_CUSTOM_PRESETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && item.config)
      .map((item) => ({
        id: String(item.id),
        name: String(item.name).slice(0, 48),
        basedOn: item.basedOn && item.basedOn in ZZZ_PRESETS ? item.basedOn : 'zzz_signature',
        config: sanitizeZZZPhysicsConfig(item.config),
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      }));
  } catch {
    return [];
  }
}

export function saveCustomZZZPresets(list: ZZZCustomPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_ZZZ_CUSTOM_PRESETS, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportZZZPresetCode(cfg: ZZZPhysicsConfig, name?: string): string {
  const payload = {
    ...(name ? { name: name.trim() } : {}),
    presetId: cfg.presetId,
    enabled: cfg.enabled,
    gluteBounce: cfg.gluteBounce,
    gluteRecoil: cfg.gluteRecoil,
    chestBounce: cfg.chestBounce,
    chestRecoil: cfg.chestRecoil,
    thighWave: cfg.thighWave,
    bellySquish: cfg.bellySquish,
    stiffness: cfg.stiffness,
    damping: cfg.damping,
    inertia: cfg.inertia,
    impactSnap: cfg.impactSnap,
    railClamp: cfg.railClamp,
    squashStretch: cfg.squashStretch,
    volumePreserve: cfg.volumePreserve,
    gravitySag: cfg.gravitySag,
    softnessWave: cfg.softnessWave,
    hairFlow: cfg.hairFlow,
    skirtFlare: cfg.skirtFlare,
    centrifugalWhip: cfg.centrifugalWhip,
    colliderMargin: cfg.colliderMargin,
    windGust: cfg.windGust,
    parts: clonePartOverrides(cfg.parts),
  };
  return JSON.stringify(payload);
}

export function parseZZZPresetCode(
  rawCode: string,
  fallback: ZZZPhysicsConfig = DEFAULT_ZZZ_CONFIG
): { config: ZZZPhysicsConfig; name?: string } {
  let trimmed = rawCode.trim();
  if (!trimmed) {
    throw new Error('Code box is empty. Paste a preset code first.');
  }
  // Strip optional markdown ```json fences if pasted from chat
  trimmed = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Invalid preset code. Make sure you copied the full text starting with { and ending with }.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid preset code format.');
  }

  const obj = parsed as Partial<ZZZPhysicsConfig> & {
    name?: unknown;
    values?: Partial<ZZZPhysicsConfig>;
    config?: Partial<ZZZPhysicsConfig>;
  };
  const sourceFields =
    obj.config && typeof obj.config === 'object'
      ? obj.config
      : obj.values && typeof obj.values === 'object'
        ? obj.values
        : obj;

  const config = sanitizeZZZPhysicsConfig(sourceFields, fallback);
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 48) : undefined;
  return { config, name };
}

interface SpringBoneNode {
  bone: THREE.Bone;
  restPos: THREE.Vector3;
  angle: THREE.Vector3;
  angVel: THREE.Vector3;
  rippleAngle: THREE.Vector3;
  rippleVel: THREE.Vector3;
  kind: 'chest' | 'hip' | 'hair' | 'skirt' | 'arm' | 'head';
  side: number; // -1 left (+X), 1 right (-X), 0 center
  chainDepth: number;
  boneLen: number;
  parentNode: SpringBoneNode | null;
}

/**
 * Rational soft-saturation rail clamp (prevents harsh clipping without hard-stepping)
 */
function combatRailClamp(val: number, limit: number): number {
  const lim = Math.max(0.02, limit);
  return (val * lim) / Math.sqrt(lim * lim + val * val);
}

/**
 * Zero-GC ZZZ Asymmetric XPBD Spring-Damper step.
 * - Expansion phase (moving away from equilibrium): uses base stiffness so inertia throws smoothly.
 * - Recoil phase (returning toward equilibrium): boosts restoring stiffness by `recoilBoost` for ZZZ's crisp elastic snap!
 */
function stepZZZAxis(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  axis: 'x' | 'y' | 'z',
  xEq: number,
  omega: number,
  zeta: number,
  recoilBoost: number,
  extAccel: number,
  railLimit: number,
  h: number
): void {
  const x = pos[axis];
  const v = vel[axis];
  const dx = x - xEq;
  const isReturning = dx * v < 0;
  // Gentle asymmetric recoil boost (keeps frequency smooth and free of Nyquist strobe flicker)
  const effOmega = isReturning ? omega * (1.0 + Math.min(2.0, Math.max(0, recoilBoost)) * 0.16) : omega;
  const kEff = effOmega * effOmega;

  const xPred = x + h * v + h * h * extAccel;
  const alphaTilde = 1.0 / (Math.max(1e-3, kEff) * h * h);
  const xNext = xPred - (xPred - xEq) / (1.0 + alphaTilde);
  const decay = Math.exp(-Math.max(0.085, zeta) * effOmega * h);

  const clampedNext = xEq + combatRailClamp(xNext - xEq, railLimit);
  pos[axis] = clampedNext;
  vel[axis] = ((clampedNext - x) / h) * decay;
}

function extractImpactTransient(raw: number, carrier: number, threshold: number, gain: number): number {
  const diff = raw - carrier;
  const absDiff = Math.abs(diff);
  if (absDiff <= threshold) return 0;
  return THREE.MathUtils.clamp((absDiff - threshold) * Math.sign(diff) * gain, -8, 8);
}

export class ZZZPhysicsEngine {
  private nodes: SpringBoneNode[] = [];
  private chestRefBone: THREE.Bone | null = null;
  private hipRefBone: THREE.Bone | null = null;
  private pelvisRotBone: THREE.Bone | null = null;
  private leftThighBone: THREE.Bone | null = null;
  private rightThighBone: THREE.Bone | null = null;
  private rootRef: THREE.Object3D | null = null;

  private hasChestBones = false;
  private hasHipBones = false;

  // Skeleton telemetry
  private prevChestWorld = new THREE.Vector3();
  private prevHipWorld = new THREE.Vector3();
  private prevChestQuat = new THREE.Quaternion();
  private prevHipQuat = new THREE.Quaternion();
  private prevChestVel = new THREE.Vector3();
  private prevHipVel = new THREE.Vector3();
  private prevChestAngVel = new THREE.Vector3();
  private prevHipAngVel = new THREE.Vector3();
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

  // Dual-layer soft-tissue oscillators (L/R chest, L/R glutes, L/R thighs, belly)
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

  // Interactive canvas hold/poke drive
  private holdDriveActive = false;
  private holdDriveZone: TapJiggleZone = 'all';
  private holdDriveAccel = new THREE.Vector3();
  private holdDriveYaw = 0;
  private substepCap = 3;

  setPerformanceSubstepCap(cap: number) {
    this.substepCap = THREE.MathUtils.clamp(Math.round(cap), 1, 3);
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
    return out;
  }

  attachModel(model: LoadedMMDModel, uniforms?: JiggleShaderUniforms) {
    this.nodes = [];
    this.initialized = false;
    this.chestRefBone = null;
    this.hipRefBone = null;
    this.pelvisRotBone = null;
    this.leftThighBone = null;
    this.rightThighBone = null;
    this.rootRef = model.root;
    this.hasChestBones = false;
    this.hasHipBones = false;
    this.resetOscillators();

    const boneMap = new Map<THREE.Bone, SpringBoneNode>();

    for (const bone of model.bones) {
      const n = bone.name;
      const low = n.toLowerCase();

      if (!this.chestRefBone && (n === '上半身2' || n === '上半身' || low.includes('upper') || low.includes('spine2') || low.includes('chest'))) {
        if (!isBreastBone(n)) this.chestRefBone = bone;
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
      const isHair = /(髪|hair|twin|tail|ahoge|braid|bangs|ツインテ|もみあげ|前髪|後髪|ribbon|リボン)/i.test(n);
      const isSkirt = /(スカート|skirt|cloth|cape|cloak|マント|coat|dress|belt|フリル|袖|sleeve|hem)/i.test(n);
      const isArm = /(腕|ひじ|arm|elbow)/i.test(n) && !/(捩|twist|補助)/i.test(n);
      const isHead = n === '頭' || low === 'head';

      let kind: SpringBoneNode['kind'] | null = null;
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

      const node: SpringBoneNode = {
        bone,
        restPos: bone.position.clone(),
        angle: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        rippleAngle: new THREE.Vector3(),
        rippleVel: new THREE.Vector3(),
        kind,
        side,
        chainDepth: 0,
        boneLen: Math.max(0.035, bone.position.length()),
        parentNode: null,
      };
      this.nodes.push(node);
      boneMap.set(bone, node);
    }

    // Resolve parent-child chains for Kawaii-style S-curve follow-through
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
      // Hybrid solver: GPU volume preservation + squash/stretch stays active on ALL models!
      uniforms.uUseVertexChest.value = this.hasChestBones ? 0.36 : 1.0;
      uniforms.uUseVertexHip.value = this.hasHipBones ? 0.38 : 1.0;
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
    const s = THREE.MathUtils.clamp(strength, 0.3, 3.0);

    if (target === 'chest_l' || target === 'chest' || target === 'all') {
      this.chestVelL.y += 0.24 * s;
      this.chestVelL.z -= 0.16 * s;
      this.chestVelL.x += 0.08 * s;
      this.chestWaveVelL.y += 0.14 * s;
    }
    if (target === 'chest_r' || target === 'chest' || target === 'all') {
      this.chestVelR.y += 0.24 * s;
      this.chestVelR.z -= 0.16 * s;
      this.chestVelR.x -= 0.08 * s;
      this.chestWaveVelR.y += 0.14 * s;
    }
    if (target === 'ass_l' || target === 'hips' || target === 'all') {
      this.hipVelL.y += 0.22 * s;
      this.hipVelL.z += 0.18 * s;
      this.hipVelL.x += 0.10 * s;
      this.hipWaveVelL.y += 0.14 * s;
    }
    if (target === 'ass_r' || target === 'hips' || target === 'all') {
      this.hipVelR.y += 0.22 * s;
      this.hipVelR.z += 0.18 * s;
      this.hipVelR.x -= 0.10 * s;
      this.hipWaveVelR.y += 0.14 * s;
    }
    if (target === 'thigh_l' || target === 'all') {
      this.thighVelL.x += 0.18 * s;
      this.thighVelL.y -= 0.14 * s;
      this.thighVelL.z += 0.12 * s;
    }
    if (target === 'thigh_r' || target === 'all') {
      this.thighVelR.x -= 0.18 * s;
      this.thighVelR.y -= 0.14 * s;
      this.thighVelR.z += 0.12 * s;
    }
    if (target === 'belly' || target === 'all') {
      this.bellyVel.z -= 0.18 * s;
      this.bellyVel.y += 0.12 * s;
    }

    for (const node of this.nodes) {
      if (node.kind === 'chest') {
        const hit =
          target === 'all' ||
          target === 'chest' ||
          (target === 'chest_l' && node.side <= 0) ||
          (target === 'chest_r' && node.side >= 0);
        if (hit) {
          node.angVel.x -= 4.8 * s;
          node.angVel.y += (node.side || 1) * 2.2 * s;
          node.rippleVel.x -= 3.2 * s;
        }
      } else if (node.kind === 'hip') {
        const hit =
          target === 'all' ||
          target === 'hips' ||
          (target === 'ass_l' && node.side <= 0) ||
          (target === 'ass_r' && node.side >= 0);
        if (hit) {
          node.angVel.x += 4.6 * s;
          node.angVel.z += (node.side || 1) * 2.0 * s;
          node.rippleVel.x += 3.0 * s;
        }
      } else if (node.kind === 'hair' || node.kind === 'skirt') {
        if (target === 'all' || target === 'head' || target === 'hips') {
          node.angVel.x += (Math.random() - 0.5) * 3.8 * s;
          node.angVel.z += (Math.random() - 0.5) * 3.4 * s;
        }
      } else if (node.kind === 'arm') {
        if (
          target === 'all' ||
          (target === 'arm_l' && node.side <= 0) ||
          (target === 'arm_r' && node.side >= 0)
        ) {
          node.angVel.x += 2.6 * s;
          node.angVel.z += (node.side || 1) * 2.0 * s;
        }
      } else if (node.kind === 'head') {
        if (target === 'all' || target === 'head') {
          node.angVel.x += 2.4 * s;
          node.angVel.z += (Math.random() - 0.5) * 1.8 * s;
        }
      }
    }
  }

  notifyTimeDiscontinuity() {
    this.initialized = false;
    this.prevChestVel.set(0, 0, 0);
    this.prevHipVel.set(0, 0, 0);
    this.prevChestAngVel.set(0, 0, 0);
    this.prevHipAngVel.set(0, 0, 0);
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
    config: ZZZPhysicsConfig,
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

    // 1. Sample current skeleton world telemetry (zero ancestor walks when pre-synced by stage engine)
    const chestRef = this.chestRefBone || this.rootRef;
    const hipRef = this.hipRefBone || this.rootRef;
    if (deferMatrixSync) {
      if (chestRef) readWorldPosAndQuat(chestRef.matrixWorld, _chestWorldPos, _chestWorldQuat);
      if (hipRef) readWorldPosAndQuat(hipRef.matrixWorld, _hipWorldPos, _hipWorldQuat);
      if (this.leftThighBone) _thighPosL.setFromMatrixPosition(this.leftThighBone.matrixWorld);
      if (this.rightThighBone) _thighPosR.setFromMatrixPosition(this.rightThighBone.matrixWorld);
    } else {
      if (chestRef) {
        chestRef.getWorldPosition(_chestWorldPos);
        chestRef.getWorldQuaternion(_chestWorldQuat);
      }
      if (hipRef) {
        hipRef.getWorldPosition(_hipWorldPos);
        hipRef.getWorldQuaternion(_hipWorldQuat);
      }
      if (this.leftThighBone) this.leftThighBone.getWorldPosition(_thighPosL);
      if (this.rightThighBone) this.rightThighBone.getWorldPosition(_thighPosR);
    }

    if (!this.initialized) {
      this.prevChestWorld.copy(_chestWorldPos);
      this.prevHipWorld.copy(_hipWorldPos);
      this.prevChestQuat.copy(_chestWorldQuat);
      this.prevHipQuat.copy(_hipWorldQuat);
      this.prevThighPosL.copy(_thighPosL);
      this.prevThighPosR.copy(_thighPosR);
      this.prevChestVel.set(0, 0, 0);
      this.prevHipVel.set(0, 0, 0);
      this.prevChestAngVel.set(0, 0, 0);
      this.prevHipAngVel.set(0, 0, 0);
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

    if (this.rootRef) {
      if (deferMatrixSync) _rootPos.setFromMatrixPosition(this.rootRef.matrixWorld);
      else this.rootRef.getWorldPosition(_rootPos);
    }

    // 2. Linear & Angular Acceleration in Local Space + Low-Pass VMD Stair-Step Rejection
    const chestAx = _chestWorldPos.x - this.prevChestWorld.x;
    const chestAy = _chestWorldPos.y - this.prevChestWorld.y;
    const chestAz = _chestWorldPos.z - this.prevChestWorld.z;
    const hipAx = _hipWorldPos.x - this.prevHipWorld.x;
    const hipAy = _hipWorldPos.y - this.prevHipWorld.y;
    const hipAz = _hipWorldPos.z - this.prevHipWorld.z;

    if (
      chestAx * chestAx + chestAy * chestAy + chestAz * chestAz > 0.04 ||
      hipAx * hipAx + hipAy * hipAy + hipAz * hipAz > 0.04
    ) {
      // Teleport / loop wrap guard
      this.prevChestWorld.copy(_chestWorldPos);
      this.prevHipWorld.copy(_hipWorldPos);
      this.prevChestQuat.copy(_chestWorldQuat);
      this.prevHipQuat.copy(_hipWorldQuat);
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

    const velSmoothAlpha = 1.0 - Math.exp(-22.0 * safeDt);
    const carrierAlpha = 1.0 - Math.exp(-12.0 * safeDt);

    _rawVel.set(chestAx / safeDt, chestAy / safeDt, chestAz / safeDt);
    this.filteredChestVel.lerp(_rawVel, velSmoothAlpha);
    _rawAccel.subVectors(this.filteredChestVel, this.prevChestVel).divideScalar(safeDt);
    this.prevChestVel.copy(this.filteredChestVel);
    this.prevChestWorld.copy(_chestWorldPos);

    _invQuat.copy(_chestWorldQuat).invert();
    _rawAccel.applyQuaternion(_invQuat);

    // Angular velocity & acceleration of chest
    _invQuat.copy(this.prevChestQuat).invert();
    _deltaQuat.copy(_chestWorldQuat).multiply(_invQuat);
    if (_deltaQuat.w < 0) {
      _deltaQuat.x = -_deltaQuat.x;
      _deltaQuat.y = -_deltaQuat.y;
      _deltaQuat.z = -_deltaQuat.z;
      _deltaQuat.w = -_deltaQuat.w;
    }
    const sinHalf = Math.sqrt(_deltaQuat.x * _deltaQuat.x + _deltaQuat.y * _deltaQuat.y + _deltaQuat.z * _deltaQuat.z);
    if (sinHalf > 1e-5) {
      const ang = 2.0 * Math.atan2(sinHalf, _deltaQuat.w);
      _rawAngVel.set(_deltaQuat.x / sinHalf, _deltaQuat.y / sinHalf, _deltaQuat.z / sinHalf).multiplyScalar(ang / safeDt);
    } else {
      _rawAngVel.set(0, 0, 0);
    }
    this.prevChestQuat.copy(_chestWorldQuat);
    this.filteredChestAngVel.lerp(_rawAngVel, velSmoothAlpha);
    _rawAngAccel.subVectors(this.filteredChestAngVel, this.prevChestAngVel).divideScalar(safeDt);
    this.prevChestAngVel.copy(this.filteredChestAngVel);

    // Transform angular rates into chest local space
    _invQuat.copy(_chestWorldQuat).invert();
    _rawAngVel.copy(this.filteredChestAngVel).applyQuaternion(_invQuat);
    _rawAngAccel.applyQuaternion(_invQuat);

    this.carrierChestAccel.lerp(_rawAccel, carrierAlpha);
    this.carrierChestAngAccel.lerp(_rawAngAccel, carrierAlpha);

    const impactGain = 0.12 + config.impactSnap * 0.18;
    _transientVec.set(
      extractImpactTransient(_rawAccel.x, this.carrierChestAccel.x, 4.0, impactGain),
      extractImpactTransient(_rawAccel.y, this.carrierChestAccel.y, 3.8, impactGain),
      extractImpactTransient(_rawAccel.z, this.carrierChestAccel.z, 4.0, impactGain)
    );
    const chestAccelX = THREE.MathUtils.clamp(this.carrierChestAccel.x + _transientVec.x, -24, 24);
    const chestAccelY = THREE.MathUtils.clamp(this.carrierChestAccel.y + _transientVec.y, -24, 24);
    const chestAccelZ = THREE.MathUtils.clamp(this.carrierChestAccel.z + _transientVec.z, -24, 24);

    const angAccelY = THREE.MathUtils.clamp(
      this.carrierChestAngAccel.y + extractImpactTransient(_rawAngAccel.y, this.carrierChestAngAccel.y, 6.0, impactGain * 0.65),
      -26,
      26
    );
    const chestSpinSpeedSq = _rawAngVel.y * _rawAngVel.y;
    const spinYaw = THREE.MathUtils.clamp(_rawAngVel.y, -10, 10);

    // Hip / Pelvis acceleration & angular speed
    _rawVel.set(hipAx / safeDt, hipAy / safeDt, hipAz / safeDt);
    this.filteredHipVel.lerp(_rawVel, velSmoothAlpha);
    _rawAccel.subVectors(this.filteredHipVel, this.prevHipVel).divideScalar(safeDt);
    this.prevHipVel.copy(this.filteredHipVel);
    this.prevHipWorld.copy(_hipWorldPos);

    _invQuat.copy(_hipWorldQuat).invert();
    _rawAccel.applyQuaternion(_invQuat);
    this.carrierHipAccel.lerp(_rawAccel, carrierAlpha);

    _invQuat.copy(this.prevHipQuat).invert();
    _deltaQuat.copy(_hipWorldQuat).multiply(_invQuat);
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
      hipYawRate = (_deltaQuat.y / sinHalfH) * (angH / safeDt);
    }
    this.prevHipQuat.copy(_hipWorldQuat);

    const hipAccelX = THREE.MathUtils.clamp(
      this.carrierHipAccel.x + extractImpactTransient(_rawAccel.x, this.carrierHipAccel.x, 4.0, impactGain),
      -24,
      24
    );
    const hipAccelY = THREE.MathUtils.clamp(
      this.carrierHipAccel.y + extractImpactTransient(_rawAccel.y, this.carrierHipAccel.y, 3.8, impactGain),
      -24,
      24
    );
    const hipAccelZ = THREE.MathUtils.clamp(
      this.carrierHipAccel.z + extractImpactTransient(_rawAccel.z, this.carrierHipAccel.z, 4.0, impactGain),
      -24,
      24
    );

    // Step-impact detector from thighs (low-pass filtered so VMD step boundaries don't buzz)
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

      const shockDecay = Math.exp(-10 * safeDt);
      this.stepShockL = this.stepShockL * shockDecay + THREE.MathUtils.clamp(aLY * 0.025, -1.2, 1.2);
      this.stepShockR = this.stepShockR * shockDecay + THREE.MathUtils.clamp(aRY * 0.025, -1.2, 1.2);
    }

    // Local gravity & stage wind
    _localGrav.copy(_worldUp).multiplyScalar(-9.81 * config.gravitySag);
    _invQuat.copy(_chestWorldQuat).invert();
    _localGrav.applyQuaternion(_invQuat);

    const windMag = config.windGust * 3.8;
    const windOsc = 0.72 + 0.35 * Math.sin(this.clockSec * 2.3) + 0.18 * Math.cos(this.clockSec * 5.7);
    _windLocal.set(
      Math.cos(0.65) * windMag * windOsc,
      Math.sin(this.clockSec * 3.1) * windMag * 0.16,
      Math.sin(0.65) * windMag * windOsc
    );
    _windLocal.applyQuaternion(_invQuat);

    // Interactive touch hold/swipe drive mapped to chest local space
    let holdX = 0;
    let holdY = 0;
    let holdZ = 0;
    if (this.holdDriveActive) {
      _transientVec.copy(this.holdDriveAccel).applyQuaternion(_invQuat);
      holdX = _transientVec.x;
      holdY = _transientVec.y;
      holdZ = _transientVec.z;
    }

    // Unconditionally stable XPBD step (caps cleanly at 1-2 substeps when running 2-3 simultaneous models on phone)
    const cap = THREE.MathUtils.clamp(this.substepCap, 1, 3);
    const rawSubSteps = safeDt > 0.022 ? 3 : safeDt > 0.011 ? 2 : 1;
    const subSteps = Math.min(cap, rawSubSteps);
    const h = safeDt / subSteps;

    // Calibrated soft-tissue frequencies (2.1 - 3.6 Hz across all presets, completely flicker-free)
    const baseOmega = 8.0 + THREE.MathUtils.clamp(config.stiffness, 1.0, 8.5) * 2.15;
    const chestOmega = baseOmega * (0.76 + THREE.MathUtils.clamp(config.chestRecoil, 0.5, 2.0) * 0.22);
    const hipOmega = baseOmega * (0.72 + THREE.MathUtils.clamp(config.gluteRecoil, 0.5, 2.0) * 0.20);
    const baseZeta = THREE.MathUtils.clamp(0.08 + config.damping * 0.92, 0.11, 0.88);
    const inertiaGain = THREE.MathUtils.clamp(config.inertia, 0.0, 2.5);
    const snapBoost = THREE.MathUtils.clamp(config.impactSnap, 0.0, 2.5);
    const whipGain = THREE.MathUtils.clamp(config.centrifugalWhip, 0.0, 2.5);
    const rail = THREE.MathUtils.clamp(config.railClamp, 0.2, 1.5);
    const colliderFactor = THREE.MathUtils.clamp(config.colliderMargin, 0.0, 1.5);

    const chestPart = parts.boobs;
    const glutePart = parts.ass;
    const thighPart = parts.thighs;
    const bellyPart = parts.belly;
    const hairPart = parts.hair;
    const skirtPart = parts.skirt;
    const armPart = parts.arms;
    const headPart = parts.head;

    const chestGain = chestPart.enabled ? config.chestBounce * chestPart.intensity : 0;
    const gluteGain = glutePart.enabled ? config.gluteBounce * glutePart.intensity : 0;
    const thighGain = thighPart.enabled ? config.thighWave * thighPart.intensity : 0;
    const bellyGain = bellyPart.enabled ? config.bellySquish * bellyPart.intensity : 0;
    const hairGain = hairPart.enabled ? config.hairFlow * hairPart.intensity : 0;
    const skirtGain = skirtPart.enabled ? config.skirtFlare * skirtPart.intensity : 0;
    const armGain = armPart.enabled ? 0.52 * inertiaGain * armPart.intensity : 0;
    const headGain = headPart.enabled ? 0.45 * inertiaGain * headPart.intensity : 0;

    // 3. Step Length-Locked Skeleton SpringBone Chains (Kawaii Physics + Wiggle 2)
    for (let sIdx = 0; sIdx < subSteps; sIdx++) {
      for (let i = 0; i < this.nodes.length; i++) {
        const node = this.nodes[i];
        let partGain = 0;
        let partOmega = baseOmega;
        let partZeta = baseZeta;
        let maxRad = 0.45 * rail;

        if (node.kind === 'chest') {
          partGain = chestGain * 1.15;
          partOmega = chestOmega;
          maxRad = 0.56 * rail;
        } else if (node.kind === 'hip') {
          partGain = gluteGain * 1.10;
          partOmega = hipOmega;
          maxRad = 0.50 * rail;
        } else if (node.kind === 'hair') {
          partGain = hairGain * (1.0 + node.chainDepth * 0.22);
          partOmega = baseOmega * (0.72 / (1.0 + node.chainDepth * 0.14));
          partZeta = Math.max(0.08, baseZeta * 0.92);
          maxRad = (0.48 + node.chainDepth * 0.14) * rail;
        } else if (node.kind === 'skirt') {
          partGain = skirtGain * (1.0 + node.chainDepth * 0.18);
          partOmega = baseOmega * (0.78 / (1.0 + node.chainDepth * 0.12));
          partZeta = Math.max(0.09, baseZeta * 0.95);
          maxRad = (0.46 + node.chainDepth * 0.12) * rail;
        } else if (node.kind === 'arm') {
          partGain = armGain;
          partOmega = baseOmega * 0.95;
          partZeta = Math.max(0.18, baseZeta * 1.35);
          maxRad = 0.24 * rail;
        } else if (node.kind === 'head') {
          partGain = headGain;
          partOmega = baseOmega * 1.05;
          partZeta = Math.max(0.22, baseZeta * 1.45);
          maxRad = 0.18 * rail;
        }

        if (partGain <= 0.001) {
          node.angle.multiplyScalar(Math.exp(-14 * h));
          node.angVel.multiplyScalar(Math.exp(-14 * h));
          node.rippleAngle.multiplyScalar(Math.exp(-14 * h));
          node.rippleVel.multiplyScalar(Math.exp(-14 * h));
          continue;
        }

        // Kawaii parent velocity propagation + rotational inertia
        const parentFeedX = node.parentNode ? node.parentNode.angVel.x * 0.42 : 0;
        const parentFeedZ = node.parentNode ? node.parentNode.angVel.z * 0.42 : 0;

        const isHipNode = node.kind === 'hip';
        const ax = isHipNode ? hipAccelX : chestAccelX;
        const ay = isHipNode ? hipAccelY : chestAccelY;
        const az = isHipNode ? hipAccelZ : chestAccelZ;
        const sideSign = node.side !== 0 ? node.side : 1;
        const spinThrow =
          (chestSpinSpeedSq * 0.26 * whipGain + Math.abs(hipYawRate) * 0.35 * whipGain) *
          (node.kind === 'skirt' ? 1.45 : node.kind === 'hair' ? 1.25 : 0.9);

        const gravTiltY = _localGrav.y + 9.81 * config.gravitySag;
        const extPitch =
          ((ay - gravTiltY) * 1.15 + (az + _windLocal.z) * 0.95 - spinThrow * (isHipNode ? -0.42 : 0.32)) *
            inertiaGain *
            partGain +
          parentFeedX +
          (this.holdDriveActive ? (-holdY + holdZ) * 0.65 * partGain : 0);

        const extYaw =
          ((ax + _windLocal.x) * 1.05 + angAccelY * 0.42 * sideSign + spinYaw * 0.4 * whipGain * sideSign) *
            inertiaGain *
            partGain +
          (this.holdDriveActive ? (holdX * 0.65 + this.holdDriveYaw * 0.35) * partGain : 0);

        const extRoll =
          ((-ax - _windLocal.x) * 1.15 + spinThrow * 0.55 * sideSign) * inertiaGain * partGain +
          parentFeedZ;

        // Resting gravity sag equilibrium angle
        const gravEqX =
          node.kind === 'chest'
            ? 0.032 * config.gravitySag * chestGain
            : node.kind === 'hip'
              ? -0.025 * config.gravitySag * gluteGain
              : node.kind === 'skirt'
                ? -0.02 * config.gravitySag
                : 0;

        stepZZZAxis(node.angle, node.angVel, 'x', gravEqX, partOmega, partZeta, snapBoost, extPitch, maxRad, h);
        stepZZZAxis(node.angle, node.angVel, 'y', 0, partOmega * 0.94, partZeta, snapBoost, extYaw, maxRad * 0.78, h);
        stepZZZAxis(node.angle, node.angVel, 'z', 0, partOmega * 0.92, partZeta, snapBoost, extRoll, maxRad * 0.85, h);

        // Smooth Soft-Tissue Capsule Self-Colliders (critically damped contact, zero hard-bounce chatter)
        if (colliderFactor > 0.01) {
          if (node.kind === 'chest') {
            const minAngle = -0.28 * (1.22 - 0.28 * colliderFactor);
            if (node.angle.x < minAngle) {
              const pen = minAngle - node.angle.x;
              node.angle.x = minAngle + pen * 0.18;
              node.angVel.y += sideSign * pen * 4.0;
              if (node.angVel.x < 0) node.angVel.x *= 0.10;
            }
          } else if (node.kind === 'hip') {
            const maxIn = 0.24 * (1.22 - 0.28 * colliderFactor);
            if (node.angle.x > maxIn) {
              const pen = node.angle.x - maxIn;
              node.angle.x = maxIn - pen * 0.18;
              node.angVel.z += sideSign * pen * 3.8;
              if (node.angVel.x > 0) node.angVel.x *= 0.10;
            }
          } else if (node.kind === 'skirt') {
            const legGuard = -0.14 * colliderFactor;
            if (node.angle.x < legGuard) {
              node.angle.x = legGuard;
              if (node.angVel.x < 0) node.angVel.x *= 0.12;
            }
          }
        }

        // Secondary apex surface ripple on chest & glute bones (position-coupled lag wave, zero feedback buzz)
        if ((node.kind === 'chest' || node.kind === 'hip') && config.softnessWave > 0.05) {
          const waveOmega = partOmega * 1.12;
          const waveZeta = Math.max(0.18, partZeta * 1.15);
          const waveDrive = Math.min(1.6, config.softnessWave * 0.28);
          stepZZZAxis(
            node.rippleAngle,
            node.rippleVel,
            'x',
            0,
            waveOmega,
            waveZeta,
            snapBoost * 0.5,
            (node.angle.x - node.rippleAngle.x) * waveOmega * waveOmega * waveDrive,
            maxRad * 0.35,
            h
          );
          stepZZZAxis(
            node.rippleAngle,
            node.rippleVel,
            'z',
            0,
            waveOmega,
            waveZeta,
            snapBoost * 0.5,
            (node.angle.z - node.rippleAngle.z) * waveOmega * waveOmega * waveDrive,
            maxRad * 0.32,
            h
          );
        } else {
          node.rippleAngle.set(0, 0, 0);
          node.rippleVel.set(0, 0, 0);
        }
      }

      // 4. Step Dual-Layer Anatomical GPU Soft-Tissue Oscillators
      const scalePos = 0.0085 * hScale;
      const chestVertCap = 0.048 * hScale * rail;
      const hipVertCap = 0.052 * hScale * rail;
      const thighVertCap = 0.032 * hScale * rail;
      const bellyVertCap = 0.025 * hScale * rail;

      // -- Bilateral Chest L & R (smooth volume-preserving bounce + cleavage compression + sag)
      if (chestGain > 0.001) {
        const chestEff = Math.min(2.6, chestGain * inertiaGain) * scalePos;
        const chestGravityY = -0.0055 * hScale * config.gravitySag * Math.min(1.6, chestGain);
        const chestSpinPushZ = chestSpinSpeedSq * 0.025 * whipGain * chestEff;
        const chestSpinLatX = spinYaw * 0.11 * whipGain * chestEff;
        const activeHoldC =
          this.holdDriveActive &&
          (this.holdDriveZone === 'all' ||
            this.holdDriveZone === 'chest' ||
            this.holdDriveZone === 'chest_l' ||
            this.holdDriveZone === 'chest_r');
        const holdCL = activeHoldC && this.holdDriveZone !== 'chest_r' ? 1.0 : 0.0;
        const holdCR = activeHoldC && this.holdDriveZone !== 'chest_l' ? 1.0 : 0.0;

        const gravDeltaY = _localGrav.y + 9.81 * config.gravitySag;
        const cAccXL = (-chestAccelX + _windLocal.x * 0.35 + holdX * holdCL) * chestEff + chestSpinLatX + angAccelY * 0.06 * chestEff;
        const cAccYL = (-chestAccelY + gravDeltaY * 0.24 + holdY * holdCL) * chestEff - Math.abs(this.stepShockL) * 0.14 * scalePos * chestGain;
        const cAccZL = (-chestAccelZ + _windLocal.z * 0.35 + holdZ * holdCL) * chestEff + chestSpinPushZ;

        const cAccXR = (-chestAccelX + _windLocal.x * 0.35 + holdX * holdCR) * chestEff - chestSpinLatX - angAccelY * 0.06 * chestEff;
        const cAccYR = (-chestAccelY + gravDeltaY * 0.24 + holdY * holdCR) * chestEff - Math.abs(this.stepShockR) * 0.14 * scalePos * chestGain;
        const cAccZR = (-chestAccelZ + _windLocal.z * 0.35 + holdZ * holdCR) * chestEff + chestSpinPushZ;

        stepZZZAxis(this.chestDispL, this.chestVelL, 'x', 0, chestOmega, baseZeta, snapBoost, cAccXL, chestVertCap * 0.72, h);
        stepZZZAxis(this.chestDispL, this.chestVelL, 'y', chestGravityY, chestOmega, baseZeta, snapBoost, cAccYL, chestVertCap, h);
        stepZZZAxis(this.chestDispL, this.chestVelL, 'z', 0, chestOmega * 1.04, baseZeta, snapBoost, cAccZL, chestVertCap * 0.85, h);

        stepZZZAxis(this.chestDispR, this.chestVelR, 'x', 0, chestOmega, baseZeta, snapBoost, cAccXR, chestVertCap * 0.72, h);
        stepZZZAxis(this.chestDispR, this.chestVelR, 'y', chestGravityY, chestOmega, baseZeta, snapBoost, cAccYR, chestVertCap, h);
        stepZZZAxis(this.chestDispR, this.chestVelR, 'z', 0, chestOmega * 1.04, baseZeta, snapBoost, cAccZR, chestVertCap * 0.85, h);

        // Smooth phase-lagged apex surface ripple (displacement-coupled, zero positive feedback)
        const wGain = Math.min(1.5, config.softnessWave * 0.28);
        const wOmega = chestOmega * 1.12;
        const wZeta = Math.max(0.18, baseZeta * 1.15);
        if (wGain > 0.02) {
          stepZZZAxis(this.chestWaveL, this.chestWaveVelL, 'x', 0, wOmega, wZeta, snapBoost * 0.5, (this.chestDispL.x - this.chestWaveL.x) * wOmega * wOmega * wGain, chestVertCap * 0.36, h);
          stepZZZAxis(this.chestWaveL, this.chestWaveVelL, 'y', 0, wOmega, wZeta, snapBoost * 0.5, (this.chestDispL.y - this.chestWaveL.y) * wOmega * wOmega * wGain, chestVertCap * 0.36, h);
          stepZZZAxis(this.chestWaveL, this.chestWaveVelL, 'z', 0, wOmega, wZeta, snapBoost * 0.5, (this.chestDispL.z - this.chestWaveL.z) * wOmega * wOmega * wGain, chestVertCap * 0.36, h);

          stepZZZAxis(this.chestWaveR, this.chestWaveVelR, 'x', 0, wOmega, wZeta, snapBoost * 0.5, (this.chestDispR.x - this.chestWaveR.x) * wOmega * wOmega * wGain, chestVertCap * 0.36, h);
          stepZZZAxis(this.chestWaveR, this.chestWaveVelR, 'y', 0, wOmega, wZeta, snapBoost * 0.5, (this.chestDispR.y - this.chestWaveR.y) * wOmega * wOmega * wGain, chestVertCap * 0.36, h);
          stepZZZAxis(this.chestWaveR, this.chestWaveVelR, 'z', 0, wOmega, wZeta, snapBoost * 0.5, (this.chestDispR.z - this.chestWaveR.z) * wOmega * wOmega * wGain, chestVertCap * 0.36, h);
        }
      } else {
        this.chestDispL.multiplyScalar(Math.exp(-16 * h));
        this.chestDispR.multiplyScalar(Math.exp(-16 * h));
        this.chestWaveL.multiplyScalar(Math.exp(-16 * h));
        this.chestWaveR.multiplyScalar(Math.exp(-16 * h));
      }

      // -- Bilateral Glutes L & R (step impact asymmetry + hip whip + pelvis SDF wall)
      if (gluteGain > 0.001) {
        const gluteEff = Math.min(2.6, gluteGain * inertiaGain) * scalePos;
        const gluteGravY = -0.0048 * hScale * config.gravitySag * Math.min(1.6, gluteGain);
        const gluteSpinOutZ = -(chestSpinSpeedSq * 0.025 + Math.abs(hipYawRate) * 0.07) * whipGain * gluteEff;
        const activeHoldH =
          this.holdDriveActive &&
          (this.holdDriveZone === 'all' ||
            this.holdDriveZone === 'hips' ||
            this.holdDriveZone === 'ass_l' ||
            this.holdDriveZone === 'ass_r');
        const holdHL = activeHoldH && this.holdDriveZone !== 'ass_r' ? 1.0 : 0.0;
        const holdHR = activeHoldH && this.holdDriveZone !== 'ass_l' ? 1.0 : 0.0;

        const hAccXL = (-hipAccelX + holdX * holdHL) * gluteEff + hipYawRate * 0.22 * whipGain * gluteEff;
        const hAccYL = (-hipAccelY + holdY * holdHL) * gluteEff + this.stepShockL * 0.32 * scalePos * gluteGain;
        const hAccZL = (-hipAccelZ + holdZ * holdHL) * gluteEff + gluteSpinOutZ;

        const hAccXR = (-hipAccelX + holdX * holdHR) * gluteEff - hipYawRate * 0.22 * whipGain * gluteEff;
        const hAccYR = (-hipAccelY + holdY * holdHR) * gluteEff + this.stepShockR * 0.32 * scalePos * gluteGain;
        const hAccZR = (-hipAccelZ + holdZ * holdHR) * gluteEff + gluteSpinOutZ;

        stepZZZAxis(this.hipDispL, this.hipVelL, 'x', 0, hipOmega, baseZeta, snapBoost, hAccXL, hipVertCap * 0.72, h);
        stepZZZAxis(this.hipDispL, this.hipVelL, 'y', gluteGravY, hipOmega, baseZeta, snapBoost, hAccYL, hipVertCap, h);
        stepZZZAxis(this.hipDispL, this.hipVelL, 'z', 0, hipOmega * 1.04, baseZeta, snapBoost, hAccZL, hipVertCap * 0.85, h);

        stepZZZAxis(this.hipDispR, this.hipVelR, 'x', 0, hipOmega, baseZeta, snapBoost, hAccXR, hipVertCap * 0.72, h);
        stepZZZAxis(this.hipDispR, this.hipVelR, 'y', gluteGravY, hipOmega, baseZeta, snapBoost, hAccYR, hipVertCap, h);
        stepZZZAxis(this.hipDispR, this.hipVelR, 'z', 0, hipOmega * 1.04, baseZeta, snapBoost, hAccZR, hipVertCap * 0.85, h);

        const hwGain = Math.min(1.5, config.softnessWave * 0.26);
        const hwOmega = hipOmega * 1.12;
        const hwZeta = Math.max(0.18, baseZeta * 1.15);
        if (hwGain > 0.02) {
          stepZZZAxis(this.hipWaveL, this.hipWaveVelL, 'x', 0, hwOmega, hwZeta, snapBoost * 0.5, (this.hipDispL.x - this.hipWaveL.x) * hwOmega * hwOmega * hwGain, hipVertCap * 0.34, h);
          stepZZZAxis(this.hipWaveL, this.hipWaveVelL, 'y', 0, hwOmega, hwZeta, snapBoost * 0.5, (this.hipDispL.y - this.hipWaveL.y) * hwOmega * hwOmega * hwGain, hipVertCap * 0.34, h);
          stepZZZAxis(this.hipWaveL, this.hipWaveVelL, 'z', 0, hwOmega, hwZeta, snapBoost * 0.5, (this.hipDispL.z - this.hipWaveL.z) * hwOmega * hwOmega * hwGain, hipVertCap * 0.34, h);

          stepZZZAxis(this.hipWaveR, this.hipWaveVelR, 'x', 0, hwOmega, hwZeta, snapBoost * 0.5, (this.hipDispR.x - this.hipWaveR.x) * hwOmega * hwOmega * hwGain, hipVertCap * 0.34, h);
          stepZZZAxis(this.hipWaveR, this.hipWaveVelR, 'y', 0, hwOmega, hwZeta, snapBoost * 0.5, (this.hipDispR.y - this.hipWaveR.y) * hwOmega * hwOmega * hwGain, hipVertCap * 0.34, h);
          stepZZZAxis(this.hipWaveR, this.hipWaveVelR, 'z', 0, hwOmega, hwZeta, snapBoost * 0.5, (this.hipDispR.z - this.hipWaveR.z) * hwOmega * hwOmega * hwGain, hipVertCap * 0.34, h);
        }
      } else {
        this.hipDispL.multiplyScalar(Math.exp(-16 * h));
        this.hipDispR.multiplyScalar(Math.exp(-16 * h));
        this.hipWaveL.multiplyScalar(Math.exp(-16 * h));
        this.hipWaveR.multiplyScalar(Math.exp(-16 * h));
      }

      // -- Thigh Soft-Flesh Wave (step-impact radial wave)
      if (thighGain > 0.001) {
        const thighEff = thighGain * inertiaGain * scalePos * 0.85;
        const thighOmega = baseOmega * 1.15;
        const thighZeta = Math.max(0.08, baseZeta * 1.05);
        stepZZZAxis(this.thighDispL, this.thighVelL, 'x', 0, thighOmega, thighZeta, snapBoost, (-hipAccelX + this.stepShockL * 3.8) * thighEff, thighVertCap, h);
        stepZZZAxis(this.thighDispL, this.thighVelL, 'y', 0, thighOmega, thighZeta, snapBoost, (-hipAccelY + this.stepShockL * 6.5) * thighEff, thighVertCap, h);
        stepZZZAxis(this.thighDispL, this.thighVelL, 'z', 0, thighOmega, thighZeta, snapBoost, (-hipAccelZ + this.stepShockL * 2.5) * thighEff, thighVertCap, h);

        stepZZZAxis(this.thighDispR, this.thighVelR, 'x', 0, thighOmega, thighZeta, snapBoost, (-hipAccelX - this.stepShockR * 3.8) * thighEff, thighVertCap, h);
        stepZZZAxis(this.thighDispR, this.thighVelR, 'y', 0, thighOmega, thighZeta, snapBoost, (-hipAccelY + this.stepShockR * 6.5) * thighEff, thighVertCap, h);
        stepZZZAxis(this.thighDispR, this.thighVelR, 'z', 0, thighOmega, thighZeta, snapBoost, (-hipAccelZ + this.stepShockR * 2.5) * thighEff, thighVertCap, h);
      } else {
        this.thighDispL.multiplyScalar(Math.exp(-16 * h));
        this.thighDispR.multiplyScalar(Math.exp(-16 * h));
      }

      // -- Belly Breathing + Vertical Landing Core Squish
      if (bellyGain > 0.001) {
        const breathEqZ = Math.sin(this.clockSec * 2.1) * 0.0042 * hScale * Math.min(1.5, bellyGain);
        const bellyEff = bellyGain * inertiaGain * scalePos * 0.72;
        const bellyOmega = baseOmega * 0.92;
        const bellyZeta = Math.max(0.10, baseZeta * 1.18);
        stepZZZAxis(this.bellyDisp, this.bellyVel, 'x', 0, bellyOmega, bellyZeta, snapBoost, -chestAccelX * bellyEff, bellyVertCap, h);
        stepZZZAxis(this.bellyDisp, this.bellyVel, 'y', 0, bellyOmega, bellyZeta, snapBoost, (-chestAccelY + (this.stepShockL + this.stepShockR) * 2.0) * bellyEff, bellyVertCap, h);
        stepZZZAxis(this.bellyDisp, this.bellyVel, 'z', breathEqZ, bellyOmega, bellyZeta, snapBoost, -chestAccelZ * bellyEff, bellyVertCap, h);
      } else {
        this.bellyDisp.multiplyScalar(Math.exp(-16 * h));
      }
    }

    // 5. Write Solved Bone Rotations & sync matrices topologically (zero allocation)
    let pelvisChanged = false;
    let springNodeChanged = false;
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const rx = node.angle.x + node.rippleAngle.x;
      const ry = node.angle.y;
      const rz = node.angle.z + node.rippleAngle.z;
      if (Math.abs(rx) > 1e-4 || Math.abs(ry) > 1e-4 || Math.abs(rz) > 1e-4) {
        _jiggleEuler.set(rx, ry, rz, 'YXZ');
        _jiggleQuat.setFromEuler(_jiggleEuler);
        node.bone.quaternion.multiply(_jiggleQuat);
        // Preserve bone length strictly (Kawaii Physics guarantee)
        node.bone.position.copy(node.restPos);
        springNodeChanged = true;
      }
    }

    // Subtle organic pelvis sway recoil when glutes are active
    if (this.pelvisRotBone && gluteGain > 0.05) {
      const hipAvgX = (this.hipDispL.x + this.hipDispR.x) * 0.5;
      const hipAvgZ = (this.hipDispL.z + this.hipDispR.z) * 0.5;
      if (Math.abs(hipAvgX) > 1e-4 || Math.abs(hipAvgZ) > 1e-4) {
        _hipEuler.set(
          THREE.MathUtils.clamp(hipAvgZ * 0.45, -0.05, 0.05),
          THREE.MathUtils.clamp(hipAvgX * 0.55, -0.06, 0.06),
          THREE.MathUtils.clamp(-hipAvgX * 0.35, -0.04, 0.04)
        );
        _jiggleQuat.setFromEuler(_hipEuler);
        this.pelvisRotBone.quaternion.multiply(_jiggleQuat);
        pelvisChanged = true;
      }
    }

    if (!deferMatrixSync) {
      if (pelvisChanged) {
        this.pelvisRotBone!.updateMatrixWorld(true);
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

    // 6. Push GPU Vertex Deformation & Volume-Preservation Uniforms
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
    uniforms.uUseVertexBelly.value = bellyPart.enabled ? 1.0 : 0.0;

    // (x: squashStretch, y: volumePreserve, z: colliderMargin, w: gravitySag)
    uniforms.uZZZSquashVolume.value.set(
      config.squashStretch,
      config.volumePreserve,
      config.colliderMargin,
      config.gravitySag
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
