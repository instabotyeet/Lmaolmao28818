import * as THREE from 'three';
import {
  JellySnakePhysicsConfig,
  JellySnakePresetId,
  JigglePartToggles,
  LoadedMMDModel,
  TapJiggleZone,
} from '../types';
import { isBreastBone, isGluteBone } from './PMXParser';
import { JiggleShaderUniforms } from './ShaderLibrary';
import { clonePartOverrides, DEFAULT_ZZZ_PART_OVERRIDES } from './ZZZPhysicsEngine';

// Zero-allocation scratch math objects for 60fps mobile execution
const _chestWorldPos = new THREE.Vector3();
const _hipWorldPos = new THREE.Vector3();
const _chestWorldQuat = new THREE.Quaternion();
const _hipWorldQuat = new THREE.Quaternion();
const _invQuat = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();
const _rootPos = new THREE.Vector3();
const _rawVel = new THREE.Vector3();
const _rawAccel = new THREE.Vector3();
const _localGrav = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _jellyEuler = new THREE.Euler();
const _jellyQuat = new THREE.Quaternion();
const _thighPosL = new THREE.Vector3();
const _thighPosR = new THREE.Vector3();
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

export type JellySnakeNumericKey = Exclude<
  keyof JellySnakePhysicsConfig,
  'enabled' | 'presetId' | 'parts'
>;

export const JELLY_SNAKE_PRESETS: Record<
  JellySnakePresetId,
  {
    label: string;
    summary: string;
    values: Record<JellySnakeNumericKey, number>;
  }
> = {
  slow_jelly_snake: {
    label: 'Slow Jelly Snake',
    summary: 'Smooth, slow U-wave serpentine flow on skirt, clothes & hair + soft gelatin bounce everywhere.',
    values: {
      jellyBounciness: 1.45,
      jellySoftness: 1.55,
      jellyDamping: 0.15,
      snakeWaveAmp: 1.35,
      snakeWaveSpeed: 0.48,
      snakeWaveLength: 1.25,
      skirtWaveFlow: 1.60,
      clothJellyRipple: 1.45,
      skirtRadialFlare: 1.15,
      chestJellyBounce: 1.50,
      gluteJellyBounce: 1.45,
      thighBellyJelly: 1.25,
      hairSnakeFlow: 1.35,
      gravityJigglePull: 1.05,
      squashVolumeBulge: 1.35,
      motionSensitivity: 1.30,
      ambientDriftWave: 0.55,
    },
  },
  liquid_silk_skirt: {
    label: 'Liquid Silk Skirt',
    summary: 'Extra dreamy slow U-curve fabric undulation like heavy silk & jelly drifting underwater.',
    values: {
      jellyBounciness: 1.30,
      jellySoftness: 1.75,
      jellyDamping: 0.12,
      snakeWaveAmp: 1.75,
      snakeWaveSpeed: 0.36,
      snakeWaveLength: 1.55,
      skirtWaveFlow: 2.05,
      clothJellyRipple: 1.85,
      skirtRadialFlare: 1.35,
      chestJellyBounce: 1.30,
      gluteJellyBounce: 1.25,
      thighBellyJelly: 1.10,
      hairSnakeFlow: 1.65,
      gravityJigglePull: 0.90,
      squashVolumeBulge: 1.25,
      motionSensitivity: 1.25,
      ambientDriftWave: 0.78,
    },
  },
  mega_pudding_bounce: {
    label: 'Mega Pudding',
    summary: 'Ultra-elastic, long-sustaining pudding wobble across body, skirt & clothes with juicy slow waves.',
    values: {
      jellyBounciness: 2.05,
      jellySoftness: 2.15,
      jellyDamping: 0.09,
      snakeWaveAmp: 1.55,
      snakeWaveSpeed: 0.55,
      snakeWaveLength: 1.30,
      skirtWaveFlow: 1.75,
      clothJellyRipple: 1.75,
      skirtRadialFlare: 1.25,
      chestJellyBounce: 2.15,
      gluteJellyBounce: 2.10,
      thighBellyJelly: 1.85,
      hairSnakeFlow: 1.45,
      gravityJigglePull: 1.35,
      squashVolumeBulge: 1.75,
      motionSensitivity: 1.55,
      ambientDriftWave: 0.62,
    },
  },
  deep_sea_undulate: {
    label: 'Deep Sea U-Wave',
    summary: 'Hypnotic ultra-slow deep U-curves rippling along dresses, sleeves, ribbons, hair & soft tissue.',
    values: {
      jellyBounciness: 1.40,
      jellySoftness: 1.90,
      jellyDamping: 0.13,
      snakeWaveAmp: 2.00,
      snakeWaveSpeed: 0.28,
      snakeWaveLength: 1.85,
      skirtWaveFlow: 2.15,
      clothJellyRipple: 1.95,
      skirtRadialFlare: 1.45,
      chestJellyBounce: 1.40,
      gluteJellyBounce: 1.35,
      thighBellyJelly: 1.20,
      hairSnakeFlow: 1.90,
      gravityJigglePull: 0.75,
      squashVolumeBulge: 1.40,
      motionSensitivity: 1.15,
      ambientDriftWave: 0.95,
    },
  },
  gentle_wobble: {
    label: 'Gentle Jelly',
    summary: 'Soft, subtle slow gelatin bounce and calm flowing skirt curves for everyday dances.',
    values: {
      jellyBounciness: 0.95,
      jellySoftness: 1.15,
      jellyDamping: 0.24,
      snakeWaveAmp: 0.90,
      snakeWaveSpeed: 0.44,
      snakeWaveLength: 1.10,
      skirtWaveFlow: 1.05,
      clothJellyRipple: 0.95,
      skirtRadialFlare: 0.95,
      chestJellyBounce: 1.00,
      gluteJellyBounce: 0.95,
      thighBellyJelly: 0.85,
      hairSnakeFlow: 0.95,
      gravityJigglePull: 0.85,
      squashVolumeBulge: 0.95,
      motionSensitivity: 1.05,
      ambientDriftWave: 0.35,
    },
  },
};

export const JELLY_SNAKE_BOUNDS: Record<JellySnakeNumericKey, [number, number]> = {
  jellyBounciness: [0.0, 2.5],
  jellySoftness: [0.0, 2.5],
  jellyDamping: [0.05, 0.85],
  snakeWaveAmp: [0.0, 2.5],
  snakeWaveSpeed: [0.15, 1.80],
  snakeWaveLength: [0.3, 2.5],
  skirtWaveFlow: [0.0, 2.5],
  clothJellyRipple: [0.0, 2.5],
  skirtRadialFlare: [0.0, 2.0],
  chestJellyBounce: [0.0, 2.5],
  gluteJellyBounce: [0.0, 2.5],
  thighBellyJelly: [0.0, 2.5],
  hairSnakeFlow: [0.0, 2.5],
  gravityJigglePull: [0.0, 1.8],
  squashVolumeBulge: [0.0, 2.0],
  motionSensitivity: [0.0, 2.5],
  ambientDriftWave: [0.0, 1.5],
};

export function createJellySnakePresetConfig(
  presetId: JellySnakePresetId = 'slow_jelly_snake',
  partsOverride?: JigglePartToggles,
  enabled = false
): JellySnakePhysicsConfig {
  const preset = JELLY_SNAKE_PRESETS[presetId] ?? JELLY_SNAKE_PRESETS.slow_jelly_snake;
  return {
    enabled,
    presetId,
    ...preset.values,
    parts: clonePartOverrides(partsOverride ?? DEFAULT_ZZZ_PART_OVERRIDES),
  };
}

export const DEFAULT_JELLY_SNAKE_CONFIG: JellySnakePhysicsConfig = createJellySnakePresetConfig(
  'slow_jelly_snake',
  DEFAULT_ZZZ_PART_OVERRIDES,
  false
);

export function sanitizeJellySnakeConfig(
  raw: unknown,
  fallback: JellySnakePhysicsConfig = DEFAULT_JELLY_SNAKE_CONFIG
): JellySnakePhysicsConfig {
  if (!raw || typeof raw !== 'object') {
    return createJellySnakePresetConfig(fallback.presetId, fallback.parts, fallback.enabled);
  }
  const obj = raw as Partial<JellySnakePhysicsConfig>;
  const presetId: JellySnakePresetId =
    obj.presetId && obj.presetId in JELLY_SNAKE_PRESETS ? obj.presetId : fallback.presetId;

  const out: JellySnakePhysicsConfig = {
    ...fallback,
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
    presetId,
    parts: clonePartOverrides(obj.parts ?? fallback.parts),
  };

  (Object.keys(JELLY_SNAKE_BOUNDS) as JellySnakeNumericKey[]).forEach((k) => {
    const [minV, maxV] = JELLY_SNAKE_BOUNDS[k];
    const v = obj[k];
    out[k] = typeof v === 'number' && Number.isFinite(v) ? THREE.MathUtils.clamp(v, minV, maxV) : fallback[k];
  });

  return out;
}

interface JellySnakeNode {
  bone: THREE.Bone;
  restPos: THREE.Vector3;
  angle: THREE.Vector3;
  angVel: THREE.Vector3;
  kind: 'chest' | 'hip' | 'hair' | 'skirt' | 'arm' | 'head';
  side: number;
  chainDepth: number;
  phaseSalt: number;
  parentNode: JellySnakeNode | null;
}

function stepJellyAxis(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  axis: 'x' | 'y' | 'z',
  target: number,
  omega: number,
  zeta: number,
  extAcc: number,
  maxAbs: number,
  h: number
): void {
  const x = pos[axis];
  const v = vel[axis];
  const err = x - target;
  const k = omega * omega;
  const c = 2 * zeta * omega;
  const acc = -k * err - c * v + extAcc;

  let nextV = v + acc * h;
  let nextX = x + nextV * h;

  if (nextX > maxAbs) {
    nextX = maxAbs;
    if (nextV > 0) nextV *= -0.18;
  } else if (nextX < -maxAbs) {
    nextX = -maxAbs;
    if (nextV < 0) nextV *= -0.18;
  }
  pos[axis] = nextX;
  vel[axis] = THREE.MathUtils.clamp(nextV, -12, 12);
}

/**
 * Dedicated Slow Smooth Serpentine U-Wave & Full-Body Jelly Physics Engine.
 * Produces slow fluid U-curve undulations down skirt, clothes, and hair chains
 * alongside elastic gelatinous bounce across breasts, glutes, thighs, and belly.
 */
export class JellySnakePhysicsEngine {
  private nodes: JellySnakeNode[] = [];
  private rootRef: THREE.Object3D | null = null;
  private chestRefBone: THREE.Bone | null = null;
  private hipRefBone: THREE.Bone | null = null;
  private leftThighBone: THREE.Bone | null = null;
  private rightThighBone: THREE.Bone | null = null;

  private hasChestBones = false;
  private hasHipBones = false;
  private initialized = false;
  private timeDiscontinuity = false;

  private prevChestPos = new THREE.Vector3();
  private prevHipPos = new THREE.Vector3();
  private prevRootPos = new THREE.Vector3();
  private smoothChestVel = new THREE.Vector3();
  private smoothHipVel = new THREE.Vector3();
  private prevChestVel = new THREE.Vector3();
  private prevHipVel = new THREE.Vector3();
  private prevChestQuat = new THREE.Quaternion();
  private prevHipQuat = new THREE.Quaternion();
  private prevThighY_L = 0;
  private prevThighY_R = 0;
  private stepShockL = 0;
  private stepShockR = 0;

  private snakePhase = 0;
  private motionEnergy = 0;
  private perfSubstepCap = 3;

  private chestDispL = new THREE.Vector3();
  private chestVelL = new THREE.Vector3();
  private chestDispR = new THREE.Vector3();
  private chestVelR = new THREE.Vector3();
  private chestWaveL = new THREE.Vector3();
  private chestWaveR = new THREE.Vector3();

  private hipDispL = new THREE.Vector3();
  private hipVelL = new THREE.Vector3();
  private hipDispR = new THREE.Vector3();
  private hipVelR = new THREE.Vector3();
  private hipWaveL = new THREE.Vector3();
  private hipWaveR = new THREE.Vector3();

  private thighDispL = new THREE.Vector3();
  private thighVelL = new THREE.Vector3();
  private thighDispR = new THREE.Vector3();
  private thighVelR = new THREE.Vector3();
  private bellyDisp = new THREE.Vector3();
  private bellyVel = new THREE.Vector3();

  private holdDriveActive = false;
  private holdDriveZone: TapJiggleZone = 'all';
  private holdDriveX = 0;
  private holdDriveY = 0;
  private holdDriveZ = 0;
  private holdDriveYaw = 0;

  get springBoneCount(): number {
    return this.nodes.length;
  }

  setPerformanceSubstepCap(cap: number) {
    this.perfSubstepCap = THREE.MathUtils.clamp(Math.round(cap), 1, 4);
  }

  notifyTimeDiscontinuity() {
    this.timeDiscontinuity = true;
  }

  getDrivenBones(): THREE.Bone[] {
    return this.nodes.map((n) => n.bone);
  }

  attachModel(model: LoadedMMDModel) {
    this.nodes = [];
    this.initialized = false;
    this.chestRefBone = null;
    this.hipRefBone = null;
    this.leftThighBone = null;
    this.rightThighBone = null;
    this.rootRef = model.root;
    this.hasChestBones = false;
    this.hasHipBones = false;
    this.resetOscillators();

    const boneMap = new Map<THREE.Bone, JellySnakeNode>();
    let idxCounter = 0;

    for (const bone of model.bones) {
      const n = bone.name;
      const low = n.toLowerCase();

      if (!this.chestRefBone && (n === '上半身2' || n === '上半身' || low.includes('upper') || low.includes('spine2') || low.includes('chest'))) {
        if (!isBreastBone(n)) this.chestRefBone = bone;
      }
      if (!this.hipRefBone && (n === '下半身' || n === '腰' || low.includes('lower') || low.includes('hip') || low.includes('pelvis'))) {
        if (!isGluteBone(n)) this.hipRefBone = bone;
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
      const isSkirt = /(スカート|skirt|cloth|cape|cloak|マント|coat|dress|belt|フリル|袖|sleeve|hem|tie|scarf|necktie|ネクタイ|マフラー|服|衣装|shirt|jacket)/i.test(n);
      const isArm = /(腕|ひじ|arm|elbow)/i.test(n) && !/(捩|twist|補助)/i.test(n);
      const isHead = n === '頭' || low === 'head';

      let kind: JellySnakeNode['kind'] | null = null;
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

      const node: JellySnakeNode = {
        bone,
        restPos: bone.position.clone(),
        angle: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        kind,
        side,
        chainDepth: 0,
        phaseSalt: (idxCounter++ * 0.6180339) % (Math.PI * 2),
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
      while (p && depth < 12) {
        depth++;
        p = p.parentNode;
      }
      node.chainDepth = depth;
    }

    this.nodes.sort((a, b) => a.chainDepth - b.chainDepth);
  }

  resetOscillators() {
    this.snakePhase = 0;
    this.motionEnergy = 0;
    this.chestDispL.set(0, 0, 0);
    this.chestVelL.set(0, 0, 0);
    this.chestDispR.set(0, 0, 0);
    this.chestVelR.set(0, 0, 0);
    this.chestWaveL.set(0, 0, 0);
    this.chestWaveR.set(0, 0, 0);

    this.hipDispL.set(0, 0, 0);
    this.hipVelL.set(0, 0, 0);
    this.hipDispR.set(0, 0, 0);
    this.hipVelR.set(0, 0, 0);
    this.hipWaveL.set(0, 0, 0);
    this.hipWaveR.set(0, 0, 0);

    this.thighDispL.set(0, 0, 0);
    this.thighVelL.set(0, 0, 0);
    this.thighDispR.set(0, 0, 0);
    this.thighVelR.set(0, 0, 0);
    this.bellyDisp.set(0, 0, 0);
    this.bellyVel.set(0, 0, 0);

    this.smoothChestVel.set(0, 0, 0);
    this.smoothHipVel.set(0, 0, 0);
    this.prevChestVel.set(0, 0, 0);
    this.prevHipVel.set(0, 0, 0);
    this.stepShockL = 0;
    this.stepShockR = 0;

    for (const n of this.nodes) {
      n.angle.set(0, 0, 0);
      n.angVel.set(0, 0, 0);
    }
  }

  clearShaderUniforms(uniforms: JiggleShaderUniforms, clearTissueToo = false) {
    uniforms.uJellyWaveA.value.set(0, 0, 0, 0);
    uniforms.uJellyWaveB.value.set(0, 0, 0, 0);
    if (clearTissueToo) {
      uniforms.uChestOffsetL.value.set(0, 0, 0);
      uniforms.uChestOffsetR.value.set(0, 0, 0);
      uniforms.uChestOffset.value.set(0, 0, 0);
      uniforms.uChestWaveL.value.set(0, 0, 0);
      uniforms.uChestWaveR.value.set(0, 0, 0);
      uniforms.uHipOffsetL.value.set(0, 0, 0);
      uniforms.uHipOffsetR.value.set(0, 0, 0);
      uniforms.uHipOffset.value.set(0, 0, 0);
      uniforms.uHipWaveL.value.set(0, 0, 0);
      uniforms.uHipWaveR.value.set(0, 0, 0);
      uniforms.uThighOffsetL.value.set(0, 0, 0);
      uniforms.uThighOffsetR.value.set(0, 0, 0);
      uniforms.uBellyOffset.value.set(0, 0, 0);
      uniforms.uUseVertexChest.value = 0;
      uniforms.uUseVertexHip.value = 0;
      uniforms.uUseVertexThigh.value = 0;
      uniforms.uUseVertexBelly.value = 0;
      uniforms.uZZZSquashVolume.value.set(0, 0, 1, 0);
    }
  }

  setExternalHoldDrive(active: boolean, zone: TapJiggleZone, dx: number, dy: number, dz: number, yaw = 0) {
    this.holdDriveActive = active;
    this.holdDriveZone = zone;
    this.holdDriveX = THREE.MathUtils.clamp(dx, -22, 22);
    this.holdDriveY = THREE.MathUtils.clamp(dy, -22, 22);
    this.holdDriveZ = THREE.MathUtils.clamp(dz, -22, 22);
    this.holdDriveYaw = THREE.MathUtils.clamp(yaw, -18, 18);
  }

  injectImpulse(target: TapJiggleZone = 'all', strength = 1.0) {
    const s = THREE.MathUtils.clamp(strength, 0.2, 2.5);
    this.motionEnergy = Math.min(2.2, this.motionEnergy + 0.85 * s);

    if (target === 'all' || target === 'chest' || target === 'chest_l') {
      this.chestVelL.y -= 0.16 * s;
      this.chestVelL.z += 0.14 * s;
      this.chestVelL.x -= 0.05 * s;
    }
    if (target === 'all' || target === 'chest' || target === 'chest_r') {
      this.chestVelR.y -= 0.16 * s;
      this.chestVelR.z += 0.14 * s;
      this.chestVelR.x += 0.05 * s;
    }
    if (target === 'all' || target === 'hips' || target === 'ass_l') {
      this.hipVelL.y -= 0.15 * s;
      this.hipVelL.z -= 0.14 * s;
      this.hipVelL.x -= 0.07 * s;
    }
    if (target === 'all' || target === 'hips' || target === 'ass_r') {
      this.hipVelR.y -= 0.15 * s;
      this.hipVelR.z -= 0.14 * s;
      this.hipVelR.x += 0.07 * s;
    }
    if (target === 'all' || target === 'thigh_l') this.thighVelL.y -= 0.14 * s;
    if (target === 'all' || target === 'thigh_r') this.thighVelR.y -= 0.14 * s;
    if (target === 'all' || target === 'belly') this.bellyVel.z += 0.10 * s;

    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      if (node.kind === 'skirt') {
        node.angVel.x -= (1.1 + node.chainDepth * 0.45) * s;
        node.angVel.z += Math.sin(node.phaseSalt + this.snakePhase) * 1.4 * s;
      } else if (node.kind === 'hair') {
        node.angVel.z += Math.cos(node.phaseSalt + this.snakePhase) * 1.25 * s;
      } else if (node.kind === 'chest' && (target === 'all' || target === 'chest' || target === 'chest_l' || target === 'chest_r')) {
        node.angVel.x += 2.2 * s;
      } else if (node.kind === 'hip' && (target === 'all' || target === 'hips' || target === 'ass_l' || target === 'ass_r')) {
        node.angVel.x -= 2.1 * s;
      }
    }
  }

  update(
    rawDt: number,
    config: JellySnakePhysicsConfig,
    uniforms: JiggleShaderUniforms,
    modelHeight: number,
    deferMatrixSync = false,
    blendWithClassic = false
  ) {
    if (!config.enabled) {
      this.clearShaderUniforms(uniforms, !blendWithClassic);
      return;
    }

    const dt = Math.min(Math.max(rawDt, 0.001), 0.045);
    const hScale = Math.max(0.25, modelHeight * 0.60241);

    // Advance slow smooth serpentine U-wave phase (strictly smooth & fluid, never jittery)
    const waveHz = THREE.MathUtils.clamp(config.snakeWaveSpeed, 0.15, 1.80);
    this.snakePhase = (this.snakePhase + dt * waveHz * Math.PI * 2) % (Math.PI * 200);

    // Read current torso bone positions & orientations
    if (this.chestRefBone) {
      readWorldPosAndQuat(this.chestRefBone.matrixWorld, _chestWorldPos, _chestWorldQuat);
    } else if (this.rootRef) {
      readWorldPosAndQuat(this.rootRef.matrixWorld, _chestWorldPos, _chestWorldQuat);
      _chestWorldPos.y += 1.15 * hScale;
    } else {
      _chestWorldPos.set(0, 1.15 * hScale, 0);
      _chestWorldQuat.identity();
    }

    if (this.hipRefBone) {
      readWorldPosAndQuat(this.hipRefBone.matrixWorld, _hipWorldPos, _hipWorldQuat);
    } else if (this.rootRef) {
      readWorldPosAndQuat(this.rootRef.matrixWorld, _hipWorldPos, _hipWorldQuat);
      _hipWorldPos.y += 0.85 * hScale;
    } else {
      _hipWorldPos.set(0, 0.85 * hScale, 0);
      _hipWorldQuat.identity();
    }

    if (this.rootRef) {
      const re = this.rootRef.matrixWorld.elements;
      _rootPos.set(re[12], re[13], re[14]);
    } else {
      _rootPos.set(0, 0, 0);
    }

    const curThighY_L = this.leftThighBone ? this.leftThighBone.matrixWorld.elements[13] : _hipWorldPos.y - 0.18 * hScale;
    const curThighY_R = this.rightThighBone ? this.rightThighBone.matrixWorld.elements[13] : _hipWorldPos.y - 0.18 * hScale;

    if (!this.initialized) {
      this.prevChestPos.copy(_chestWorldPos);
      this.prevHipPos.copy(_hipWorldPos);
      this.prevRootPos.copy(_rootPos);
      this.prevChestQuat.copy(_chestWorldQuat);
      this.prevHipQuat.copy(_hipWorldQuat);
      this.prevThighY_L = curThighY_L;
      this.prevThighY_R = curThighY_R;
      this.initialized = true;
      this.timeDiscontinuity = false;
    } else if (this.timeDiscontinuity || _rootPos.distanceToSquared(this.prevRootPos) > 0.65) {
      this.prevChestPos.copy(_chestWorldPos);
      this.prevHipPos.copy(_hipWorldPos);
      this.prevRootPos.copy(_rootPos);
      this.prevChestQuat.copy(_chestWorldQuat);
      this.prevHipQuat.copy(_hipWorldQuat);
      this.prevThighY_L = curThighY_L;
      this.prevThighY_R = curThighY_R;
      this.smoothChestVel.set(0, 0, 0);
      this.smoothHipVel.set(0, 0, 0);
      this.prevChestVel.set(0, 0, 0);
      this.prevHipVel.set(0, 0, 0);
      this.timeDiscontinuity = false;
    }

    const invDt = 1 / dt;
    const invH = 1 / hScale;

    _rawVel.subVectors(_chestWorldPos, this.prevChestPos).multiplyScalar(invDt * invH);
    this.prevChestPos.copy(_chestWorldPos);
    const velAlpha = 1 - Math.exp(-16 * dt);
    this.smoothChestVel.lerp(_rawVel, velAlpha);
    _rawAccel.subVectors(this.smoothChestVel, this.prevChestVel).multiplyScalar(invDt);
    this.prevChestVel.copy(this.smoothChestVel);
    _invQuat.copy(_chestWorldQuat).invert();
    _rawAccel.applyQuaternion(_invQuat);
    const chestAccelX = THREE.MathUtils.clamp(_rawAccel.x, -26, 26);
    const chestAccelY = THREE.MathUtils.clamp(_rawAccel.y, -28, 28);
    const chestAccelZ = THREE.MathUtils.clamp(_rawAccel.z, -26, 26);

    _rawVel.subVectors(_hipWorldPos, this.prevHipPos).multiplyScalar(invDt * invH);
    this.prevHipPos.copy(_hipWorldPos);
    this.smoothHipVel.lerp(_rawVel, velAlpha);
    _rawAccel.subVectors(this.smoothHipVel, this.prevHipVel).multiplyScalar(invDt);
    this.prevHipVel.copy(this.smoothHipVel);
    _invQuat.copy(_hipWorldQuat).invert();
    _rawAccel.applyQuaternion(_invQuat);
    const hipAccelX = THREE.MathUtils.clamp(_rawAccel.x, -26, 26);
    const hipAccelY = THREE.MathUtils.clamp(_rawAccel.y, -28, 28);
    const hipAccelZ = THREE.MathUtils.clamp(_rawAccel.z, -26, 26);

    // Step foot impact detection
    const thighVelL = (curThighY_L - this.prevThighY_L) * invDt * invH;
    const thighVelR = (curThighY_R - this.prevThighY_R) * invDt * invH;
    this.prevThighY_L = curThighY_L;
    this.prevThighY_R = curThighY_R;
    if (thighVelL < -0.5) this.stepShockL = Math.min(2.0, this.stepShockL + Math.abs(thighVelL) * 0.25);
    if (thighVelR < -0.5) this.stepShockR = Math.min(2.0, this.stepShockR + Math.abs(thighVelR) * 0.25);
    this.stepShockL *= Math.exp(-6.5 * dt);
    this.stepShockR *= Math.exp(-6.5 * dt);

    // Spin whip detection
    _invQuat.copy(this.prevChestQuat).invert();
    _deltaQuat.multiplyQuaternions(_chestWorldQuat, _invQuat);
    if (_deltaQuat.w < 0) _deltaQuat.set(-_deltaQuat.x, -_deltaQuat.y, -_deltaQuat.z, -_deltaQuat.w);
    this.prevChestQuat.copy(_chestWorldQuat);
    const spinYaw = THREE.MathUtils.clamp(2 * _deltaQuat.y * invDt, -14, 14);
    this.prevHipQuat.copy(_hipWorldQuat);
    this.prevRootPos.copy(_rootPos);

    _localGrav.copy(_worldUp).multiplyScalar(-9.81).applyQuaternion(_invQuat);

    // Smooth energy follower drives serpentine wave intensity organically
    const speedMag =
      this.smoothChestVel.length() +
      this.smoothHipVel.length() +
      Math.abs(spinYaw) * 0.28 +
      (this.stepShockL + this.stepShockR) * 0.45;
    const targetEnergy = THREE.MathUtils.clamp(
      config.ambientDriftWave * 0.52 + speedMag * 0.42 * config.motionSensitivity,
      0.08,
      2.25
    );
    const energyAlpha = 1 - Math.exp(-4.2 * dt);
    this.motionEnergy += (targetEnergy - this.motionEnergy) * energyAlpha;

    // Slow elastic gelatin frequency & damping
    const softness = THREE.MathUtils.clamp(config.jellySoftness, 0.0, 2.5);
    const bounce = THREE.MathUtils.clamp(config.jellyBounciness, 0.0, 2.5);
    const baseOmega = THREE.MathUtils.clamp(11.5 / (1.0 + softness * 0.36), 4.6, 13.5);
    const baseZeta = THREE.MathUtils.clamp(config.jellyDamping, 0.05, 0.85);
    const sens = THREE.MathUtils.clamp(config.motionSensitivity, 0.0, 2.5);

    const parts = config.parts ?? DEFAULT_ZZZ_PART_OVERRIDES;
    const chestGain = parts.boobs.enabled ? config.chestJellyBounce * bounce * parts.boobs.intensity : 0;
    const gluteGain = parts.ass.enabled ? config.gluteJellyBounce * bounce * parts.ass.intensity : 0;
    const thighBellyGain =
      (parts.thighs.enabled || parts.belly.enabled)
        ? config.thighBellyJelly * bounce * ((parts.thighs.intensity + parts.belly.intensity) * 0.5)
        : 0;
    const skirtGain = parts.skirt.enabled ? config.skirtWaveFlow * parts.skirt.intensity : 0;
    const hairGain = parts.hair.enabled ? config.hairSnakeFlow * parts.hair.intensity : 0;
    const armGain = parts.arms.enabled ? 0.45 * bounce * parts.arms.intensity : 0;
    const headGain = parts.head.enabled ? 0.35 * bounce * parts.head.intensity : 0;

    const uAmp = THREE.MathUtils.clamp(config.snakeWaveAmp, 0.0, 2.5);
    const uLen = THREE.MathUtils.clamp(config.snakeWaveLength, 0.3, 2.5);
    const subSteps = Math.min(this.perfSubstepCap, dt > 0.025 ? 2 : 1);
    const h = dt / subSteps;

    // Precompute touch hold force
    const holdX = this.holdDriveActive ? this.holdDriveX : 0;
    const holdY = this.holdDriveActive ? this.holdDriveY : 0;
    const holdZ = this.holdDriveActive ? this.holdDriveZ : 0;

    for (let sIdx = 0; sIdx < subSteps; sIdx++) {
      // 1. Slow Serpentine U-Wave + Gelatin Chain Solver
      for (let i = 0; i < this.nodes.length; i++) {
        const node = this.nodes[i];
        let gain = 0;
        let omega = baseOmega;
        let zeta = baseZeta;
        let maxRad = 0.52;

        if (node.kind === 'skirt') {
          gain = skirtGain * (0.95 + node.chainDepth * 0.25);
          omega = baseOmega * (0.62 / (1.0 + node.chainDepth * 0.14));
          zeta = Math.max(0.07, baseZeta * 0.85);
          maxRad = 0.58 + node.chainDepth * 0.15;
        } else if (node.kind === 'hair') {
          gain = hairGain * (0.9 + node.chainDepth * 0.25);
          omega = baseOmega * (0.64 / (1.0 + node.chainDepth * 0.14));
          zeta = Math.max(0.07, baseZeta * 0.88);
          maxRad = 0.56 + node.chainDepth * 0.15;
        } else if (node.kind === 'chest') {
          gain = chestGain * 0.92;
          omega = baseOmega * 0.96;
          maxRad = 0.50;
        } else if (node.kind === 'hip') {
          gain = gluteGain * 0.90;
          omega = baseOmega * 0.92;
          maxRad = 0.46;
        } else if (node.kind === 'arm') {
          gain = armGain;
          omega = baseOmega * 0.85;
          zeta = Math.max(0.16, baseZeta * 1.25);
          maxRad = 0.22;
        } else if (node.kind === 'head') {
          gain = headGain;
          omega = baseOmega * 0.9;
          zeta = Math.max(0.20, baseZeta * 1.35);
          maxRad = 0.16;
        }

        if (gain <= 0.002) {
          node.angle.multiplyScalar(Math.exp(-12 * h));
          node.angVel.multiplyScalar(Math.exp(-12 * h));
          continue;
        }

        // Smooth traveling U-wave (phase-shifted down bone chain depth)
        const chainPhase = this.snakePhase - node.chainDepth * 1.08 * uLen + node.phaseSalt * 0.5;
        const uSine = Math.sin(chainPhase);
        const uCosine = Math.cos(chainPhase * 0.5 + node.chainDepth * 0.65);

        const isChain = node.kind === 'skirt' || node.kind === 'hair';
        const waveScale = isChain ? uAmp * this.motionEnergy * 0.16 * gain : uAmp * this.motionEnergy * 0.032 * gain;

        // Parent velocity carry-over for sinuous whip
        const pVelX = node.parentNode ? node.parentNode.angVel.x * 0.38 : 0;
        const pVelZ = node.parentNode ? node.parentNode.angVel.z * 0.38 : 0;

        const isHipNode = node.kind === 'hip';
        const ax = isHipNode ? hipAccelX : chestAccelX;
        const ay = isHipNode ? hipAccelY : chestAccelY;
        const az = isHipNode ? hipAccelZ : chestAccelZ;
        const sideSign = node.side !== 0 ? node.side : 1;

        const extPitch =
          ((ay - (_localGrav.y + 9.81 * config.gravityJigglePull)) * 0.85 + az * 0.85) * sens * gain * 0.72 +
          pVelX +
          (this.holdDriveActive ? (-holdY + holdZ) * 0.55 * gain : 0);

        const extRoll =
          (-ax * 0.95 + spinYaw * 0.45 * sideSign) * sens * gain * 0.75 +
          pVelZ +
          (this.holdDriveActive ? holdX * 0.45 * gain : 0);

        // Target equilibrium incorporates the smooth traveling U-curve!
        const targetX =
          (node.kind === 'skirt' ? -0.05 * config.skirtRadialFlare : 0) +
          uCosine * waveScale * (node.kind === 'skirt' ? 0.75 : 0.45);
        const targetY = uSine * waveScale * 0.38 * sideSign;
        const targetZ = uSine * waveScale * (isChain ? 1.15 : 0.55);

        stepJellyAxis(node.angle, node.angVel, 'x', targetX, omega, zeta, extPitch, maxRad, h);
        stepJellyAxis(node.angle, node.angVel, 'y', targetY, omega * 0.9, zeta, 0, maxRad * 0.75, h);
        stepJellyAxis(node.angle, node.angVel, 'z', targetZ, omega * 0.92, zeta, extRoll, maxRad, h);

        if (node.kind === 'skirt' && config.skirtRadialFlare > 0.02) {
          const legFloor = -0.10 * config.skirtRadialFlare;
          if (node.angle.x < legFloor) {
            node.angle.x = legFloor;
            if (node.angVel.x < 0) node.angVel.x *= 0.15;
          }
        }
      }

      // 2. Slow Gelatinous Soft-Tissue Oscillators (Boobs, Ass, Thighs, Belly)
      const scalePos = 0.0092 * hScale;
      const chestCap = 0.054 * hScale;
      const hipCap = 0.058 * hScale;
      const thighCap = 0.036 * hScale;
      const bellyCap = 0.028 * hScale;

      if (chestGain > 0.002) {
        const eff = Math.min(2.8, chestGain * sens) * scalePos;
        const sagY = -0.0062 * hScale * config.gravityJigglePull * Math.min(1.6, chestGain);
        const slowWaveY = Math.sin(this.snakePhase) * 0.0032 * hScale * uAmp * this.motionEnergy * Math.min(1.4, chestGain);
        const slowWaveX = Math.cos(this.snakePhase * 0.5) * 0.0020 * hScale * uAmp * this.motionEnergy * Math.min(1.4, chestGain);

        const activeHoldC =
          this.holdDriveActive &&
          (this.holdDriveZone === 'all' || this.holdDriveZone === 'chest' || this.holdDriveZone === 'chest_l' || this.holdDriveZone === 'chest_r');
        const hL = activeHoldC && this.holdDriveZone !== 'chest_r' ? 1 : 0;
        const hR = activeHoldC && this.holdDriveZone !== 'chest_l' ? 1 : 0;

        stepJellyAxis(this.chestDispL, this.chestVelL, 'x', slowWaveX, baseOmega, baseZeta, (-chestAccelX + holdX * hL) * eff, chestCap * 0.75, h);
        stepJellyAxis(this.chestDispL, this.chestVelL, 'y', sagY + slowWaveY, baseOmega * 0.94, baseZeta, (-chestAccelY + holdY * hL) * eff, chestCap, h);
        stepJellyAxis(this.chestDispL, this.chestVelL, 'z', 0, baseOmega, baseZeta, (-chestAccelZ + holdZ * hL) * eff, chestCap * 0.85, h);

        stepJellyAxis(this.chestDispR, this.chestVelR, 'x', -slowWaveX, baseOmega, baseZeta, (-chestAccelX + holdX * hR) * eff, chestCap * 0.75, h);
        stepJellyAxis(this.chestDispR, this.chestVelR, 'y', sagY - slowWaveY * 0.75, baseOmega * 0.94, baseZeta, (-chestAccelY + holdY * hR) * eff, chestCap, h);
        stepJellyAxis(this.chestDispR, this.chestVelR, 'z', 0, baseOmega, baseZeta, (-chestAccelZ + holdZ * hR) * eff, chestCap * 0.85, h);

        this.chestWaveL.copy(this.chestDispL).multiplyScalar(0.34);
        this.chestWaveR.copy(this.chestDispR).multiplyScalar(0.34);
      } else {
        this.chestDispL.multiplyScalar(Math.exp(-14 * h));
        this.chestDispR.multiplyScalar(Math.exp(-14 * h));
        this.chestWaveL.multiplyScalar(Math.exp(-14 * h));
        this.chestWaveR.multiplyScalar(Math.exp(-14 * h));
      }

      if (gluteGain > 0.002) {
        const eff = Math.min(2.8, gluteGain * sens) * scalePos;
        const sagY = -0.0055 * hScale * config.gravityJigglePull * Math.min(1.6, gluteGain);
        const slowWaveX = Math.sin(this.snakePhase + 0.8) * 0.0030 * hScale * uAmp * this.motionEnergy * Math.min(1.4, gluteGain);
        const slowWaveY = Math.cos(this.snakePhase + 0.4) * 0.0026 * hScale * uAmp * this.motionEnergy * Math.min(1.4, gluteGain);

        const activeHoldH =
          this.holdDriveActive &&
          (this.holdDriveZone === 'all' || this.holdDriveZone === 'hips' || this.holdDriveZone === 'ass_l' || this.holdDriveZone === 'ass_r');
        const hL = activeHoldH && this.holdDriveZone !== 'ass_r' ? 1 : 0;
        const hR = activeHoldH && this.holdDriveZone !== 'ass_l' ? 1 : 0;

        stepJellyAxis(this.hipDispL, this.hipVelL, 'x', slowWaveX, baseOmega * 0.92, baseZeta, (-hipAccelX + holdX * hL) * eff, hipCap * 0.78, h);
        stepJellyAxis(this.hipDispL, this.hipVelL, 'y', sagY + slowWaveY, baseOmega * 0.90, baseZeta, (-hipAccelY + holdY * hL + this.stepShockL * 3.5) * eff, hipCap, h);
        stepJellyAxis(this.hipDispL, this.hipVelL, 'z', 0, baseOmega * 0.95, baseZeta, (-hipAccelZ + holdZ * hL) * eff, hipCap * 0.85, h);

        stepJellyAxis(this.hipDispR, this.hipVelR, 'x', slowWaveX * 0.9, baseOmega * 0.92, baseZeta, (-hipAccelX + holdX * hR) * eff, hipCap * 0.78, h);
        stepJellyAxis(this.hipDispR, this.hipVelR, 'y', sagY - slowWaveY * 0.8, baseOmega * 0.90, baseZeta, (-hipAccelY + holdY * hR + this.stepShockR * 3.5) * eff, hipCap, h);
        stepJellyAxis(this.hipDispR, this.hipVelR, 'z', 0, baseOmega * 0.95, baseZeta, (-hipAccelZ + holdZ * hR) * eff, hipCap * 0.85, h);

        this.hipWaveL.copy(this.hipDispL).multiplyScalar(0.32);
        this.hipWaveR.copy(this.hipDispR).multiplyScalar(0.32);
      } else {
        this.hipDispL.multiplyScalar(Math.exp(-14 * h));
        this.hipDispR.multiplyScalar(Math.exp(-14 * h));
        this.hipWaveL.multiplyScalar(Math.exp(-14 * h));
        this.hipWaveR.multiplyScalar(Math.exp(-14 * h));
      }

      if (thighBellyGain > 0.002) {
        const eff = Math.min(2.6, thighBellyGain * sens) * scalePos * 0.85;
        stepJellyAxis(this.thighDispL, this.thighVelL, 'x', 0, baseOmega, baseZeta, (-hipAccelX + this.stepShockL * 3.2) * eff, thighCap, h);
        stepJellyAxis(this.thighDispL, this.thighVelL, 'y', 0, baseOmega, baseZeta, (-hipAccelY + this.stepShockL * 5.2) * eff, thighCap, h);
        stepJellyAxis(this.thighDispL, this.thighVelL, 'z', 0, baseOmega, baseZeta, -hipAccelZ * eff, thighCap, h);

        stepJellyAxis(this.thighDispR, this.thighVelR, 'x', 0, baseOmega, baseZeta, (-hipAccelX - this.stepShockR * 3.2) * eff, thighCap, h);
        stepJellyAxis(this.thighDispR, this.thighVelR, 'y', 0, baseOmega, baseZeta, (-hipAccelY + this.stepShockR * 5.2) * eff, thighCap, h);
        stepJellyAxis(this.thighDispR, this.thighVelR, 'z', 0, baseOmega, baseZeta, -hipAccelZ * eff, thighCap, h);

        const bellyWaveZ = Math.sin(this.snakePhase) * 0.0045 * hScale * Math.min(1.5, thighBellyGain);
        stepJellyAxis(this.bellyDisp, this.bellyVel, 'x', 0, baseOmega * 0.88, baseZeta, -chestAccelX * eff, bellyCap, h);
        stepJellyAxis(this.bellyDisp, this.bellyVel, 'y', 0, baseOmega * 0.88, baseZeta, -chestAccelY * eff, bellyCap, h);
        stepJellyAxis(this.bellyDisp, this.bellyVel, 'z', bellyWaveZ, baseOmega * 0.88, baseZeta, -chestAccelZ * eff, bellyCap, h);
      } else {
        this.thighDispL.multiplyScalar(Math.exp(-14 * h));
        this.thighDispR.multiplyScalar(Math.exp(-14 * h));
        this.bellyDisp.multiplyScalar(Math.exp(-14 * h));
      }
    }

    // 3. Apply solved serpentine + jelly bone rotations
    const boneBlendScale = blendWithClassic ? 0.68 : 1.0;
    let springNodeChanged = false;
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const rx = node.angle.x * boneBlendScale;
      const ry = node.angle.y * boneBlendScale;
      const rz = node.angle.z * boneBlendScale;
      if (Math.abs(rx) > 1e-4 || Math.abs(ry) > 1e-4 || Math.abs(rz) > 1e-4) {
        _jellyEuler.set(rx, ry, rz, 'YXZ');
        _jellyQuat.setFromEuler(_jellyEuler);
        node.bone.quaternion.multiply(_jellyQuat);
        if (!blendWithClassic) {
          node.bone.position.copy(node.restPos);
        }
        springNodeChanged = true;
      }
    }

    if (!deferMatrixSync && springNodeChanged) {
      for (let i = 0; i < this.nodes.length; i++) {
        const b = this.nodes[i].bone;
        b.updateMatrix();
        if (b.parent) b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
        else b.matrixWorld.copy(b.matrix);
      }
    }

    // 4. Push GPU Soft-Tissue + Serpentine Skirt/Cloth U-Wave Uniforms
    if (!blendWithClassic) {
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

      uniforms.uUseVertexChest.value = parts.boobs.enabled ? (this.hasChestBones ? 0.52 : 1.0) : 0.0;
      uniforms.uUseVertexHip.value = parts.ass.enabled ? (this.hasHipBones ? 0.52 : 1.0) : 0.0;
      uniforms.uUseVertexThigh.value = parts.thighs.enabled ? 1.0 : 0.0;
      uniforms.uUseVertexBelly.value = parts.belly.enabled ? 1.0 : 0.0;

      uniforms.uZZZSquashVolume.value.set(
        config.squashVolumeBulge,
        config.squashVolumeBulge * 0.9,
        Math.max(0.75, config.skirtRadialFlare),
        config.gravityJigglePull
      );
    } else {
      uniforms.uChestOffsetL.value.addScaledVector(this.chestDispL, 0.55);
      uniforms.uChestOffsetR.value.addScaledVector(this.chestDispR, 0.55);
      uniforms.uChestWaveL.value.addScaledVector(this.chestWaveL, 0.55);
      uniforms.uChestWaveR.value.addScaledVector(this.chestWaveR, 0.55);
      uniforms.uHipOffsetL.value.addScaledVector(this.hipDispL, 0.55);
      uniforms.uHipOffsetR.value.addScaledVector(this.hipDispR, 0.55);
      uniforms.uHipWaveL.value.addScaledVector(this.hipWaveL, 0.55);
      uniforms.uHipWaveR.value.addScaledVector(this.hipWaveR, 0.55);
      uniforms.uThighOffsetL.value.addScaledVector(this.thighDispL, 0.55);
      uniforms.uThighOffsetR.value.addScaledVector(this.thighDispR, 0.55);
      uniforms.uBellyOffset.value.addScaledVector(this.bellyDisp, 0.55);

      if (parts.boobs.enabled) uniforms.uUseVertexChest.value = Math.max(uniforms.uUseVertexChest.value, 0.45);
      if (parts.ass.enabled) uniforms.uUseVertexHip.value = Math.max(uniforms.uUseVertexHip.value, 0.45);
      if (parts.thighs.enabled) uniforms.uUseVertexThigh.value = Math.max(uniforms.uUseVertexThigh.value, 0.65);
      if (parts.belly.enabled) uniforms.uUseVertexBelly.value = Math.max(uniforms.uUseVertexBelly.value, 0.65);
    }

    // Cloth / Skirt Serpentine U-Wave & Gelatin Squish Shader Uniforms
    const clothEnergy = Math.min(2.2, 0.45 + this.motionEnergy * 0.72);
    const clothWaveAmp = parts.skirt.enabled
      ? (config.skirtWaveFlow * 0.65 + config.clothJellyRipple * 0.35) * uAmp * clothEnergy * 0.015
      : config.clothJellyRipple * uAmp * clothEnergy * 0.008;
    const jellySquishAmp = (config.jellyBounciness * 0.5 + config.squashVolumeBulge * 0.5) * clothEnergy * 0.011;
    const clothJellyRippleAmt = config.clothJellyRipple * clothEnergy * 0.012;
    const uBendStrength = config.snakeWaveAmp * config.skirtRadialFlare * 0.011;
    const bodyJellyRipple = (config.jellySoftness * 0.5 + config.jellyBounciness * 0.5) * clothEnergy * 0.006;

    uniforms.uJellyWaveA.value.set(
      this.snakePhase,
      clothWaveAmp,
      uLen,
      jellySquishAmp
    );
    uniforms.uJellyWaveB.value.set(
      clothJellyRippleAmt,
      uBendStrength,
      bodyJellyRipple,
      1.0
    );
  }
}
