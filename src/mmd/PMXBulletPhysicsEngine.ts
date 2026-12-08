import * as THREE from 'three';
import {
  JigglePartToggles,
  LoadedMMDModel,
  PMXBulletPhysicsConfig,
  PMXBulletPresetId,
  PMXJointData,
  PMXRigidBodyData,
  TapJiggleZone,
} from '../types';
import { JiggleShaderUniforms } from './ShaderLibrary';
import { isBreastBone, isGluteBone } from './PMXParser';
import {
  clonePartOverrides,
  createZZZPresetConfig,
  DEFAULT_ZZZ_PART_OVERRIDES,
  ZZZPhysicsEngine,
} from './ZZZPhysicsEngine';

export const PMX_BULLET_PRESETS: Record<
  PMXBulletPresetId,
  {
    label: string;
    summary: string;
    values: Omit<PMXBulletPhysicsConfig, 'enabled' | 'presetId' | 'parts'>;
  }
> = {
  pc_mmd_faithful: {
    label: 'PC MMD Faithful',
    summary: 'Exact MikuMikuDance Bullet balance: crisp skirt-vs-leg collision, natural gravity & hair flow.',
    values: {
      substeps: 3,
      gravity: 9.8,
      globalStiffness: 1.0,
      linearDamping: 0.36,
      angularDamping: 0.48,
      colliderMargin: 1.12,
      floorColliderY: 0.02,
      skirtStiffnessScale: 1.05,
      hairStiffnessScale: 1.0,
      tailStiffnessScale: 0.95,
      maxAngularVelocity: 14.0,
      jointCompliance: 0.12,
      teleportResetDist: 0.85,
      windStrength: 0.15,
      hybridSoftTissueScale: 1.0,
    },
  },
  silk_skirt_flow: {
    label: 'Silk Skirt & Hair',
    summary: 'Softer fabric springs & lighter damping for wide sweeping dresses and twin-tails.',
    values: {
      substeps: 3,
      gravity: 8.6,
      globalStiffness: 0.78,
      linearDamping: 0.24,
      angularDamping: 0.34,
      colliderMargin: 1.16,
      floorColliderY: 0.02,
      skirtStiffnessScale: 0.72,
      hairStiffnessScale: 0.76,
      tailStiffnessScale: 0.72,
      maxAngularVelocity: 17.5,
      jointCompliance: 0.22,
      teleportResetDist: 0.95,
      windStrength: 0.28,
      hybridSoftTissueScale: 1.15,
    },
  },
  strict_anti_clip: {
    label: 'Strict Anti-Clip',
    summary: 'Extra capsule margin (1.35x) & 4 substeps to keep legs out of tight skirts on high kicks.',
    values: {
      substeps: 4,
      gravity: 10.6,
      globalStiffness: 1.32,
      linearDamping: 0.44,
      angularDamping: 0.56,
      colliderMargin: 1.35,
      floorColliderY: 0.03,
      skirtStiffnessScale: 1.35,
      hairStiffnessScale: 1.15,
      tailStiffnessScale: 1.15,
      maxAngularVelocity: 12.5,
      jointCompliance: 0.06,
      teleportResetDist: 0.75,
      windStrength: 0.1,
      hybridSoftTissueScale: 1.0,
    },
  },
  windy_idol: {
    label: 'Stage Breeze Idol',
    summary: 'Concert fan gust lifts ribbons, hair ends, cape, and pleated skirts dynamically.',
    values: {
      substeps: 3,
      gravity: 8.8,
      globalStiffness: 0.88,
      linearDamping: 0.26,
      angularDamping: 0.36,
      colliderMargin: 1.18,
      floorColliderY: 0.02,
      skirtStiffnessScale: 0.85,
      hairStiffnessScale: 0.82,
      tailStiffnessScale: 0.78,
      maxAngularVelocity: 18.0,
      jointCompliance: 0.18,
      teleportResetDist: 0.9,
      windStrength: 0.95,
      hybridSoftTissueScale: 1.1,
    },
  },
  zero_bounce_rigid: {
    label: 'Studio Crisp',
    summary: 'High-damped, ultra-clean follow-through with minimal overshoot on sharp stop poses.',
    values: {
      substeps: 3,
      gravity: 10.4,
      globalStiffness: 1.65,
      linearDamping: 0.62,
      angularDamping: 0.72,
      colliderMargin: 1.22,
      floorColliderY: 0.02,
      skirtStiffnessScale: 1.5,
      hairStiffnessScale: 1.45,
      tailStiffnessScale: 1.45,
      maxAngularVelocity: 10.0,
      jointCompliance: 0.05,
      teleportResetDist: 0.65,
      windStrength: 0.0,
      hybridSoftTissueScale: 0.75,
    },
  },
};

export function createPMXBulletPresetConfig(
  presetId: PMXBulletPresetId,
  partsOverride?: JigglePartToggles,
  enabled = true
): PMXBulletPhysicsConfig {
  const preset = PMX_BULLET_PRESETS[presetId] ?? PMX_BULLET_PRESETS.pc_mmd_faithful;
  return {
    enabled,
    presetId,
    ...preset.values,
    parts: clonePartOverrides(partsOverride ?? DEFAULT_ZZZ_PART_OVERRIDES),
  };
}

export const DEFAULT_PMX_BULLET_CONFIG: PMXBulletPhysicsConfig =
  createPMXBulletPresetConfig('pc_mmd_faithful', DEFAULT_ZZZ_PART_OVERRIDES, true);

const clamp = THREE.MathUtils.clamp;
function finiteOr(v: unknown, fb: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fb;
}

export function sanitizePMXBulletConfig(
  raw: Partial<PMXBulletPhysicsConfig> | null | undefined,
  fallback: PMXBulletPhysicsConfig = DEFAULT_PMX_BULLET_CONFIG
): PMXBulletPhysicsConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback, parts: clonePartOverrides(fallback.parts) };
  }
  const presetId: PMXBulletPresetId =
    raw.presetId && raw.presetId in PMX_BULLET_PRESETS
      ? (raw.presetId as PMXBulletPresetId)
      : fallback.presetId;

  const baseParts = clonePartOverrides(fallback.parts);
  if (raw.parts && typeof raw.parts === 'object') {
    (Object.keys(baseParts) as (keyof JigglePartToggles)[]).forEach((k) => {
      const rp = raw.parts?.[k];
      if (rp && typeof rp === 'object') {
        baseParts[k] = {
          enabled: typeof rp.enabled === 'boolean' ? rp.enabled : baseParts[k].enabled,
          intensity: clamp(finiteOr(rp.intensity, baseParts[k].intensity), 0.2, 2.0),
          locked: Boolean(rp.locked),
        };
      }
    });
  }

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    presetId,
    substeps: Math.round(clamp(finiteOr(raw.substeps, fallback.substeps), 1, 6)),
    gravity: clamp(finiteOr(raw.gravity, fallback.gravity), 0, 25),
    globalStiffness: clamp(finiteOr(raw.globalStiffness, fallback.globalStiffness), 0.1, 3.0),
    linearDamping: clamp(finiteOr(raw.linearDamping, fallback.linearDamping), 0, 0.98),
    angularDamping: clamp(finiteOr(raw.angularDamping, fallback.angularDamping), 0, 0.98),
    colliderMargin: clamp(finiteOr(raw.colliderMargin, fallback.colliderMargin), 0.5, 2.0),
    floorColliderY: clamp(finiteOr(raw.floorColliderY, fallback.floorColliderY), -0.25, 0.35),
    skirtStiffnessScale: clamp(finiteOr(raw.skirtStiffnessScale, fallback.skirtStiffnessScale), 0.1, 3.0),
    hairStiffnessScale: clamp(finiteOr(raw.hairStiffnessScale, fallback.hairStiffnessScale), 0.1, 3.0),
    tailStiffnessScale: clamp(finiteOr(raw.tailStiffnessScale, fallback.tailStiffnessScale), 0.1, 3.0),
    maxAngularVelocity: clamp(finiteOr(raw.maxAngularVelocity, fallback.maxAngularVelocity), 2, 35),
    jointCompliance: clamp(finiteOr(raw.jointCompliance, fallback.jointCompliance), 0, 1.0),
    teleportResetDist: clamp(finiteOr(raw.teleportResetDist, fallback.teleportResetDist), 0.2, 3.0),
    windStrength: clamp(finiteOr(raw.windStrength, fallback.windStrength), 0, 2.5),
    hybridSoftTissueScale: clamp(finiteOr(raw.hybridSoftTissueScale, fallback.hybridSoftTissueScale), 0, 2.0),
    parts: baseParts,
  };
}

// =============================================================================
// Zero-GC Simulation Types & Pre-Allocated Scratch Objects
// =============================================================================

type BodyCategory = 'skirt' | 'hair' | 'tail' | 'cloth' | 'body';

interface SimRigidBody {
  index: number;
  name: string;
  category: BodyCategory;
  isBreastOrGlute: boolean;
  boneIndex: number;
  bone: THREE.Bone | null;
  parentBone: THREE.Bone | null;
  group: number;
  collisionMask: number;
  shapeType: 0 | 1 | 2; // 0 = sphere, 1 = box, 2 = capsule
  radius: number;
  halfHeight: number;
  halfExtents: THREE.Vector3;
  physicsMode: 0 | 1 | 2;
  invMass: number;
  linearDamping: number;
  angularDamping: number;
  restitution: number;
  friction: number;
  boneToBodyPos: THREE.Vector3;
  boneToBodyQuat: THREE.Quaternion;
  bodyToBonePos: THREE.Vector3;
  bodyToBoneQuat: THREE.Quaternion;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  angVel: THREE.Vector3;
  localBoneRestPos: THREE.Vector3;
  topoDepth: number;
}

interface SimJoint {
  rbA: number;
  rbB: number;
  anchorA: THREE.Vector3;
  anchorB: THREE.Vector3;
  frameInA: THREE.Quaternion;
  frameInB: THREE.Quaternion;
  linLow: THREE.Vector3;
  linUp: THREE.Vector3;
  angLow: THREE.Vector3;
  angUp: THREE.Vector3;
  linSpring: THREE.Vector3;
  angSpring: THREE.Vector3;
  category: BodyCategory;
}

const _rotMat = new THREE.Matrix4();
const _eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');
const _eulerXYZ = new THREE.Euler(0, 0, 0, 'XYZ');
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _pA0 = new THREE.Vector3();
const _pA1 = new THREE.Vector3();
const _pB0 = new THREE.Vector3();
const _pB1 = new THREE.Vector3();
const _cA = new THREE.Vector3();
const _cB = new THREE.Vector3();
const _push = new THREE.Vector3();
const _relV = new THREE.Vector3();
const _wind = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qRel = new THREE.Quaternion();
const _qCorr = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _qParent = new THREE.Quaternion();
const _rootWorldPos = new THREE.Vector3();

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
  const re = _rotMat.elements;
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
  outQuat.setFromRotationMatrix(_rotMat);
}

function classifyBodyCategory(rbName: string, boneName: string): BodyCategory {
  const txt = `${rbName} ${boneName}`;
  if (/skirt|スカート|ドレス|dress|ワンピ|pleat|フリル|frill|cape|マント|apron|エプロン|前垂/i.test(txt)) {
    return 'skirt';
  }
  if (/tail|しっぽ|尻尾|ribbon|リボン|ネクタイ|scarf|マフラー|sleeve|袖|そで|ear|耳|wing|羽/i.test(txt)) {
    return 'tail';
  }
  if (/hair|髪|twin|ツイン|ponytail|ポニ|bang|前髪|後髪|横髪|もみあげ|おさげ|三つ編/i.test(txt)) {
    return 'hair';
  }
  return 'cloth';
}

// Exact squared-distance closest points between two 3D line segments (Ericson, Real-Time Collision Detection)
function closestPointsOnSegments(
  p1: THREE.Vector3,
  q1: THREE.Vector3,
  p2: THREE.Vector3,
  q2: THREE.Vector3,
  c1: THREE.Vector3,
  c2: THREE.Vector3
): void {
  const d1x = q1.x - p1.x;
  const d1y = q1.y - p1.y;
  const d1z = q1.z - p1.z;
  const d2x = q2.x - p2.x;
  const d2y = q2.y - p2.y;
  const d2z = q2.z - p2.z;
  const rx = p1.x - p2.x;
  const ry = p1.y - p2.y;
  const rz = p1.z - p2.z;

  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;

  let s = 0;
  let t = 0;
  if (a <= 1e-8 && e <= 1e-8) {
    c1.copy(p1);
    c2.copy(p2);
    return;
  }
  if (a <= 1e-8) {
    s = 0;
    t = clamp(f / e, 0, 1);
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= 1e-8) {
      t = 0;
      s = clamp(-c / a, 0, 1);
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;
      s = denom !== 0 ? clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = clamp((b - c) / a, 0, 1);
      }
    }
  }
  c1.set(p1.x + d1x * s, p1.y + d1y * s, p1.z + d1z * s);
  c2.set(p2.x + d2x * t, p2.y + d2y * t, p2.z + d2z * t);
}

// =============================================================================
// PMXBulletPhysicsEngine (PC MMD Bullet RigidBody + 6-DOF Joint Parity)
// =============================================================================

export class PMXBulletPhysicsEngine {
  private model: LoadedMMDModel | null = null;
  private hybridZzzEngine: ZZZPhysicsEngine;
  private bodies: SimRigidBody[] = [];
  private joints: SimJoint[] = [];
  private dynamicBodies: SimRigidBody[] = [];
  private collidingPairs: Int32Array = new Int32Array(0);
  private drivenBonesList: THREE.Bone[] = [];
  private performanceSubstepCap = 4;
  private simTime = 0;
  private hasLastRootPos = false;
  private lastRootPos = new THREE.Vector3();
  private needsSnap = true;
  private maxDynamicModeCount = 0;
  private kinematicCount = 0;

  constructor(hybridZzzEngine?: ZZZPhysicsEngine) {
    this.hybridZzzEngine = hybridZzzEngine ?? new ZZZPhysicsEngine();
  }

  setPerformanceSubstepCap(cap: number) {
    this.performanceSubstepCap = clamp(Math.round(cap), 1, 6);
  }

  getRigidBodyStats(): { total: number; dynamic: number; kinematic: number; joints: number } {
    return {
      total: this.bodies.length,
      dynamic: this.maxDynamicModeCount,
      kinematic: this.kinematicCount,
      joints: this.joints.length,
    };
  }

  getDrivenBones(): THREE.Bone[] {
    return this.drivenBonesList;
  }

  getColliderBones(): THREE.Bone[] {
    const out: THREE.Bone[] = [];
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.bone && !out.includes(b.bone)) out.push(b.bone);
      if (b.parentBone && !out.includes(b.parentBone)) out.push(b.parentBone);
    }
    return out;
  }

  hasPMXBulletData(): boolean {
    return this.maxDynamicModeCount > 0;
  }

  notifyTimeDiscontinuity() {
    this.needsSnap = true;
    this.hybridZzzEngine.notifyTimeDiscontinuity();
  }

  injectImpulse(target: TapJiggleZone, strength = 1.0) {
    this.hybridZzzEngine.injectImpulse(target, strength);
    const kick = clamp(strength, 0.2, 2.5);
    for (let i = 0; i < this.dynamicBodies.length; i++) {
      const b = this.dynamicBodies[i];
      const match =
        target === 'all' ||
        ((target === 'hips' || target === 'ass_l' || target === 'ass_r' || target === 'thigh_l' || target === 'thigh_r') &&
          (b.category === 'skirt' || b.category === 'tail')) ||
        (target === 'head' && (b.category === 'hair' || b.category === 'tail')) ||
        ((target === 'arm_l' || target === 'arm_r') && b.category === 'tail');
      if (match) {
        b.vel.x += ((i % 2 === 0 ? 1 : -1) * 0.45 + Math.sin(i * 1.7) * 0.35) * kick;
        b.vel.y += 0.25 * kick;
        b.vel.z += (0.55 + Math.cos(i * 1.1) * 0.3) * kick;
      }
    }
  }

  setExternalHoldDrive(
    active: boolean,
    zone: TapJiggleZone,
    dx: number,
    dy: number,
    dz: number,
    strength = 1.0
  ) {
    this.hybridZzzEngine.setExternalHoldDrive(active, zone, dx, dy, dz, strength);
    if (!active) return;
    const s = clamp(strength, 0.1, 2.5) * 2.4;
    for (let i = 0; i < this.dynamicBodies.length; i++) {
      const b = this.dynamicBodies[i];
      if (zone === 'all' || b.category === 'skirt' || b.category === 'hair' || b.category === 'tail') {
        b.vel.x += dx * s;
        b.vel.y += dy * s;
        b.vel.z += dz * s;
      }
    }
  }

  attachModel(model: LoadedMMDModel, uniforms: JiggleShaderUniforms) {
    this.model = model;
    this.hybridZzzEngine.attachModel(model, uniforms);
    this.bodies = [];
    this.joints = [];
    this.dynamicBodies = [];
    this.drivenBonesList = [];
    this.collidingPairs = new Int32Array(0);
    this.maxDynamicModeCount = 0;
    this.kinematicCount = 0;
    this.needsSnap = true;
    this.hasLastRootPos = false;

    const rawBodies: PMXRigidBodyData[] = model.pmxRigidBodies ?? [];
    const rawJoints: PMXJointData[] = model.pmxJoints ?? [];
    if (rawBodies.length === 0) return;

    model.root.updateMatrixWorld(true);
    const invRootMat = new THREE.Matrix4().copy(model.root.matrixWorld).invert();
    const restBoneWorldPos: THREE.Vector3[] = [];
    const restBoneWorldQuat: THREE.Quaternion[] = [];
    const tmpMat = new THREE.Matrix4();

    for (let b = 0; b < model.bones.length; b++) {
      tmpMat.multiplyMatrices(invRootMat, model.bones[b].matrixWorld);
      const wp = new THREE.Vector3();
      const wq = new THREE.Quaternion();
      readWorldPosAndQuat(tmpMat, wp, wq);
      restBoneWorldPos.push(wp);
      restBoneWorldQuat.push(wq);
    }

    const rbRestPos: THREE.Vector3[] = [];
    const rbRestQuat: THREE.Quaternion[] = [];

    for (let i = 0; i < rawBodies.length; i++) {
      const src = rawBodies[i];
      const boneIdx = src.boneIndex >= 0 && src.boneIndex < model.bones.length ? src.boneIndex : -1;
      const bone = boneIdx >= 0 ? model.bones[boneIdx] : null;
      const parentBone = bone && bone.parent && (bone.parent as THREE.Bone).isBone ? (bone.parent as THREE.Bone) : null;

      const restPos = new THREE.Vector3(src.position[0], src.position[1], src.position[2]);
      _eulerTmp.set(src.rotation[0], src.rotation[1], src.rotation[2], 'YXZ');
      const restQuat = new THREE.Quaternion().setFromEuler(_eulerTmp).normalize();
      rbRestPos.push(restPos);
      rbRestQuat.push(restQuat);

      const boneToBodyPos = new THREE.Vector3();
      const boneToBodyQuat = new THREE.Quaternion();
      if (boneIdx >= 0) {
        const bPos = restBoneWorldPos[boneIdx];
        const bQuatInv = restBoneWorldQuat[boneIdx].clone().invert();
        boneToBodyPos.copy(restPos).sub(bPos).applyQuaternion(bQuatInv);
        boneToBodyQuat.copy(bQuatInv).multiply(restQuat).normalize();
      }
      const bodyToBoneQuat = boneToBodyQuat.clone().invert().normalize();
      const bodyToBonePos = boneToBodyPos.clone().negate().applyQuaternion(bodyToBoneQuat);

      const boneName = bone?.name || '';
      const cat = src.physicsMode === 0 ? 'body' : classifyBodyCategory(src.name, boneName);
      const isBrOrGl = bone ? isBreastBone(bone.name) || isGluteBone(bone.name) : false;

      let radius = src.size[0];
      let halfHeight = 0;
      const halfExtents = new THREE.Vector3(src.size[0], src.size[1], src.size[2]);
      if (src.shapeType === 1) {
        radius = Math.max(0.012, Math.min(src.size[0], src.size[1], src.size[2]) * 0.95);
        halfHeight = Math.max(0, src.size[1] - radius * 0.5);
      } else if (src.shapeType === 2) {
        radius = Math.max(0.01, src.size[0]);
        halfHeight = Math.max(0, src.size[1] * 0.5);
      } else {
        radius = Math.max(0.01, src.size[0]);
      }

      const simRb: SimRigidBody = {
        index: i,
        name: src.name,
        category: cat,
        isBreastOrGlute: isBrOrGl,
        boneIndex: boneIdx,
        bone,
        parentBone,
        group: src.group,
        collisionMask: src.collisionMask,
        shapeType: src.shapeType,
        radius,
        halfHeight,
        halfExtents,
        physicsMode: src.physicsMode,
        invMass: src.physicsMode === 0 ? 0 : 1 / Math.max(0.15, src.mass || 1.0),
        linearDamping: src.linearDamping,
        angularDamping: src.angularDamping,
        restitution: src.restitution,
        friction: src.friction,
        boneToBodyPos,
        boneToBodyQuat,
        bodyToBonePos,
        bodyToBoneQuat,
        pos: restPos.clone(),
        prevPos: restPos.clone(),
        vel: new THREE.Vector3(),
        quat: restQuat.clone(),
        angVel: new THREE.Vector3(),
        localBoneRestPos: bone ? bone.position.clone() : new THREE.Vector3(),
        topoDepth: src.physicsMode === 0 ? 0 : 99,
      };
      this.bodies.push(simRb);
      if (src.physicsMode === 0) {
        this.kinematicCount++;
      } else {
        this.maxDynamicModeCount++;
        if (bone && !this.drivenBonesList.includes(bone)) {
          this.drivenBonesList.push(bone);
        }
      }
    }

    // Build connected adjacency map and 6-DOF Joints
    const adjConnected = new Set<number>();
    const childrenOfRb: number[][] = this.bodies.map(() => []);

    for (let j = 0; j < rawJoints.length; j++) {
      const srcJ = rawJoints[j];
      const idxA = srcJ.rigidBodyA;
      const idxB = srcJ.rigidBodyB;
      if (idxA < 0 || idxA >= this.bodies.length || idxB < 0 || idxB >= this.bodies.length || idxA === idxB) {
        continue;
      }
      const bA = this.bodies[idxA];
      const bB = this.bodies[idxB];
      if (bA.physicsMode === 0 && bB.physicsMode === 0) continue;

      const jPos = new THREE.Vector3(srcJ.position[0], srcJ.position[1], srcJ.position[2]);
      _eulerTmp.set(srcJ.rotation[0], srcJ.rotation[1], srcJ.rotation[2], 'YXZ');
      const jQuat = new THREE.Quaternion().setFromEuler(_eulerTmp).normalize();

      const qAInv = rbRestQuat[idxA].clone().invert();
      const qBInv = rbRestQuat[idxB].clone().invert();
      const anchorA = jPos.clone().sub(rbRestPos[idxA]).applyQuaternion(qAInv);
      const anchorB = jPos.clone().sub(rbRestPos[idxB]).applyQuaternion(qBInv);
      const frameInA = qAInv.clone().multiply(jQuat).normalize();
      const frameInB = qBInv.clone().multiply(jQuat).normalize();

      this.joints.push({
        rbA: idxA,
        rbB: idxB,
        anchorA,
        anchorB,
        frameInA,
        frameInB,
        linLow: new THREE.Vector3(...srcJ.linearLowerLimit),
        linUp: new THREE.Vector3(...srcJ.linearUpperLimit),
        angLow: new THREE.Vector3(...srcJ.angularLowerLimit),
        angUp: new THREE.Vector3(...srcJ.angularUpperLimit),
        linSpring: new THREE.Vector3(...srcJ.linearSpring),
        angSpring: new THREE.Vector3(...srcJ.angularSpring),
        category: bB.physicsMode > 0 ? bB.category : bA.category,
      });

      const lo = Math.min(idxA, idxB);
      const hi = Math.max(idxA, idxB);
      adjConnected.add(lo * 8192 + hi);
      childrenOfRb[idxA].push(idxB);
    }

    // Topological BFS from Kinematic roots so top-down skirt/hair chains solve crisply
    const bfsQueue: number[] = [];
    for (let i = 0; i < this.bodies.length; i++) {
      if (this.bodies[i].physicsMode === 0) {
        this.bodies[i].topoDepth = 0;
        bfsQueue.push(i);
      }
    }
    let head = 0;
    while (head < bfsQueue.length) {
      const cur = bfsQueue[head++];
      const nextDepth = this.bodies[cur].topoDepth + 1;
      const kids = childrenOfRb[cur];
      for (let k = 0; k < kids.length; k++) {
        const kidIdx = kids[k];
        if (nextDepth < this.bodies[kidIdx].topoDepth) {
          this.bodies[kidIdx].topoDepth = nextDepth;
          bfsQueue.push(kidIdx);
        }
      }
    }

    this.dynamicBodies = this.bodies
      .filter((b) => b.physicsMode > 0)
      .sort((a, b) => a.topoDepth - b.topoDepth || a.index - b.index);

    this.joints.sort((ja, jb) => {
      const da = Math.max(this.bodies[ja.rbA].topoDepth, this.bodies[ja.rbB].topoDepth);
      const db = Math.max(this.bodies[jb.rbA].topoDepth, this.bodies[jb.rbB].topoDepth);
      return da - db;
    });

    // Precompute Bullet-mask colliding pairs (zero runtime allocation)
    const pairs: number[] = [];
    for (let i = 0; i < this.bodies.length; i++) {
      const a = this.bodies[i];
      for (let j = i + 1; j < this.bodies.length; j++) {
        const b = this.bodies[j];
        if (a.physicsMode === 0 && b.physicsMode === 0) continue;
        if (adjConnected.has(i * 8192 + j)) continue;
        const aHitsB = (a.collisionMask & (1 << b.group)) !== 0;
        const bHitsA = (b.collisionMask & (1 << a.group)) !== 0;
        if (!aHitsB || !bHitsA) continue;
        // Prefer kinematic body as targetCollider so dynamic bodies always resolve against body colliders first
        if (a.physicsMode === 0) {
          pairs.push(b.index, a.index);
        } else {
          pairs.push(a.index, b.index);
        }
      }
    }
    this.collidingPairs = new Int32Array(pairs);
  }

  resetOscillators() {
    this.needsSnap = true;
    this.hybridZzzEngine.resetOscillators();
  }

  private snapDynamicBodiesFromSkeleton(hybridTakesBreastGlute: boolean) {
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (!b.bone) continue;
      if (b.physicsMode > 0 && hybridTakesBreastGlute && b.isBreastOrGlute) continue;
      readWorldPosAndQuat(b.bone.matrixWorld, _vA, _qA);
      _vB.copy(b.boneToBodyPos).applyQuaternion(_qA);
      b.pos.copy(_vA).add(_vB);
      b.prevPos.copy(b.pos);
      b.quat.copy(_qA).multiply(b.boneToBodyQuat).normalize();
      b.vel.set(0, 0, 0);
      b.angVel.set(0, 0, 0);
    }
    this.needsSnap = false;
  }

  update(
    rawDt: number,
    config: PMXBulletPhysicsConfig,
    uniforms: JiggleShaderUniforms,
    modelHeight: number,
    allowRenderBones = true
  ) {
    const model = this.model;
    if (!model) return;

    const dt = Number.isFinite(rawDt) ? clamp(rawDt, 0.0005, 0.05) : 1 / 60;
    this.simTime += dt;

    // Hybrid ZZZ soft-tissue bounce for boobs/glutes/thighs/belly (and full fallback on models without PMX RigidBodies)
    const hasBulletBodies = this.maxDynamicModeCount > 0;
    const hybridScale = clamp(config.hybridSoftTissueScale, 0, 2.0);
    const hybridTakesBreastGlute = config.enabled && hybridScale > 0.04;

    if (!hasBulletBodies) {
      // Built-in or body-only model fallback: drive via ZZZ engine cleanly using Bullet config's part switches
      const fallbackZzz = createZZZPresetConfig('zzz_signature', config.parts, config.enabled);
      fallbackZzz.gravitySag *= config.gravity / 9.8;
      fallbackZzz.windGust = config.windStrength;
      fallbackZzz.colliderMargin = config.colliderMargin;
      fallbackZzz.hairFlow *= clamp(2.0 / Math.max(0.4, config.hairStiffnessScale), 0.3, 2.0);
      fallbackZzz.skirtFlare *= clamp(2.0 / Math.max(0.4, config.skirtStiffnessScale), 0.3, 2.0);
      this.hybridZzzEngine.update(dt, fallbackZzz, uniforms, modelHeight, allowRenderBones);
      return;
    }

    if (hybridTakesBreastGlute) {
      const hybridCfg = createZZZPresetConfig('zzz_signature', config.parts, true);
      hybridCfg.chestBounce *= hybridScale;
      hybridCfg.gluteBounce *= hybridScale;
      hybridCfg.thighWave *= hybridScale;
      hybridCfg.bellySquish *= hybridScale;
      // Mute ZZZ hair & skirt springs so PMX RigidBody + Joint solver exclusively controls cloth/hair/tail!
      hybridCfg.hairFlow = 0;
      hybridCfg.skirtFlare = 0;
      hybridCfg.parts.hair.enabled = false;
      hybridCfg.parts.skirt.enabled = false;
      hybridCfg.parts.arms.enabled = false;
      hybridCfg.parts.head.enabled = false;
      this.hybridZzzEngine.update(dt, hybridCfg, uniforms, modelHeight, allowRenderBones);
    } else {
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
      uniforms.uZZZSquashVolume.value.set(0, 0, 0, 0);
    }

    if (!config.enabled || !allowRenderBones) return;

    model.root.updateMatrixWorld(true);
    _rootWorldPos.copy(model.root.position);
    if (model.bones.length > 0) {
      model.bones[0].getWorldPosition(_vA);
      _rootWorldPos.add(_vA);
    }
    if (!this.hasLastRootPos) {
      this.lastRootPos.copy(_rootWorldPos);
      this.hasLastRootPos = true;
      this.needsSnap = true;
    } else {
      const jumpDistSq = _rootWorldPos.distanceToSquared(this.lastRootPos);
      this.lastRootPos.copy(_rootWorldPos);
      if (jumpDistSq > config.teleportResetDist * config.teleportResetDist) {
        this.needsSnap = true;
      }
    }

    if (this.needsSnap) {
      this.snapDynamicBodiesFromSkeleton(hybridTakesBreastGlute);
      return;
    }

    // 1. Sync kinematic colliders (thighs, shins, pelvis, chest, head, arms) from animated skeleton
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.physicsMode !== 0 || !b.bone) continue;
      readWorldPosAndQuat(b.bone.matrixWorld, _vA, _qA);
      _vB.copy(b.boneToBodyPos).applyQuaternion(_qA);
      b.prevPos.copy(b.pos);
      b.pos.copy(_vA).add(_vB);
      b.vel.copy(b.pos).sub(b.prevPos).divideScalar(dt).clampLength(0, 12);
      b.quat.copy(_qA).multiply(b.boneToBodyQuat).normalize();
    }

    // Compute world floor ceiling
    const floorWorldY = model.root.position.y + config.floorColliderY;

    // 2. Bullet-parity Substepped Integration -> Joint Constraints -> Capsule/Sphere Collisions
    const substeps = Math.min(this.performanceSubstepCap, Math.max(1, Math.round(config.substeps)));
    const subDt = dt / substeps;
    const gravity = config.gravity;
    const marginScale = config.colliderMargin;
    const windPower = config.windStrength;
    const maxAngVel = config.maxAngularVelocity;
    const compliance = config.jointCompliance;

    if (windPower > 0.005) {
      const t = this.simTime;
      _wind.set(
        (Math.sin(t * 2.1) * 0.65 + Math.cos(t * 0.9) * 0.35) * windPower * 3.8,
        Math.sin(t * 3.1) * 0.22 * windPower * 2.5,
        (Math.cos(t * 1.65) * 0.65 + 0.35) * windPower * 3.4
      );
    } else {
      _wind.set(0, 0, 0);
    }

    const parts = config.parts;
    const hairEnabled = parts?.hair?.enabled !== false;
    const skirtEnabled = parts?.skirt?.enabled !== false;
    const tailEnabled = parts?.arms?.enabled !== false;

    for (let step = 0; step < substeps; step++) {
      // A. Integrate dynamic bodies
      for (let i = 0; i < this.dynamicBodies.length; i++) {
        const b = this.dynamicBodies[i];
        if (hybridTakesBreastGlute && b.isBreastOrGlute) continue;

        const isActiveCat =
          (b.category === 'skirt' && skirtEnabled) ||
          (b.category === 'hair' && hairEnabled) ||
          (b.category === 'tail' && tailEnabled) ||
          b.category === 'cloth';

        if (!isActiveCat && b.bone) {
          readWorldPosAndQuat(b.bone.matrixWorld, _vA, _qA);
          _vB.copy(b.boneToBodyPos).applyQuaternion(_qA);
          b.pos.copy(_vA).add(_vB);
          b.quat.copy(_qA).multiply(b.boneToBodyQuat).normalize();
          b.vel.set(0, 0, 0);
          b.angVel.set(0, 0, 0);
          continue;
        }

        b.prevPos.copy(b.pos);

        // Gravity & gentle wind impulse
        b.vel.y -= gravity * subDt;
        if (windPower > 0.005) {
          const phase = i * 0.73 + this.simTime * 4.2;
          const gust = 0.75 + 0.25 * Math.sin(phase);
          b.vel.x += _wind.x * gust * subDt;
          b.vel.y += _wind.y * gust * subDt;
          b.vel.z += _wind.z * gust * subDt;
        }

        // Combined PMX linear damping + global user damping
        const linKeep = Math.pow(Math.max(0.02, 1 - clamp(b.linearDamping * 0.65 + config.linearDamping * 0.5, 0, 0.96)), subDt * 18);
        const angKeep = Math.pow(Math.max(0.02, 1 - clamp(b.angularDamping * 0.65 + config.angularDamping * 0.5, 0, 0.96)), subDt * 18);
        b.vel.multiplyScalar(linKeep);
        b.angVel.multiplyScalar(angKeep);

        // Clamp velocity & angular velocity against spin blowups
        b.vel.clampLength(0, 14);
        b.angVel.clampLength(0, maxAngVel);

        // Advance linear position
        b.pos.x += b.vel.x * subDt;
        b.pos.y += b.vel.y * subDt;
        b.pos.z += b.vel.z * subDt;

        // Advance orientation via angular velocity quaternion integration
        const halfDt = 0.5 * subDt;
        const wx = b.angVel.x * halfDt;
        const wy = b.angVel.y * halfDt;
        const wz = b.angVel.z * halfDt;
        const qx = b.quat.x;
        const qy = b.quat.y;
        const qz = b.quat.z;
        const qw = b.quat.w;
        b.quat.set(
          qx + (wx * qw + wy * qz - wz * qy),
          qy + (wy * qw + wz * qx - wx * qz),
          qz + (wz * qw + wx * qy - wy * qx),
          qw + (-wx * qx - wy * qy - wz * qz)
        ).normalize();
      }

      // B. Resolve 3D Sphere / Capsule / Box Collisions FIRST (Leg-vs-Skirt, Head/Torso-vs-Hair/Tail)
      const pairs = this.collidingPairs;
      for (let p = 0; p < pairs.length; p += 2) {
        const bDyn = this.bodies[pairs[p]];
        const bCol = this.bodies[pairs[p + 1]];
        if (hybridTakesBreastGlute && (bDyn.isBreastOrGlute || bCol.isBreastOrGlute)) continue;

        const rDyn = bDyn.radius;
        const rCol = bCol.radius * (bCol.physicsMode === 0 ? marginScale : 1.0);
        const minDist = rDyn + rCol;

        // Compute segment endpoints for Capsule/Box approximation along local Y axis
        _vA.set(0, bDyn.halfHeight, 0).applyQuaternion(bDyn.quat);
        _pA0.copy(bDyn.pos).sub(_vA);
        _pA1.copy(bDyn.pos).add(_vA);

        if (bCol.shapeType === 1 && bCol.physicsMode === 0) {
          // Box closest point against Dynamic center (exact OBB collision)
          _qRel.copy(bCol.quat).invert();
          _vB.copy(bDyn.pos).sub(bCol.pos).applyQuaternion(_qRel);
          const hx = bCol.halfExtents.x * marginScale;
          const hy = bCol.halfExtents.y * marginScale;
          const hz = bCol.halfExtents.z * marginScale;
          const cx = clamp(_vB.x, -hx, hx);
          const cy = clamp(_vB.y, -hy, hy);
          const cz = clamp(_vB.z, -hz, hz);
          _cB.set(cx, cy, cz).applyQuaternion(bCol.quat).add(bCol.pos);
          _cA.copy(bDyn.pos);
          _push.copy(_cA).sub(_cB);
          const dSq = _push.lengthSq();
          if (dSq < rDyn * rDyn && dSq > 1e-10) {
            const dist = Math.sqrt(dSq);
            _push.multiplyScalar(1 / dist);
            const pen = rDyn - dist;
            bDyn.pos.addScaledVector(_push, pen);
            const vn = bDyn.vel.dot(_push);
            if (vn < 0) bDyn.vel.addScaledVector(_push, -(1 + bDyn.restitution * 0.4) * vn);
          }
          continue;
        }

        _vB.set(0, bCol.halfHeight, 0).applyQuaternion(bCol.quat);
        _pB0.copy(bCol.pos).sub(_vB);
        _pB1.copy(bCol.pos).add(_vB);

        closestPointsOnSegments(_pA0, _pA1, _pB0, _pB1, _cA, _cB);
        _push.copy(_cA).sub(_cB);
        const distSq = _push.lengthSq();
        if (distSq >= minDist * minDist) continue;

        let dist = Math.sqrt(distSq);
        if (dist < 1e-5) {
          _push.copy(bDyn.pos).sub(bCol.pos);
          if (_push.lengthSq() < 1e-6) _push.set(0, 0, 1);
          _push.normalize();
          dist = 0;
        } else {
          _push.multiplyScalar(1 / dist);
        }

        const pen = minDist - dist;
        if (bCol.physicsMode === 0) {
          // Kinematic collider (leg/hip/torso) is immovable -> push dynamic skirt/hair outward 100%
          bDyn.pos.addScaledVector(_push, pen);
          // Apply small contact-lever angular kick around COM so distal hits tilt the segment cleanly
          _vC.copy(_cA).sub(bDyn.pos);
          _vD.crossVectors(_vC, _push).multiplyScalar(clamp(pen / Math.max(0.015, rDyn), 0, 1.5) * 6.0);
          bDyn.angVel.add(_vD).clampLength(0, maxAngVel);

          _relV.copy(bDyn.vel).sub(bCol.vel);
          const vn = _relV.dot(_push);
          if (vn < 0) {
            bDyn.vel.addScaledVector(_push, -(1 + bDyn.restitution * 0.45) * vn);
            // Apply tangential cloth friction against leg/arm skin
            const fricKeep = clamp(1 - bCol.friction * 0.14, 0.72, 1.0);
            bDyn.vel.multiplyScalar(fricKeep);
          }
        } else {
          const wSum = bDyn.invMass + bCol.invMass;
          if (wSum > 1e-8) {
            bDyn.pos.addScaledVector(_push, pen * (bDyn.invMass / wSum) * 0.55);
            bCol.pos.addScaledVector(_push, -pen * (bCol.invMass / wSum) * 0.55);
          }
        }
      }

      // C. Floor Plane Collision (keeps floor-length dresses, hair & tails from piercing y = 0)
      for (let i = 0; i < this.dynamicBodies.length; i++) {
        const b = this.dynamicBodies[i];
        if (hybridTakesBreastGlute && b.isBreastOrGlute) continue;
        const minY = floorWorldY + b.radius * 0.85;
        if (b.pos.y < minY) {
          b.pos.y = minY;
          if (b.vel.y < 0) b.vel.y = -b.vel.y * clamp(b.restitution * 0.25, 0, 0.2);
          b.vel.x *= 0.88;
          b.vel.z *= 0.88;
        }
      }

      // D. Solve 6-DOF Joint Anchors, Lever-Arm Swing, Angular Limits & Angular Springs (2 Gauss-Seidel sweeps)
      const jointPasses = 2;
      for (let jp = 0; jp < jointPasses; jp++) {
        for (let ji = 0; ji < this.joints.length; ji++) {
          const jt = this.joints[ji];
          const bA = this.bodies[jt.rbA];
          const bB = this.bodies[jt.rbB];
          if (hybridTakesBreastGlute && (bA.isBreastOrGlute || bB.isBreastOrGlute)) continue;

          const wA = bA.invMass;
          const wB = bB.invMass;
          const wSum = wA + wB;
          if (wSum <= 1e-8) continue;

          // World anchor on parent body A
          _vA.copy(jt.anchorA).applyQuaternion(bA.quat).add(bA.pos);

          // Lever-arm hinge swing: when collision/wind pushes bB.pos outward from _vA,
          // swing bB.quat so its anchor->COM vector rotates around the joint hinge!
          if (wB > 0 && jt.anchorB.lengthSq() > 1e-6) {
            _pA0.copy(jt.anchorB).negate().applyQuaternion(bB.quat);
            _pA1.copy(bB.pos).sub(_vA);
            const lenOldSq = _pA0.lengthSq();
            const lenNewSq = _pA1.lengthSq();
            if (lenOldSq > 1e-7 && lenNewSq > 1e-7) {
              _pA0.multiplyScalar(1 / Math.sqrt(lenOldSq));
              _pA1.multiplyScalar(1 / Math.sqrt(lenNewSq));
              const dot = clamp(_pA0.dot(_pA1), -1, 1);
              if (dot < 0.99999 && dot > -0.98) {
                _qDelta.setFromUnitVectors(_pA0, _pA1);
                _qB.copy(_qDelta).multiply(bB.quat).normalize();
                bB.quat.slerp(_qB, 0.78).normalize();
              }
            }
          }

          // World anchor on child body B after swing
          _vB.copy(jt.anchorB).applyQuaternion(bB.quat).add(bB.pos);
          _push.copy(_vA).sub(_vB);

          // Enforce joint linear limit in joint-A space (tight PBD anchor lock)
          const hasLinSlack =
            jt.linUp.x - jt.linLow.x > 0.002 ||
            jt.linUp.y - jt.linLow.y > 0.002 ||
            jt.linUp.z - jt.linLow.z > 0.002;
          if (hasLinSlack) {
            _qA.copy(bA.quat).multiply(jt.frameInA);
            _qRel.copy(_qA).invert();
            _vC.copy(_vB).sub(_vA).applyQuaternion(_qRel);
            const cx = clamp(_vC.x, jt.linLow.x, jt.linUp.x);
            const cy = clamp(_vC.y, jt.linLow.y, jt.linUp.y);
            const cz = clamp(_vC.z, jt.linLow.z, jt.linUp.z);
            _vD.set(_vC.x - cx, _vC.y - cy, _vC.z - cz).applyQuaternion(_qA);
            _push.copy(_vD).negate();
          }

          const stiffnessPos = clamp(1.0 - compliance * 0.25, 0.4, 1.0);
          const corrA = (wA / wSum) * stiffnessPos;
          const corrB = (wB / wSum) * stiffnessPos;
          if (wA > 0) bA.pos.addScaledVector(_push, -corrA);
          if (wB > 0) bB.pos.addScaledVector(_push, corrB);

          // Joint relative orientation -> Angular limits + Angular Spring
          _qA.copy(bA.quat).multiply(jt.frameInA);
          _qB.copy(bB.quat).multiply(jt.frameInB);
          _qRel.copy(_qA).invert().multiply(_qB).normalize();
          if (_qRel.w < 0) _qRel.set(-_qRel.x, -_qRel.y, -_qRel.z, -_qRel.w);

          _eulerXYZ.setFromQuaternion(_qRel, 'XYZ');
          const clX = clamp(_eulerXYZ.x, jt.angLow.x, jt.angUp.x);
          const clY = clamp(_eulerXYZ.y, jt.angLow.y, jt.angUp.y);
          const clZ = clamp(_eulerXYZ.z, jt.angLow.z, jt.angUp.z);

          // Category stiffness + authored PMX spring stiffness toward rest angle
          const catScale =
            jt.category === 'skirt'
              ? config.skirtStiffnessScale
              : jt.category === 'hair'
                ? config.hairStiffnessScale
                : jt.category === 'tail'
                  ? config.tailStiffnessScale
                  : 1.0;

          const sprAvg =
            ((jt.angSpring.x + jt.angSpring.y + jt.angSpring.z) * 0.333 + 8.0) *
            config.globalStiffness *
            catScale;
          const springFactor = clamp(sprAvg * subDt * 0.16, 0, 0.28);

          const targetX = clX * (1 - springFactor);
          const targetY = clY * (1 - springFactor);
          const targetZ = clZ * (1 - springFactor);

          _eulerXYZ.set(targetX, targetY, targetZ, 'XYZ');
          _qCorr.setFromEuler(_eulerXYZ);
          // Desired world quat for bB given constrained joint frame: qDesiredB = qA * qCorr * inv(frameInB)
          _qDelta.copy(jt.frameInB).invert();
          _qB.copy(_qA).multiply(_qCorr).multiply(_qDelta).normalize();

          const rotBlend = bA.physicsMode === 0 ? clamp(0.82 - compliance * 0.3, 0.35, 0.94) : clamp(0.68 - compliance * 0.25, 0.3, 0.88);
          bB.quat.slerp(_qB, rotBlend).normalize();

          // Apply symmetric small counter-rotation if rbA is also dynamic
          if (wA > 0) {
            bA.quat.slerp(_qA.copy(bB.quat).multiply(jt.frameInB).multiply(_qDelta.copy(jt.frameInA).invert()), 0.12).normalize();
          }
        }
      }

      // E. Update effective velocity after constraints to stay clean without spring bounce explosion
      for (let i = 0; i < this.dynamicBodies.length; i++) {
        const b = this.dynamicBodies[i];
        if (hybridTakesBreastGlute && b.isBreastOrGlute) continue;
        _vC.copy(b.pos).sub(b.prevPos).divideScalar(subDt);
        b.vel.lerp(_vC, 0.42).clampLength(0, 12);
      }
    }

    // 3. Write back solved RigidBody transforms to Three.js Skeleton Bones in topological order
    for (let i = 0; i < this.dynamicBodies.length; i++) {
      const b = this.dynamicBodies[i];
      if (!b.bone) continue;
      if (hybridTakesBreastGlute && b.isBreastOrGlute) continue;

      const isActiveCat =
        (b.category === 'skirt' && skirtEnabled) ||
        (b.category === 'hair' && hairEnabled) ||
        (b.category === 'tail' && tailEnabled) ||
        b.category === 'cloth';
      if (!isActiveCat) continue;

      // qBoneWorld = rb.quat * bodyToBoneQuat
      _qA.copy(b.quat).multiply(b.bodyToBoneQuat).normalize();
      if (b.parentBone) {
        readWorldPosAndQuat(b.parentBone.matrixWorld, _vA, _qParent);
        _qRel.copy(_qParent).invert();
        b.bone.quaternion.copy(_qRel).multiply(_qA).normalize();

        if (b.physicsMode === 1) {
          // Pure Physics mode also applies small constrained position compliance if needed
          _vB.copy(b.bodyToBonePos).applyQuaternion(b.quat).add(b.pos);
          _vB.sub(_vA).applyQuaternion(_qRel);
          // Blend softly around animated rest bone offset so mesh joints never detach
          b.bone.position.lerpVectors(b.localBoneRestPos, _vB, 0.28);
        }
      } else {
        b.bone.quaternion.copy(_qA);
      }

      b.bone.updateMatrix();
      b.bone.updateMatrixWorld(true);
    }
  }
}
