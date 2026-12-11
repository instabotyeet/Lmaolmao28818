import * as THREE from 'three';
import {
  BuiltinMotionPreset,
  ParsedVMD,
  VMDBoneKeyframe,
  VMDCameraKeyframe,
  VMDLightKeyframe,
  VMDMorphKeyframe,
  VmdCameraAdaptConfig,
  VmdCameraOrientationMode,
} from '../types';
import type { StageWorldBounds } from './StageBuilder';

export const DEFAULT_VMD_CAMERA_ADAPT_CONFIG: VmdCameraAdaptConfig = {
  orientationMode: 'auto',
  referenceAspect: 1.78,
  horPlusBlend: 0.28,
  portraitDistanceScale: 1.08,
  landscapeDistanceScale: 1.00,
  maxAdaptedFov: 56,
  keepInFrameStrength: 0.22,
  safeFrameMarginX: 0.85,
  safeFrameMarginY: 0.94,
  guardSmoothness: 8.0,
  modelTrackFollow: 0.00,
  vmdRollWeight: 1.00,
  vmdHeightOffset: 0.00,
  vmdDistanceBias: 0.00,
  floorClearance: 0.06,
  portraitFovRatioBalance: 0.65,
  stageBoundsAdaptEnabled: true,
  smallStageZoomCompress: 0.72,
  stageZoomRefRadius: 8.0,
  minStageCamDist: 0.55,
  maxStageCamDist: 9.5,
  clampCameraInsideWalls: true,
  stageWallPadding: 0.35,
  clampCeilingHeight: true,
  freeCamStageClamp: true,
};

function clampFinite(v: unknown, min: number, max: number, fb: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fb;
}

export function sanitizeVmdCameraAdaptConfig(
  raw?: Partial<VmdCameraAdaptConfig> | null,
  fallback: VmdCameraAdaptConfig = DEFAULT_VMD_CAMERA_ADAPT_CONFIG
): VmdCameraAdaptConfig {
  const mode: VmdCameraOrientationMode =
    raw?.orientationMode === 'portrait' || raw?.orientationMode === 'landscape' || raw?.orientationMode === 'auto'
      ? raw.orientationMode
      : fallback.orientationMode;
  return {
    orientationMode: mode,
    referenceAspect: clampFinite(raw?.referenceAspect, 1.33, 2.39, fallback.referenceAspect),
    horPlusBlend: clampFinite(raw?.horPlusBlend, 0, 1, fallback.horPlusBlend),
    portraitDistanceScale: clampFinite(raw?.portraitDistanceScale, 0.75, 2.2, fallback.portraitDistanceScale),
    landscapeDistanceScale: clampFinite(raw?.landscapeDistanceScale, 0.7, 1.8, fallback.landscapeDistanceScale),
    maxAdaptedFov: clampFinite(raw?.maxAdaptedFov, 45, 95, fallback.maxAdaptedFov),
    keepInFrameStrength: clampFinite(raw?.keepInFrameStrength, 0, 1, fallback.keepInFrameStrength),
    safeFrameMarginX: clampFinite(raw?.safeFrameMarginX, 0.3, 0.95, fallback.safeFrameMarginX),
    safeFrameMarginY: clampFinite(raw?.safeFrameMarginY, 0.3, 0.95, fallback.safeFrameMarginY),
    guardSmoothness: clampFinite(raw?.guardSmoothness, 1, 20, fallback.guardSmoothness),
    modelTrackFollow: clampFinite(raw?.modelTrackFollow, 0, 1, fallback.modelTrackFollow),
    vmdRollWeight: clampFinite(raw?.vmdRollWeight, 0, 1.5, fallback.vmdRollWeight),
    vmdHeightOffset: clampFinite(raw?.vmdHeightOffset, -1.0, 1.0, fallback.vmdHeightOffset),
    vmdDistanceBias: clampFinite(raw?.vmdDistanceBias, -2.0, 3.0, fallback.vmdDistanceBias),
    floorClearance: clampFinite(raw?.floorClearance, 0.0, 0.5, fallback.floorClearance),
    portraitFovRatioBalance: clampFinite(raw?.portraitFovRatioBalance, 0, 1, fallback.portraitFovRatioBalance),
    stageBoundsAdaptEnabled:
      typeof raw?.stageBoundsAdaptEnabled === 'boolean'
        ? raw.stageBoundsAdaptEnabled
        : fallback.stageBoundsAdaptEnabled,
    smallStageZoomCompress: clampFinite(raw?.smallStageZoomCompress, 0, 1, fallback.smallStageZoomCompress),
    stageZoomRefRadius: clampFinite(raw?.stageZoomRefRadius, 3, 20, fallback.stageZoomRefRadius),
    minStageCamDist: clampFinite(raw?.minStageCamDist, 0.25, 2.5, fallback.minStageCamDist),
    maxStageCamDist: clampFinite(raw?.maxStageCamDist, 2, 40, fallback.maxStageCamDist),
    clampCameraInsideWalls:
      typeof raw?.clampCameraInsideWalls === 'boolean'
        ? raw.clampCameraInsideWalls
        : fallback.clampCameraInsideWalls,
    stageWallPadding: clampFinite(raw?.stageWallPadding, 0.05, 1.5, fallback.stageWallPadding),
    clampCeilingHeight:
      typeof raw?.clampCeilingHeight === 'boolean'
        ? raw.clampCeilingHeight
        : fallback.clampCeilingHeight,
    freeCamStageClamp:
      typeof raw?.freeCamStageClamp === 'boolean'
        ? raw.freeCamStageClamp
        : fallback.freeCamStageClamp,
  };
}

/**
 * Exact MMD / babylon-mmd cubic Bezier evaluator: P0=(0,0), P1=(x1/127, y1/127), P2=(x2/127, y2/127), P3=(1,1)
 */
export function evalMmdBezier(
  x1Byte: number,
  y1Byte: number,
  x2Byte: number,
  y2Byte: number,
  t: number
): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const x1 = x1Byte / 127;
  const y1 = y1Byte / 127;
  const x2 = x2Byte / 127;
  const y2 = y2Byte / 127;
  if (Math.abs(x1 - y1) < 0.008 && Math.abs(x2 - y2) < 0.008) {
    return t;
  }

  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - u;
    const x = 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u;
    const err = x - t;
    if (Math.abs(err) < 1e-4) break;
    if (err < 0) lo = u;
    else hi = u;
    const dx = 3 * inv * inv * x1 + 6 * inv * u * (x2 - x1) + 3 * u * u * (1 - x2);
    if (Math.abs(dx) > 1e-5) {
      const next = u - err / dx;
      u = next > lo && next < hi ? next : 0.5 * (lo + hi);
    } else {
      u = 0.5 * (lo + hi);
    }
  }
  const inv = 1 - u;
  return THREE.MathUtils.clamp(
    3 * inv * inv * u * y1 + 3 * inv * u * u * y2 + u * u * u,
    0,
    1
  );
}

const shiftJisDecoder = new TextDecoder('shift-jis', { fatal: false });

function readShiftJis(view: DataView, offset: number, length: number): string {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + offset, length);
  let end = bytes.indexOf(0);
  if (end === -1) end = length;
  return shiftJisDecoder.decode(bytes.subarray(0, end)).trim();
}

export function parseVMD(buffer: ArrayBuffer, fileName: string): ParsedVMD {
  const view = new DataView(buffer);
  let offset = 0;

  const header = readShiftJis(view, 0, 30);
  if (!header.startsWith('Vocaloid Motion Data')) {
    throw new Error(`Invalid VMD file header: ${fileName}`);
  }
  offset = 30;

  const modelName = readShiftJis(view, offset, 20);
  offset += 20;

  const boneFrames = new Map<string, VMDBoneKeyframe[]>();
  const morphFrames = new Map<string, VMDMorphKeyframe[]>();
  const cameraFrames: VMDCameraKeyframe[] = [];
  const lightFrames: VMDLightKeyframe[] = [];

  let maxFrame = 0;

  // 1. Bone keyframes (111 bytes each)
  if (offset + 4 <= view.byteLength) {
    const boneCount = view.getUint32(offset, true);
    offset += 4;

    for (let i = 0; i < boneCount && offset + 111 <= view.byteLength; i++) {
      const boneName = readShiftJis(view, offset, 15);
      offset += 15;
      const frame = view.getUint32(offset, true);
      offset += 4;

      // VMD -> Three.js right-handed space: invert Z position and X/Y quaternion
      const rpx = view.getFloat32(offset, true) * 0.08; // MMD unit (~8cm) -> meters
      const rpy = view.getFloat32(offset + 4, true) * 0.08;
      const rpz = -view.getFloat32(offset + 8, true) * 0.08;
      const px = Number.isFinite(rpx) ? rpx : 0;
      const py = Number.isFinite(rpy) ? rpy : 0;
      const pz = Number.isFinite(rpz) ? rpz : 0;
      offset += 12;

      let qx = -view.getFloat32(offset, true);
      let qy = -view.getFloat32(offset + 4, true);
      let qz = view.getFloat32(offset + 8, true);
      let qw = view.getFloat32(offset + 12, true);
      offset += 16;

      // Sanitize zero / denormalized quaternions so bones never collapse to singular matrices
      const qLenSq = qx * qx + qy * qy + qz * qz + qw * qw;
      if (!Number.isFinite(qLenSq) || qLenSq < 1e-8) {
        qx = 0;
        qy = 0;
        qz = 0;
        qw = 1;
      } else if (Math.abs(qLenSq - 1.0) > 1e-4) {
        const invLen = 1 / Math.sqrt(qLenSq);
        qx *= invLen;
        qy *= invLen;
        qz *= invLen;
        qw *= invLen;
      }

      // Read meaningful 16 bytes of the 64-byte MMD Bezier table [X_x1..R_x1, X_y1..R_y1, X_x2..R_x2, X_y2..R_y2]
      const boneInterp: number[] = new Array(16);
      for (let b = 0; b < 16; b++) {
        boneInterp[b] = view.getUint8(offset + b);
      }
      offset += 64;

      if (frame > maxFrame) maxFrame = frame;

      let list = boneFrames.get(boneName);
      if (!list) {
        list = [];
        boneFrames.set(boneName, list);
      }
      list.push({
        boneName,
        frame,
        position: [px, py, pz],
        quaternion: [qx, qy, qz, qw],
        interp: boneInterp,
      });
    }
  }

  // Sort bone keyframes by frame
  boneFrames.forEach((list) => list.sort((a, b) => a.frame - b.frame));

  // 2. Morph keyframes (23 bytes each)
  if (offset + 4 <= view.byteLength) {
    const morphCount = view.getUint32(offset, true);
    offset += 4;

    for (let i = 0; i < morphCount && offset + 23 <= view.byteLength; i++) {
      const morphName = readShiftJis(view, offset, 15);
      offset += 15;
      const frame = view.getUint32(offset, true);
      offset += 4;
      const weight = view.getFloat32(offset, true);
      offset += 4;

      if (frame > maxFrame) maxFrame = frame;

      let list = morphFrames.get(morphName);
      if (!list) {
        list = [];
        morphFrames.set(morphName, list);
      }
      list.push({ morphName, frame, weight });
    }
  }
  morphFrames.forEach((list) => list.sort((a, b) => a.frame - b.frame));

  // 3. Camera keyframes (61 bytes each)
  if (offset + 4 <= view.byteLength) {
    const cameraCount = view.getUint32(offset, true);
    offset += 4;

    for (let i = 0; i < cameraCount && offset + 61 <= view.byteLength; i++) {
      const frame = view.getUint32(offset, true);
      offset += 4;
      const distance = view.getFloat32(offset, true) * 0.08;
      offset += 4;

      const tx = view.getFloat32(offset, true) * 0.08;
      const ty = view.getFloat32(offset + 4, true) * 0.08;
      const tz = -view.getFloat32(offset + 8, true) * 0.08;
      offset += 12;

      const rx = view.getFloat32(offset, true);
      const ry = view.getFloat32(offset + 4, true);
      const rz = view.getFloat32(offset + 8, true);
      offset += 12;

      // 24 bytes camera Bezier interpolation: [x1, x2, y1, y2] x 6 channels (X, Y, Z, Rot, Dist, FOV)
      const camInterp: number[] = new Array(24);
      for (let b = 0; b < 24; b++) {
        camInterp[b] = view.getUint8(offset + b);
      }
      offset += 24;

      const fov = view.getUint32(offset, true);
      offset += 4;
      const perspective = view.getUint8(offset) === 0;
      offset += 1;

      if (frame > maxFrame) maxFrame = frame;

      cameraFrames.push({
        frame,
        distance: Number.isFinite(distance) ? distance : -3.6,
        position: [
          Number.isFinite(tx) ? tx : 0,
          Number.isFinite(ty) ? ty : 0.9,
          Number.isFinite(tz) ? tz : 0,
        ],
        rotation: [
          Number.isFinite(rx) ? rx : 0,
          Number.isFinite(ry) ? ry : 0,
          Number.isFinite(rz) ? rz : 0,
        ],
        fov: Math.max(12, Math.min(115, fov || 30)),
        perspective,
        interp: camInterp,
      });
    }
  }
  cameraFrames.sort((a, b) => a.frame - b.frame);
  // Match babylon-mmd vmdLoader deduplication: keep the latest keyframe when duplicate frame numbers exist
  if (cameraFrames.length > 1) {
    let writeIdx = 0;
    for (let i = 0; i < cameraFrames.length; i++) {
      if (i + 1 < cameraFrames.length && cameraFrames[i].frame === cameraFrames[i + 1].frame) {
        continue;
      }
      cameraFrames[writeIdx++] = cameraFrames[i];
    }
    cameraFrames.length = writeIdx;
  }

  // 4. Light keyframes (28 bytes each: uint32 frame + float[3] rgb + float[3] dir)
  if (offset + 4 <= view.byteLength) {
    const lightCount = view.getUint32(offset, true);
    offset += 4;
    if (lightCount <= 100000 && offset + lightCount * 28 <= view.byteLength) {
      for (let i = 0; i < lightCount; i++) {
        const frame = view.getUint32(offset, true);
        const r = view.getFloat32(offset + 4, true);
        const g = view.getFloat32(offset + 8, true);
        const b = view.getFloat32(offset + 12, true);
        const dx = view.getFloat32(offset + 16, true);
        const dy = view.getFloat32(offset + 20, true);
        const dz = -view.getFloat32(offset + 24, true);
        offset += 28;
        if (frame > maxFrame) maxFrame = frame;
        lightFrames.push({
          frame,
          color: [
            Number.isFinite(r) ? r : 0.6,
            Number.isFinite(g) ? g : 0.6,
            Number.isFinite(b) ? b : 0.6,
          ],
          direction: [
            Number.isFinite(dx) ? dx : -0.5,
            Number.isFinite(dy) ? dy : -1.0,
            Number.isFinite(dz) ? dz : -0.5,
          ],
        });
      }
    } else {
      offset = view.byteLength;
    }
  }
  lightFrames.sort((a, b) => a.frame - b.frame);

  // 5. Self-shadow keyframes (skip safely, 9 bytes each)
  if (offset + 4 <= view.byteLength) {
    const shadowCount = view.getUint32(offset, true);
    offset += 4;
    const bytes = shadowCount * 9;
    if (shadowCount <= 100000 && offset + bytes <= view.byteLength) {
      offset += bytes;
    } else {
      offset = view.byteLength;
    }
  }

  // 6. Model Show & IK Enable/Disable keyframes (critical when dances turn Foot IK off for jumps/kicks)
  const ikEnableFrames = new Map<string, { frame: number; enabled: boolean }[]>();
  if (offset + 4 <= view.byteLength) {
    const showIkCount = view.getUint32(offset, true);
    offset += 4;
    for (let i = 0; i < showIkCount && offset + 9 <= view.byteLength; i++) {
      const frame = view.getUint32(offset, true);
      offset += 4;
      offset += 1; // model show flag
      const ikCount = view.getUint32(offset, true);
      offset += 4;
      if (ikCount > 256 || offset + ikCount * 21 > view.byteLength) break;
      for (let j = 0; j < ikCount; j++) {
        const ikName = readShiftJis(view, offset, 20);
        offset += 20;
        const enabled = view.getUint8(offset) !== 0;
        offset += 1;
        if (ikName) {
          let list = ikEnableFrames.get(ikName);
          if (!list) {
            list = [];
            ikEnableFrames.set(ikName, list);
          }
          list.push({ frame, enabled });
        }
      }
    }
  }
  ikEnableFrames.forEach((list) => list.sort((a, b) => a.frame - b.frame));

  let hasFootIKMotion = false;
  let hasNonZeroFootIK = false;
  let hasFootIKFrames = false;
  boneFrames.forEach((list, name) => {
    if (/^(左足ＩＫ|左足ik|右足ＩＫ|右足ik|左つま先ＩＫ|左つま先ik|右つま先ＩＫ|右つま先ik)$/i.test(name)) {
      if (list.length > 0) hasFootIKFrames = true;
      for (let i = 0; i < list.length; i++) {
        const k = list[i];
        const posMag = Math.abs(k.position[0]) + Math.abs(k.position[1]) + Math.abs(k.position[2]);
        const rotMag = Math.abs(k.quaternion[0]) + Math.abs(k.quaternion[1]) + Math.abs(k.quaternion[2]);
        if (posMag > 1e-4 || rotMag > 1e-4) {
          hasNonZeroFootIK = true;
          break;
        }
      }
    }
  });

  if (hasNonZeroFootIK) {
    hasFootIKMotion = true;
  } else if (hasFootIKFrames) {
    // Enable planted-foot IK only if root/center moves vertically and legs don't have independent FK animation
    let hasCenterVerticalMove = false;
    let hasLegFK = false;
    boneFrames.forEach((list, name) => {
      if (/^(センター|グルーブ|腰|center|groove)$/i.test(name)) {
        for (let i = 0; i < list.length; i++) {
          if (Math.abs(list[i].position[1]) > 0.015) {
            hasCenterVerticalMove = true;
            break;
          }
        }
      } else if (/^(左足|右足|左ひざ|右ひざ|左膝|右膝)$/i.test(name) && list.length > 2) {
        hasLegFK = true;
      }
    });
    hasFootIKMotion = hasCenterVerticalMove && !hasLegFK;
  }

  return {
    id: `vmd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: fileName.replace(/\.vmd$/i, ''),
    modelName,
    duration: Math.max(4.0, maxFrame / 30),
    boneFrames,
    morphFrames,
    cameraFrames,
    lightFrames,
    ikEnableFrames: ikEnableFrames.size > 0 ? ikEnableFrames : undefined,
    hasCamera: cameraFrames.length > 0,
    hasLight: lightFrames.length > 0,
    hasFootIKMotion,
  };
}

export function evaluateVMDLightAtTime(
  vmd: ParsedVMD,
  timeSec: number,
  outColor: THREE.Color,
  outLightPosDir: THREE.Vector3
): boolean {
  const frames = vmd.lightFrames;
  if (!frames || frames.length === 0) return false;
  const targetFrame = timeSec * 30;
  let r = frames[0].color[0];
  let g = frames[0].color[1];
  let b = frames[0].color[2];
  let dx = frames[0].direction[0];
  let dy = frames[0].direction[1];
  let dz = frames[0].direction[2];

  if (frames.length === 1 || targetFrame <= frames[0].frame) {
    // First keyframe
  } else if (targetFrame >= frames[frames.length - 1].frame) {
    const last = frames[frames.length - 1];
    r = last.color[0];
    g = last.color[1];
    b = last.color[2];
    dx = last.direction[0];
    dy = last.direction[1];
    dz = last.direction[2];
  } else {
    let lo = 0;
    let hi = frames.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].frame <= targetFrame) lo = mid + 1;
      else hi = mid - 1;
    }
    const i0 = Math.max(0, lo - 1);
    const i1 = Math.min(frames.length - 1, lo);
    const k0 = frames[i0];
    const k1 = frames[i1];
    const span = Math.max(1e-5, k1.frame - k0.frame);
    const t = THREE.MathUtils.clamp((targetFrame - k0.frame) / span, 0, 1);
    r = THREE.MathUtils.lerp(k0.color[0], k1.color[0], t);
    g = THREE.MathUtils.lerp(k0.color[1], k1.color[1], t);
    b = THREE.MathUtils.lerp(k0.color[2], k1.color[2], t);
    dx = THREE.MathUtils.lerp(k0.direction[0], k1.direction[0], t);
    dy = THREE.MathUtils.lerp(k0.direction[1], k1.direction[1], t);
    dz = THREE.MathUtils.lerp(k0.direction[2], k1.direction[2], t);
  }

  outColor.setRGB(
    THREE.MathUtils.clamp(r * 1.55, 0.02, 2.5),
    THREE.MathUtils.clamp(g * 1.55, 0.02, 2.5),
    THREE.MathUtils.clamp(b * 1.55, 0.02, 2.5)
  );
  outLightPosDir.set(-dx, -dy, -dz);
  if (outLightPosDir.lengthSq() < 1e-6) outLightPosDir.set(0.5, 1.0, 0.5);
  outLightPosDir.normalize();
  return true;
}

// Evaluate parsed VMD or procedural choreography onto bones & camera
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _eulerCam = new THREE.Euler(0, 0, 0, 'YXZ');
const _camOffset = new THREE.Vector3();

// Map Japanese MMD bone aliases -> normalized lookup keys (including full/half-width IK & kanji)
const BONE_ALIAS_GROUPS: string[][] = [
  ['全ての親', 'mother', 'master', 'all_parent'],
  ['センター', 'center', 'root', 'hips_center'],
  ['グルーブ', 'groove'],
  ['腰', 'hips', 'pelvis', 'waist'],
  ['下半身', 'lower_body', 'lowerbody', 'lower body'],
  ['上半身', 'upper_body', 'spine', 'torso', 'upper body'],
  ['上半身2', 'upper_body2', 'upper_body_2', 'upper chest', 'chest', 'spine2'],
  ['首', 'neck'],
  ['頭', 'head'],
  ['左肩', 'shoulder_l', 'l_shoulder', 'left shoulder'],
  ['左腕', 'arm_l', 'upperarm_l', 'l_arm', 'left arm', 'left upper arm'],
  ['左腕捩', 'arm_twist_l', 'l_arm_twist'],
  ['左ひじ', '左肘', 'elbow_l', 'forearm_l', 'l_elbow', 'left elbow'],
  ['左手捩', 'wrist_twist_l', 'l_wrist_twist'],
  ['左手首', 'wrist_l', 'hand_l', 'l_hand', 'left wrist'],
  ['右肩', 'shoulder_r', 'r_shoulder', 'right shoulder'],
  ['右腕', 'arm_r', 'upperarm_r', 'r_arm', 'right arm', 'right upper arm'],
  ['右腕捩', 'arm_twist_r', 'r_arm_twist'],
  ['右ひじ', '右肘', 'elbow_r', 'forearm_r', 'r_elbow', 'right elbow'],
  ['右手捩', 'wrist_twist_r', 'r_wrist_twist'],
  ['右手首', 'wrist_r', 'hand_r', 'r_hand', 'right wrist'],
  ['左足', 'leg_l', 'thigh_l', 'l_leg', 'l_thigh', 'left leg', 'left thigh'],
  ['左ひざ', '左膝', 'knee_l', 'calf_l', 'l_knee', 'left knee'],
  ['左足首', 'ankle_l', 'foot_l', 'l_foot', 'left ankle', 'left foot'],
  ['右足', 'leg_r', 'thigh_r', 'r_leg', 'r_thigh', 'right leg', 'right thigh'],
  ['右ひざ', '右膝', 'knee_r', 'calf_r', 'r_knee', 'right knee'],
  ['右足首', 'ankle_r', 'foot_r', 'r_foot', 'right ankle', 'right foot'],
  ['左足ＩＫ', '左足ik', 'foot_ik_l', 'leg_ik_l', 'l_foot_ik', 'left foot ik'],
  ['右足ＩＫ', '右足ik', 'foot_ik_r', 'leg_ik_r', 'r_foot_ik', 'right foot ik'],
  ['左つま先ＩＫ', '左つま先ik', 'toe_ik_l', 'l_toe_ik', 'left toe ik'],
  ['右つま先ＩＫ', '右つま先ik', 'toe_ik_r', 'r_toe_ik', 'right toe ik'],
];

function isDefaultMovableBoneName(name: string): boolean {
  return /全ての親|センター|グルーブ|腰|ik|ｉｋ|center|groove|root|hips|pelvis/i.test(name);
}

// Standard FK joint bones must NEVER translate out of their sockets even if a converted PMX left 0x0004 set
function isFixedSocketLimbJoint(name: string): boolean {
  return /^(左|右)?(肩|腕|腕捩\d*|ひじ|肘|手捩\d*|手首|足|足d|ひざ|膝|ひざd|膝d|足首|足首d|つま先|上半身\d*|下半身|首|頭|(親|人差|中|薬|小)指\d*)$/i.test(
    name.trim()
  );
}

const resolvedBoneCache = new WeakMap<Map<string, THREE.Bone>, Map<string, THREE.Bone | null>>();

export function resolveBoneByVMDName(bonesByName: Map<string, THREE.Bone>, vmdName: string): THREE.Bone | undefined {
  let cache = resolvedBoneCache.get(bonesByName);
  if (!cache) {
    cache = new Map();
    resolvedBoneCache.set(bonesByName, cache);
  }
  const cached = cache.get(vmdName);
  if (cached !== undefined) return cached ?? undefined;

  let resolved = bonesByName.get(vmdName);
  if (!resolved) {
    const lower = vmdName.toLowerCase();
    for (const group of BONE_ALIAS_GROUPS) {
      if (group.some((alias) => alias.toLowerCase() === lower)) {
        for (const alias of group) {
          const match = bonesByName.get(alias) || bonesByName.get(alias.toLowerCase());
          if (match) {
            resolved = match;
            break;
          }
        }
        if (resolved) break;
      }
    }
  }
  cache.set(vmdName, resolved ?? null);
  return resolved;
}

export interface CompiledVMDBoneTrack {
  bone: THREE.Bone;
  keyframes: VMDBoneKeyframe[];
  canTranslate: boolean;
  restPos?: THREE.Vector3;
  restQuat?: THREE.Quaternion;
  lastIdx: number;
}

export interface CompiledVMDMorphTrack {
  keyframes: VMDMorphKeyframe[];
  targets: { influences: number[]; index: number }[];
  lastIdx: number;
}

export interface CompiledVMDBindings {
  vmdId: string;
  duration: number;
  boneTracks: CompiledVMDBoneTrack[];
  morphTracks: CompiledVMDMorphTrack[];
}

export function compileVMDForCharacter(
  vmd: ParsedVMD,
  bonesByName: Map<string, THREE.Bone>,
  restPositions: Map<THREE.Bone, THREE.Vector3>,
  restQuaternions: Map<THREE.Bone, THREE.Quaternion>,
  skinnedMeshes: THREE.SkinnedMesh[],
  movableBones?: Set<THREE.Bone>,
  ikLinkBones?: Set<THREE.Bone>
): CompiledVMDBindings {
  const boneTracks: CompiledVMDBoneTrack[] = [];
  const morphTracks: CompiledVMDMorphTrack[] = [];

  vmd.boneFrames.forEach((keyframes, boneName) => {
    if (keyframes.length === 0) return;
    const bone = resolveBoneByVMDName(bonesByName, boneName);
    if (!bone) return;

    // Preserve FK keyframes on thigh/knee bones even when Foot IK is active:
    // MMD applies FK rotations first to define thigh twist & knee-pole direction, then CCDIKSolver refines the chain.
    const canTranslate =
      !isFixedSocketLimbJoint(bone.name) &&
      (movableBones ? movableBones.has(bone) : isDefaultMovableBoneName(bone.name));
    boneTracks.push({
      bone,
      keyframes,
      canTranslate,
      restPos: restPositions.get(bone),
      restQuat: restQuaternions.get(bone),
      lastIdx: 0,
    });
  });

  vmd.morphFrames.forEach((keyframes, morphName) => {
    if (keyframes.length === 0) return;
    const targets: { influences: number[]; index: number }[] = [];
    for (const mesh of skinnedMeshes) {
      if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        const idx = mesh.morphTargetDictionary[morphName];
        if (idx !== undefined) {
          targets.push({ influences: mesh.morphTargetInfluences, index: idx });
        }
      }
    }
    if (targets.length > 0) {
      morphTracks.push({ keyframes, targets, lastIdx: 0 });
    }
  });

  return {
    vmdId: vmd.id,
    duration: vmd.duration,
    boneTracks,
    morphTracks,
  };
}

export function evaluateCompiledVMDAtTime(
  compiled: CompiledVMDBindings,
  timeSeconds: number
) {
  const frame = (timeSeconds % Math.max(0.1, compiled.duration)) * 30;
  const boneTracks = compiled.boneTracks;

  for (let i = 0, len = boneTracks.length; i < len; i++) {
    const track = boneTracks[i];
    const keyframes = track.keyframes;
    const kfLen = keyframes.length;
    const hiMax = kfLen - 1;
    const bone = track.bone;
    const canTranslate = track.canTranslate;
    const restPos = track.restPos;
    const restQuat = track.restQuat;

    if (frame <= keyframes[0].frame) {
      track.lastIdx = 0;
      const kf = keyframes[0];
      if (canTranslate && restPos) {
        bone.position.set(restPos.x + kf.position[0], restPos.y + kf.position[1], restPos.z + kf.position[2]);
      }
      _qA.set(kf.quaternion[0], kf.quaternion[1], kf.quaternion[2], kf.quaternion[3]);
      if (restQuat) bone.quaternion.copy(restQuat).multiply(_qA);
      else bone.quaternion.copy(_qA);
      continue;
    }

    if (frame >= keyframes[hiMax].frame) {
      track.lastIdx = Math.max(0, hiMax - 1);
      const kf = keyframes[hiMax];
      if (canTranslate && restPos) {
        bone.position.set(restPos.x + kf.position[0], restPos.y + kf.position[1], restPos.z + kf.position[2]);
      }
      _qA.set(kf.quaternion[0], kf.quaternion[1], kf.quaternion[2], kf.quaternion[3]);
      if (restQuat) bone.quaternion.copy(restQuat).multiply(_qA);
      else bone.quaternion.copy(_qA);
      continue;
    }

    let lo = track.lastIdx;
    if (lo >= hiMax) lo = hiMax - 1;
    if (lo < 0) lo = 0;

    // Fast O(1) sequential frame advance check
    if (frame < keyframes[lo].frame) {
      // Looped or scrubbed backward: binary search
      lo = 0;
      let hi = hiMax;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (keyframes[mid].frame <= frame) lo = mid;
        else hi = mid;
      }
    } else if (frame > keyframes[lo + 1].frame) {
      // Step forward up to 4 keys linearly, otherwise binary search
      if (lo + 5 < hiMax && frame <= keyframes[lo + 5].frame) {
        while (lo + 1 < hiMax && keyframes[lo + 1].frame <= frame) lo++;
      } else {
        let hi = hiMax;
        while (lo + 1 < hi) {
          const mid = (lo + hi) >> 1;
          if (keyframes[mid].frame <= frame) lo = mid;
          else hi = mid;
        }
      }
    }

    track.lastIdx = lo;
    const k0 = keyframes[lo];
    const k1 = keyframes[lo + 1];
    const span = k1.frame - k0.frame;
    const rawT = span > 1e-5 ? THREE.MathUtils.clamp((frame - k0.frame) / span, 0, 1) : 0;
    const inp = k1.interp;

    if (canTranslate && restPos) {
      const tx = inp ? evalMmdBezier(inp[0], inp[4], inp[8], inp[12], rawT) : rawT;
      const ty = inp ? evalMmdBezier(inp[1], inp[5], inp[9], inp[13], rawT) : rawT;
      const tz = inp ? evalMmdBezier(inp[2], inp[6], inp[10], inp[14], rawT) : rawT;
      _vA.set(
        k0.position[0] + (k1.position[0] - k0.position[0]) * tx,
        k0.position[1] + (k1.position[1] - k0.position[1]) * ty,
        k0.position[2] + (k1.position[2] - k0.position[2]) * tz
      );
      bone.position.copy(restPos).add(_vA);
    }

    const tr = inp ? evalMmdBezier(inp[3], inp[7], inp[11], inp[15], rawT) : rawT;
    _qA.set(k0.quaternion[0], k0.quaternion[1], k0.quaternion[2], k0.quaternion[3]);
    _qB.set(k1.quaternion[0], k1.quaternion[1], k1.quaternion[2], k1.quaternion[3]);
    _qA.slerp(_qB, tr);
    if (restQuat) bone.quaternion.copy(restQuat).multiply(_qA);
    else bone.quaternion.copy(_qA);
  }

  const morphTracks = compiled.morphTracks;
  for (let i = 0, len = morphTracks.length; i < len; i++) {
    const track = morphTracks[i];
    const keyframes = track.keyframes;
    const hiMax = keyframes.length - 1;
    let weight = keyframes[0].weight;

    if (frame <= keyframes[0].frame) {
      track.lastIdx = 0;
    } else if (frame >= keyframes[hiMax].frame) {
      track.lastIdx = Math.max(0, hiMax - 1);
      weight = keyframes[hiMax].weight;
    } else {
      let lo = track.lastIdx;
      if (lo >= hiMax) lo = hiMax - 1;
      if (lo < 0) lo = 0;

      if (frame < keyframes[lo].frame) {
        lo = 0;
        let hi = hiMax;
        while (lo + 1 < hi) {
          const mid = (lo + hi) >> 1;
          if (keyframes[mid].frame <= frame) lo = mid;
          else hi = mid;
        }
      } else if (frame > keyframes[lo + 1].frame) {
        let hi = hiMax;
        while (lo + 1 < hi) {
          const mid = (lo + hi) >> 1;
          if (keyframes[mid].frame <= frame) lo = mid;
          else hi = mid;
        }
      }
      track.lastIdx = lo;
      const k0 = keyframes[lo];
      const k1 = keyframes[lo + 1];
      const span = k1.frame - k0.frame;
      const t = span > 1e-5 ? (frame - k0.frame) / span : 0;
      weight = k0.weight + (k1.weight - k0.weight) * t;
    }

    const targets = track.targets;
    for (let j = 0, tLen = targets.length; j < tLen; j++) {
      const tgt = targets[j];
      tgt.influences[tgt.index] = weight;
    }
  }
}

export function evaluateVMDAtTime(
  vmd: ParsedVMD,
  timeSeconds: number,
  bonesByName: Map<string, THREE.Bone>,
  restPositions: Map<THREE.Bone, THREE.Vector3>,
  restQuaternions: Map<THREE.Bone, THREE.Quaternion>,
  skinnedMeshes: THREE.SkinnedMesh[],
  movableBones?: Set<THREE.Bone>,
  ikLinkBones?: Set<THREE.Bone>
) {
  const frame = (timeSeconds % vmd.duration) * 30;

  vmd.boneFrames.forEach((keyframes, boneName) => {
    const bone = resolveBoneByVMDName(bonesByName, boneName);
    if (!bone || keyframes.length === 0) return;

    const canTranslate =
      !isFixedSocketLimbJoint(bone.name) &&
      (movableBones ? movableBones.has(bone) : isDefaultMovableBoneName(bone.name));
    const restPos = restPositions.get(bone);
    const restQuat = restQuaternions.get(bone);

    // Binary search surrounding keyframes
    let lo = 0;
    let hi = keyframes.length - 1;
    if (frame <= keyframes[0].frame) {
      const kf = keyframes[0];
      if (canTranslate && restPos) {
        bone.position.set(restPos.x + kf.position[0], restPos.y + kf.position[1], restPos.z + kf.position[2]);
      }
      _qA.set(kf.quaternion[0], kf.quaternion[1], kf.quaternion[2], kf.quaternion[3]);
      if (restQuat) bone.quaternion.copy(restQuat).multiply(_qA);
      else bone.quaternion.copy(_qA);
      return;
    }
    if (frame >= keyframes[hi].frame) {
      const kf = keyframes[hi];
      if (canTranslate && restPos) {
        bone.position.set(restPos.x + kf.position[0], restPos.y + kf.position[1], restPos.z + kf.position[2]);
      }
      _qA.set(kf.quaternion[0], kf.quaternion[1], kf.quaternion[2], kf.quaternion[3]);
      if (restQuat) bone.quaternion.copy(restQuat).multiply(_qA);
      else bone.quaternion.copy(_qA);
      return;
    }

    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (keyframes[mid].frame <= frame) lo = mid;
      else hi = mid;
    }

    const k0 = keyframes[lo];
    const k1 = keyframes[hi];
    const span = Math.max(1e-5, k1.frame - k0.frame);
    const rawT = THREE.MathUtils.clamp((frame - k0.frame) / span, 0, 1);
    const inp = k1.interp;

    if (canTranslate && restPos) {
      const tx = inp ? evalMmdBezier(inp[0], inp[4], inp[8], inp[12], rawT) : rawT;
      const ty = inp ? evalMmdBezier(inp[1], inp[5], inp[9], inp[13], rawT) : rawT;
      const tz = inp ? evalMmdBezier(inp[2], inp[6], inp[10], inp[14], rawT) : rawT;
      _vA.set(
        THREE.MathUtils.lerp(k0.position[0], k1.position[0], tx),
        THREE.MathUtils.lerp(k0.position[1], k1.position[1], ty),
        THREE.MathUtils.lerp(k0.position[2], k1.position[2], tz)
      );
      bone.position.copy(restPos).add(_vA);
    }

    const tr = inp ? evalMmdBezier(inp[3], inp[7], inp[11], inp[15], rawT) : rawT;
    _qA.set(k0.quaternion[0], k0.quaternion[1], k0.quaternion[2], k0.quaternion[3]);
    _qB.set(k1.quaternion[0], k1.quaternion[1], k1.quaternion[2], k1.quaternion[3]);
    _qA.slerp(_qB, tr);
    if (restQuat) bone.quaternion.copy(restQuat).multiply(_qA);
    else bone.quaternion.copy(_qA);
  });

  // Morph targets
  vmd.morphFrames.forEach((keyframes, morphName) => {
    if (keyframes.length === 0) return;
    let lo = 0;
    let hi = keyframes.length - 1;
    let weight = keyframes[0].weight;

    if (frame >= keyframes[hi].frame) {
      weight = keyframes[hi].weight;
    } else if (frame > keyframes[0].frame) {
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (keyframes[mid].frame <= frame) lo = mid;
        else hi = mid;
      }
      const k0 = keyframes[lo];
      const k1 = keyframes[hi];
      const t = (frame - k0.frame) / Math.max(1e-5, k1.frame - k0.frame);
      weight = THREE.MathUtils.lerp(k0.weight, k1.weight, t);
    }

    for (const mesh of skinnedMeshes) {
      if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        const idx = mesh.morphTargetDictionary[morphName];
        if (idx !== undefined) {
          mesh.morphTargetInfluences[idx] = weight;
        }
      }
    }
  });
}

export interface VMDCameraEvalResult {
  isPortrait: boolean;
  adaptedFov: number;
  rawDistance: number;
  isHardCutSpan: boolean;
}

/**
 * Ray-clip / clamp camera position inside imported custom stage walls & ceiling
 * without changing the camera viewing angle when target is inside stage bounds.
 */
export function clampPositionInsideStageBounds(
  pos: THREE.Vector3,
  target: THREE.Vector3,
  stageBounds: StageWorldBounds | null | undefined,
  adaptConfig: VmdCameraAdaptConfig,
  stageFloorY = 0
): boolean {
  let clamped = false;
  const minFloorY = stageFloorY + Math.max(0, adaptConfig.floorClearance ?? 0.06);
  if (adaptConfig.floorClearance > 1e-4 && pos.y < minFloorY) {
    pos.y = minFloorY;
    clamped = true;
  }

  if (!stageBounds || !adaptConfig.stageBoundsAdaptEnabled) {
    return clamped;
  }

  const doWalls = adaptConfig.clampCameraInsideWalls;
  const doCeil = adaptConfig.clampCeilingHeight && stageBounds.max.y >= stageFloorY + 2.25;
  if (!doWalls && !doCeil) {
    return clamped;
  }

  const halfX = Math.max(0.45, (stageBounds.max.x - stageBounds.min.x) * 0.5);
  const halfZ = Math.max(0.45, (stageBounds.max.z - stageBounds.min.z) * 0.5);
  const padX = Math.min(adaptConfig.stageWallPadding, halfX * 0.45);
  const padZ = Math.min(adaptConfig.stageWallPadding, halfZ * 0.45);
  const minX = stageBounds.min.x + padX;
  const maxX = stageBounds.max.x - padX;
  const minZ = stageBounds.min.z + padZ;
  const maxZ = stageBounds.max.z - padZ;

  const stageSpanY = Math.max(0.5, stageBounds.max.y - stageFloorY);
  const ceilPad = Math.min(adaptConfig.stageWallPadding, stageSpanY * 0.25);
  const maxY = doCeil && stageBounds.max.y - ceilPad > minFloorY + 0.65
    ? stageBounds.max.y - ceilPad
    : Infinity;

  // Clip ray from target -> pos against active stage box boundaries
  let tHit = 1.0;
  const dx = pos.x - target.x;
  const dy = pos.y - target.y;
  const dz = pos.z - target.z;

  const targetInsideXZ =
    target.x >= minX && target.x <= maxX && target.z >= minZ && target.z <= maxZ;
  const targetInsideY = target.y <= maxY;

  if (doWalls && targetInsideXZ) {
    if (dx > 1e-5 && pos.x > maxX) tHit = Math.min(tHit, (maxX - target.x) / dx);
    else if (dx < -1e-5 && pos.x < minX) tHit = Math.min(tHit, (minX - target.x) / dx);

    if (dz > 1e-5 && pos.z > maxZ) tHit = Math.min(tHit, (maxZ - target.z) / dz);
    else if (dz < -1e-5 && pos.z < minZ) tHit = Math.min(tHit, (minZ - target.z) / dz);
  }
  if (doCeil && targetInsideY && dy > 1e-5 && pos.y > maxY) {
    tHit = Math.min(tHit, (maxY - target.y) / dy);
  }

  if (tHit < 1.0) {
    const safeT = Math.max(0.05, tHit);
    pos.x = target.x + dx * safeT;
    pos.y = target.y + dy * safeT;
    pos.z = target.z + dz * safeT;
    clamped = true;
  }

  // Fallback axis clamp when target itself sits near/outside walls
  if (doWalls) {
    if (pos.x < minX) { pos.x = minX; clamped = true; }
    else if (pos.x > maxX) { pos.x = maxX; clamped = true; }
    if (pos.z < minZ) { pos.z = minZ; clamped = true; }
    else if (pos.z > maxZ) { pos.z = maxZ; clamped = true; }
  }
  if (doCeil && pos.y > maxY) {
    pos.y = maxY;
    clamped = true;
  }
  if (adaptConfig.floorClearance > 1e-4 && pos.y < minFloorY) {
    pos.y = minFloorY;
    clamped = true;
  }
  return clamped;
}

/**
 * Evaluate VMD Camera matching PC MMD / babylon-mmd (MmdCamera) exact coordinate & Bezier behavior,
 * plus orientation-aware Portrait/Landscape FOV+pullback balance & custom stage bounds adaptation.
 */
export function evaluateVMDCameraAtTime(
  vmd: ParsedVMD,
  timeSeconds: number,
  camera: THREE.PerspectiveCamera,
  targetOut: THREE.Vector3,
  adaptConfig: VmdCameraAdaptConfig = DEFAULT_VMD_CAMERA_ADAPT_CONFIG,
  modelAnchorDelta?: THREE.Vector3,
  stageFloorY = 0,
  stageBounds?: StageWorldBounds | null
): VMDCameraEvalResult | null {
  const frames = vmd.cameraFrames;
  if (frames.length === 0) return null;

  const duration = Math.max(0.1, vmd.duration);
  const frame = (timeSeconds % duration) * 30;
  let lo = 0;
  let hi = frames.length - 1;

  let dist = frames[0].distance;
  let fov = frames[0].fov;
  let rx = frames[0].rotation[0];
  let ry = frames[0].rotation[1];
  let rz = frames[0].rotation[2];
  let isHardCutSpan = false;
  targetOut.set(frames[0].position[0], frames[0].position[1], frames[0].position[2]);

  if (frame >= frames[hi].frame) {
    const k = frames[hi];
    dist = k.distance;
    fov = k.fov;
    rx = k.rotation[0];
    ry = k.rotation[1];
    rz = k.rotation[2];
    targetOut.set(k.position[0], k.position[1], k.position[2]);
  } else if (frame > frames[0].frame) {
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].frame <= frame) lo = mid;
      else hi = mid;
    }
    const k0 = frames[lo];
    const k1 = frames[hi];
    const span = k1.frame - k0.frame;

    if (span <= 1.001) {
      // Exact PC MMD 1-frame hard camera cut: hold k0 until frame >= k1.frame - 0.001
      isHardCutSpan = true;
      const k = frame >= k1.frame - 0.001 ? k1 : k0;
      targetOut.set(k.position[0], k.position[1], k.position[2]);
      dist = k.distance;
      fov = k.fov;
      rx = k.rotation[0];
      ry = k.rotation[1];
      rz = k.rotation[2];
    } else {
      const t = THREE.MathUtils.clamp((frame - k0.frame) / span, 0, 1);
      const inp = k1.interp;
      // Camera VMD 24-byte Bezier layout per channel: [x1, x2, y1, y2]
      const tx = inp ? evalMmdBezier(inp[0], inp[2], inp[1], inp[3], t) : t;
      const ty = inp ? evalMmdBezier(inp[4], inp[6], inp[5], inp[7], t) : t;
      const tz = inp ? evalMmdBezier(inp[8], inp[10], inp[9], inp[11], t) : t;
      const tr = inp ? evalMmdBezier(inp[12], inp[14], inp[13], inp[15], t) : t;
      const td = inp ? evalMmdBezier(inp[16], inp[18], inp[17], inp[19], t) : t;
      const tf = inp ? evalMmdBezier(inp[20], inp[22], inp[21], inp[23], t) : t;

      targetOut.set(
        THREE.MathUtils.lerp(k0.position[0], k1.position[0], tx),
        THREE.MathUtils.lerp(k0.position[1], k1.position[1], ty),
        THREE.MathUtils.lerp(k0.position[2], k1.position[2], tz)
      );
      dist = THREE.MathUtils.lerp(k0.distance, k1.distance, td);
      fov = THREE.MathUtils.lerp(k0.fov, k1.fov, tf);
      rx = THREE.MathUtils.lerp(k0.rotation[0], k1.rotation[0], tr);
      ry = THREE.MathUtils.lerp(k0.rotation[1], k1.rotation[1], tr);
      rz = THREE.MathUtils.lerp(k0.rotation[2], k1.rotation[2], tr);
    }
  }

  // Apply height offset and active dancer stage displacement follow
  targetOut.y += adaptConfig.vmdHeightOffset;
  if (modelAnchorDelta && adaptConfig.modelTrackFollow > 1e-4) {
    targetOut.addScaledVector(modelAnchorDelta, adaptConfig.modelTrackFollow);
  }

  // Auto-detect or override Portrait vs Landscape orientation
  const aspect = Number.isFinite(camera.aspect) && camera.aspect > 0.15 ? camera.aspect : 16 / 9;
  const isPortrait =
    adaptConfig.orientationMode === 'portrait'
      ? true
      : adaptConfig.orientationMode === 'landscape'
        ? false
        : aspect < 0.98;

  // Compute orientation-aware FOV & balanced proportional pullback BEFORE camera placement
  // Landscape stays 1:1 faithful to PC MMD; Portrait splits ratio compensation between mild FOV widening and distance pullback to avoid fisheye & cropping
  const baseFov = THREE.MathUtils.clamp(fov || 30, 12, 110);
  let adaptedFov = baseFov;
  let portraitRatioPullback = 1.0;
  const shouldAdaptHorPlus = isPortrait || aspect < 1.25 || adaptConfig.orientationMode === 'portrait';
  if (shouldAdaptHorPlus && aspect < adaptConfig.referenceAspect && adaptConfig.horPlusBlend > 1e-4) {
    const aspectRatio = THREE.MathUtils.clamp(adaptConfig.referenceAspect / aspect, 1.0, 2.25);
    const orientScale = isPortrait ? 1.0 : 0.42;
    const effectiveRatio = THREE.MathUtils.lerp(1.0, aspectRatio, adaptConfig.horPlusBlend * orientScale);
    const bal = isPortrait ? THREE.MathUtils.clamp(adaptConfig.portraitFovRatioBalance ?? 0.65, 0, 1) : 0;
    const fovRatioPart = Math.pow(effectiveRatio, 1.0 - bal);
    const halfRad = THREE.MathUtils.degToRad(baseFov * 0.5);
    const tanHalf = Math.tan(halfRad);
    adaptedFov = THREE.MathUtils.radToDeg(2 * Math.atan(tanHalf * fovRatioPart));
    if (isPortrait && bal > 1e-4) {
      const fovCeilingPre = Math.max(baseFov, adaptConfig.maxAdaptedFov);
      const clampedPreDeg = THREE.MathUtils.clamp(adaptedFov, 15, fovCeilingPre);
      const clampedTan = Math.tan(THREE.MathUtils.degToRad(clampedPreDeg * 0.5));
      const targetHalfTan = tanHalf * effectiveRatio;
      const neededPullback = targetHalfTan / Math.max(1e-4, clampedTan);
      portraitRatioPullback = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(1.0, Math.max(1.0, neededPullback), bal),
        1.0,
        1.55
      );
    }
  }
  const fovCeiling = Math.max(baseFov, adaptConfig.maxAdaptedFov);
  const safeFov = THREE.MathUtils.clamp(adaptedFov, 15, fovCeiling);
  if (Math.abs(camera.fov - safeFov) > 0.08) {
    camera.fov = safeFov;
    camera.updateProjectionMatrix();
  }

  // Preserve signed distance accurately (including dist === 0 FPS/fixed-target shots)
  const rawSigned = Number.isFinite(dist) ? dist : -3.2;
  const sign = rawSigned <= 0 ? -1 : 1;
  const portraitNarrowness = isPortrait
    ? THREE.MathUtils.clamp((1.0 - aspect) / 0.55, 0.35, 1.0)
    : 0;
  const effectivePortraitScale =
    adaptConfig.orientationMode === 'portrait'
      ? adaptConfig.portraitDistanceScale
      : THREE.MathUtils.lerp(1.0, adaptConfig.portraitDistanceScale, portraitNarrowness);
  const distScale = isPortrait
    ? effectivePortraitScale * portraitRatioPullback
    : adaptConfig.landscapeDistanceScale;

  let mag = THREE.MathUtils.clamp(
    Math.abs(rawSigned) * distScale + adaptConfig.vmdDistanceBias,
    0.0,
    38.0
  );

  // Small Custom Stage Zoom Compression + Min/Max Stage Distance Clamping
  if (stageBounds && adaptConfig.stageBoundsAdaptEnabled && mag > 0.05) {
    const refRadius = Math.max(2.0, adaptConfig.stageZoomRefRadius);
    const stageScale = Math.min(1.0, stageBounds.horizRadius / refRadius);
    if (stageScale < 1.0 && adaptConfig.smallStageZoomCompress > 1e-4) {
      mag *= THREE.MathUtils.lerp(1.0, stageScale, adaptConfig.smallStageZoomCompress);
    }
    // Soft-knee compress oversized VMD zoom spikes before hard limit
    const softStart = stageBounds.horizRadius * 1.05;
    if (mag > softStart && adaptConfig.smallStageZoomCompress > 1e-4) {
      const excess = mag - softStart;
      mag = softStart + excess * (1.0 - adaptConfig.smallStageZoomCompress * 0.72);
    }
    const minD = Math.min(adaptConfig.minStageCamDist, adaptConfig.maxStageCamDist);
    const stageMax = Math.max(minD, Math.min(adaptConfig.maxStageCamDist, stageBounds.horizRadius * 1.28));
    mag = THREE.MathUtils.clamp(mag, minD, stageMax);
  }
  const adjustedDist = sign * mag;

  // Exact babylon-mmd RotationYawPitchRoll(-ry, -rx, -rz) mapped Z -> -Z into Three.js YXZ: (+rx, +ry, -rz)
  const rollAngle = -rz * adaptConfig.vmdRollWeight;
  _eulerCam.set(rx, ry, rollAngle, 'YXZ');
  _camOffset.set(0, 0, -adjustedDist).applyEuler(_eulerCam);
  camera.position.copy(targetOut).add(_camOffset);

  // Enforce Floor Clearance + Imported Stage Wall/Ceiling Containment
  const prevY = camera.position.y;
  const didClamp = clampPositionInsideStageBounds(
    camera.position,
    targetOut,
    stageBounds,
    adaptConfig,
    stageFloorY
  );
  if (didClamp) {
    const lift = camera.position.y - prevY;
    if (lift > 0.04) {
      const dx = targetOut.x - camera.position.x;
      const dy = targetOut.y - camera.position.y;
      const dz = targetOut.z - camera.position.z;
      const horiz = Math.hypot(dx, dz);
      if (horiz > 0.08) {
        const aimPitch = Math.atan2(dy, horiz);
        const aimBlend = THREE.MathUtils.clamp((lift - 0.04) / 0.24, 0, 1);
        _eulerCam.x = THREE.MathUtils.lerp(rx, aimPitch, aimBlend);
      }
    }
  }

  camera.quaternion.setFromEuler(_eulerCam);
  camera.up.set(0, 1, 0).applyQuaternion(camera.quaternion);

  return {
    isPortrait,
    adaptedFov: safeFov,
    rawDistance: adjustedDist,
    isHardCutSpan,
  };
}

// Generate Built-In Studio VMD Motions (with Camera Motion)
export function createBuiltinDanceVMD(
  preset: BuiltinMotionPreset
): ParsedVMD {
  const fps = 30;
  const duration = 8.0;
  const totalFrames = fps * duration;

  const boneFrames = new Map<string, VMDBoneKeyframe[]>();
  const cameraFrames: VMDCameraKeyframe[] = [];

  const pushBone = (
    name: string,
    frame: number,
    pos: [number, number, number],
    rx: number,
    ry: number,
    rz: number
  ) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
    let arr = boneFrames.get(name);
    if (!arr) {
      arr = [];
      boneFrames.set(name, arr);
    }
    arr.push({ boneName: name, frame, position: pos, quaternion: [q.x, q.y, q.z, q.w] });
  };

  for (let f = 0; f <= totalFrames; f += 2) {
    const t = f / fps;
    const beat = t * Math.PI * 2.0; // Seamless 120 BPM 8-second loop

    // 01. Seductive Runway Model Walk — clean thigh clearance + wide arms swaying front & back
    const stride = Math.sin(beat);
    const liftPhase = Math.cos(beat);
    const hipDropY = -0.032 + Math.abs(liftPhase) * 0.026;
    const hipSwayX = -liftPhase * 0.024;
    const hipRoll = -liftPhase * 0.14;
    const hipYaw = -stride * 0.18;

    pushBone('センター', f, [hipSwayX, hipDropY, 0], 0, 0, 0);
    pushBone('腰', f, [0, 0, 0], 0.045 + Math.sin(beat * 2) * 0.025, hipYaw, hipRoll);
    pushBone('下半身', f, [0, 0, 0], 0, hipYaw * 0.35, hipRoll * 0.18);
    pushBone('上半身', f, [0, 0, 0], -0.04, -hipYaw * 0.88, -hipRoll * 0.85);
    pushBone('上半身2', f, [0, 0, 0], -0.03 + Math.sin(beat * 2) * 0.025, hipYaw * 0.22, -hipRoll * 0.22);
    pushBone('頭', f, [0, 0, 0], 0.04, -hipYaw * 0.36, -hipRoll * 0.15);

    const armSwingY = stride * 0.46;
    pushBone('左肩', f, [0, 0, 0], 0, armSwingY * 0.18, -0.06);
    pushBone('右肩', f, [0, 0, 0], 0, armSwingY * 0.18, 0.06);
    pushBone('左腕', f, [0, 0, 0], 0.06, armSwingY, -0.28 + Math.cos(beat * 2) * 0.05);
    pushBone('右腕', f, [0, 0, 0], 0.06, armSwingY, 0.28 - Math.cos(beat * 2) * 0.05);
    pushBone('左ひじ', f, [0, 0, 0], 0, -0.18 - Math.max(0, -stride) * 0.14, -0.10);
    pushBone('右ひじ', f, [0, 0, 0], 0, 0.18 + Math.max(0, stride) * 0.14, 0.10);
    pushBone('左手首', f, [0, 0, 0], 0, 0.10 * liftPhase, -0.12);
    pushBone('右手首', f, [0, 0, 0], 0, -0.10 * liftPhase, 0.12);

    const stepL = Math.max(0, liftPhase);
    const stepR = Math.max(0, -liftPhase);
    const passOffsetL = stepL * 0.018;
    const passOffsetR = -stepR * 0.018;
    pushBone('左足ＩＫ', f, [passOffsetL, stepL * 0.085, stride * 0.19], 0, 0, 0);
    pushBone('右足ＩＫ', f, [passOffsetR, stepR * 0.085, -stride * 0.19], 0, 0, 0);

    cameraFrames.push({
      frame: f,
      distance: -(2.6 + Math.sin(beat * 0.25) * 0.26),
      position: [hipSwayX * 0.35, 0.94 + hipDropY * 0.35, 0],
      rotation: [-(0.06 + Math.sin(beat * 0.25) * 0.05), Math.sin(beat * 0.25) * 0.44, 0],
      fov: 38,
      perspective: true,
    });
  }

  const labelMap: Record<BuiltinMotionPreset, string> = {
    model_walk: '01. Seductive Model Walk',
  };

  return {
    id: `builtin_${preset}`,
    name: labelMap[preset],
    modelName: 'Studio Character',
    builtinPreset: preset,
    duration,
    boneFrames,
    morphFrames: new Map(),
    cameraFrames,
    hasCamera: true,
    hasFootIKMotion: true,
  };
}

export type MotionTrackFilter =
  | 'all'
  | 'upper_body'
  | 'lower_body'
  | 'arms'
  | 'legs'
  | 'head_morphs';

function matchesMotionTrackFilter(boneName: string, filter: MotionTrackFilter): boolean {
  if (filter === 'all') return true;
  const n = boneName.trim();
  if (filter === 'upper_body') {
    return /上半身|胸|乳|肩|腕|ひじ|手|指|首|頭|upper|chest|spine|neck|head|arm|shoulder|elbow|hand|wrist|bust/i.test(n);
  }
  if (filter === 'lower_body') {
    return /センター|グルーブ|腰|下半身|尻|臀|足|ひざ|膝|つま先|center|groove|pelvis|hip|lower|glute|leg|thigh|knee|foot|toe/i.test(n);
  }
  if (filter === 'arms') {
    return /肩|腕|ひじ|手首|指|shoulder|arm|elbow|wrist|hand|thumb|index|middle|ring|pinky/i.test(n);
  }
  if (filter === 'legs') {
    return /足|ひざ|膝|つま先|thigh|leg|knee|foot|ankle|toe/i.test(n);
  }
  if (filter === 'head_morphs') {
    return /首|頭|目|眉|mouth|head|neck|eye/i.test(n);
  }
  return true;
}

export function sliceVMDRange(
  vmd: ParsedVMD,
  startSec: number,
  endSec: number,
  filter: MotionTrackFilter = 'all'
): ParsedVMD {
  const sSec = Math.max(0, Math.min(startSec, endSec));
  const eSec = Math.max(sSec + 0.1, endSec);
  const startFrame = Math.round(sSec * 30);
  const endFrame = Math.round(eSec * 30);

  const boneFrames = new Map<string, VMDBoneKeyframe[]>();
  vmd.boneFrames.forEach((list, boneName) => {
    if (!matchesMotionTrackFilter(boneName, filter)) return;
    const sliced = list
      .filter((kf) => kf.frame >= startFrame && kf.frame <= endFrame)
      .map((kf) => ({
        boneName: kf.boneName,
        frame: Math.max(0, kf.frame - startFrame),
        position: [...kf.position] as [number, number, number],
        quaternion: [...kf.quaternion] as [number, number, number, number],
        interp: kf.interp ? [...kf.interp] : undefined,
      }));
    if (sliced.length > 0) boneFrames.set(boneName, sliced);
  });

  const morphFrames = new Map<string, VMDMorphKeyframe[]>();
  if (filter === 'all' || filter === 'head_morphs') {
    vmd.morphFrames.forEach((list, morphName) => {
      const sliced = list
        .filter((kf) => kf.frame >= startFrame && kf.frame <= endFrame)
        .map((kf) => ({
          morphName: kf.morphName,
          frame: Math.max(0, kf.frame - startFrame),
          weight: kf.weight,
        }));
      if (sliced.length > 0) morphFrames.set(morphName, sliced);
    });
  }

  const cameraFrames =
    filter === 'all'
      ? vmd.cameraFrames
          .filter((cf) => cf.frame >= startFrame && cf.frame <= endFrame)
          .map((cf) => ({
            ...cf,
            frame: Math.max(0, cf.frame - startFrame),
            position: [...cf.position] as [number, number, number],
            rotation: [...cf.rotation] as [number, number, number],
            interp: cf.interp ? [...cf.interp] : undefined,
          }))
      : [];

  const lightFrames =
    filter === 'all' && vmd.lightFrames
      ? vmd.lightFrames
          .filter((lf) => lf.frame >= startFrame && lf.frame <= endFrame)
          .map((lf) => ({
            frame: Math.max(0, lf.frame - startFrame),
            color: [...lf.color] as [number, number, number],
            direction: [...lf.direction] as [number, number, number],
          }))
      : [];

  const maxF = Math.max(3, endFrame - startFrame);
  return {
    id: `vmd_slice_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    name: `${vmd.name} [${sSec.toFixed(1)}-${eSec.toFixed(1)}s]`,
    modelName: vmd.modelName,
    duration: Math.max(0.25, maxF / 30),
    boneFrames,
    morphFrames,
    cameraFrames,
    lightFrames,
    hasCamera: cameraFrames.length > 0,
    hasLight: lightFrames.length > 0,
    hasFootIKMotion: vmd.hasFootIKMotion && (filter === 'all' || filter === 'lower_body' || filter === 'legs'),
  };
}

export function combineVMDClips(
  base: ParsedVMD,
  overlay: ParsedVMD,
  mode: 'append' | 'layer' | 'insert_at',
  insertAtSec = 0
): ParsedVMD {
  const frameOffset =
    mode === 'append'
      ? Math.round(base.duration * 30)
      : mode === 'insert_at'
        ? Math.max(0, Math.round(insertAtSec * 30))
        : 0;

  const boneFrames = new Map<string, VMDBoneKeyframe[]>();
  base.boneFrames.forEach((list, name) => {
    boneFrames.set(
      name,
      list.map((k) => ({
        boneName: k.boneName,
        frame: k.frame,
        position: [...k.position] as [number, number, number],
        quaternion: [...k.quaternion] as [number, number, number, number],
        interp: k.interp ? [...k.interp] : undefined,
      }))
    );
  });

  overlay.boneFrames.forEach((list, name) => {
    const dest = boneFrames.get(name) ?? [];
    const mapped = list.map((k) => ({
      boneName: k.boneName,
      frame: k.frame + frameOffset,
      position: [...k.position] as [number, number, number],
      quaternion: [...k.quaternion] as [number, number, number, number],
      interp: k.interp ? [...k.interp] : undefined,
    }));
    const frameSet = new Set(mapped.map((m) => m.frame));
    const merged = [...dest.filter((d) => !frameSet.has(d.frame)), ...mapped].sort(
      (a, b) => a.frame - b.frame
    );
    boneFrames.set(name, merged);
  });

  const morphFrames = new Map<string, VMDMorphKeyframe[]>();
  base.morphFrames.forEach((list, name) => {
    morphFrames.set(
      name,
      list.map((k) => ({ morphName: k.morphName, frame: k.frame, weight: k.weight }))
    );
  });
  overlay.morphFrames.forEach((list, name) => {
    const dest = morphFrames.get(name) ?? [];
    const mapped = list.map((k) => ({
      morphName: k.morphName,
      frame: k.frame + frameOffset,
      weight: k.weight,
    }));
    const frameSet = new Set(mapped.map((m) => m.frame));
    const merged = [...dest.filter((d) => !frameSet.has(d.frame)), ...mapped].sort(
      (a, b) => a.frame - b.frame
    );
    morphFrames.set(name, merged);
  });

  const camMap = new Map<number, VMDCameraKeyframe>();
  base.cameraFrames.forEach((c) => camMap.set(c.frame, { ...c, interp: c.interp ? [...c.interp] : undefined }));
  overlay.cameraFrames.forEach((c) =>
    camMap.set(c.frame + frameOffset, { ...c, frame: c.frame + frameOffset, interp: c.interp ? [...c.interp] : undefined })
  );
  const cameraFrames = Array.from(camMap.values()).sort((a, b) => a.frame - b.frame);

  const lightMap = new Map<number, VMDLightKeyframe>();
  (base.lightFrames || []).forEach((l) => lightMap.set(l.frame, { ...l }));
  (overlay.lightFrames || []).forEach((l) => lightMap.set(l.frame + frameOffset, { ...l, frame: l.frame + frameOffset }));
  const lightFrames = Array.from(lightMap.values()).sort((a, b) => a.frame - b.frame);

  let maxFrame = 0;
  boneFrames.forEach((l) => l.forEach((k) => { if (k.frame > maxFrame) maxFrame = k.frame; }));
  morphFrames.forEach((l) => l.forEach((k) => { if (k.frame > maxFrame) maxFrame = k.frame; }));
  cameraFrames.forEach((k) => { if (k.frame > maxFrame) maxFrame = k.frame; });
  lightFrames.forEach((k) => { if (k.frame > maxFrame) maxFrame = k.frame; });

  return {
    id: `vmd_mix_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    name: `${base.name} + ${overlay.name}`,
    modelName: base.modelName || overlay.modelName,
    duration: Math.max(0.5, maxFrame / 30),
    boneFrames,
    morphFrames,
    cameraFrames,
    lightFrames,
    hasCamera: cameraFrames.length > 0,
    hasLight: lightFrames.length > 0,
    hasFootIKMotion: base.hasFootIKMotion || overlay.hasFootIKMotion,
  };
}

// Lookup Unicode -> Shift-JIS byte sequence by building reverse table once from browser TextDecoder('shift-jis')
let unicodeToSjisMap: Map<string, number[]> | null = null;
function getUnicodeToSjisMap(): Map<string, number[]> {
  if (unicodeToSjisMap) return unicodeToSjisMap;
  const map = new Map<string, number[]>();
  const dec = new TextDecoder('shift-jis', { fatal: true });
  for (let b = 0x20; b <= 0x7e; b++) map.set(String.fromCharCode(b), [b]);
  for (let b = 0xa1; b <= 0xdf; b++) {
    try {
      const ch = dec.decode(new Uint8Array([b]));
      if (ch && !map.has(ch)) map.set(ch, [b]);
    } catch { /* ignore */ }
  }
  const leadRanges: [number, number][] = [[0x81, 0x9f], [0xe0, 0xef]];
  for (const [start, end] of leadRanges) {
    for (let hi = start; hi <= end; hi++) {
      for (let lo = 0x40; lo <= 0xfc; lo++) {
        if (lo === 0x7f) continue;
        try {
          const ch = dec.decode(new Uint8Array([hi, lo]));
          if (ch && !map.has(ch)) map.set(ch, [hi, lo]);
        } catch { /* invalid codepoint */ }
      }
    }
  }
  unicodeToSjisMap = map;
  return map;
}

function writeFixedShiftJis(out: Uint8Array, offset: number, length: number, str: string) {
  out.fill(0, offset, offset + length);
  const sjis = getUnicodeToSjisMap();
  let cursor = 0;
  for (let i = 0; i < str.length && cursor < length; i++) {
    const ch = str[i];
    const seq = sjis.get(ch) ?? [0x3f];
    if (cursor + seq.length > length) break;
    for (let k = 0; k < seq.length; k++) {
      out[offset + cursor++] = seq[k];
    }
  }
}

export function serializeVMDToBinary(vmd: ParsedVMD): ArrayBuffer {
  const flatBones: VMDBoneKeyframe[] = [];
  vmd.boneFrames.forEach((list) => list.forEach((k) => flatBones.push(k)));
  const flatMorphs: VMDMorphKeyframe[] = [];
  vmd.morphFrames.forEach((list) => list.forEach((k) => flatMorphs.push(k)));
  const cams = vmd.cameraFrames;

  const headerSize = 50;
  const totalBytes =
    headerSize +
    4 + flatBones.length * 111 +
    4 + flatMorphs.length * 23 +
    4 + cams.length * 61 +
    12; // 0 lights + 0 shadows + 0 ik

  const buf = new ArrayBuffer(totalBytes);
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  writeFixedShiftJis(bytes, 0, 30, 'Vocaloid Motion Data 0002');
  writeFixedShiftJis(bytes, 30, 20, vmd.modelName || 'Studio Character');
  let offset = 50;

  view.setUint32(offset, flatBones.length, true);
  offset += 4;

  // Linear Bezier default table
  for (let i = 0; i < flatBones.length; i++) {
    const kf = flatBones[i];
    writeFixedShiftJis(bytes, offset, 15, kf.boneName);
    offset += 15;
    view.setUint32(offset, Math.max(0, Math.round(kf.frame)), true);
    offset += 4;
    view.setFloat32(offset, kf.position[0] / 0.08, true);
    view.setFloat32(offset + 4, kf.position[1] / 0.08, true);
    view.setFloat32(offset + 8, -kf.position[2] / 0.08, true);
    offset += 12;
    view.setFloat32(offset, -kf.quaternion[0], true);
    view.setFloat32(offset + 4, -kf.quaternion[1], true);
    view.setFloat32(offset + 8, kf.quaternion[2], true);
    view.setFloat32(offset + 12, kf.quaternion[3], true);
    offset += 16;
    // Preserve 16-byte bone Bezier matrix across 64 bytes or write linear (20,20,107,107)
    if (kf.interp && kf.interp.length >= 16) {
      for (let k = 0; k < 64; k++) {
        bytes[offset + k] = kf.interp[k % 16] & 0xff;
      }
    } else {
      for (let r = 0; r < 16; r++) {
        const val = r < 8 ? 20 : 107;
        for (let rep = 0; rep < 4; rep++) bytes[offset + rep * 16 + r] = val;
      }
    }
    offset += 64;
  }

  view.setUint32(offset, flatMorphs.length, true);
  offset += 4;
  for (let i = 0; i < flatMorphs.length; i++) {
    const mf = flatMorphs[i];
    writeFixedShiftJis(bytes, offset, 15, mf.morphName);
    offset += 15;
    view.setUint32(offset, Math.max(0, Math.round(mf.frame)), true);
    offset += 4;
    view.setFloat32(offset, mf.weight, true);
    offset += 4;
  }

  view.setUint32(offset, cams.length, true);
  offset += 4;
  for (let i = 0; i < cams.length; i++) {
    const cf = cams[i];
    view.setUint32(offset, Math.max(0, Math.round(cf.frame)), true);
    offset += 4;
    view.setFloat32(offset, cf.distance / 0.08, true);
    offset += 4;
    view.setFloat32(offset, cf.position[0] / 0.08, true);
    view.setFloat32(offset + 4, cf.position[1] / 0.08, true);
    view.setFloat32(offset + 8, -cf.position[2] / 0.08, true);
    offset += 12;
    view.setFloat32(offset, cf.rotation[0], true);
    view.setFloat32(offset + 4, cf.rotation[1], true);
    view.setFloat32(offset + 8, cf.rotation[2], true);
    offset += 12;
    if (cf.interp && cf.interp.length >= 24) {
      for (let k = 0; k < 24; k++) bytes[offset + k] = cf.interp[k] & 0xff;
    } else {
      // Standard linear 24-byte camera interpolation [20, 107, 20, 107] x 6 channels
      for (let ch = 0; ch < 6; ch++) {
        bytes[offset + ch * 4 + 0] = 20;
        bytes[offset + ch * 4 + 1] = 107;
        bytes[offset + ch * 4 + 2] = 20;
        bytes[offset + ch * 4 + 3] = 107;
      }
    }
    offset += 24;
    view.setUint32(offset, Math.round(cf.fov || 40), true);
    offset += 4;
    view.setUint8(offset, cf.perspective ? 0 : 1);
    offset += 1;
  }

  view.setUint32(offset, 0, true); // lights
  view.setUint32(offset + 4, 0, true); // shadows
  view.setUint32(offset + 8, 0, true); // iks

  return buf;
}
