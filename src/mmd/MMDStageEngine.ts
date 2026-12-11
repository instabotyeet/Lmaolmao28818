import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DualKawaseBloomPass, MobileDepthFXPass, UberPostPass } from './MobilePostFX';
import { MMDIKSolver } from './MMDIKSolver';
import {
  AutoCenterMode,
  BodyProportions,
  BonePoseOffset,
  CameraKeyframeCurve,
  CameraPreset,
  CameraPresetConfig,
  CameraViewMode,
  CastFormation,
  CrowdSilhouetteConfig,
  CustomCameraKeyframe,
  DEFAULT_STAGE_PROPERTIES,
  ExperimentalSettings,
  ExtendedPosePreset,
  FloorGroundingConfig,
  LoadedMMDModel,
  MorphQuickPreset,
  ParsedVMD,
  PerformanceMode,
  PhysicsEngineMode,
  PMXBulletPhysicsConfig,
  ResolutionPreset,
  SavedModelState,
  SceneCharacterSummary,
  SecondJiggleConfig,
  ShaderId,
  ShaderParams,
  StageAdvancedConfig,
  StageBackdrop,
  StageInteractionMode,
  StageRenderStats,
  TapJiggleZone,
  VideoExportQuality,
  VmdCameraAdaptConfig,
  ZZZPhysicsConfig,
} from '../types';
import {
  AdvancedRenderConfig,
  classifyMaterialRole,
  createDefaultAdvancedRenderConfig,
  createDefaultMaterialSlotOverride,
  MaterialRole,
  MaterialSlotOverride,
  MaterialSlotSummary,
  PostFxPrecisionTier,
  sanitizeAdvancedRenderConfig,
  sanitizeMaterialSlotOverride,
} from './AdvancedRenderConfig';
import {
  cloneDefaultCameraPresets,
  evaluateCustomCameraTrack,
} from './CameraPresets';
import {
  applyMaterialSlotOverrideToMaterial,
  applyShaderPresetToModel,
  configureCharacterMaterialMeta,
  createGlobalShaderUniforms,
  createOutlineShaderMaterial,
  DEFAULT_BODY_PROPORTIONS,
  DEFAULT_PER_SHADER_PARAMS,
  hasDefaultBodyProportions,
  JiggleShaderUniforms,
  syncAdvancedMaterialVariants,
  syncAdvancedShaderUniforms,
  syncAnatomyUniforms,
  syncMaterialShaderVariants,
} from './ShaderLibrary';
import { clonePartOverrides, DEFAULT_ZZZ_CONFIG, ZZZPhysicsEngine } from './ZZZPhysicsEngine';
import { DEFAULT_SECOND_CONFIG, SecondJigglePhysicsEngine } from './SecondJigglePhysicsEngine';
import { DEFAULT_PMX_BULLET_CONFIG, PMXBulletPhysicsEngine } from './PMXBulletPhysicsEngine';
import { createStudioMMDCharacter, isBreastBone, isGluteBone, optimizeModelHighPoly, parsePMXOrPMD } from './PMXParser';
import {
  clampPositionInsideStageBounds,
  CompiledVMDBindings,
  compileVMDForCharacter,
  createBuiltinDanceVMD,
  DEFAULT_VMD_CAMERA_ADAPT_CONFIG,
  evaluateCompiledVMDAtTime,
  evaluateVMDCameraAtTime,
  evaluateVMDLightAtTime,
  parseVMD,
  sanitizeVmdCameraAdaptConfig,
  VMDCameraEvalResult,
} from './VMDParser';
import { audioSyncManager } from './AudioSyncManager';
import { KawaiiStageEngine } from './KawaiiStageEngine';
import { StageBuilder } from './StageBuilder';
import {
  DEFAULT_CROWD_CONFIG,
  DEFAULT_EXPERIMENTAL_SETTINGS,
  DEFAULT_FLOOR_GROUNDING_CONFIG,
  DEFAULT_STAGE_ADVANCED_CONFIG,
  sanitizeFloorGroundingConfig,
} from './StageThemes';
import type { ImportedStageAsset } from './AssetImporter';

interface ExtDisjointTimerQueryWebGL2 {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
  readonly QUERY_RESULT_AVAILABLE_EXT: number;
  readonly QUERY_RESULT_EXT: number;
}

const _bloomTintTmp = new THREE.Color('#66f7ff');
const _prevClearColTmp = new THREE.Color();
const _fillDirWorld = new THREE.Vector3(-0.6, 0.35, 0.65).normalize();
const _pointPosWorld = new THREE.Vector3(0.8, 1.4, 1.1);
const _spotPosWorld = new THREE.Vector3(1.2, 3.2, 2.2);
const _spotTargetWorld = new THREE.Vector3(0, 1.0, 0);
const _spotDirWorld = new THREE.Vector3();

// Pre-allocated math helpers (zero GC inside render loop & tap raycast)
const _camTarget = new THREE.Vector3(0, 0.95, 0);
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _poseEuler = new THREE.Euler();
const _grantDeltaQ = new THREE.Quaternion();
const _grantLerpQ = new THREE.Quaternion();
const _grantVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _raySphereCenter = new THREE.Vector3();
const _rayToCenter = new THREE.Vector3();
const _hitBoneWorld = new THREE.Vector3();
const _hitBoneWorldB = new THREE.Vector3();
const _camRightVec = new THREE.Vector3();
const _camUpVec = new THREE.Vector3();
const _camLookDir = new THREE.Vector3();
const _camSwipeAccel = new THREE.Vector3();
const _holdDriveVec = new THREE.Vector3();
const _stgLightDirWorld = new THREE.Vector3(0.4, 0.75, 0.55).normalize();
const _stgLightDirView = new THREE.Vector3(0.4, 0.75, 0.55).normalize();
const _stgLightColor = new THREE.Color(1, 0.96, 0.92);
const _vmdLightDirTmp = new THREE.Vector3();
const _vmdLightColTmp = new THREE.Color();
const _gazeHeadPos = new THREE.Vector3();
const _gazeToCam = new THREE.Vector3();
const _gazeHeadQuat = new THREE.Quaternion();
const _gazeEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _gazeDeltaQ = new THREE.Quaternion();
const _floorDragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _floorDragHit = new THREE.Vector3();
const _followCharDelta = new THREE.Vector3();
const _liveCenter = new THREE.Vector3();
const _pelvisWorld = new THREE.Vector3();
const _customCamPos = new THREE.Vector3();
const _customCamTarget = new THREE.Vector3();
const _customRollAxis = new THREE.Vector3();
const _customRollQuat = new THREE.Quaternion();
const _camViewFwd = new THREE.Vector3();
const _vmdAnchorDelta = new THREE.Vector3();
const _vmdGuardGoal = new THREE.Vector3();
const _vmdProjTmp = new THREE.Vector3();
const _vmdSamplePt = new THREE.Vector3();
const _skelOffsetMatrix = new THREE.Matrix4();
const _worldQuatMat = new THREE.Matrix4();
const _fpBoxTmp = new THREE.Box3();
const _fpSizeTmp = new THREE.Vector3();
const _fpCenterTmp = new THREE.Vector3();

function readMatWorldPosAndQuat(
  mat: THREE.Matrix4,
  outPos: THREE.Vector3,
  outQuat: THREE.Quaternion
) {
  const e = mat.elements;
  outPos.set(e[12], e[13], e[14]);
  const sxSq = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
  const sySq = e[4] * e[4] + e[5] * e[5] + e[6] * e[6];
  const szSq = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
  if (
    Math.abs(sxSq - 1.0) <= 1e-4 &&
    Math.abs(sySq - 1.0) <= 1e-4 &&
    Math.abs(szSq - 1.0) <= 1e-4
  ) {
    outQuat.setFromRotationMatrix(mat);
    return;
  }
  const invSx = sxSq > 1e-12 ? 1 / Math.sqrt(sxSq) : 0;
  const invSy = sySq > 1e-12 ? 1 / Math.sqrt(sySq) : 0;
  const invSz = szSq > 1e-12 ? 1 / Math.sqrt(szSq) : 0;
  const me = _worldQuatMat.elements;
  me[0] = e[0] * invSx;
  me[1] = e[1] * invSx;
  me[2] = e[2] * invSx;
  me[3] = 0;
  me[4] = e[4] * invSy;
  me[5] = e[5] * invSy;
  me[6] = e[6] * invSy;
  me[7] = 0;
  me[8] = e[8] * invSz;
  me[9] = e[9] * invSz;
  me[10] = e[10] * invSz;
  me[11] = 0;
  me[12] = 0;
  me[13] = 0;
  me[14] = 0;
  me[15] = 1;
  outQuat.setFromRotationMatrix(_worldQuatMat);
}

interface SlotChainStep {
  node: THREE.Object3D;
  parent: THREE.Object3D | null;
  isDynamic: boolean;
}

interface SlotSkeletonBinder {
  skeleton: THREE.Skeleton;
  boneTopoIndices: Int32Array;
  rawUpdate: () => void;
}

interface GazeRigState {
  neckBone: THREE.Bone | null;
  headBone: THREE.Bone | null;
  bothEyesBone: THREE.Bone | null;
  leftEyeBone: THREE.Bone | null;
  rightEyeBone: THREE.Bone | null;
  blinkMorphs: { influences: number[]; index: number }[];
  blinkTimer: number;
  blinkDuration: number;
  doubleBlinkPending: boolean;
  currentBlink: number;
  headYaw: number;
  headPitch: number;
  eyeYaw: number;
  eyePitch: number;
}

interface HitBoneCache {
  headBone: THREE.Bone | null;
  chestCenterBone: THREE.Bone | null;
  chestLeftBone: THREE.Bone | null;
  chestRightBone: THREE.Bone | null;
  hipCenterBone: THREE.Bone | null;
  gluteLeftBone: THREE.Bone | null;
  gluteRightBone: THREE.Bone | null;
  thighLeftBone: THREE.Bone | null;
  thighRightBone: THREE.Bone | null;
  kneeLeftBone: THREE.Bone | null;
  kneeRightBone: THREE.Bone | null;
  armLeftBone: THREE.Bone | null;
  elbowLeftBone: THREE.Bone | null;
  armRightBone: THREE.Bone | null;
  elbowRightBone: THREE.Bone | null;
}

interface FloorContactBoneSet {
  ankles: THREE.Bone[];
  toes: THREE.Bone[];
  knees: THREE.Bone[];
  pelvis: THREE.Bone[];
  wrists: THREE.Bone[];
  head: THREE.Bone | null;
  ankleClearance: number;
  toeClearance: number;
}

const _grantAxis = new THREE.Vector3();

interface CompiledGrantEntry {
  bone: THREE.Bone;
  parent: THREE.Bone;
  ratio: number;
  grantRotation: boolean;
  grantTranslation: boolean;
  localGrant: boolean;
  preGrantParentQuat: THREE.Quaternion;
  restParentPos?: THREE.Vector3;
  restParentQuat?: THREE.Quaternion;
}

interface CompiledPoseOverrideEntry {
  bone: THREE.Bone;
  quat: THREE.Quaternion;
}

interface CompiledMorphOverrideEntry {
  influences: number[];
  index: number;
  weight: number;
}

export interface SceneCharacterSlot {
  id: string;
  model: LoadedMMDModel;
  uniforms: JiggleShaderUniforms;
  jiggleEngine: ZZZPhysicsEngine;
  secondJiggleEngine: SecondJigglePhysicsEngine;
  pmxBulletEngine: PMXBulletPhysicsEngine;
  bonesByName: Map<string, THREE.Bone>;
  restPositions: Map<THREE.Bone, THREE.Vector3>;
  restQuaternions: Map<THREE.Bone, THREE.Quaternion>;
  restPosList: (THREE.Vector3 | undefined)[];
  restQuatList: (THREE.Quaternion | undefined)[];
  compiledGrants: CompiledGrantEntry[];
  compiledPoseOverrides: CompiledPoseOverrideEntry[];
  compiledMorphOverrides: CompiledMorphOverrideEntry[];
  compiledVMD: CompiledVMDBindings | null;
  ikSolver: MMDIKSolver | null;
  ikTargetNames: string[];
  ikEnableTracks: ({ frame: number; enabled: boolean }[] | null)[];
  ikEnableCursors: Int32Array;
  legIkLinkBones: Set<THREE.Bone>;
  hitBones: HitBoneCache;
  gazeRig: GazeRigState;
  skeletonHelper: THREE.SkeletonHelper | null;
  contactShadow: THREE.Mesh;
  poseOverrides: Map<string, BonePoseOffset>;
  morphOverrides: Map<string, number>;
  lipMorphs: { influences: number[]; index: number }[];
  bodyProportions: BodyProportions;
  posX: number;
  posY: number;
  posZ: number;
  rotationY: number;
  scale: number;
  visible: boolean;
  manualPositioned: boolean;
  holdSwayPos: THREE.Vector3;
  holdSwayVel: THREE.Vector3;
  holdTargetSway: THREE.Vector3;
  holdYaw: number;
  holdYawVel: number;
  holdTargetYaw: number;
  topoNodes: THREE.Object3D[];
  topoParentIdx: Int32Array;
  topoNodeIndex: Map<THREE.Object3D, number>;
  topoDynamicMask: Uint8Array;
  topoDirtyScratch: Uint8Array;
  dynamicResetEntries: { bone: THREE.Bone; restPos: THREE.Vector3; restQuat: THREE.Quaternion }[];
  preIkAndGazeChain: SlotChainStep[];
  prePhysicsChain: SlotChainStep[];
  floorSyncChain: SlotChainStep[];
  floorContactBones: FloorContactBoneSet;
  floorAutoLiftY: number;
  skeletonBinders: SlotSkeletonBinder[];
  prevRootMatrix: Float32Array;
  hasRootMatrixCache: boolean;
  skeletonSyncedOnce: boolean;
  footprintOffsetX: number;
  footprintOffsetZ: number;
  footprintCenterLocalY: number;
  footprintRadius: number;
  materialOverrides: Map<number, MaterialSlotOverride>;
  outlineMeshes: { main: THREE.SkinnedMesh; outline: THREE.SkinnedMesh; edgeMats: THREE.MeshBasicMaterial[] }[];
}

export interface EngineSnapshotCallbacks {
  onTimeUpdate?: (time: number, duration: number) => void;
  onFpsUpdate?: (fps: number) => void;
  onStatsUpdate?: (stats: StageRenderStats) => void;
  onModelLoaded?: (model: LoadedMMDModel, cast: SceneCharacterSummary[], activeId: string) => void;
  onCastChanged?: (cast: SceneCharacterSummary[], activeId: string, activeModel: LoadedMMDModel | null) => void;
  onPokeFeedback?: (zone: TapJiggleZone) => void;
  onHoldJiggleChange?: (active: boolean, zone?: TapJiggleZone) => void;
  onContextLost?: (lost: boolean) => void;
  onOrientationChange?: (orientation: 'portrait' | 'landscape', aspect: number) => void;
}

export class MMDStageEngine {
  container: HTMLDivElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  isSoftwareGl = false;
  isMobileDevice = false;
  performanceMode: PerformanceMode = 'helio_60fps';
  private dynamicDprScale = 1.5;
  private shadowDirty = true;

  // Lighting & Advanced Modular Stage
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  pointLight: THREE.PointLight;
  spotLight: THREE.SpotLight;
  private hdrEnvTarget: THREE.WebGLRenderTarget | null = null;
  private lastAppliedShadowRes = 512;
  private lastAppliedAnisotropy = 2;
  private prevLightingKeySig = '';
  private cachedFillColor = new THREE.Color('#cbe2ff');
  private cachedPointColor = new THREE.Color('#fff1e6');
  private cachedSpotColor = new THREE.Color('#ffffff');
  advancedRender: AdvancedRenderConfig = createDefaultAdvancedRenderConfig();
  kawaiiStage: KawaiiStageEngine;
  stageBuilder: StageBuilder;
  floorMesh: THREE.Mesh;
  gridHelper: THREE.GridHelper;
  axesHelper: THREE.AxesHelper;
  activeCharRing: THREE.Mesh;
  private contactShadowTex: THREE.CanvasTexture;
  private currentBackdrop: StageBackdrop = 'obsidian';
  showGrid = true;
  showAxes = false;
  shadowsEnabled = false;
  fogEnabled = true;
  stageConfig: StageAdvancedConfig = { ...DEFAULT_STAGE_ADVANCED_CONFIG };
  crowdConfig: CrowdSilhouetteConfig = { ...DEFAULT_CROWD_CONFIG };
  experimentalSettings: ExperimentalSettings = { ...DEFAULT_EXPERIMENTAL_SETTINGS };
  resolutionPreset: ResolutionPreset = 'custom';
  customResolutionScale = 0.85;
  customTargetFps = 60;
  importedStageName: string | null = null;
  private composer: EffectComposer | null = null;
  private composerHasDepth = false;
  private composerBaseIsRgba8 = false;
  private composerPrecision: PostFxPrecisionTier = this.advancedRender.quality.postFxPrecision;
  private depthFxPass: MobileDepthFXPass | null = null;
  private bloomPass: DualKawaseBloomPass | null = null;
  private uberPostPass: UberPostPass | null = null;
  private scopeMaskTarget: THREE.WebGLRenderTarget | null = null;
  private prevCamPosForBlur = new THREE.Vector3();
  private hasPrevCamPosForBlur = false;
  private prevCharUvForBlur = new THREE.Vector2(0.5, 0.5);
  private hasPrevCharUvForBlur = false;
  private focusWorldTmp = new THREE.Vector3();
  private camDeltaTmp = new THREE.Vector3();
  private lastRenderPacingMs = 0;

  // Multi-Model Scene Cast & Direct Movement
  characters: SceneCharacterSlot[] = [];
  activeCharacterId: string | null = null;
  stageInteractionMode: StageInteractionMode = 'jiggle';
  private fallbackJiggle = new ZZZPhysicsEngine();
  private copiedPoseClipboard: Record<string, BonePoseOffset> | null = null;
  private activeDrag = {
    active: false,
    pointerId: -1,
    slotId: '',
    startClientX: 0,
    startRotY: 0,
    offsetX: 0,
    offsetZ: 0,
    lastNotifyMs: 0,
  };

  // Motion & Playback
  activeVMD: ParsedVMD | null = null;
  activeCameraVMD: ParsedVMD | null = null;
  vmdCameraAdapt: VmdCameraAdaptConfig = { ...DEFAULT_VMD_CAMERA_ADAPT_CONFIG };
  floorGrounding: FloorGroundingConfig = { ...DEFAULT_FLOOR_GROUNDING_CONFIG };
  private vmdGuardOffset = new THREE.Vector3();
  private vmdGuardPullback = 0;
  private lastVmdRawCamPos = new THREE.Vector3();
  private hasLastVmdRawCamPos = false;
  private lastVmdEvalResult: VMDCameraEvalResult | null = null;
  private resizeObserver: ResizeObserver | null = null;
  isPlaying = true;
  loopPlayback = true;
  currentTime = 0;
  playbackSpeed = 1.0;
  audioOffsetSec = 0;
  useVMDCamera = false;
  cameraMode: CameraViewMode = 'free360';
  freeViewMode: 'free360' = 'free360';
  autoOrbit360 = false;
  followActiveChar = false;
  autoCenterMode: AutoCenterMode = 'active';
  private activePresetOffsetX = 0;
  private prevAutoCenter = new THREE.Vector3();
  private hasPrevAutoCenter = false;
  private prevFollowPos = new THREE.Vector3();
  private hasPrevFollowPos = false;
  cameraPresetConfigs: Record<CameraPreset, CameraPresetConfig> = cloneDefaultCameraPresets();
  customCameraEnabled = false;
  customCameraPlaying = false;
  customCameraKeyframes: CustomCameraKeyframe[] = [];
  showSkeleton = false;
  eyeTracking = true;
  autoBlink = true;
  lipSyncEnabled = false;
  physicsFrozen = false;

  private camTransitionActive = false;

  // Brand-new Zenless Zone Zero Hybrid Physics Config + Separated 50-Property Soft-Body Pro Engine
  physicsEngineMode: PhysicsEngineMode = 'zzz_120fps';
  zzzPhysics: ZZZPhysicsConfig = {
    ...DEFAULT_ZZZ_CONFIG,
    parts: clonePartOverrides(DEFAULT_ZZZ_CONFIG.parts),
  };
  secondPhysics: SecondJiggleConfig = {
    ...DEFAULT_SECOND_CONFIG,
    parts: clonePartOverrides(DEFAULT_SECOND_CONFIG.parts),
  };
  pmxBulletPhysics: PMXBulletPhysicsConfig = {
    ...DEFAULT_PMX_BULLET_CONFIG,
    parts: clonePartOverrides(DEFAULT_PMX_BULLET_CONFIG.parts),
  };
  private lastMeasuredFps = 60;

  shaderId: ShaderId = 'matte';
  shaderParams: ShaderParams = { ...DEFAULT_PER_SHADER_PARAMS.matte };

  private frameId = 0;
  private disposed = false;
  private lastTickMs = performance.now();
  private lastHudNotifyMs = 0;
  private lastStatsNotifyMs = 0;
  private fpsFrameCount = 0;
  private frameWorkMsSum = 0;
  private fpsWindowStart = performance.now();
  private lastRenderedTimestampMs = 0;
  private pacerCadenceMisses = 0;
  private dprStepUpStableWindows = 0;
  private gpuTimerExt: ExtDisjointTimerQueryWebGL2 | null = null;
  private pendingGpuQueries: WebGLQuery[] = [];
  private smoothedGpuFrameMs = 0;
  private hasGpuTimerSample = false;
  private isExportRecording = false;
  private activeRecordTrack: (MediaStreamTrack & { requestFrame?: () => void }) | null = null;
  private recordingFrameSkip = false;
  private recordingTargetFps = 60;
  private pointerDownPos = { x: 0, y: 0, time: 0 };
  private holdGesture = {
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
    lastMoveTime: 0,
    holdActive: false,
    timerId: 0,
    slotId: '',
    zone: 'all' as TapJiggleZone,
    driveX: 0,
    driveY: 0,
    driveZ: 0,
    yawDrive: 0,
  };
  private prevCamAzimuth = 0;
  private camAzimuthInitialized = false;
  private smoothOrbitYawVel = 0;
  private swipeDriveActive = false;
  private callbacks: EngineSnapshotCallbacks;

  constructor(container: HTMLDivElement, callbacks: EngineSnapshotCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const glProbe = document.createElement('canvas').getContext('webgl2');
    if (glProbe) {
      const ext = glProbe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : glProbe.RENDERER;
      const gpu = String(glProbe.getParameter(param));
      glProbe.getExtension('WEBGL_lose_context')?.loseContext();
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } else {
      this.isSoftwareGl = true;
    }

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.isMobileDevice = w < 820 || /Android|Mobile|Mali|Helio/i.test(navigator.userAgent);
    if (this.isMobileDevice) {
      this.resolutionPreset = 'custom';
      this.customResolutionScale = 0.75;
      this.customTargetFps = 30;
      this.lastMeasuredFps = 30;
    }
    const nativeDpr = Math.max(1, window.devicePixelRatio || 1);
    this.dynamicDprScale = this.isMobileDevice ? Math.min(nativeDpr, 1.05) : Math.min(nativeDpr, 1.75);

    this.renderer = new THREE.WebGLRenderer({
      // Disable 4x MSAA tile resolve on high-DPR phones; opaque backbuffer unlocks Android HWC direct scanout
      antialias: !this.isSoftwareGl && !this.isMobileDevice,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
      stencil: false,
    });
    this.renderer.setClearColor(0x0b0d12, 1);
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.computeTargetPixelRatio());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);
    this.initGpuTimerExtension();

    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.onPointerUp);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0d12);
    this.scene.fog = new THREE.FogExp2(0x0b0d12, 0.045);

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 80);
    this.camera.position.set(0, 1.15, 2.75);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.92, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.09;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 1.05;
    this.controls.panSpeed = 0.95;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.minDistance = 0.16;
    this.controls.maxDistance = 16;
    this.controls.minPolarAngle = 0.04;
    this.controls.maxPolarAngle = Math.PI - 0.04;
    this.controls.minAzimuthAngle = -Infinity;
    this.controls.maxAzimuthAngle = Infinity;
    this.controls.enabled = true;

    this.controls.addEventListener('start', this.onCameraControlStart);
    this.controls.update();

    // Multi-Light Studio Rig (Key, Fill, Rim, Point, Spot + tight shadow frustum)
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e2230, 0.62);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5ea, 1.30);
    this.keyLight.position.set(2.8, 4.5, 3.2);
    this.keyLight.castShadow = false;
    if (!this.isSoftwareGl) {
      const shadowRes = this.isMobileDevice ? 512 : 1024;
      this.lastAppliedShadowRes = shadowRes;
      this.keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      this.keyLight.shadow.camera.near = 0.5;
      this.keyLight.shadow.camera.far = 11.5;
      this.keyLight.shadow.camera.left = -2.4;
      this.keyLight.shadow.camera.right = 2.4;
      this.keyLight.shadow.camera.top = 2.4;
      this.keyLight.shadow.camera.bottom = -0.3;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xcbe2ff, 0.45);
    this.fillLight.position.set(-2.6, 1.8, 2.8);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.78);
    this.rimLight.position.set(-2.5, 2.5, -3.0);
    this.scene.add(this.rimLight);

    this.pointLight = new THREE.PointLight(0xfff1e6, 0, 5.5, 1.5);
    this.pointLight.position.set(0.8, 1.4, 1.1);

    this.spotLight = new THREE.SpotLight(0xffffff, 0, 12.0, THREE.MathUtils.degToRad(34), 0.55, 1.2);
    this.spotLight.position.set(1.2, 3.2, 2.2);
    this.spotLight.target.position.set(0, 1.0, 0);
    this.syncSceneExtraLights();

    // Procedural modular stage (floor shapes/surfaces, walls, ceiling, neon outlines, groove fog, particles, crowd, imported props)
    this.stageBuilder = new StageBuilder(this.isSoftwareGl, this.isMobileDevice);
    this.floorMesh = this.stageBuilder.floorMesh;
    this.scene.add(this.stageBuilder.stageGroup);
    this.scene.add(this.stageBuilder.importedStageGroup);
    this.scene.add(this.stageBuilder.stageReflectorGroup);

    // 360° Kawaii Stages engine (sky dome, neon spot beams, lamps, benches, flame groove, particles & floor fog)
    this.kawaiiStage = new KawaiiStageEngine(this.scene, this.renderer, {
      keyLight: this.keyLight,
      rimLight: this.rimLight,
      hemiLight: this.hemiLight,
      isMobileDevice: this.isMobileDevice,
      isSoftwareGl: this.isSoftwareGl,
      active: (this.stageConfig.stageMode ?? 'kawaii360') === 'kawaii360',
      helioPerfMode: this.performanceMode === 'helio_60fps' && this.isMobileDevice,
    });

    this.gridHelper = new THREE.GridHelper(10, 20, 0x2a324a, 0x181d2c);
    this.gridHelper.position.y = 0.004;
    this.scene.add(this.gridHelper);

    this.syncStageModeEngines(true);

    this.axesHelper = new THREE.AxesHelper(1.25);
    this.axesHelper.position.y = 0.01;
    this.axesHelper.visible = this.showAxes;
    this.scene.add(this.axesHelper);

    // Empty-inside crisp circle outline on floor indicating active cast member / prop
    const ringGeo = new THREE.RingGeometry(0.955, 1.0, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.activeCharRing = new THREE.Mesh(ringGeo, ringMat);
    this.activeCharRing.rotation.x = -Math.PI / 2;
    this.activeCharRing.position.y = 0.016;
    this.activeCharRing.renderOrder = 9;
    this.activeCharRing.visible = false;
    this.scene.add(this.activeCharRing);

    // Ensure transparent/additive stage meshes keep baseRt.a = 1.0 (stage) without tainting model pixels
    this.preserveDestinationAlpha(this.stageBuilder.stageGroup);
    this.preserveDestinationAlpha(this.kawaiiStage.getStageGroup());
    this.preserveDestinationAlpha(this.activeCharRing);

    this.contactShadowTex = this.createContactShadowTexture();

    this.loadBuiltinModel('aria_idol', 'replace');
    this.setVMDMotion(createBuiltinDanceVMD('model_walk'));

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
    window.visualViewport?.addEventListener('resize', this.onWindowResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onWindowResize());
      this.resizeObserver.observe(container);
    }
    this.callbacks.onOrientationChange?.(w < h ? 'portrait' : 'landscape', w / Math.max(1, h));
    this.startLoop();
  }

  private isTrueNativePreset(preset: ResolutionPreset = this.resolutionPreset): boolean {
    return preset.startsWith('true_native_');
  }

  private getTargetRenderFps(): number {
    switch (this.resolutionPreset) {
      case 'custom':
        return THREE.MathUtils.clamp(Math.round(this.customTargetFps), 20, 60);
      case 'true_native_25':
        return 25;
      case '1080p_30':
      case '720p_30':
      case 'native_30':
      case 'true_native_30':
        return 30;
      case 'true_native_35':
        return 35;
      case 'true_native_40':
        return 40;
      case 'true_native_45':
        return 45;
      default:
        return 60;
    }
  }

  private computeTargetPixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    const nativeDpr = Math.max(1, window.devicePixelRatio || 1);
    if (this.isTrueNativePreset()) {
      // Full uncapped physical display pixel ratio for True Phone Native Res
      return nativeDpr;
    }
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    let presetCap = nativeDpr;
    if (this.resolutionPreset === 'custom') {
      const scaled = nativeDpr * THREE.MathUtils.clamp(this.customResolutionScale, 0.4, 1.0);
      presetCap = Math.max(0.5, scaled);
    } else if (this.resolutionPreset === '720p_60' || this.resolutionPreset === '720p_30') {
      const capW = Math.max(1, 1280 / Math.max(1, Math.max(w, h)));
      presetCap = Math.min(nativeDpr, Math.max(0.75, capW));
    } else if (this.resolutionPreset === '1080p_60' || this.resolutionPreset === '1080p_30') {
      const capW = Math.max(1, 1920 / Math.max(1, Math.max(w, h)));
      presetCap = Math.min(nativeDpr, Math.max(1.0, capW));
    } else if (this.resolutionPreset === 'native_30' && this.isMobileDevice) {
      const visibleCount = this.getVisibleCharacterCount();
      presetCap = Math.min(nativeDpr, visibleCount >= 3 ? 1.15 : 1.35);
    }
    if (this.performanceMode === 'native_max') {
      return Math.min(presetCap, 2);
    }
    return Math.min(presetCap, this.dynamicDprScale);
  }

  private getVisibleCharacterCount(): number {
    let count = 0;
    for (let i = 0; i < this.characters.length; i++) {
      if (this.characters[i].visible) count++;
    }
    return count;
  }

  private syncTrioOptimizationBudget() {
    const visibleCount = Math.max(1, this.getVisibleCharacterCount());
    const isHelioMobile = this.performanceMode === 'helio_60fps' && this.isMobileDevice;
    this.kawaiiStage.setModelLoadTier(visibleCount);

    if ((this.stageConfig.stageMode ?? 'kawaii360') === 'modular') {
      this.stageBuilder.applyConfig(
        this.stageConfig,
        this.crowdConfig,
        this.experimentalSettings.stageShaderApplier,
        isHelioMobile,
        visibleCount
      );
    }

    const targetFps = this.getTargetRenderFps();
    for (let i = 0; i < this.characters.length; i++) {
      const slot = this.characters[i];
      const isActive = slot.id === this.activeCharacterId;
      let cap = 4;
      if (this.isMobileDevice) {
        if (visibleCount >= 3) {
          cap = isActive ? 2 : 1;
        } else if (visibleCount === 2) {
          cap = 2;
        } else {
          cap = targetFps <= 30 ? 2 : 3;
        }
      }
      slot.jiggleEngine.setPerformanceSubstepCap(cap);
      slot.secondJiggleEngine.setPerformanceSubstepCap(cap);
      slot.pmxBulletEngine.setPerformanceSubstepCap(cap);
    }

    if (!this.isExportRecording && !this.isTrueNativePreset()) {
      this.renderer.setPixelRatio(this.computeTargetPixelRatio());
      this.syncComposerSize();
    }
  }

  private syncComposerSize() {
    if (!this.composer) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.renderer.getPixelRatio();
    const physW = Math.max(1, Math.round(w * dpr));
    const physH = Math.max(1, Math.round(h * dpr));

    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);

    const maskScale = this.isMobileDevice ? 0.35 : 0.5;
    if (this.scopeMaskTarget) {
      this.scopeMaskTarget.setSize(Math.max(192, Math.round(physW * maskScale)), Math.max(192, Math.round(physH * maskScale)));
    }
    if (this.depthFxPass) {
      this.depthFxPass.setSize(physW, physH);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(physW, physH);
    }
    if (this.uberPostPass) {
      this.uberPostPass.setSize(physW, physH);
    }
  }

  private ensureScopeMaskTarget(physW: number, physH: number): THREE.WebGLRenderTarget {
    const maskScale = this.isMobileDevice ? 0.35 : 0.5;
    const mw = Math.max(192, Math.round(physW * maskScale));
    const mh = Math.max(192, Math.round(physH * maskScale));
    if (!this.scopeMaskTarget) {
      this.scopeMaskTarget = new THREE.WebGLRenderTarget(mw, mh, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        depthBuffer: true,
        stencilBuffer: false,
      });
    } else if (this.scopeMaskTarget.width !== mw || this.scopeMaskTarget.height !== mh) {
      this.scopeMaskTarget.setSize(mw, mh);
    }
    return this.scopeMaskTarget;
  }

  private preserveDestinationAlpha(root: THREE.Object3D) {
    root.traverse((obj) => {
      const anyObj = obj as { material?: THREE.Material | THREE.Material[] };
      if (!anyObj.material) return;
      const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
      for (let i = 0; i < mats.length; i++) {
        const mat = mats[i];
        if (!mat || !mat.transparent) continue;
        if (mat.blending === THREE.AdditiveBlending) {
          mat.blending = THREE.CustomBlending;
          mat.blendEquation = THREE.AddEquation;
          mat.blendSrc = THREE.SrcAlphaFactor;
          mat.blendDst = THREE.OneFactor;
          mat.blendSrcAlpha = THREE.ZeroFactor;
          mat.blendDstAlpha = THREE.OneFactor;
          mat.needsUpdate = true;
        } else if (mat.blending === THREE.NormalBlending) {
          mat.blending = THREE.CustomBlending;
          mat.blendEquation = THREE.AddEquation;
          mat.blendSrc = THREE.SrcAlphaFactor;
          mat.blendDst = THREE.OneMinusSrcAlphaFactor;
          mat.blendSrcAlpha = THREE.ZeroFactor;
          mat.blendDstAlpha = THREE.OneFactor;
          mat.needsUpdate = true;
        }
      }
    });
  }

  private hasStageAutoLuminousBloom(): boolean {
    if (this.isSoftwareGl || !this.stageBuilder.hasAutoLuminousStage()) return false;
    const al = this.stageConfig.stageAutoLuminous;
    return (al?.enabled ?? true) && (al?.intensity ?? 1.85) > 0.05;
  }

  private needsPostFXDepthTexture(): boolean {
    if (this.isSoftwareGl) return false;
    const d = this.advancedRender.depthFx;
    return Boolean(d.dofEnabled || d.ssaoEnabled || d.ssrEnabled);
  }

  private needsAnyPostFX(): boolean {
    if (this.isSoftwareGl) return false;
    const cg = this.advancedRender.colorGrading;
    return (
      this.experimentalSettings.bloomEnabled ||
      this.experimentalSettings.motionBlurEnabled ||
      this.hasStageAutoLuminousBloom() ||
      cg.colorGradingEnabled ||
      cg.vignetteEnabled ||
      cg.toneMappingMode !== 'aces_filmic' ||
      Math.abs(cg.exposure - 1.04) > 0.02 ||
      this.needsPostFXDepthTexture()
    );
  }

  private disposeComposer() {
    if (this.composer) {
      this.composer.renderTarget1?.depthTexture?.dispose();
      this.composer.renderTarget2?.depthTexture?.dispose();
      this.composer.dispose();
      this.composer = null;
    }
    this.depthFxPass?.dispose();
    this.depthFxPass = null;
    this.bloomPass?.dispose();
    this.bloomPass = null;
    this.uberPostPass?.dispose();
    this.uberPostPass = null;
    this.composerHasDepth = false;
    this.composerBaseIsRgba8 = false;
  }

  private syncSceneExtraLights() {
    const l = this.advancedRender.lighting;
    const wantFill = Boolean(l.fillEnabled && l.fillIntensity > 0.005);
    if (wantFill) {
      if (!this.fillLight.parent) this.scene.add(this.fillLight);
    } else if (this.fillLight.parent) {
      this.scene.remove(this.fillLight);
    }

    const wantPoint = Boolean(l.pointEnabled && l.pointIntensity > 0.005);
    if (wantPoint) {
      if (!this.pointLight.parent) this.scene.add(this.pointLight);
    } else if (this.pointLight.parent) {
      this.scene.remove(this.pointLight);
    }

    const wantSpot = Boolean(l.spotEnabled && l.spotIntensity > 0.005);
    if (wantSpot) {
      if (!this.spotLight.parent) this.scene.add(this.spotLight);
      if (!this.spotLight.target.parent) this.scene.add(this.spotLight.target);
    } else {
      if (this.spotLight.parent) this.scene.remove(this.spotLight);
      if (this.spotLight.target.parent) this.scene.remove(this.spotLight.target);
    }
  }

  private ensureComposer() {
    if (this.isSoftwareGl) return;
    if (!this.needsAnyPostFX()) return;

    const wantsDepth = this.needsPostFXDepthTexture();
    const wantsPrecision = this.advancedRender.quality.postFxPrecision;
    if (
      this.composer &&
      (this.composerHasDepth !== wantsDepth || this.composerPrecision !== wantsPrecision)
    ) {
      this.disposeComposer();
    }

    if (this.composer) {
      this.syncPostPassUniforms();
      return;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.renderer.getPixelRatio();
    const physW = Math.max(1, Math.round(w * dpr));
    const physH = Math.max(1, Math.round(h * dpr));

    const rtType = wantsPrecision === 'fast_rgba8' ? THREE.UnsignedByteType : THREE.HalfFloatType;
    const baseRt = new THREE.WebGLRenderTarget(physW, physH, {
      type: rtType,
      samples: wantsDepth ? 0 : !this.isMobileDevice && this.renderer.capabilities.isWebGL2 ? 4 : 0,
    });
    if (wantsDepth) {
      const dt1 = new THREE.DepthTexture(physW, physH);
      dt1.type = THREE.UnsignedIntType;
      dt1.minFilter = THREE.NearestFilter;
      dt1.magFilter = THREE.NearestFilter;
      baseRt.depthTexture = dt1;
    }

    const composer = new EffectComposer(this.renderer, baseRt);
    if (wantsDepth && !composer.renderTarget2.depthTexture) {
      const dt2 = new THREE.DepthTexture(physW, physH);
      dt2.type = THREE.UnsignedIntType;
      dt2.minFilter = THREE.NearestFilter;
      dt2.magFilter = THREE.NearestFilter;
      composer.renderTarget2.depthTexture = dt2;
    }
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);

    composer.addPass(new RenderPass(this.scene, this.camera));

    const depthFx = new MobileDepthFXPass(physW, physH);
    composer.addPass(depthFx);

    const bloom = new DualKawaseBloomPass(
      physW,
      physH,
      THREE.MathUtils.clamp(this.experimentalSettings.bloomIntensity, 0, 2.5),
      this.experimentalSettings.bloomRadius,
      this.experimentalSettings.bloomThreshold
    );
    composer.addPass(bloom);

    const uber = new UberPostPass(physW, physH);
    uber.uniforms.tBloomTight.value = bloom.tightTexture;
    uber.uniforms.tBloomWide.value = bloom.wideTexture;
    uber.uniforms.tDepthFx.value = depthFx.texture;
    composer.addPass(uber);

    this.composer = composer;
    this.composerHasDepth = wantsDepth;
    this.composerBaseIsRgba8 = rtType === THREE.UnsignedByteType;
    this.composerPrecision = wantsPrecision;
    this.depthFxPass = depthFx;
    this.bloomPass = bloom;
    this.uberPostPass = uber;
    this.syncPostPassUniforms();
  }

  private bodyPartToCode(part?: string): number {
    if (part === 'chest') return 1;
    if (part === 'ass') return 2;
    if (part === 'thighs') return 3;
    if (part === 'head') return 4;
    return 0;
  }

  private renderScopeMask() {
    if (this.isSoftwareGl) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.renderer.getPixelRatio();
    const maskRt = this.ensureScopeMaskTarget(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr)));
    if (this.bloomPass) {
      this.bloomPass.highPassUniforms.tScopeMask.value = maskRt.texture;
    }
    if (this.uberPostPass) {
      this.uberPostPass.uniforms.tScopeMask.value = maskRt.texture;
    }
    const exp = this.experimentalSettings;
    const prevRt = this.renderer.getRenderTarget();
    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;
    const prevAutoClear = this.renderer.autoClear;
    const prevClearAlpha = this.renderer.getClearAlpha();
    this.renderer.getClearColor(_prevClearColTmp);

    const prevGrid = this.gridHelper.visible;
    const prevAxes = this.axesHelper.visible;
    const prevRing = this.activeCharRing.visible;
    const prevStageVis = this.stageBuilder.stageGroup.visible;
    const prevKawaiiVis = this.kawaiiStage.getStageGroup().visible;

    const charStates = this.characters.map((s) => ({
      slot: s,
      rootVis: s.model.root.visible,
      shadowVis: s.contactShadow.visible,
      skelVis: s.skeletonHelper ? s.skeletonHelper.visible : false,
      outlineVis: s.outlineMeshes.map((o) => o.outline.visible),
    }));

    const bloomPart = this.bodyPartToCode(exp.bloomBodyPart);
    const blurPart = this.bodyPartToCode(exp.motionBlurBodyPart);

    try {
      this.scene.background = null;
      this.scene.fog = null;
      this.gridHelper.visible = false;
      this.axesHelper.visible = false;
      this.activeCharRing.visible = false;
      this.stageBuilder.setDepthMaskOverlayHidden(true);

      this.renderer.setRenderTarget(this.scopeMaskTarget);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.autoClear = false;
      this.renderer.clear(true, true, false);

      for (const cs of charStates) {
        cs.slot.model.root.visible = false;
        cs.slot.contactShadow.visible = false;
        if (cs.slot.skeletonHelper) cs.slot.skeletonHelper.visible = false;
        for (const pair of cs.slot.outlineMeshes) pair.outline.visible = false;
      }
      if (prevStageVis || prevKawaiiVis) {
        this.renderer.state.buffers.color.setMask(false);
        this.renderer.state.buffers.color.setLocked(true);
        this.renderer.render(this.scene, this.camera);
        this.renderer.state.buffers.color.setLocked(false);
        this.renderer.state.buffers.color.setMask(true);
      }

      this.stageBuilder.stageGroup.visible = false;
      this.kawaiiStage.getStageGroup().visible = false;
      for (const cs of charStates) {
        cs.slot.model.root.visible = cs.rootVis;
        cs.slot.uniforms.uMaskOutputMode.value = 1.0;
        cs.slot.uniforms.uMaskBodyParts.value.set(bloomPart, blurPart);
      }
      this.renderer.render(this.scene, this.camera);
    } finally {
      this.renderer.state.buffers.color.setLocked(false);
      this.renderer.state.buffers.color.setMask(true);
      this.stageBuilder.stageGroup.visible = prevStageVis;
      this.kawaiiStage.getStageGroup().visible = prevKawaiiVis;
      this.stageBuilder.setDepthMaskOverlayHidden(false);
      for (const cs of charStates) {
        cs.slot.uniforms.uMaskOutputMode.value = 0.0;
        cs.slot.model.root.visible = cs.rootVis;
        cs.slot.contactShadow.visible = cs.shadowVis;
        if (cs.slot.skeletonHelper) cs.slot.skeletonHelper.visible = cs.skelVis;
        cs.slot.outlineMeshes.forEach((pair, idx) => {
          pair.outline.visible = cs.outlineVis[idx] ?? true;
        });
      }
      this.gridHelper.visible = prevGrid;
      this.axesHelper.visible = prevAxes;
      this.activeCharRing.visible = prevRing;
      this.scene.background = prevBg;
      this.scene.fog = prevFog;
      this.renderer.setClearColor(_prevClearColTmp, prevClearAlpha);
      this.renderer.autoClear = prevAutoClear;
      this.renderer.setRenderTarget(prevRt);
    }
  }

  private syncPostPassUniforms() {
    const exp = this.experimentalSettings;
    const cg = this.advancedRender.colorGrading;
    const dfx = this.advancedRender.depthFx;
    const stageALBloom = this.hasStageAutoLuminousBloom();
    const userBloomOn = exp.bloomEnabled && !this.isSoftwareGl;
    const bloomEnabled = userBloomOn || stageALBloom;
    const alIntensity = this.stageConfig.stageAutoLuminous?.intensity ?? 1.85;
    const bloomStrength = userBloomOn
      ? THREE.MathUtils.clamp(exp.bloomIntensity, 0, 2.5)
      : THREE.MathUtils.clamp(alIntensity * 0.44, 0.25, 1.45);
    const scatter = userBloomOn ? THREE.MathUtils.clamp(exp.bloomScatterMix, 0, 1) : 0.45;
    const clampVal = userBloomOn ? THREE.MathUtils.clamp(exp.bloomClamp, 0.5, 5.0) : 3.2;
    const hdrScale = Math.max(4.0, clampVal * 1.5);
    _bloomTintTmp.set(exp.bloomTint || '#66f7ff');
    const tintMix = userBloomOn ? THREE.MathUtils.clamp(exp.bloomTintMix, 0, 1) : 0.0;

    if (this.depthFxPass) {
      const dfxActive = !this.isSoftwareGl && (dfx.ssaoEnabled || dfx.ssrEnabled);
      this.depthFxPass.enabled = dfxActive;
      const du = this.depthFxPass.uniforms;
      du.uCameraNear.value = this.camera.near;
      du.uCameraFar.value = this.camera.far;
      du.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
      du.uAspect.value = Math.max(0.25, this.camera.aspect);
      du.uSsaoEnabled.value = dfx.ssaoEnabled ? 1.0 : 0.0;
      du.uSsaoIntensity.value = dfx.ssaoIntensity;
      du.uSsaoRadius.value = dfx.ssaoRadius;
      du.uSsaoBias.value = dfx.ssaoBias;
      du.uSsrEnabled.value = dfx.ssrEnabled ? 1.0 : 0.0;
      du.uSsrIntensity.value = dfx.ssrIntensity;
      du.uSsrMaxSteps.value = dfx.ssrMaxSteps;
      du.uSsrRoughnessCutoff.value = dfx.ssrRoughnessCutoff;
      du.uSsrEdgeFade.value = dfx.ssrEdgeFade;
    }

    if (this.bloomPass) {
      this.bloomPass.enabled = bloomEnabled;
      this.bloomPass.strength = bloomStrength;
      this.bloomPass.radius = userBloomOn ? THREE.MathUtils.clamp(exp.bloomRadius, 0.05, 1.2) : 0.65;
      this.bloomPass.threshold = userBloomOn ? THREE.MathUtils.clamp(exp.bloomThreshold, 0.05, 0.98) : 0.96;
      this.bloomPass.scatterMix = scatter;
      this.bloomPass.tintColor.copy(_bloomTintTmp);
      this.bloomPass.tintMix = tintMix;

      const hp = this.bloomPass.highPassUniforms;
      if (hp.uSoftKnee) hp.uSoftKnee.value = userBloomOn ? THREE.MathUtils.clamp(exp.bloomSoftKnee, 0, 1) : 0.35;
      if (hp.uClamp) hp.uClamp.value = clampVal;
      if (hp.uHdrScale) hp.uHdrScale.value = hdrScale;
      if (hp.uSaturation) hp.uSaturation.value = userBloomOn ? THREE.MathUtils.clamp(exp.bloomSaturation, 0.2, 2.2) : 1.25;
      if (hp.uFloorBoost) hp.uFloorBoost.value = userBloomOn ? THREE.MathUtils.clamp(exp.bloomFloorReaction, 0, 2.5) : 1.0;
      if (hp.uSkinPreserve) hp.uSkinPreserve.value = userBloomOn ? THREE.MathUtils.clamp(exp.bloomModelPreserve, 0, 1) : 0.75;
      if (hp.uAllowStageALBloom) hp.uAllowStageALBloom.value = stageALBloom ? 1.0 : 0.0;
      if (hp.uBaseIsRgba8) hp.uBaseIsRgba8.value = this.composerBaseIsRgba8 ? 1.0 : 0.0;
      if (hp.uScopeMode) {
        if (!userBloomOn && stageALBloom) {
          hp.uScopeMode.value = 0;
        } else {
          const bt = exp.bloomTarget;
          hp.uScopeMode.value = bt === 'model' ? 1 : bt === 'body_part' ? 2 : bt === 'stage_floor' ? 3 : 0;
        }
      }
      if (hp.tScopeMask && this.scopeMaskTarget) {
        hp.tScopeMask.value = this.scopeMaskTarget.texture;
      }
    }

    if (this.uberPostPass) {
      const u = this.uberPostPass.uniforms;
      u.uCameraNear.value = this.camera.near;
      u.uCameraFar.value = this.camera.far;
      u.uBloomEnabled.value = bloomEnabled ? 1.0 : 0.0;
      u.uBloomStrength.value = bloomStrength;
      u.uScatterMix.value = scatter;
      (u.uBloomTint.value as THREE.Color).copy(_bloomTintTmp);
      u.uBloomTintMix.value = tintMix;
      u.uHdrScale.value = hdrScale;
      u.uToneMappingExposure.value = cg.exposure;
      u.uToneMappingMode.value =
        cg.toneMappingMode === 'neutral_pbr'
          ? 1
          : cg.toneMappingMode === 'reinhard2'
            ? 2
            : cg.toneMappingMode === 'cinema_filmic'
              ? 3
              : 0;
      u.uColorGradingEnabled.value = cg.colorGradingEnabled ? 1.0 : 0.0;
      u.uColorTemp.value = cg.temperature;
      u.uColorTint.value = cg.tint;
      u.uColorSat.value = cg.saturation;
      u.uColorVibrance.value = cg.vibrance;
      u.uColorContrast.value = cg.contrast;
      u.uShadowLift.value = cg.shadowLift;
      u.uHighlightGain.value = cg.highlightGain;
      u.uColorGamma.value = cg.gamma;
      u.uVignetteEnabled.value = cg.vignetteEnabled ? 1.0 : 0.0;
      u.uVignetteIntensity.value = cg.vignetteIntensity;
      u.uVignetteSmoothness.value = cg.vignetteSmoothness;
      u.uVignetteRoundness.value = cg.vignetteRoundness;
      u.uDofEnabled.value = !this.isSoftwareGl && dfx.dofEnabled ? 1.0 : 0.0;
      u.uDofFocusDist.value = dfx.dofFocusDistance;
      u.uDofFocalRange.value = dfx.dofFocalRange;
      u.uDofBlurStrength.value = dfx.dofBlurStrength;
      u.uDofBokehEdge.value = dfx.dofBokehEdge;
      u.uSsaoEnabled.value = !this.isSoftwareGl && dfx.ssaoEnabled ? 1.0 : 0.0;
      u.uSsrEnabled.value = !this.isSoftwareGl && dfx.ssrEnabled ? 1.0 : 0.0;
      if (this.depthFxPass) {
        u.tDepthFx.value = this.depthFxPass.texture;
      }
      u.uMotionBlurEnabled.value = exp.motionBlurEnabled && !this.isSoftwareGl ? 1.0 : 0.0;
      u.uMotionBlurStrength.value = exp.motionBlurStrength;
      const t = exp.motionBlurTarget;
      u.uBlurScopeMode.value = t === 'model' ? 1 : t === 'body_part' ? 2 : t === 'stage_floor' ? 3 : 0;
      u.uEdgeAaEnabled.value = this.advancedRender.quality.presetId === 'low_battery' ? 0.0 : 1.0;
      u.uMobileFast.value = this.isMobileDevice ? 1.0 : 0.0;
      if (this.bloomPass) {
        u.tBloomTight.value = this.bloomPass.tightTexture;
        u.tBloomWide.value = this.bloomPass.wideTexture;
      }
      if (this.scopeMaskTarget) {
        u.tScopeMask.value = this.scopeMaskTarget.texture;
      }
    }
  }

  setPerformanceMode(mode: PerformanceMode) {
    this.performanceMode = mode;
    const nativeDpr = Math.max(1, window.devicePixelRatio || 1);
    if (mode === 'helio_60fps') {
      this.dynamicDprScale = this.isMobileDevice ? Math.min(nativeDpr, 1.05) : Math.min(nativeDpr, 1.75);
    }
    this.dprStepUpStableWindows = 0;
    this.pacerCadenceMisses = 0;
    const isHelioMobile = mode === 'helio_60fps' && this.isMobileDevice;
    this.kawaiiStage.setHelioPerfMode(isHelioMobile);
    this.syncTrioOptimizationBudget();
    if (!this.isExportRecording) {
      this.renderer.setPixelRatio(this.computeTargetPixelRatio());
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.renderer.setSize(w, h);
      this.syncComposerSize();
    }
    this.shadowDirty = true;
  }

  setCustomResolution(scale: number, fps: number) {
    const nextScale = THREE.MathUtils.clamp(scale, 0.4, 1.0);
    const scaleChanged = Math.abs(nextScale - this.customResolutionScale) > 0.005;
    this.customResolutionScale = nextScale;
    this.customTargetFps = THREE.MathUtils.clamp(Math.round(fps), 20, 60);
    if (scaleChanged && this.performanceMode === 'helio_60fps') {
      const nativeDpr = Math.max(1, window.devicePixelRatio || 1);
      const userCap = Math.max(0.5, nativeDpr * nextScale);
      const mobileCap = this.isMobileDevice ? (this.customTargetFps <= 30 ? 1.55 : 1.35) : 1.85;
      this.dynamicDprScale = Math.min(userCap, mobileCap);
    }
    if (this.resolutionPreset === 'custom') {
      this.setResolutionPreset('custom');
    }
  }

  setResolutionPreset(preset: ResolutionPreset) {
    this.resolutionPreset = preset;
    this.lastRenderPacingMs = 0;
    this.lastRenderedTimestampMs = 0;
    this.pacerCadenceMisses = 0;
    this.dprStepUpStableWindows = 0;
    this.syncTrioOptimizationBudget();
    if (!this.isExportRecording) {
      this.renderer.setPixelRatio(this.computeTargetPixelRatio());
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.renderer.setSize(w, h);
      this.syncComposerSize();
    }
    this.shadowDirty = true;
  }

  private syncStageModeEngines(forceBackdropRefresh = false) {
    const hasImported = this.stageBuilder.hasImportedStage();
    const isKawaii = (this.stageConfig.stageMode ?? 'kawaii360') === 'kawaii360';
    const isHelioMobile = this.performanceMode === 'helio_60fps' && this.isMobileDevice;
    const visibleCount = Math.max(1, this.getVisibleCharacterCount());
    this.kawaiiStage.setHelioPerfMode(isHelioMobile);
    this.kawaiiStage.setModelLoadTier(visibleCount);
    this.kawaiiStage.setSceneFogEnabled(this.fogEnabled);
    this.kawaiiStage.setStageFloorFog(this.stageConfig.kawaiiFloorFog ?? true);

    if (hasImported) {
      this.kawaiiStage.setActive(false);
      this.stageBuilder.stageGroup.visible = false;
      this.gridHelper.visible = false;
      this.stageBuilder.importedStageGroup.visible = true;
      if (this.stageConfig.stageAutoLuminous?.preserveOriginalColors !== false) {
        this.scene.fog = null;
      }
      this.syncStageFloorReflectionFrame();
      return;
    }

    if (isKawaii) {
      this.stageBuilder.stageGroup.visible = false;
      this.gridHelper.visible = false;
      const targetBackdrop = this.stageConfig.kawaiiBackdrop ?? 'vanilla_normal';
      const normalizedTarget = this.kawaiiStage.normalizeBackdrop(targetBackdrop);
      if (forceBackdropRefresh || this.kawaiiStage.currentBackdrop !== normalizedTarget || !this.kawaiiStage.getStageGroup().visible && normalizedTarget !== 'nothing_at_all') {
        this.kawaiiStage.setActive(true);
        this.kawaiiStage.setBackdrop(normalizedTarget);
      } else {
        this.kawaiiStage.setActive(true);
      }
      this.kawaiiStage.setStageProperties(this.stageConfig.kawaiiProperties ?? DEFAULT_STAGE_PROPERTIES);
    } else {
      this.kawaiiStage.setActive(false);
      this.stageBuilder.applyConfig(
        this.stageConfig,
        this.crowdConfig,
        this.experimentalSettings.stageShaderApplier,
        isHelioMobile,
        visibleCount
      );
      this.applyModularBackdrop(this.currentBackdrop);
    }
    this.syncStageFloorReflectionFrame();
  }

  private readonly _reflFocusXZ = { x: 0, z: 0 };
  private readonly _savedMirrorVis = { ring: false, shadows: [] as boolean[] };

  private readonly handleBeforeMirrorRender = () => {
    this._savedMirrorVis.ring = this.activeCharRing.visible;
    this.activeCharRing.visible = false;
    for (let i = 0; i < this.characters.length; i++) {
      this._savedMirrorVis.shadows[i] = this.characters[i].contactShadow.visible;
      this.characters[i].contactShadow.visible = false;
    }
  };

  private readonly handleAfterMirrorRender = () => {
    this.activeCharRing.visible = this._savedMirrorVis.ring;
    for (let i = 0; i < this.characters.length; i++) {
      if (this._savedMirrorVis.shadows[i] !== undefined) {
        this.characters[i].contactShadow.visible = this._savedMirrorVis.shadows[i];
      }
    }
  };

  private syncStageFloorReflectionFrame() {
    const focusChar = this.activeCharacter;
    this._reflFocusXZ.x = focusChar?.posX ?? 0;
    this._reflFocusXZ.z = focusChar?.posZ ?? 0;
    this.stageBuilder.syncStageFloorReflection(
      this.stageConfig.floorReflection,
      this.stageConfig,
      this._reflFocusXZ,
      this.handleBeforeMirrorRender,
      this.handleAfterMirrorRender
    );
  }

  setStageConfig(cfg: StageAdvancedConfig) {
    const prevMode = this.stageConfig.stageMode ?? 'kawaii360';
    const prevKawaiiBg = this.stageConfig.kawaiiBackdrop ?? 'vanilla_normal';
    this.stageConfig = { ...cfg };
    const nextMode = this.stageConfig.stageMode ?? 'kawaii360';
    const nextKawaiiBg = this.stageConfig.kawaiiBackdrop ?? 'vanilla_normal';
    this.syncStageModeEngines(prevMode !== nextMode || prevKawaiiBg !== nextKawaiiBg);
    this.ensureComposer();
    this.syncPostPassUniforms();
    this.shadowDirty = true;
  }

  setCrowdConfig(cfg: CrowdSilhouetteConfig) {
    this.crowdConfig = { ...cfg };
    this.stageBuilder.applyConfig(
      this.stageConfig,
      this.crowdConfig,
      this.experimentalSettings.stageShaderApplier,
      this.performanceMode === 'helio_60fps' && this.isMobileDevice,
      Math.max(1, this.getVisibleCharacterCount())
    );
  }

  setExperimentalSettings(exp: ExperimentalSettings) {
    const prevOpt = this.experimentalSettings.autoOptimizeHighPoly;
    this.experimentalSettings = { ...exp };
    this.stageBuilder.applyConfig(
      this.stageConfig,
      this.crowdConfig,
      this.experimentalSettings.stageShaderApplier,
      this.performanceMode === 'helio_60fps' && this.isMobileDevice,
      Math.max(1, this.getVisibleCharacterCount())
    );
    this.ensureComposer();
    this.syncPostPassUniforms();
    this.syncAllCharacterShaderVariants();
    if (!prevOpt && exp.autoOptimizeHighPoly) {
      for (const slot of this.characters) {
        optimizeModelHighPoly(slot.model);
      }
      this.callbacks.onStatsUpdate?.(this.getRenderStats());
    }
  }

  private hasBodyPartMaskActive(): boolean {
    const exp = this.experimentalSettings;
    return (
      !this.isSoftwareGl &&
      ((exp.bloomEnabled && exp.bloomTarget === 'body_part') ||
        (exp.motionBlurEnabled && exp.motionBlurTarget === 'body_part'))
    );
  }

  private syncAllCharacterShaderVariants() {
    const maskActive = this.hasBodyPartMaskActive();
    for (let i = 0; i < this.characters.length; i++) {
      const slot = this.characters[i];
      syncMaterialShaderVariants(slot.model, slot.bodyProportions, maskActive);
      syncAdvancedMaterialVariants(slot.model, this.advancedRender);
    }
  }

  private ensureHdrEnvBaked(enabled: boolean) {
    if (!enabled || this.isSoftwareGl) {
      this.scene.environment = null;
      return;
    }
    if (!this.hdrEnvTarget) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const envScene = new RoomEnvironment();
      this.hdrEnvTarget = pmrem.fromScene(envScene, 0.04);
      envScene.dispose();
      pmrem.dispose();
    }
    this.scene.environment = this.hdrEnvTarget.texture;
    this.scene.environmentIntensity = this.advancedRender.lighting.hdrEnvIntensity;
  }

  private applyTextureAnisotropyToSlot(slot: SceneCharacterSlot, aniso: number) {
    const capped = Math.min(Math.max(1, Math.round(aniso)), this.renderer.capabilities.getMaxAnisotropy());
    const seen = new Set<THREE.Texture>();
    slot.model.originalMaterials.forEach((orig) => {
      if (orig.map && !seen.has(orig.map)) {
        seen.add(orig.map);
        orig.map.anisotropy = capped;
        orig.map.needsUpdate = true;
      }
    });
  }

  private resolveOutlineMaterialsForMesh(
    slot: SceneCharacterSlot,
    mesh: THREE.SkinnedMesh
  ): { mats: THREE.Material | THREE.Material[]; edgeMats: THREE.MeshBasicMaterial[] } {
    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const hasMorph = Boolean(mesh.morphTargetDictionary && Object.keys(mesh.morphTargetDictionary).length > 0);
    const edgeColor = new THREE.Color(this.advancedRender.toon.outlineColor || '#1f1624');
    const edgeMats: THREE.MeshBasicMaterial[] = [];

    for (let i = 0; i < srcMats.length; i++) {
      const src = srcMats[i];
      const meta = src.userData.materialMeta as { edgeSize?: number; index?: number } | undefined;
      const matIdx = typeof src.userData.mmdMaterialIndex === 'number' ? src.userData.mmdMaterialIndex : meta?.index ?? i;
      const edgeSize = meta && typeof meta.edgeSize === 'number' ? meta.edgeSize : 0.85;
      const role = (src.userData.materialRole as MaterialRole | undefined) ?? 'cloth';
      const inTorso = src.userData.inTorsoZone !== false;
      const isCloth = src.userData.isClothShell === true || role === 'cloth' || role === 'accessory';
      const eMat = createOutlineShaderMaterial(slot.uniforms, inTorso, hasMorph, isCloth, Math.max(0.2, edgeSize), edgeColor);
      eMat.userData.sculptActive = !hasDefaultBodyProportions(slot.bodyProportions);
      const ov = slot.materialOverrides.get(matIdx);
      const ovW = ov ? ov.outlineWeight : 1.0;
      const allowEdge =
        src.visible &&
        !src.transparent &&
        src.opacity > 0.5 &&
        role !== 'eye' &&
        (meta?.edgeSize === undefined || meta.edgeSize > 0.005);
      eMat.visible = allowEdge;
      (eMat.userData.edgeScale as THREE.Vector4).y = allowEdge ? ovW : 0.0;
      edgeMats.push(eMat);
    }

    return {
      mats: Array.isArray(mesh.material) ? edgeMats : edgeMats[0],
      edgeMats,
    };
  }

  private syncSlotOutlineMeshes(slot: SceneCharacterSlot) {
    const outlinesWanted =
      !this.isSoftwareGl &&
      this.advancedRender.quality.outlinePassEnabled &&
      this.advancedRender.toon.enabled &&
      this.advancedRender.toon.outlineEnabled;

    if (!outlinesWanted) {
      for (const pair of slot.outlineMeshes) {
        pair.outline.visible = false;
      }
      return;
    }

    if (slot.outlineMeshes.length === 0) {
      for (const mainMesh of slot.model.skinnedMeshes) {
        const { mats, edgeMats } = this.resolveOutlineMaterialsForMesh(slot, mainMesh);
        const outlineMesh = new THREE.SkinnedMesh(mainMesh.geometry, mats);
        outlineMesh.name = `${mainMesh.name || 'mmd'}_outline`;
        outlineMesh.castShadow = false;
        outlineMesh.receiveShadow = false;
        outlineMesh.frustumCulled = mainMesh.frustumCulled;
        outlineMesh.matrixAutoUpdate = false;
        outlineMesh.matrixWorldAutoUpdate = false;
        outlineMesh.matrix.copy(mainMesh.matrix);
        outlineMesh.matrixWorld.copy(mainMesh.matrixWorld);
        if (mainMesh.skeleton) {
          outlineMesh.bind(mainMesh.skeleton, mainMesh.bindMatrix);
        }
        outlineMesh.morphTargetDictionary = mainMesh.morphTargetDictionary;
        outlineMesh.morphTargetInfluences = mainMesh.morphTargetInfluences;
        outlineMesh.renderOrder = 2;
        (mainMesh.parent || slot.model.root).add(outlineMesh);
        slot.outlineMeshes.push({ main: mainMesh, outline: outlineMesh, edgeMats });
      }
    }

    const sculptOn = !hasDefaultBodyProportions(slot.bodyProportions);
    const edgeColor = this.advancedRender.toon.outlineColor || '#1f1624';
    for (const pair of slot.outlineMeshes) {
      pair.outline.visible = slot.visible && pair.main.visible;
      pair.outline.matrixWorld.copy(pair.main.matrixWorld);
      const mainMats = Array.isArray(pair.main.material) ? pair.main.material : [pair.main.material];
      for (let i = 0; i < pair.edgeMats.length; i++) {
        const eMat = pair.edgeMats[i];
        const mMat = mainMats[i];
        eMat.color.set(edgeColor);
        if (eMat.userData.sculptActive !== sculptOn) {
          eMat.userData.sculptActive = sculptOn;
          eMat.needsUpdate = true;
        }
        if (mMat) {
          const meta = mMat.userData.materialMeta as { edgeSize?: number; index?: number } | undefined;
          const matIdx = typeof mMat.userData.mmdMaterialIndex === 'number' ? mMat.userData.mmdMaterialIndex : meta?.index ?? i;
          const role = (mMat.userData.materialRole as MaterialRole | undefined) ?? 'cloth';
          const allowEdge =
            mMat.visible &&
            !mMat.transparent &&
            mMat.opacity > 0.5 &&
            role !== 'eye' &&
            (meta?.edgeSize === undefined || meta.edgeSize > 0.005);
          eMat.visible = allowEdge;
          const ov = slot.materialOverrides.get(matIdx);
          (eMat.userData.edgeScale as THREE.Vector4).y = allowEdge ? (ov?.outlineWeight ?? 1.0) : 0.0;
        }
      }
    }
  }

  setAdvancedRenderConfig(cfg: AdvancedRenderConfig) {
    const clean = sanitizeAdvancedRenderConfig(cfg);
    const prevKeySig = this.prevLightingKeySig;
    this.advancedRender = clean;
    const l = clean.lighting;
    const q = clean.quality;
    const cg = clean.colorGrading;

    const nextKeySig = `${l.keyAzimuthDeg.toFixed(1)}_${l.keyElevationDeg.toFixed(1)}_${l.keyColor}_${l.keyIntensity.toFixed(2)}`;
    const keyChanged = prevKeySig !== '' && prevKeySig !== nextKeySig;
    this.prevLightingKeySig = nextKeySig;

    if (keyChanged || prevKeySig === '') {
      const kAz = THREE.MathUtils.degToRad(l.keyAzimuthDeg);
      const kEl = THREE.MathUtils.degToRad(l.keyElevationDeg);
      const rH = Math.cos(kEl) * 5.4;
      this.keyLight.position.set(Math.sin(kAz) * rH, Math.max(0.6, Math.sin(kEl) * 5.8), Math.cos(kAz) * rH);
      this.keyLight.color.set(l.keyColor);
      this.keyLight.intensity = l.keyIntensity;
      _stgLightDirWorld.set(Math.sin(kAz) * Math.cos(kEl), Math.sin(kEl), Math.cos(kAz) * Math.cos(kEl)).normalize();
      for (const slot of this.characters) {
        slot.uniforms.uLightDir.value.copy(_stgLightDirWorld);
        slot.uniforms.uKeyLightColor.value.set(l.keyColor).multiplyScalar(l.keyIntensity / 1.3);
      }
    }

    const fAz = THREE.MathUtils.degToRad(l.fillAzimuthDeg);
    const fEl = THREE.MathUtils.degToRad(l.fillElevationDeg);
    const frH = Math.cos(fEl) * 4.5;
    this.fillLight.position.set(Math.sin(fAz) * frH, Math.max(0.4, Math.sin(fEl) * 4.8), Math.cos(fAz) * frH);
    this.cachedFillColor.set(l.fillColor);
    this.fillLight.color.copy(this.cachedFillColor);
    this.fillLight.intensity = l.fillEnabled ? l.fillIntensity : 0;

    this.rimLight.color.set(l.rimColor);
    this.rimLight.intensity = l.rimEnabled ? l.rimIntensity : 0;

    this.pointLight.position.set(l.pointPosX, l.pointPosY, l.pointPosZ);
    this.cachedPointColor.set(l.pointColor);
    this.pointLight.color.copy(this.cachedPointColor);
    this.pointLight.intensity = l.pointEnabled ? l.pointIntensity : 0;
    this.pointLight.distance = Math.max(0.5, l.pointRadius);

    this.cachedSpotColor.set(l.spotColor);
    this.spotLight.color.copy(this.cachedSpotColor);
    this.spotLight.intensity = l.spotEnabled ? l.spotIntensity : 0;
    this.spotLight.angle = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(l.spotAngleDeg, 8, 75));
    this.spotLight.penumbra = l.spotPenumbra;
    this.syncSceneExtraLights();

    this.ensureHdrEnvBaked(l.hdrEnvEnabled);

    if (!this.isSoftwareGl) {
      const qRes = q.shadowQuality === 'off' ? 0 : Number(q.shadowQuality);
      const lRes = l.shadowQuality === 'off' ? 0 : Number(l.shadowQuality);
      const effRes = qRes > 0 && lRes > 0 ? Math.min(qRes, lRes) : 0;
      const shouldCastShadow = this.shadowsEnabled && effRes > 0;
      this.keyLight.castShadow = shouldCastShadow;
      this.renderer.shadowMap.enabled = shouldCastShadow;
      if (effRes > 0 && effRes !== this.lastAppliedShadowRes) {
        this.lastAppliedShadowRes = effRes;
        this.keyLight.shadow.mapSize.set(effRes, effRes);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
        this.shadowDirty = true;
      }
      this.keyLight.shadow.bias = l.shadowBias;
      this.keyLight.shadow.radius = l.shadowSoftness;
    }

    this.renderer.toneMappingExposure = cg.exposure;
    this.renderer.toneMapping =
      cg.toneMappingMode === 'neutral_pbr'
        ? THREE.NeutralToneMapping
        : cg.toneMappingMode === 'reinhard2'
          ? THREE.ReinhardToneMapping
          : cg.toneMappingMode === 'cinema_filmic'
            ? THREE.CineonToneMapping
            : THREE.ACESFilmicToneMapping;

    const anisoChanged = q.maxAnisotropy !== this.lastAppliedAnisotropy;
    if (anisoChanged) {
      this.lastAppliedAnisotropy = q.maxAnisotropy;
    }

    const contactOpacity = THREE.MathUtils.clamp(0.55 * l.contactShadowStrength * 1.35, 0, 0.9);
    for (const slot of this.characters) {
      const csMat = slot.contactShadow.material as THREE.MeshBasicMaterial;
      csMat.opacity = contactOpacity;
      slot.contactShadow.visible = this.shadowsEnabled && slot.visible && contactOpacity > 0.01;
      syncAdvancedShaderUniforms(slot.uniforms, clean);
      syncAdvancedMaterialVariants(slot.model, clean);
      this.syncSlotOutlineMeshes(slot);
      if (anisoChanged) {
        this.applyTextureAnisotropyToSlot(slot, q.maxAnisotropy);
      }
    }

    this.ensureComposer();
    this.syncPostPassUniforms();
    this.shadowDirty = true;
  }

  getMaterialSlots(charId?: string): MaterialSlotSummary[] {
    const slot = charId
      ? this.characters.find((c) => c.id === charId) ?? this.activeCharacter
      : this.activeCharacter;
    if (!slot) return [];

    const metas = slot.model.materialMetas ?? [];
    const parts = slot.model.parts ?? [];
    const partByMatIdx = new Map<number, (typeof parts)[number]>();
    for (const p of parts) {
      partByMatIdx.set(p.materialIndex, p);
    }

    const matByIdx = new Map<number, THREE.Material>();
    for (const mesh of slot.model.skinnedMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m, idx) => {
        const mIdx = typeof m.userData.mmdMaterialIndex === 'number' ? m.userData.mmdMaterialIndex : idx;
        if (!matByIdx.has(mIdx)) matByIdx.set(mIdx, m);
      });
    }

    const total = Math.max(metas.length, parts.length);
    const out: MaterialSlotSummary[] = [];
    for (let i = 0; i < total; i++) {
      const meta = metas[i];
      const part = partByMatIdx.get(i);
      const mat = matByIdx.get(i);
      const name = part?.name || meta?.name || mat?.name || `Material ${i + 1}`;
      const existing = slot.materialOverrides.get(i);
      const fallbackRole: MaterialRole =
        (mat?.userData.materialRole as MaterialRole | undefined) ??
        part?.materialRole ??
        classifyMaterialRole(meta?.name || name, part?.category || '', meta);
      const ov = existing ?? createDefaultMaterialSlotOverride(i, name, fallbackRole);
      out.push({
        ...ov,
        name,
        category: part?.category ?? 'clothing',
        visible: part ? part.visible : mat ? mat.visible : true,
        hasTexture: Boolean(meta?.hasTexture || (mat as THREE.MeshStandardMaterial | undefined)?.map),
        hasSphereMap: Boolean(meta?.hasSphereMap),
        edgeSize: meta?.edgeSize ?? 0.85,
      });
    }
    return out;
  }

  setMaterialSlotOverride(
    materialIndex: number,
    patch: Partial<MaterialSlotOverride>,
    charId?: string
  ) {
    const slot = charId
      ? this.characters.find((c) => c.id === charId) ?? this.activeCharacter
      : this.activeCharacter;
    if (!slot) return;

    const part = slot.model.parts.find((p) => p.materialIndex === materialIndex);
    const meta = slot.model.materialMetas?.[materialIndex];
    const baseName = part?.name || meta?.name || `Material ${materialIndex + 1}`;
    const existing =
      slot.materialOverrides.get(materialIndex) ??
      createDefaultMaterialSlotOverride(
        materialIndex,
        baseName,
        part?.materialRole ?? classifyMaterialRole(baseName, part?.category || '', meta)
      );
    const next = sanitizeMaterialSlotOverride({ ...existing, ...patch, materialIndex }, existing);
    slot.materialOverrides.set(materialIndex, next);

    for (const mesh of slot.model.skinnedMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        const mIdx = typeof m.userData.mmdMaterialIndex === 'number' ? m.userData.mmdMaterialIndex : i;
        if (mIdx === materialIndex) {
          applyMaterialSlotOverrideToMaterial(m, next);
        }
      }
    }
    if (part) {
      part.materialRole = next.role;
    }
    this.syncSlotOutlineMeshes(slot);
  }

  resetMaterialOverrides(charId?: string) {
    const slot = charId
      ? this.characters.find((c) => c.id === charId) ?? this.activeCharacter
      : this.activeCharacter;
    if (!slot) return;

    slot.materialOverrides.clear();
    for (const mesh of slot.model.skinnedMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        const mIdx = typeof m.userData.mmdMaterialIndex === 'number' ? m.userData.mmdMaterialIndex : i;
        const part = slot.model.parts.find((p) => p.materialIndex === mIdx);
        const meta = slot.model.materialMetas?.[mIdx];
        const role = classifyMaterialRole(meta?.name || part?.name || m.name, part?.category || '', meta);
        if (part) part.materialRole = role;
        const def = createDefaultMaterialSlotOverride(mIdx, part?.name || m.name || `Material ${mIdx + 1}`, role);
        applyMaterialSlotOverrideToMaterial(m, def);
      }
    }
    this.syncSlotOutlineMeshes(slot);
  }

  autoDetectMaterialRoles(charId?: string) {
    const slot = charId
      ? this.characters.find((c) => c.id === charId) ?? this.activeCharacter
      : this.activeCharacter;
    if (!slot) return;

    for (const mesh of slot.model.skinnedMeshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        const mIdx = typeof m.userData.mmdMaterialIndex === 'number' ? m.userData.mmdMaterialIndex : i;
        const part = slot.model.parts.find((p) => p.materialIndex === mIdx);
        const meta = slot.model.materialMetas?.[mIdx];
        const role = classifyMaterialRole(meta?.name || part?.name || m.name, part?.category || '', meta);
        if (part) part.materialRole = role;
        configureCharacterMaterialMeta(m, role, meta);
        const ov = slot.materialOverrides.get(mIdx);
        if (ov) {
          ov.role = role;
          applyMaterialSlotOverrideToMaterial(m, ov);
        }
      }
    }
    this.syncSlotOutlineMeshes(slot);
  }

  private initGpuTimerExtension() {
    if (this.isSoftwareGl || !this.renderer.capabilities.isWebGL2) {
      this.gpuTimerExt = null;
      return;
    }
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      this.gpuTimerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2') as ExtDisjointTimerQueryWebGL2 | null;
    } catch {
      this.gpuTimerExt = null;
    }
  }

  private clearPendingGpuQueries(deleteFromGl: boolean) {
    if (deleteFromGl && this.pendingGpuQueries.length > 0) {
      try {
        const gl = this.renderer.getContext() as WebGL2RenderingContext;
        if (!gl.isContextLost?.()) {
          for (let i = 0; i < this.pendingGpuQueries.length; i++) {
            gl.deleteQuery(this.pendingGpuQueries[i]);
          }
        }
      } catch {
        // Ignore stale query cleanup failures
      }
    }
    this.pendingGpuQueries.length = 0;
  }

  private pollGpuTimerQueries() {
    if (!this.gpuTimerExt || this.pendingGpuQueries.length === 0) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl.isContextLost?.()) {
      this.pendingGpuQueries.length = 0;
      return;
    }
    let disjoint = false;
    try {
      disjoint = Boolean(gl.getParameter(this.gpuTimerExt.GPU_DISJOINT_EXT));
    } catch {
      disjoint = true;
    }
    if (disjoint) {
      this.clearPendingGpuQueries(true);
      return;
    }
    while (this.pendingGpuQueries.length > 0) {
      const q = this.pendingGpuQueries[0];
      let available = false;
      try {
        available = Boolean(gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE));
      } catch {
        this.clearPendingGpuQueries(false);
        return;
      }
      if (!available) break;
      this.pendingGpuQueries.shift();
      let ns = 0;
      try {
        ns = Number(gl.getQueryParameter(q, gl.QUERY_RESULT));
        gl.deleteQuery(q);
      } catch {
        ns = 0;
      }
      if (Number.isFinite(ns) && ns > 0) {
        const gpuMs = Math.min(250, ns * 1e-6);
        this.smoothedGpuFrameMs = this.hasGpuTimerSample
          ? this.smoothedGpuFrameMs * 0.78 + gpuMs * 0.22
          : gpuMs;
        this.hasGpuTimerSample = true;
      }
    }
  }

  async loadImportedStageAsset(asset: ImportedStageAsset): Promise<string> {
    let msg = await this.stageBuilder.loadImportedStage(asset);
    if (asset.stageVmd) {
      try {
        const vmd = parseVMD(asset.stageVmd.buffer, asset.stageVmd.name);
        this.stageBuilder.setImportedStageVMD(vmd);
        msg += ` + Stage VMD "${vmd.name}"`;
      } catch {
        // Ignore non-stage VMD parse errors safely
      }
    }
    this.preserveDestinationAlpha(this.stageBuilder.importedStageGroup);
    this.importedStageName = asset.name;
    this.syncStageModeEngines(true);
    this.ensureComposer();
    this.syncPostPassUniforms();
    this.shadowDirty = true;
    return msg;
  }

  clearImportedStageProp() {
    this.stageBuilder.clearImportedStage();
    this.importedStageName = null;
    this.syncStageModeEngines(true);
    this.syncPostPassUniforms();
    this.shadowDirty = true;
  }

  getImportedStageName(): string | null {
    return this.importedStageName;
  }

  loadImportedStageVMD(vmd: ParsedVMD) {
    this.stageBuilder.setImportedStageVMD(vmd);
  }

  clearImportedStageVMD() {
    this.stageBuilder.setImportedStageVMD(null);
  }

  getImportedStageVMDName(): string | null {
    return this.stageBuilder.getImportedStageVMD()?.name ?? null;
  }

  getImportedStageMorphInfo() {
    return this.stageBuilder.getImportedStageMorphInfo();
  }

  setImportedStageMorphWeight(name: string, weight: number) {
    this.stageBuilder.setImportedStageMorphWeight(name, weight);
  }

  clearImportedStageMorphOverrides() {
    this.stageBuilder.clearImportedStageMorphOverrides();
  }

  getImportedStageStats() {
    return this.stageBuilder.getImportedStageMaterialStats();
  }

  get activeCharacter(): SceneCharacterSlot | null {
    return (
      this.characters.find((c) => c.id === this.activeCharacterId) ??
      this.characters[0] ??
      null
    );
  }

  get model(): LoadedMMDModel | null {
    return this.activeCharacter?.model ?? null;
  }

  get jiggleEngine(): ZZZPhysicsEngine {
    return this.activeCharacter?.jiggleEngine ?? this.fallbackJiggle;
  }

  getSaveKey(slot: SceneCharacterSlot): string {
    if (slot.model.cacheId) return slot.model.cacheId;
    if (slot.model.builtinVariant) return `builtin:${slot.model.builtinVariant}`;
    return `model:${slot.model.name}`;
  }

  setPhysicsEngineMode(mode: PhysicsEngineMode) {
    if (this.physicsEngineMode === mode) return;
    this.physicsEngineMode = mode;
    for (const slot of this.characters) {
      slot.jiggleEngine.resetOscillators();
      slot.secondJiggleEngine.resetOscillators();
      slot.pmxBulletEngine.resetOscillators();
    }
    this.callbacks.onStatsUpdate?.(this.getRenderStats());
  }

  getRenderStats(): StageRenderStats {
    const active = this.activeCharacter;
    let sceneVertices = 0;
    let sceneTriangles = 0;
    let visibleModelCount = 0;
    let totalCastBones = 0;

    for (const slot of this.characters) {
      totalCastBones += slot.model.bones.length;
      if (slot.visible) {
        visibleModelCount++;
        sceneVertices += slot.model.vertexCount;
        sceneTriangles += slot.model.triangleCount;
      }
    }

    const activeModel = active?.model ?? null;
    const ikIterations = activeModel
      ? activeModel.iks.reduce((acc, ik) => acc + Math.min(20, ik.iteration || 8) * ik.links.length, 0)
      : 0;
    const pmxStats = active?.pmxBulletEngine.getRigidBodyStats();
    const springBones = active
      ? (this.physicsEngineMode === 'pmx_bullet'
          ? (pmxStats && pmxStats.dynamic > 0 ? pmxStats.dynamic : active.jiggleEngine.springBoneCount)
          : this.physicsEngineMode === 'softbody_50'
            ? active.secondJiggleEngine.springBoneCount
            : active.jiggleEngine.springBoneCount)
      : 0;

    return {
      fps: this.lastMeasuredFps,
      activeModelName: activeModel?.name || 'None',
      activeVertices: activeModel?.vertexCount || 0,
      activeTriangles: activeModel?.triangleCount || 0,
      sceneVertices,
      sceneTriangles,
      renderedTriangles: this.renderer.info.render.triangles,
      drawCalls: this.renderer.info.render.calls,
      visibleModelCount,
      totalModelCount: this.characters.length,
      activeBones: activeModel?.bones.length || 0,
      totalCastBones,
      springBones,
      ikChains: activeModel?.iks.length || 0,
      ikIterations,
      grantBones: activeModel?.grants.length || 0,
      movableBones: activeModel?.movableBones.size || 0,
      materialCount: activeModel?.materialCount || 0,
      morphCount: activeModel?.morphNames.length || 0,
      pixelRatio: Number(this.renderer.getPixelRatio().toFixed(2)),
      isSoftwareGl: this.isSoftwareGl,
      shadowsEnabled: this.shadowsEnabled,
      showSkeleton: this.showSkeleton,
      physicsFrozen: this.physicsFrozen,
      physicsEngineMode: this.physicsEngineMode,
      pmxBulletStats: pmxStats,
      shaderId: this.shaderId,
      perfMode: this.performanceMode,
    };
  }

  getCastSummaries(): SceneCharacterSummary[] {
    return this.characters.map((c) => ({
      id: c.id,
      name: c.model.name,
      source: c.model.source,
      saveKey: this.getSaveKey(c),
      posX: c.posX,
      posY: c.posY,
      posZ: c.posZ,
      rotationY: c.rotationY,
      scale: c.scale,
      visible: c.visible,
      vertexCount: c.model.vertexCount,
      triangleCount: c.model.triangleCount,
      boneCount: c.model.bones.length,
      proportions: { ...c.bodyProportions },
    }));
  }

  exportCharacterSaveState(characterId?: string): SavedModelState | null {
    const slot = characterId
      ? this.characters.find((c) => c.id === characterId)
      : this.activeCharacter;
    if (!slot) return null;

    const partVisibility: Record<string, boolean> = {};
    for (const p of slot.model.parts) {
      partVisibility[p.id] = p.visible;
    }
    const poseOverrides: Record<string, BonePoseOffset> = {};
    slot.poseOverrides.forEach((v, k) => {
      poseOverrides[k] = { ...v };
    });
    const morphOverrides: Record<string, number> = {};
    slot.morphOverrides.forEach((v, k) => {
      morphOverrides[k] = v;
    });
    const materialOverrides: Record<number, MaterialSlotOverride> = {};
    slot.materialOverrides.forEach((v, k) => {
      materialOverrides[k] = { ...v };
    });

    return {
      key: this.getSaveKey(slot),
      modelName: slot.model.name,
      proportions: { ...slot.bodyProportions },
      partVisibility,
      poseOverrides,
      morphOverrides,
      posX: slot.posX,
      posY: slot.posY,
      posZ: slot.posZ,
      rotationY: slot.rotationY,
      scale: slot.scale,
      visible: slot.visible,
      shaderId: this.shaderId,
      shaderParams: { ...this.shaderParams },
      physicsEngineMode: this.physicsEngineMode,
      zzzPhysics: {
        ...this.zzzPhysics,
        parts: clonePartOverrides(this.zzzPhysics.parts),
      },
      secondJigglePhysics: {
        ...this.secondPhysics,
        parts: clonePartOverrides(this.secondPhysics.parts),
      },
      pmxBulletPhysics: {
        ...this.pmxBulletPhysics,
        parts: clonePartOverrides(this.pmxBulletPhysics.parts),
      },
      materialOverrides,
      savedAt: Date.now(),
    };
  }

  applySavedModelState(saved: SavedModelState, characterId?: string) {
    const slot = characterId
      ? this.characters.find((c) => c.id === characterId)
      : this.activeCharacter;
    if (!slot) return;

    slot.bodyProportions = { ...saved.proportions };
    syncAnatomyUniforms(slot.uniforms, slot.model.anatomy, slot.model.modelHeight, slot.bodyProportions);

    let visiblePartsCount = 0;
    for (const part of slot.model.parts) {
      if (part.id in saved.partVisibility) {
        const visible = Boolean(saved.partVisibility[part.id]);
        part.visible = visible;
        const mesh = slot.model.skinnedMeshes[part.meshIndex];
        const mats = mesh ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
        const mat = mats[part.materialIndex];
        if (mat) mat.visible = visible;
      }
      if (part.visible) visiblePartsCount++;
    }
    if (slot.model.parts.length > 0 && visiblePartsCount === 0) {
      for (const part of slot.model.parts) {
        part.visible = true;
        const mesh = slot.model.skinnedMeshes[part.meshIndex];
        const mats = mesh ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
        const mat = mats[part.materialIndex];
        if (mat) mat.visible = true;
      }
    }

    slot.poseOverrides.clear();
    Object.entries(saved.poseOverrides || {}).forEach(([boneName, offset]) => {
      slot.poseOverrides.set(boneName, { ...offset });
    });
    this.syncCompiledPoseOverrides(slot);

    slot.morphOverrides.clear();
    Object.entries(saved.morphOverrides || {}).forEach(([morphName, weight]) => {
      slot.morphOverrides.set(morphName, weight);
    });
    this.syncCompiledMorphOverrides(slot);

    slot.materialOverrides.clear();
    if (saved.materialOverrides) {
      Object.entries(saved.materialOverrides).forEach(([idxStr, ov]) => {
        const idx = Number(idxStr);
        if (Number.isFinite(idx) && ov) {
          this.setMaterialSlotOverride(idx, ov, slot.id);
        }
      });
    }
    this.syncSlotOutlineMeshes(slot);

    if (typeof saved.posX === 'number' && Number.isFinite(saved.posX) && typeof saved.posZ === 'number' && Number.isFinite(saved.posZ)) {
      slot.posX = THREE.MathUtils.clamp(saved.posX, -10, 10);
      slot.posY = typeof saved.posY === 'number' && Number.isFinite(saved.posY) ? THREE.MathUtils.clamp(saved.posY, -5, 10) : slot.posY;
      slot.posZ = THREE.MathUtils.clamp(saved.posZ, -10, 10);
      slot.rotationY = typeof saved.rotationY === 'number' && Number.isFinite(saved.rotationY) ? saved.rotationY : slot.rotationY;
      slot.scale = typeof saved.scale === 'number' && Number.isFinite(saved.scale) && saved.scale >= 0.05 ? THREE.MathUtils.clamp(saved.scale, 0.05, 10) : slot.scale;
      slot.visible =
        this.characters.length <= 1
          ? true
          : typeof saved.visible === 'boolean'
            ? saved.visible
            : slot.visible;
      if (slot.posX !== 0 || slot.posZ !== 0 || slot.rotationY !== 0 || slot.posY !== 0 || slot.scale !== 1) {
        slot.manualPositioned = true;
      }
      this.syncSlotWorldTransform(slot);
    }

    this.callbacks.onCastChanged?.(
      this.getCastSummaries(),
      this.activeCharacterId || slot.id,
      this.model
    );
  }

  private createContactShadowTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  private createContactShadowMesh(): THREE.Mesh {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.008;
    this.preserveDestinationAlpha(m);
    return m;
  }

  private disposeSlot(slot: SceneCharacterSlot) {
    // Collect textures still referenced by OTHER remaining slots so shared textures stay intact
    const sharedTextures = new Set<THREE.Texture>();
    for (const other of this.characters) {
      if (other === slot) continue;
      other.model.originalMaterials.forEach((orig) => {
        if (orig.map) sharedTextures.add(orig.map);
      });
    }

    const texturesToDispose = new Set<THREE.Texture>();
    slot.model.originalMaterials.forEach((orig, mat) => {
      if (orig.map && !sharedTextures.has(orig.map)) {
        texturesToDispose.add(orig.map);
      }
      mat.dispose();
    });
    texturesToDispose.forEach((tex) => tex.dispose());

    for (const pair of slot.outlineMeshes) {
      pair.outline.parent?.remove(pair.outline);
      for (const em of pair.edgeMats) em.dispose();
    }
    slot.outlineMeshes = [];
    this.scene.remove(slot.model.root);
    slot.model.skinnedMeshes.forEach((m) => {
      m.geometry.dispose();
      m.skeleton?.dispose();
    });
    if (slot.skeletonHelper) {
      this.scene.remove(slot.skeletonHelper);
      slot.skeletonHelper.dispose();
    }
    this.scene.remove(slot.contactShadow);
    slot.contactShadow.geometry.dispose();
    (slot.contactShadow.material as THREE.Material).dispose();
  }

  private syncSlotWorldTransform(slot: SceneCharacterSlot) {
    slot.model.root.visible = slot.visible;
    slot.model.root.scale.setScalar(slot.scale);
    slot.model.root.position.set(
      slot.posX + slot.holdSwayPos.x,
      slot.model.baseY * slot.scale + slot.posY + slot.holdSwayPos.y,
      slot.posZ + slot.holdSwayPos.z
    );
    slot.model.root.rotation.y = slot.rotationY + slot.holdYaw;
    slot.contactShadow.visible = this.shadowsEnabled && slot.visible;
    slot.contactShadow.scale.setScalar(slot.scale * Math.max(0.5, 1.0 - Math.max(0, slot.posY) * 0.25));
    slot.contactShadow.position.set(
      slot.posX + slot.holdSwayPos.x,
      0.008,
      slot.posZ + slot.holdSwayPos.z
    );
    if (slot.skeletonHelper) {
      slot.skeletonHelper.visible = this.showSkeleton && slot.visible;
    }
    this.updateSlotTopoMatrices(slot, true);
    this.syncSlotSkeletons(slot, true);
    this.updateActiveSelectionRing();
  }

  private computeSlotFootprint(
    model: LoadedMMDModel,
    hitBones: HitBoneCache
  ): { offsetX: number; offsetZ: number; centerLocalY: number; radius: number } {
    _fpBoxTmp.makeEmpty();
    for (let i = 0; i < model.skinnedMeshes.length; i++) {
      const g = model.skinnedMeshes[i].geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      if (g.boundingBox) _fpBoxTmp.union(g.boundingBox);
    }
    if (_fpBoxTmp.isEmpty()) {
      return {
        offsetX: 0,
        offsetZ: 0,
        centerLocalY: (model.modelHeight || 1.65) * 0.5,
        radius: 0.42,
      };
    }
    _fpBoxTmp.getSize(_fpSizeTmp);
    _fpBoxTmp.getCenter(_fpCenterTmp);

    const isHumanoid = Boolean(hitBones.hipCenterBone && hitBones.headBone);
    const centerLocalY = _fpCenterTmp.y;
    if (isHumanoid) {
      const offDist = Math.hypot(_fpCenterTmp.x, _fpCenterTmp.z);
      const offsetX = offDist > 0.25 ? _fpCenterTmp.x : 0;
      const offsetZ = offDist > 0.25 ? _fpCenterTmp.z : 0;
      const h = Math.max(0.5, model.modelHeight || 1.65);
      const radius = THREE.MathUtils.clamp(0.42 * (h / 1.65), 0.34, 0.56);
      return { offsetX, offsetZ, centerLocalY, radius };
    }

    const horizSpan = Math.hypot(_fpSizeTmp.x, _fpSizeTmp.z);
    const radius = THREE.MathUtils.clamp(Math.max(0.22, horizSpan * 0.52), 0.22, 0.85);
    return {
      offsetX: _fpCenterTmp.x,
      offsetZ: _fpCenterTmp.z,
      centerLocalY,
      radius,
    };
  }

  private getEffectiveFloorY(): number {
    const stageFloorY = this.stageBuilder.hasImportedStage()
      ? (this.stageConfig.stageAutoLuminous?.stageOffsetY ?? 0)
      : 0;
    return this.floorGrounding.autoFloorY ? stageFloorY : this.floorGrounding.manualFloorY;
  }

  private positionActiveRing(slot: SceneCharacterSlot) {
    const safeScale = Number.isFinite(slot.scale) && slot.scale >= 0.05 ? slot.scale : 1.0;
    const floorY = this.getEffectiveFloorY();
    if (slot.hitBones.hipCenterBone) {
      const me = slot.hitBones.hipCenterBone.matrixWorld.elements;
      this.activeCharRing.position.set(me[12], floorY + 0.016, me[14]);
    } else {
      const mesh0 = slot.model.skinnedMeshes[0];
      const skel = mesh0?.skeleton;
      if (skel && skel.bones[0] && skel.boneInverses[0]) {
        _skelOffsetMatrix.multiplyMatrices(skel.bones[0].matrixWorld, skel.boneInverses[0]);
        _hitBoneWorld
          .set(slot.footprintOffsetX, 0, slot.footprintOffsetZ)
          .applyMatrix4(_skelOffsetMatrix);
      } else {
        _hitBoneWorld
          .set(slot.footprintOffsetX, 0, slot.footprintOffsetZ)
          .applyMatrix4(slot.model.root.matrixWorld);
      }
      this.activeCharRing.position.set(_hitBoneWorld.x, floorY + 0.016, _hitBoneWorld.z);
    }
    this.activeCharRing.scale.setScalar(slot.footprintRadius * safeScale);
  }

  private updateActiveSelectionRing() {
    const active = this.activeCharacter;
    const showRing = Boolean(
      active &&
        active.visible &&
        (this.stageInteractionMode !== 'jiggle' || this.characters.length > 1)
    );
    this.activeCharRing.visible = showRing;
    if (showRing && active) {
      this.positionActiveRing(active);
    }
  }

  private autoArrangeCast() {
    const n = this.characters.length;
    this.characters.forEach((slot, idx) => {
      if (slot.manualPositioned) return;
      if (n === 1) {
        slot.posX = 0;
        slot.posZ = 0;
      } else if (n === 2) {
        slot.posX = idx === 0 ? -0.52 : 0.52;
        slot.posZ = 0;
      } else if (n === 3) {
        slot.posX = (idx - 1) * 0.84;
        slot.posZ = idx === 1 ? 0.12 : -0.14;
      } else {
        const spacing = 0.78;
        slot.posX = (idx - (n - 1) / 2) * spacing;
        slot.posZ = idx % 2 === 0 ? 0.08 : -0.18;
      }
      this.syncSlotWorldTransform(slot);
    });
  }

  private buildHitBoneCache(bones: THREE.Bone[]): HitBoneCache {
    const find = (pred: (b: THREE.Bone) => boolean): THREE.Bone | null =>
      bones.find(pred) ?? null;

    return {
      headBone: find((b) => /^(頭|head)$/i.test(b.name.trim())),
      chestCenterBone:
        find((b) => /^(上半身2|upper_chest|spine2)$/i.test(b.name.trim())) ||
        find((b) => /^(上半身|upper_body|spine)$/i.test(b.name.trim())),
      chestLeftBone: find((b) => isBreastBone(b.name) && /(左|_l\b|\.l\b|left)/i.test(b.name)),
      chestRightBone: find((b) => isBreastBone(b.name) && /(右|_r\b|\.r\b|right)/i.test(b.name)),
      hipCenterBone:
        find((b) => /^(下半身|lower_body|lowerbody)$/i.test(b.name.trim())) ||
        find((b) => /^(腰|pelvis|hips)$/i.test(b.name.trim())),
      gluteLeftBone: find((b) => isGluteBone(b.name) && /(左|_l\b|\.l\b|left)/i.test(b.name)),
      gluteRightBone: find((b) => isGluteBone(b.name) && /(右|_r\b|\.r\b|right)/i.test(b.name)),
      thighLeftBone: find((b) => /^(左足|thigh_l|leg_l|l_leg|l_thigh)$/i.test(b.name.trim())),
      thighRightBone: find((b) => /^(右足|thigh_r|leg_r|r_leg|r_thigh)$/i.test(b.name.trim())),
      kneeLeftBone: find((b) => /^(左ひざ|左膝|knee_l|l_knee)$/i.test(b.name.trim())),
      kneeRightBone: find((b) => /^(右ひざ|右膝|knee_r|r_knee)$/i.test(b.name.trim())),
      armLeftBone: find((b) => /^(左腕|arm_l|upperarm_l|l_arm)$/i.test(b.name.trim())),
      elbowLeftBone: find((b) => /^(左ひじ|elbow_l|forearm_l|l_elbow)$/i.test(b.name.trim())),
      armRightBone: find((b) => /^(右腕|arm_r|upperarm_r|r_arm)$/i.test(b.name.trim())),
      elbowRightBone: find((b) => /^(右ひじ|elbow_r|forearm_r|r_elbow)$/i.test(b.name.trim())),
    };
  }

  private buildFloorContactBones(model: LoadedMMDModel): FloorContactBoneSet {
    const bones = model.bones;
    const ankles: THREE.Bone[] = [];
    const toes: THREE.Bone[] = [];
    const knees: THREE.Bone[] = [];
    const pelvis: THREE.Bone[] = [];
    const wrists: THREE.Bone[] = [];
    let head: THREE.Bone | null = null;

    for (let i = 0; i < bones.length; i++) {
      const b = bones[i];
      const n = b.name.trim();
      if (/^(左|右)?足首$|^(l|r|left|right)[_.]?(ankle|foot)$/i.test(n) || /^ankle[_.]?(l|r)$/i.test(n)) {
        ankles.push(b);
      } else if (/^(左|右)?つま先(先|ＩＫ|IK)?$|^(l|r|left|right)[_.]?(toe|toes)$/i.test(n) || /^toe[_.]?(l|r)$/i.test(n)) {
        toes.push(b);
      } else if (/^(左|右)?(ひざ|膝)$|^(l|r|left|right)[_.]?knee$/i.test(n) || /^knee[_.]?(l|r)$/i.test(n)) {
        knees.push(b);
      } else if (/^(下半身|腰|lower_?body|pelvis|hips|尻)$/i.test(n)) {
        pelvis.push(b);
      } else if (/^(左|右)?手首$|^(l|r|left|right)[_.]?(wrist|hand)$/i.test(n) || /^(wrist|hand)[_.]?(l|r)$/i.test(n)) {
        wrists.push(b);
      } else if (!head && /^(頭|head)$/i.test(n)) {
        head = b;
      }
    }

    const hScale = Math.max(0.4, (model.modelHeight || 1.65) / 1.65);
    let ankleRestSum = 0;
    let ankleRestCount = 0;
    for (let i = 0; i < ankles.length; i++) {
      const wy = ankles[i].matrixWorld.elements[13] + model.baseY;
      if (Number.isFinite(wy) && wy > 0.005) {
        ankleRestSum += wy;
        ankleRestCount++;
      }
    }
    const avgAnkleRest = ankleRestCount > 0 ? ankleRestSum / ankleRestCount : 0.07 * hScale;
    const ankleClearance = THREE.MathUtils.clamp(Math.min(avgAnkleRest * 0.45, 0.032 * hScale), 0.008, 0.042);

    let toeRestSum = 0;
    let toeRestCount = 0;
    for (let i = 0; i < toes.length; i++) {
      const wy = toes[i].matrixWorld.elements[13] + model.baseY;
      if (Number.isFinite(wy) && wy > 0.002) {
        toeRestSum += wy;
        toeRestCount++;
      }
    }
    const avgToeRest = toeRestCount > 0 ? toeRestSum / toeRestCount : 0.02 * hScale;
    const toeClearance = THREE.MathUtils.clamp(Math.min(avgToeRest * 0.65, 0.016 * hScale), 0.004, 0.022);

    return {
      ankles,
      toes,
      knees,
      pelvis,
      wrists,
      head,
      ankleClearance,
      toeClearance,
    };
  }

  private buildGazeRig(model: LoadedMMDModel): GazeRigState {
    const bones = model.bones;
    const find = (pred: (b: THREE.Bone) => boolean): THREE.Bone | null =>
      bones.find(pred) ?? null;

    const blinkMorphs: { influences: number[]; index: number }[] = [];
    for (const mesh of model.skinnedMeshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (!dict || !inf) continue;
      let foundPrimary = false;
      for (const [mName, idx] of Object.entries(dict)) {
        if (/^(まばたき|blink|eye_?close|両目閉じ)$/i.test(mName.trim())) {
          blinkMorphs.push({ influences: inf, index: idx });
          foundPrimary = true;
        }
      }
      if (!foundPrimary) {
        for (const [mName, idx] of Object.entries(dict)) {
          if (/^(ウィンク|ウィンク右|ウィンク左|wink|wink_r|wink_l)$/i.test(mName.trim())) {
            blinkMorphs.push({ influences: inf, index: idx });
          }
        }
      }
    }

    return {
      neckBone: find((b) => /^(首|neck)$/i.test(b.name.trim())),
      headBone: find((b) => /^(頭|head)$/i.test(b.name.trim())),
      bothEyesBone: find((b) => /^(両目|eyes|both_?eyes)$/i.test(b.name.trim())),
      leftEyeBone: find((b) => /^(左目|eye_l|l_eye|left_?eye|eye\.l)$/i.test(b.name.trim())),
      rightEyeBone: find((b) => /^(右目|eye_r|r_eye|right_?eye|eye\.r)$/i.test(b.name.trim())),
      blinkMorphs,
      blinkTimer: 0.7 + Math.random() * 1.8,
      blinkDuration: 0.18,
      doubleBlinkPending: Math.random() < 0.2,
      currentBlink: 0,
      headYaw: 0,
      headPitch: 0,
      eyeYaw: 0,
      eyePitch: 0,
    };
  }

  private buildLipMorphs(model: LoadedMMDModel): { influences: number[]; index: number }[] {
    const out: { influences: number[]; index: number }[] = [];
    for (const mesh of model.skinnedMeshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const [mName, idx] of Object.entries(dict)) {
        if (/^(あ|a|mouth_?open|mouth_?a|お|o)$/i.test(mName.trim())) {
          out.push({ influences: inf, index: idx });
        }
      }
    }
    return out;
  }

  private buildCharacterSlot(
    model: LoadedMMDModel,
    uniforms: JiggleShaderUniforms,
    existingTransform?: {
      posX: number;
      posY?: number;
      posZ: number;
      rotationY: number;
      scale?: number;
      visible?: boolean;
      manualPositioned: boolean;
    }
  ): SceneCharacterSlot {
    const bonesByName = new Map<string, THREE.Bone>();
    const restPositions = new Map<THREE.Bone, THREE.Vector3>();
    const restQuaternions = new Map<THREE.Bone, THREE.Quaternion>();
    const restPosList: (THREE.Vector3 | undefined)[] = new Array(model.bones.length);
    const restQuatList: (THREE.Quaternion | undefined)[] = new Array(model.bones.length);
    const legIkLinkBones = new Set<THREE.Bone>();

    for (let i = 0; i < model.bones.length; i++) {
      const b = model.bones[i];
      const rp = b.position.clone();
      const rq = b.quaternion.clone();
      bonesByName.set(b.name, b);
      bonesByName.set(b.name.toLowerCase(), b);
      restPositions.set(b, rp);
      restQuaternions.set(b, rq);
      restPosList[i] = rp;
      restQuatList[i] = rq;
    }

    const compiledGrants: CompiledGrantEntry[] = [];
    for (const grant of model.grants) {
      const bone = model.bones[grant.boneIndex];
      const parent = model.bones[grant.parentIndex];
      if (!bone || !parent) continue;
      compiledGrants.push({
        bone,
        parent,
        ratio: grant.ratio,
        grantRotation: grant.grantRotation,
        grantTranslation: grant.grantTranslation,
        localGrant: Boolean(grant.localGrant),
        preGrantParentQuat: new THREE.Quaternion(),
        restParentPos: restPosList[grant.parentIndex],
        restParentQuat: restQuatList[grant.parentIndex],
      });
    }

    for (const ik of model.iks) {
      const targetName = model.bones[ik.target]?.name || '';
      if (/足|つま先|foot|toe|leg/i.test(targetName)) {
        for (const link of ik.links) {
          const linkBone = model.bones[link.index];
          if (linkBone) legIkLinkBones.add(linkBone);
        }
      }
    }

    const bodyProportions = { ...DEFAULT_BODY_PROPORTIONS };
    syncAnatomyUniforms(uniforms, model.anatomy, model.modelHeight, bodyProportions);

    this.scene.add(model.root);
    model.root.updateMatrixWorld(true);
    // Matrices are synced explicitly pre-physics and topologically post-physics; skip redundant render-pass tree walks
    model.root.matrixWorldAutoUpdate = false;

    const cappedIks = model.iks.map((ik) => ({
      ...ik,
      iteration: this.isMobileDevice
        ? Math.min(Math.max(ik.iteration || 12, 12), 16)
        : Math.min(Math.max(ik.iteration || 16, 16), 40),
      links: ik.links.map((l) => ({ ...l })),
    }));
    const ikTargetNames = cappedIks.map((ik) => model.bones[ik.target]?.name || '');
    const ikSolver =
      cappedIks.length > 0 && model.skinnedMeshes[0]
        ? new MMDIKSolver(model.skinnedMeshes[0], cappedIks)
        : null;

    const jiggleEngine = new ZZZPhysicsEngine();
    jiggleEngine.attachModel(model, uniforms);
    const secondJiggleEngine = new SecondJigglePhysicsEngine();
    secondJiggleEngine.attachModel(model, uniforms);
    const pmxBulletEngine = new PMXBulletPhysicsEngine(jiggleEngine);
    pmxBulletEngine.attachModel(model, uniforms);
    applyShaderPresetToModel(model, this.shaderId, this.shaderParams, uniforms);
    syncMaterialShaderVariants(model, bodyProportions, this.hasBodyPartMaskActive());
    syncAdvancedShaderUniforms(uniforms, this.advancedRender);
    syncAdvancedMaterialVariants(model, this.advancedRender);
    uniforms.uLightDirView.value
      .copy(uniforms.uLightDir.value)
      .transformDirection(this.camera.matrixWorldInverse)
      .normalize();

    const castModelShadow = this.shadowsEnabled && !this.isSoftwareGl;
    for (const mesh of model.skinnedMeshes) {
      mesh.castShadow = castModelShadow;
    }

    let skeletonHelper: THREE.SkeletonHelper | null = null;
    if (this.showSkeleton) {
      skeletonHelper = new THREE.SkeletonHelper(model.root);
      skeletonHelper.visible = true;
      this.scene.add(skeletonHelper);
    }

    const contactShadow = this.createContactShadowMesh();
    contactShadow.visible = this.shadowsEnabled;
    this.scene.add(contactShadow);

    const compiledVMD = this.activeVMD
      ? compileVMDForCharacter(
          this.activeVMD,
          bonesByName,
          restPositions,
          restQuaternions,
          model.skinnedMeshes,
          model.movableBones,
          this.activeVMD.hasFootIKMotion ? legIkLinkBones : undefined
        )
      : null;

    const hitBones = this.buildHitBoneCache(model.bones);
    const floorContactBones = this.buildFloorContactBones(model);
    const footprint = this.computeSlotFootprint(model, hitBones);

    const slot: SceneCharacterSlot = {
      id: model.id,
      model,
      uniforms,
      jiggleEngine,
      secondJiggleEngine,
      pmxBulletEngine,
      bonesByName,
      restPositions,
      restQuaternions,
      restPosList,
      restQuatList,
      compiledGrants,
      compiledPoseOverrides: [],
      compiledMorphOverrides: [],
      compiledVMD,
      ikSolver,
      ikTargetNames,
      ikEnableTracks: new Array(ikTargetNames.length).fill(null),
      ikEnableCursors: new Int32Array(ikTargetNames.length),
      legIkLinkBones,
      hitBones,
      gazeRig: this.buildGazeRig(model),
      skeletonHelper,
      contactShadow,
      poseOverrides: new Map(),
      morphOverrides: new Map(),
      lipMorphs: this.buildLipMorphs(model),
      bodyProportions,
      posX: existingTransform?.posX ?? 0,
      posY: existingTransform?.posY ?? 0,
      posZ: existingTransform?.posZ ?? 0,
      rotationY: existingTransform?.rotationY ?? 0,
      scale: existingTransform?.scale ?? 1.0,
      visible: existingTransform?.visible ?? true,
      manualPositioned: existingTransform?.manualPositioned ?? false,
      holdSwayPos: new THREE.Vector3(),
      holdSwayVel: new THREE.Vector3(),
      holdTargetSway: new THREE.Vector3(),
      holdYaw: 0,
      holdYawVel: 0,
      holdTargetYaw: 0,
      topoNodes: [],
      topoParentIdx: new Int32Array(0),
      topoNodeIndex: new Map(),
      topoDynamicMask: new Uint8Array(0),
      topoDirtyScratch: new Uint8Array(0),
      dynamicResetEntries: [],
      preIkAndGazeChain: [],
      prePhysicsChain: [],
      floorSyncChain: [],
      floorContactBones,
      floorAutoLiftY: 0,
      skeletonBinders: [],
      prevRootMatrix: new Float32Array(16),
      hasRootMatrixCache: false,
      skeletonSyncedOnce: false,
      footprintOffsetX: footprint.offsetX,
      footprintOffsetZ: footprint.offsetZ,
      footprintCenterLocalY: footprint.centerLocalY,
      footprintRadius: footprint.radius,
      materialOverrides: new Map(),
      outlineMeshes: [],
    };

    this.applyTextureAnisotropyToSlot(slot, this.advancedRender.quality.maxAnisotropy);
    this.buildSlotTopology(slot);
    this.rebuildSlotDynamicBoneCache(slot);
    this.syncSlotWorldTransform(slot);
    this.syncSlotOutlineMeshes(slot);

    return slot;
  }

  private mountModel(
    builder: (uniforms: JiggleShaderUniforms) => LoadedMMDModel,
    mode: 'replace' | 'add'
  ): LoadedMMDModel {
    const uniforms = createGlobalShaderUniforms();
    const model = builder(uniforms);
    if (this.experimentalSettings.autoOptimizeHighPoly) {
      optimizeModelHighPoly(model);
    }
    const shouldReplace = mode === 'replace' && this.characters.length > 0;

    if (shouldReplace) {
      const target = this.activeCharacter || this.characters[0];
      const idx = this.characters.indexOf(target);
      const prevTransform = {
        posX: target.posX,
        posY: target.posY,
        posZ: target.posZ,
        rotationY: target.rotationY,
        scale: target.scale,
        visible: target.visible,
        manualPositioned: target.manualPositioned,
      };
      this.disposeSlot(target);
      const slot = this.buildCharacterSlot(model, uniforms, prevTransform);
      this.characters[idx] = slot;
      this.activeCharacterId = slot.id;
    } else {
      const slot = this.buildCharacterSlot(model, uniforms);
      this.characters.push(slot);
      this.activeCharacterId = slot.id;
      this.autoArrangeCast();
    }
    this.updateActiveSelectionRing();

    const h = model.modelHeight || 1.65;
    if (this.characters.length === 1 && shouldReplace === false) {
      this.camTransitionActive = false;
      this.camera.up.set(0, 1, 0);
      this.controls.target.set(0, h * 0.56, 0);
      this.camera.position.set(0, h * 0.68, h * 1.68);
    } else if (!shouldReplace && this.characters.length >= 2) {
      const spreadDist = Math.max(h * 1.85, h * (1.55 + this.characters.length * 0.42));
      this.camTransitionActive = false;
      this.controls.target.set(0, h * 0.56, 0);
      if (this.camera.position.length() < spreadDist) {
        this.camera.position.set(0, h * 0.72, spreadDist);
      }
    }

    if (this.cameraMode === 'free360') {
      this.controls.update();
    }

    this.shadowDirty = true;
    this.syncTrioOptimizationBudget();
    const cast = this.getCastSummaries();
    this.callbacks.onModelLoaded?.(model, cast, this.activeCharacterId!);
    return model;
  }

  loadBuiltinModel(variant: 'aria_idol' | 'luna_cyber', mode: 'replace' | 'add' = 'replace') {
    return this.mountModel((uniforms) => {
      const m = createStudioMMDCharacter(variant, uniforms);
      m.builtinVariant = variant;
      return m;
    }, mode);
  }

  loadBinaryModel(
    buffer: ArrayBuffer,
    fileName: string,
    textures: Map<string, THREE.Texture>,
    mode: 'replace' | 'add' = 'replace',
    cacheId?: string
  ) {
    return this.mountModel((uniforms) => {
      const m = parsePMXOrPMD(buffer, fileName, textures, uniforms);
      if (cacheId) m.cacheId = cacheId;
      return m;
    }, mode);
  }

  clearAllCharacters() {
    this.characters.forEach((slot) => this.disposeSlot(slot));
    this.characters = [];
    this.activeCharacterId = null;
    this.syncTrioOptimizationBudget();
  }

  selectCharacter(characterId: string) {
    const slot = this.characters.find((c) => c.id === characterId);
    if (!slot) return;
    this.activeCharacterId = slot.id;
    this.hasPrevFollowPos = false;
    this.syncTrioOptimizationBudget();
    this.updateActiveSelectionRing();
    this.callbacks.onCastChanged?.(this.getCastSummaries(), slot.id, slot.model);
  }

  removeCharacter(characterId: string) {
    if (this.characters.length <= 1) return;
    const idx = this.characters.findIndex((c) => c.id === characterId);
    if (idx === -1) return;
    const [removed] = this.characters.splice(idx, 1);
    this.disposeSlot(removed);
    if (this.activeCharacterId === characterId) {
      this.activeCharacterId = this.characters[Math.max(0, idx - 1)]?.id ?? this.characters[0]?.id ?? null;
    }
    this.autoArrangeCast();
    this.syncTrioOptimizationBudget();
    this.updateActiveSelectionRing();
    this.shadowDirty = true;
    const active = this.activeCharacter;
    if (active) {
      this.callbacks.onCastChanged?.(this.getCastSummaries(), active.id, active.model);
    }
  }

  setStageInteractionMode(mode: StageInteractionMode) {
    this.stageInteractionMode = mode;
    this.updateActiveSelectionRing();
  }

  cloneCharacter(characterId?: string) {
    const src = characterId
      ? this.characters.find((c) => c.id === characterId)
      : this.activeCharacter;
    if (!src) return;

    const loaded = src.model.builtinVariant
      ? this.loadBuiltinModel(src.model.builtinVariant, 'add')
      : this.loadBuiltinModel('aria_idol', 'add');

    const newSlot = this.characters.find((c) => c.id === loaded.id);
    if (!newSlot) return;

    newSlot.bodyProportions = { ...src.bodyProportions };
    syncAnatomyUniforms(newSlot.uniforms, newSlot.model.anatomy, newSlot.model.modelHeight, newSlot.bodyProportions);
    syncMaterialShaderVariants(newSlot.model, newSlot.bodyProportions, this.hasBodyPartMaskActive());
    newSlot.posX = THREE.MathUtils.clamp(src.posX + 0.65, -4.0, 4.0);
    newSlot.posY = src.posY;
    newSlot.posZ = src.posZ;
    newSlot.rotationY = src.rotationY;
    newSlot.scale = src.scale;
    newSlot.visible = true;
    newSlot.manualPositioned = true;
    src.poseOverrides.forEach((v, k) => newSlot.poseOverrides.set(k, { ...v }));
    this.syncCompiledPoseOverrides(newSlot);
    src.morphOverrides.forEach((v, k) => newSlot.morphOverrides.set(k, v));
    this.syncCompiledMorphOverrides(newSlot);
    this.syncSlotWorldTransform(newSlot);
    this.shadowDirty = true;
    this.callbacks.onCastChanged?.(this.getCastSummaries(), newSlot.id, newSlot.model);
  }

  applyCastFormation(formation: CastFormation) {
    const n = this.characters.length;
    if (n === 0) return;
    this.characters.forEach((slot, idx) => {
      slot.manualPositioned = true;
      slot.posY = 0;
      if (formation === 'solo') {
        slot.posX = idx === 0 ? 0 : (idx - 0.5) * 0.9;
        slot.posZ = idx === 0 ? 0 : -0.65;
        slot.rotationY = 0;
      } else if (formation === 'duo') {
        slot.posX = n === 1 ? 0 : idx % 2 === 0 ? -0.52 - Math.floor(idx / 2) * 0.55 : 0.52 + Math.floor(idx / 2) * 0.55;
        slot.posZ = -Math.floor(idx / 2) * 0.45;
        slot.rotationY = idx % 2 === 0 ? 0.14 : -0.14;
      } else if (formation === 'trio_v') {
        const mid = (n - 1) / 2;
        const offset = idx - mid;
        slot.posX = offset * 0.78;
        slot.posZ = 0.24 - Math.abs(offset) * 0.42;
        slot.rotationY = -offset * 0.12;
      } else if (formation === 'lineup') {
        slot.posX = (idx - (n - 1) / 2) * 0.80;
        slot.posZ = 0;
        slot.rotationY = 0;
      } else if (formation === 'circle') {
        const ang = (idx / n) * Math.PI * 2;
        const rad = Math.max(0.65, n * 0.28);
        slot.posX = Math.sin(ang) * rad;
        slot.posZ = Math.cos(ang) * rad;
        slot.rotationY = ang + Math.PI;
      }
      this.syncSlotWorldTransform(slot);
    });
    this.shadowDirty = true;
    const active = this.activeCharacter;
    if (active) {
      this.callbacks.onCastChanged?.(this.getCastSummaries(), active.id, active.model);
    }
  }

  setBodyProportions(characterId: string, proportions: BodyProportions) {
    const slot = this.characters.find((c) => c.id === characterId) ?? this.activeCharacter;
    if (!slot) return;
    slot.bodyProportions = { ...proportions };
    syncAnatomyUniforms(slot.uniforms, slot.model.anatomy, slot.model.modelHeight, slot.bodyProportions);
    syncMaterialShaderVariants(slot.model, slot.bodyProportions, this.hasBodyPartMaskActive());
    this.syncSlotOutlineMeshes(slot);
    this.shadowDirty = true;
    this.callbacks.onCastChanged?.(
      this.getCastSummaries(),
      this.activeCharacterId || slot.id,
      this.model
    );
  }

  setCharacterTransform(
    characterId: string,
    posX: number,
    posZ: number,
    rotationY: number,
    posY?: number,
    scale?: number
  ) {
    const slot = this.characters.find((c) => c.id === characterId) ?? this.activeCharacter;
    if (!slot) return;
    slot.posX = posX;
    slot.posZ = posZ;
    slot.rotationY = rotationY;
    if (typeof posY === 'number') slot.posY = posY;
    if (typeof scale === 'number') slot.scale = Math.max(0.35, Math.min(2.4, scale));
    slot.manualPositioned = true;
    this.syncSlotWorldTransform(slot);
    this.shadowDirty = true;
    this.callbacks.onCastChanged?.(
      this.getCastSummaries(),
      this.activeCharacterId || slot.id,
      this.model
    );
  }

  setCharacterVisibility(characterId: string, visible: boolean) {
    const slot = this.characters.find((c) => c.id === characterId);
    if (!slot) return;
    slot.visible = visible;
    this.syncSlotWorldTransform(slot);
    this.syncTrioOptimizationBudget();
    this.shadowDirty = true;
    this.callbacks.onCastChanged?.(
      this.getCastSummaries(),
      this.activeCharacterId || slot.id,
      this.model
    );
  }

  resetCharacterTransform(characterId?: string) {
    const slot = characterId
      ? this.characters.find((c) => c.id === characterId)
      : this.activeCharacter;
    if (!slot) return;
    slot.posX = 0;
    slot.posY = 0;
    slot.posZ = 0;
    slot.rotationY = 0;
    slot.scale = 1.0;
    slot.visible = true;
    slot.manualPositioned = false;
    this.syncSlotWorldTransform(slot);
    this.shadowDirty = true;
    this.callbacks.onCastChanged?.(
      this.getCastSummaries(),
      this.activeCharacterId || slot.id,
      this.model
    );
  }

  injectImpulseAll(target: TapJiggleZone, strength = 1.35) {
    const effStrength =
      this.physicsEngineMode === 'softbody_50'
        ? strength * THREE.MathUtils.clamp(this.secondPhysics.touchPokePower, 0.2, 2.5)
        : strength;
    for (const slot of this.characters) {
      if (this.physicsEngineMode === 'pmx_bullet') {
        slot.pmxBulletEngine.injectImpulse(target, effStrength);
      } else if (this.physicsEngineMode === 'softbody_50') {
        slot.secondJiggleEngine.injectImpulse(target, effStrength);
      } else {
        slot.jiggleEngine.injectImpulse(target, effStrength);
      }
    }
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.clearPendingGpuQueries(false);
    this.hasGpuTimerSample = false;
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.lastTickMs = performance.now();
    this.lastRenderPacingMs = 0;
    this.lastRenderedTimestampMs = 0;
    this.pacerCadenceMisses = 0;
    this.dprStepUpStableWindows = 0;
    this.initGpuTimerExtension();
    this.shadowDirty = true;
    for (const slot of this.characters) {
      slot.model.originalMaterials.forEach((_, mat) => {
        mat.needsUpdate = true;
      });
    }
    this.callbacks.onContextLost?.(false);
  };

  private onCameraControlStart = () => {
    this.camTransitionActive = false;
  };

  private projectRayToFloor(clientX: number, clientY: number, planeHeight: number, out: THREE.Vector3): boolean {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);
    _floorDragPlane.set(new THREE.Vector3(0, 1, 0), -planeHeight);
    const hit = _raycaster.ray.intersectPlane(_floorDragPlane, out);
    return Boolean(hit);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
    if (this.stageInteractionMode !== 'jiggle' && this.characters.length > 0) {
      const hit = this.findHitTarget(e.clientX, e.clientY);
      if (hit) {
        if (hit.slot.id !== this.activeCharacterId) {
          this.selectCharacter(hit.slot.id);
        }
        this.controls.enabled = false;
        this.activeDrag.active = true;
        this.activeDrag.pointerId = e.pointerId;
        this.activeDrag.slotId = hit.slot.id;
        this.activeDrag.startClientX = e.clientX;
        this.activeDrag.startRotY = hit.slot.rotationY;
        this.activeDrag.lastNotifyMs = performance.now();
        if (this.projectRayToFloor(e.clientX, e.clientY, hit.slot.posY, _floorDragHit)) {
          this.activeDrag.offsetX = hit.slot.posX - _floorDragHit.x;
          this.activeDrag.offsetZ = hit.slot.posZ - _floorDragHit.z;
        } else {
          this.activeDrag.offsetX = 0;
          this.activeDrag.offsetZ = 0;
        }
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if synthetic pointer
        }
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.activeDrag.active || e.pointerId !== this.activeDrag.pointerId) return;
    const slot = this.characters.find((c) => c.id === this.activeDrag.slotId);
    if (!slot) return;

    if (this.stageInteractionMode === 'move_xz') {
      if (this.projectRayToFloor(e.clientX, e.clientY, slot.posY, _floorDragHit)) {
        slot.posX = THREE.MathUtils.clamp(_floorDragHit.x + this.activeDrag.offsetX, -4.5, 4.5);
        slot.posZ = THREE.MathUtils.clamp(_floorDragHit.z + this.activeDrag.offsetZ, -4.5, 4.5);
        slot.manualPositioned = true;
        this.syncSlotWorldTransform(slot);
        this.shadowDirty = true;
      }
    } else if (this.stageInteractionMode === 'rotate_y') {
      const dx = e.clientX - this.activeDrag.startClientX;
      let nextRot = this.activeDrag.startRotY + dx * 0.012;
      while (nextRot > Math.PI) nextRot -= Math.PI * 2;
      while (nextRot < -Math.PI) nextRot += Math.PI * 2;
      slot.rotationY = nextRot;
      slot.manualPositioned = true;
      this.syncSlotWorldTransform(slot);
      this.shadowDirty = true;
    }

    const now = performance.now();
    if (now - this.activeDrag.lastNotifyMs > 90) {
      this.activeDrag.lastNotifyMs = now;
      this.callbacks.onCastChanged?.(
        this.getCastSummaries(),
        this.activeCharacterId || slot.id,
        this.model
      );
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.activeDrag.active) {
      const slot = this.characters.find((c) => c.id === this.activeDrag.slotId);
      this.activeDrag.active = false;
      this.activeDrag.pointerId = -1;
      if (this.cameraMode === 'free360') {
        this.controls.enabled = true;
      }
      try {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore capture release error
      }
      if (slot) {
        this.callbacks.onCastChanged?.(
          this.getCastSummaries(),
          this.activeCharacterId || slot.id,
          this.model
        );
      }
      return;
    }

    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    const elapsed = performance.now() - this.pointerDownPos.time;
    if (elapsed >= 260 || dx * dx + dy * dy >= 64 || this.characters.length === 0) {
      return;
    }

    const hit = this.findHitTarget(e.clientX, e.clientY);
    if (hit) {
      if (hit.slot.id !== this.activeCharacterId) {
        this.selectCharacter(hit.slot.id);
      }
      if (this.physicsEngineMode === 'pmx_bullet') {
        hit.slot.pmxBulletEngine.injectImpulse(hit.zone, 1.45);
      } else if (this.physicsEngineMode === 'softbody_50') {
        const s = 1.45 * THREE.MathUtils.clamp(this.secondPhysics.touchPokePower, 0.2, 2.5);
        hit.slot.secondJiggleEngine.injectImpulse(hit.zone, s);
      } else {
        hit.slot.jiggleEngine.injectImpulse(hit.zone, 1.45);
      }
      this.callbacks.onPokeFeedback?.(hit.zone);
    }
  };

  private testSphereHit(
    ray: THREE.Ray,
    cx: number,
    cy: number,
    cz: number,
    radius: number
  ): number {
    _raySphereCenter.set(cx, cy, cz);
    _rayToCenter.subVectors(_raySphereCenter, ray.origin);
    const proj = _rayToCenter.dot(ray.direction);
    if (proj < 0) return Infinity;
    const distSq = _rayToCenter.lengthSq() - proj * proj;
    const rSq = radius * radius;
    if (distSq > rSq) return Infinity;
    return proj - Math.sqrt(rSq - distSq);
  }

  private findHitTarget(clientX: number, clientY: number): { slot: SceneCharacterSlot; zone: TapJiggleZone } | null {
    if (this.characters.length === 0) return null;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);
    const ray = _raycaster.ray;

    let bestSlot: SceneCharacterSlot | null = null;
    let bestZone: TapJiggleZone = 'all';
    let bestDist = Infinity;

    const considerBone = (
      slot: SceneCharacterSlot,
      zone: TapJiggleZone,
      bone: THREE.Bone | null,
      radius: number,
      offsetX = 0,
      offsetY = 0,
      offsetZ = 0
    ) => {
      if (!bone) return;
      bone.getWorldPosition(_hitBoneWorld);
      const t = this.testSphereHit(
        ray,
        _hitBoneWorld.x + offsetX,
        _hitBoneWorld.y + offsetY,
        _hitBoneWorld.z + offsetZ,
        radius
      );
      if (t < bestDist) {
        bestDist = t;
        bestSlot = slot;
        bestZone = zone;
      }
    };

    const considerMidpoint = (
      slot: SceneCharacterSlot,
      zone: TapJiggleZone,
      boneA: THREE.Bone | null,
      boneB: THREE.Bone | null,
      radius: number
    ) => {
      if (!boneA) return;
      boneA.getWorldPosition(_hitBoneWorld);
      if (boneB) {
        boneB.getWorldPosition(_hitBoneWorldB);
        _hitBoneWorld.lerp(_hitBoneWorldB, 0.5);
      }
      const t = this.testSphereHit(ray, _hitBoneWorld.x, _hitBoneWorld.y, _hitBoneWorld.z, radius);
      if (t < bestDist) {
        bestDist = t;
        bestSlot = slot;
        bestZone = zone;
      }
    };

    for (const slot of this.characters) {
      if (!slot.visible) continue;
      const h = slot.model.modelHeight || 1.65;
      const hb = slot.hitBones;
      const anat = slot.model.anatomy;
      const props = slot.bodyProportions;

      // Priority 1: Precise Chest L / R
      const boobRad = h * 0.088 * (0.85 + 0.2 * props.boobSize);
      if (hb.chestLeftBone) {
        considerBone(slot, 'chest_l', hb.chestLeftBone, boobRad);
      } else {
        _hitBoneWorld.set(anat.chestHalfX, anat.chestCenterY, anat.chestCenterZ).applyMatrix4(slot.model.root.matrixWorld);
        const t = this.testSphereHit(ray, _hitBoneWorld.x, _hitBoneWorld.y, _hitBoneWorld.z, boobRad);
        if (t < bestDist) { bestDist = t; bestSlot = slot; bestZone = 'chest_l'; }
      }
      if (hb.chestRightBone) {
        considerBone(slot, 'chest_r', hb.chestRightBone, boobRad);
      } else {
        _hitBoneWorld.set(-anat.chestHalfX, anat.chestCenterY, anat.chestCenterZ).applyMatrix4(slot.model.root.matrixWorld);
        const t = this.testSphereHit(ray, _hitBoneWorld.x, _hitBoneWorld.y, _hitBoneWorld.z, boobRad);
        if (t < bestDist) { bestDist = t; bestSlot = slot; bestZone = 'chest_r'; }
      }

      // Priority 2: Ass / Glutes L / R
      const assRad = h * 0.102 * (0.85 + 0.22 * props.assSize);
      if (hb.gluteLeftBone) {
        considerBone(slot, 'ass_l', hb.gluteLeftBone, assRad);
      } else {
        _hitBoneWorld.set(anat.hipHalfX, anat.hipCenterY, anat.hipCenterZ).applyMatrix4(slot.model.root.matrixWorld);
        const t = this.testSphereHit(ray, _hitBoneWorld.x, _hitBoneWorld.y, _hitBoneWorld.z, assRad);
        if (t < bestDist) { bestDist = t; bestSlot = slot; bestZone = 'ass_l'; }
      }
      if (hb.gluteRightBone) {
        considerBone(slot, 'ass_r', hb.gluteRightBone, assRad);
      } else {
        _hitBoneWorld.set(-anat.hipHalfX, anat.hipCenterY, anat.hipCenterZ).applyMatrix4(slot.model.root.matrixWorld);
        const t = this.testSphereHit(ray, _hitBoneWorld.x, _hitBoneWorld.y, _hitBoneWorld.z, assRad);
        if (t < bestDist) { bestDist = t; bestSlot = slot; bestZone = 'ass_r'; }
      }

      // Priority 3: Thighs L / R
      const thighRad = h * 0.105 * (0.85 + 0.2 * props.thighSize);
      considerMidpoint(slot, 'thigh_l', hb.thighLeftBone, hb.kneeLeftBone, thighRad);
      considerMidpoint(slot, 'thigh_r', hb.thighRightBone, hb.kneeRightBone, thighRad);

      // Priority 4: Belly / Waist
      considerMidpoint(slot, 'belly', hb.chestCenterBone, hb.hipCenterBone, h * 0.115);

      // Priority 5: Arms L / R
      considerMidpoint(slot, 'arm_l', hb.armLeftBone, hb.elbowLeftBone, h * 0.095);
      considerMidpoint(slot, 'arm_r', hb.armRightBone, hb.elbowRightBone, h * 0.095);

      // Priority 6: Head & Hair
      if (hb.headBone) {
        considerBone(slot, 'head', hb.headBone, h * 0.13);
      } else {
        _hitBoneWorld.set(0, h * 0.88, 0).applyMatrix4(slot.model.root.matrixWorld);
        const t = this.testSphereHit(ray, _hitBoneWorld.x, _hitBoneWorld.y, _hitBoneWorld.z, h * 0.13);
        if (t < bestDist) { bestDist = t; bestSlot = slot; bestZone = 'head'; }
      }

      // Broad Lower-Body / Prop Bounding Fallback (e.g. sword / accessory prop loaded from multi-model zip)
      if (hb.hipCenterBone) {
        considerBone(slot, 'hips', hb.hipCenterBone, h * 0.16);
      } else {
        const mesh0 = slot.model.skinnedMeshes[0];
        const skel = mesh0?.skeleton;
        if (skel && skel.bones[0] && skel.boneInverses[0]) {
          _skelOffsetMatrix.multiplyMatrices(skel.bones[0].matrixWorld, skel.boneInverses[0]);
          _hitBoneWorld
            .set(slot.footprintOffsetX, slot.footprintCenterLocalY, slot.footprintOffsetZ)
            .applyMatrix4(_skelOffsetMatrix);
        } else {
          _hitBoneWorld
            .set(slot.footprintOffsetX, slot.footprintCenterLocalY, slot.footprintOffsetZ)
            .applyMatrix4(slot.model.root.matrixWorld);
        }
        const propRad = Math.max(0.24, slot.footprintRadius * 1.15) * slot.scale;
        const t = this.testSphereHit(ray, _hitBoneWorld.x, _hitBoneWorld.y, _hitBoneWorld.z, propRad);
        if (t < bestDist) { bestDist = t; bestSlot = slot; bestZone = 'all'; }
      }
    }

    return bestSlot ? { slot: bestSlot, zone: bestZone } : null;
  }



  private compileVMDForSlot(slot: SceneCharacterSlot) {
    slot.compiledVMD = this.activeVMD
      ? compileVMDForCharacter(
          this.activeVMD,
          slot.bonesByName,
          slot.restPositions,
          slot.restQuaternions,
          slot.model.skinnedMeshes,
          slot.model.movableBones,
          this.activeVMD.hasFootIKMotion ? slot.legIkLinkBones : undefined
        )
      : null;
  }

  private syncCompiledPoseOverrides(slot: SceneCharacterSlot) {
    const out: CompiledPoseOverrideEntry[] = [];
    slot.poseOverrides.forEach((offset, boneName) => {
      const bone = slot.bonesByName.get(boneName);
      if (bone) {
        _poseEuler.set(offset.rx, offset.ry, offset.rz, 'XYZ');
        const q = new THREE.Quaternion().setFromEuler(_poseEuler);
        out.push({ bone, quat: q });
      }
    });
    slot.compiledPoseOverrides = out;
    this.rebuildSlotDynamicBoneCache(slot);
  }

  private syncCompiledMorphOverrides(slot: SceneCharacterSlot) {
    const out: CompiledMorphOverrideEntry[] = [];
    slot.morphOverrides.forEach((weight, morphName) => {
      for (const mesh of slot.model.skinnedMeshes) {
        const idx = mesh.morphTargetDictionary?.[morphName];
        if (idx !== undefined && mesh.morphTargetInfluences) {
          out.push({ influences: mesh.morphTargetInfluences, index: idx, weight });
        }
      }
    });
    slot.compiledMorphOverrides = out;
  }

  setVMDMotion(vmd: ParsedVMD | null) {
    this.activeVMD = vmd;
    this.currentTime = 0;
    this.vmdGuardOffset.set(0, 0, 0);
    this.vmdGuardPullback = 0;
    this.hasLastVmdRawCamPos = false;
    audioSyncManager.markExplicitSeek();
    for (const slot of this.characters) {
      slot.floorAutoLiftY = 0;
      this.compileVMDForSlot(slot);
      this.rebuildSlotDynamicBoneCache(slot);
      slot.jiggleEngine.notifyTimeDiscontinuity();
      slot.secondJiggleEngine.notifyTimeDiscontinuity();
      slot.pmxBulletEngine.notifyTimeDiscontinuity();
    }
  }

  setCameraVMDMotion(vmd: ParsedVMD | null) {
    this.activeCameraVMD = vmd;
    this.vmdGuardOffset.set(0, 0, 0);
    this.vmdGuardPullback = 0;
    this.hasLastVmdRawCamPos = false;
    this.lastVmdEvalResult = null;
    if (vmd && vmd.hasCamera) {
      this.currentTime = 0;
      audioSyncManager.markExplicitSeek();
      for (const slot of this.characters) {
        slot.floorAutoLiftY = 0;
        slot.jiggleEngine.notifyTimeDiscontinuity();
        slot.secondJiggleEngine.notifyTimeDiscontinuity();
        slot.pmxBulletEngine.notifyTimeDiscontinuity();
      }
    }
  }

  getEffectiveCameraVMD(): ParsedVMD | null {
    if (this.activeCameraVMD && this.activeCameraVMD.hasCamera) {
      return this.activeCameraVMD;
    }
    if (this.activeVMD && this.activeVMD.hasCamera) {
      return this.activeVMD;
    }
    return null;
  }

  setVmdCameraAdapt(cfg: VmdCameraAdaptConfig) {
    this.vmdCameraAdapt = sanitizeVmdCameraAdaptConfig(cfg, this.vmdCameraAdapt);
  }

  setFloorGrounding(cfg: FloorGroundingConfig) {
    this.floorGrounding = sanitizeFloorGroundingConfig(cfg, this.floorGrounding);
    if (!this.floorGrounding.enabled) {
      for (const slot of this.characters) {
        slot.floorAutoLiftY = 0;
      }
    }
  }

  seekToTime(timeSec: number) {
    const hasCustomCamActive =
      this.customCameraEnabled &&
      this.customCameraPlaying &&
      this.customCameraKeyframes.length > 0;
    const dur = this.getEffectiveTimelineDuration(hasCustomCamActive);
    this.currentTime = THREE.MathUtils.clamp(timeSec, 0, dur);
    audioSyncManager.markExplicitSeek();
    for (const slot of this.characters) {
      slot.floorAutoLiftY = 0;
      slot.jiggleEngine.notifyTimeDiscontinuity();
      slot.secondJiggleEngine.notifyTimeDiscontinuity();
      slot.pmxBulletEngine.notifyTimeDiscontinuity();
    }
  }

  resetBonesToRest(slot?: SceneCharacterSlot) {
    const target = slot ?? this.activeCharacter;
    if (!target) return;
    const bones = target.model.bones;
    const restPosList = target.restPosList;
    const restQuatList = target.restQuatList;
    for (let i = 0, len = bones.length; i < len; i++) {
      const b = bones[i];
      const rp = restPosList[i];
      const rq = restQuatList[i];
      if (rp) b.position.copy(rp);
      if (rq) b.quaternion.copy(rq);
      b.scale.set(1, 1, 1);
    }
  }

  private buildSlotTopology(slot: SceneCharacterSlot) {
    const nodes: THREE.Object3D[] = [];
    const parentIndices: number[] = [];
    const nodeIndex = new Map<THREE.Object3D, number>();
    const visit = (obj: THREE.Object3D, pIdx: number) => {
      const idx = nodes.length;
      nodes.push(obj);
      parentIndices.push(pIdx);
      nodeIndex.set(obj, idx);
      const children = obj.children;
      for (let i = 0, len = children.length; i < len; i++) {
        visit(children[i], idx);
      }
    };
    visit(slot.model.root, -1);

    const seenSkels = new Set<THREE.Skeleton>();
    const skeletonBinders: SlotSkeletonBinder[] = [];
    for (const mesh of slot.model.skinnedMeshes) {
      const skel = mesh.skeleton;
      if (!skel || seenSkels.has(skel)) continue;
      seenSkels.add(skel);
      const boneTopoIndices = new Int32Array(skel.bones.length);
      for (let i = 0; i < skel.bones.length; i++) {
        const b = skel.bones[i];
        boneTopoIndices[i] = b ? (nodeIndex.get(b) ?? -1) : -1;
      }
      const rawUpdate = THREE.Skeleton.prototype.update.bind(skel);
      skel.update = () => {};
      skeletonBinders.push({ skeleton: skel, boneTopoIndices, rawUpdate });
    }

    slot.topoNodes = nodes;
    slot.topoParentIdx = Int32Array.from(parentIndices);
    slot.topoNodeIndex = nodeIndex;
    slot.topoDynamicMask = new Uint8Array(nodes.length);
    slot.topoDirtyScratch = new Uint8Array(nodes.length);
    slot.skeletonBinders = skeletonBinders;
    slot.hasRootMatrixCache = false;
    slot.skeletonSyncedOnce = false;
  }

  private syncSlotIkEnableTracks(slot: SceneCharacterSlot) {
    const ikEnables = this.activeVMD?.ikEnableFrames;
    const targetNames = slot.ikTargetNames;
    slot.ikEnableTracks = new Array(targetNames.length);
    if (slot.ikEnableCursors.length !== targetNames.length) {
      slot.ikEnableCursors = new Int32Array(targetNames.length);
    } else {
      slot.ikEnableCursors.fill(0);
    }
    for (let k = 0; k < targetNames.length; k++) {
      if (!ikEnables) {
        slot.ikEnableTracks[k] = null;
        continue;
      }
      const tn = targetNames[k];
      slot.ikEnableTracks[k] =
        ikEnables.get(tn) ||
        ikEnables.get(tn.replace(/ＩＫ/g, 'IK')) ||
        ikEnables.get(tn.replace(/IK/gi, 'ＩＫ')) ||
        null;
    }
  }

  private buildAncestorChain(
    slot: SceneCharacterSlot,
    targets: (THREE.Object3D | null | undefined)[]
  ): SlotChainStep[] {
    const neededIdx = new Set<number>();
    const parentIdx = slot.topoParentIdx;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t) continue;
      let idx = slot.topoNodeIndex.get(t);
      while (idx !== undefined && idx >= 0 && !neededIdx.has(idx)) {
        neededIdx.add(idx);
        idx = parentIdx[idx];
      }
    }
    if (neededIdx.size === 0) return [];
    const sorted = Array.from(neededIdx).sort((a, b) => a - b);
    const nodes = slot.topoNodes;
    const dynMask = slot.topoDynamicMask;
    return sorted.map((topoIdx) => {
      const pIdx = parentIdx[topoIdx];
      return {
        node: nodes[topoIdx],
        parent: pIdx >= 0 ? nodes[pIdx] : nodes[topoIdx].parent,
        isDynamic: dynMask[topoIdx] === 1,
      };
    });
  }

  private rebuildSlotDynamicBoneCache(slot: SceneCharacterSlot) {
    if (slot.topoNodes.length === 0) return;

    this.resetBonesToRest(slot);
    const nodes = slot.topoNodes;
    for (let i = 0, n = nodes.length; i < n; i++) {
      nodes[i].updateMatrix();
    }

    const dynBones = new Set<THREE.Bone>();
    if (slot.compiledVMD) {
      const tracks = slot.compiledVMD.boneTracks;
      for (let i = 0; i < tracks.length; i++) {
        dynBones.add(tracks[i].bone);
      }
    }
    for (let i = 0; i < slot.compiledPoseOverrides.length; i++) {
      dynBones.add(slot.compiledPoseOverrides[i].bone);
    }

    const preIkTargets: (THREE.Object3D | null | undefined)[] = [];
    if (slot.ikSolver) {
      const iks = slot.ikSolver.iks;
      const bones = slot.model.bones;
      for (let k = 0; k < iks.length; k++) {
        const ik = iks[k];
        const tb = bones[ik.target];
        const eb = bones[ik.effector];
        if (tb) {
          dynBones.add(tb);
          preIkTargets.push(tb);
        }
        if (eb) {
          dynBones.add(eb);
          preIkTargets.push(eb);
        }
        for (let li = 0; li < ik.links.length; li++) {
          const lb = bones[ik.links[li].index];
          if (lb) {
            dynBones.add(lb);
            preIkTargets.push(lb);
          }
        }
      }
    }

    const gr = slot.gazeRig;
    if (gr.neckBone) {
      dynBones.add(gr.neckBone);
      preIkTargets.push(gr.neckBone);
    }
    if (gr.headBone) {
      dynBones.add(gr.headBone);
      preIkTargets.push(gr.headBone);
    }
    if (gr.bothEyesBone) dynBones.add(gr.bothEyesBone);
    if (gr.leftEyeBone) dynBones.add(gr.leftEyeBone);
    if (gr.rightEyeBone) dynBones.add(gr.rightEyeBone);

    for (let i = 0; i < slot.compiledGrants.length; i++) {
      dynBones.add(slot.compiledGrants[i].bone);
    }

    const zzzTelemetry = slot.jiggleEngine.getTelemetryBones();
    const zzzDriven = slot.jiggleEngine.getDrivenBones();
    const sbTelemetry = slot.secondJiggleEngine.getTelemetryBones();
    const sbDriven = slot.secondJiggleEngine.getDrivenBones();
    const pmxColliders = slot.pmxBulletEngine.getColliderBones();
    const pmxDriven = slot.pmxBulletEngine.getDrivenBones();
    for (let i = 0; i < zzzDriven.length; i++) dynBones.add(zzzDriven[i]);
    for (let i = 0; i < sbDriven.length; i++) dynBones.add(sbDriven[i]);
    for (let i = 0; i < pmxDriven.length; i++) dynBones.add(pmxDriven[i]);

    slot.topoDynamicMask.fill(0);
    const resetEntries: { bone: THREE.Bone; restPos: THREE.Vector3; restQuat: THREE.Quaternion }[] = [];
    dynBones.forEach((b) => {
      const tIdx = slot.topoNodeIndex.get(b);
      if (tIdx !== undefined) {
        slot.topoDynamicMask[tIdx] = 1;
      }
      const rp = slot.restPositions.get(b);
      const rq = slot.restQuaternions.get(b);
      if (rp && rq) {
        resetEntries.push({ bone: b, restPos: rp, restQuat: rq });
      }
    });
    slot.dynamicResetEntries = resetEntries;
    const fcb = slot.floorContactBones;
    slot.preIkAndGazeChain = this.buildAncestorChain(slot, preIkTargets);
    slot.floorSyncChain = this.buildAncestorChain(slot, [
      ...fcb.ankles,
      ...fcb.toes,
      ...fcb.knees,
      ...fcb.pelvis,
      ...fcb.wrists,
      fcb.head,
    ]);
    slot.prePhysicsChain = this.buildAncestorChain(slot, [
      ...zzzTelemetry,
      ...zzzDriven,
      ...sbTelemetry,
      ...sbDriven,
      ...pmxColliders,
      ...pmxDriven,
    ]);
    this.syncSlotIkEnableTracks(slot);
    slot.hasRootMatrixCache = false;
    slot.skeletonSyncedOnce = false;
    this.updateSlotTopoMatrices(slot, true);
    this.syncSlotSkeletons(slot, true);
  }

  private applyFloorAntiClip(slot: SceneCharacterSlot, rawDt: number, effectiveFloorY: number) {
    const cfg = this.floorGrounding;
    if (!cfg.enabled) {
      slot.floorAutoLiftY = 0;
      return;
    }
    this.syncSlotChain(slot.floorSyncChain);

    const fcb = slot.floorContactBones;
    const safeScale = Number.isFinite(slot.scale) && slot.scale >= 0.05 ? slot.scale : 1.0;
    const hScale = THREE.MathUtils.clamp(((slot.model.modelHeight || 1.65) / 1.65) * safeScale, 0.35, 2.5);
    const ms = THREE.MathUtils.clamp(safeScale, 0.4, 2.2);

    let maxViolation = 0;

    const ankleFloorY = effectiveFloorY + fcb.ankleClearance * safeScale + cfg.footMargin * ms;
    for (let i = 0; i < fcb.ankles.length; i++) {
      const wy = fcb.ankles[i].matrixWorld.elements[13];
      if (wy < ankleFloorY) {
        const diff = ankleFloorY - wy;
        if (diff > maxViolation) maxViolation = diff;
      }
    }

    const toeFloorY = effectiveFloorY + fcb.toeClearance * safeScale + cfg.footMargin * ms;
    for (let i = 0; i < fcb.toes.length; i++) {
      const wy = fcb.toes[i].matrixWorld.elements[13];
      if (wy < toeFloorY) {
        const diff = toeFloorY - wy;
        if (diff > maxViolation) maxViolation = diff;
      }
    }

    const pelvisFloorY = effectiveFloorY + cfg.pelvisSitMargin * hScale;
    for (let i = 0; i < fcb.pelvis.length; i++) {
      const wy = fcb.pelvis[i].matrixWorld.elements[13];
      if (wy < pelvisFloorY) {
        const diff = pelvisFloorY - wy;
        if (diff > maxViolation) maxViolation = diff;
      }
    }

    const kneeFloorY = effectiveFloorY + cfg.kneeMargin * hScale;
    for (let i = 0; i < fcb.knees.length; i++) {
      const wy = fcb.knees[i].matrixWorld.elements[13];
      if (wy < kneeFloorY) {
        const diff = kneeFloorY - wy;
        if (diff > maxViolation) maxViolation = diff;
      }
    }

    if (cfg.preventHandsClip) {
      const handFloorY = effectiveFloorY + cfg.handMargin * ms;
      for (let i = 0; i < fcb.wrists.length; i++) {
        const wy = fcb.wrists[i].matrixWorld.elements[13];
        if (wy < handFloorY) {
          const diff = handFloorY - wy;
          if (diff > maxViolation) maxViolation = diff;
        }
      }
    }

    if (cfg.preventHeadClip && fcb.head) {
      const headFloorY = effectiveFloorY + 0.08 * hScale;
      const wy = fcb.head.matrixWorld.elements[13];
      if (wy < headFloorY) {
        const diff = headFloorY - wy;
        if (diff > maxViolation) maxViolation = diff;
      }
    }

    const rawLift = Math.max(0, maxViolation - cfg.sinkTolerance);
    const targetLift = THREE.MathUtils.clamp(rawLift, 0, cfg.maxAutoLift);
    if (targetLift >= slot.floorAutoLiftY) {
      slot.floorAutoLiftY = targetLift;
    } else {
      const alpha = 1 - Math.exp(-cfg.riseSmoothness * rawDt);
      slot.floorAutoLiftY += (targetLift - slot.floorAutoLiftY) * alpha;
      if (slot.floorAutoLiftY < 1e-4) slot.floorAutoLiftY = 0;
    }

    if (slot.floorAutoLiftY > 1e-4) {
      slot.model.root.position.y += slot.floorAutoLiftY;
    }
  }

  private resetDynamicBonesToRest(slot: SceneCharacterSlot) {
    const entries = slot.dynamicResetEntries;
    for (let i = 0, len = entries.length; i < len; i++) {
      const e = entries[i];
      e.bone.position.copy(e.restPos);
      e.bone.quaternion.copy(e.restQuat);
      e.bone.scale.set(1, 1, 1);
    }
  }

  private syncSlotChain(chain: SlotChainStep[]) {
    const len = chain.length;
    if (len === 0) return;
    const first = chain[0];
    first.node.updateMatrix();
    if (first.parent) {
      first.node.matrixWorld.multiplyMatrices(first.parent.matrixWorld, first.node.matrix);
    } else {
      first.node.matrixWorld.copy(first.node.matrix);
    }
    for (let i = 1; i < len; i++) {
      const step = chain[i];
      if (step.isDynamic) {
        step.node.updateMatrix();
      }
      if (step.parent) {
        step.node.matrixWorld.multiplyMatrices(step.parent.matrixWorld, step.node.matrix);
      } else {
        step.node.matrixWorld.copy(step.node.matrix);
      }
    }
  }

  private updateSlotTopoMatrices(slot: SceneCharacterSlot, forceAll = false) {
    const nodes = slot.topoNodes;
    const len = nodes.length;
    if (len === 0) return;

    const parentIdx = slot.topoParentIdx;
    const dynMask = slot.topoDynamicMask;
    const dirty = slot.topoDirtyScratch;

    const root = nodes[0];
    root.updateMatrix();
    const re = root.matrix.elements;
    const prev = slot.prevRootMatrix;
    let rootChanged = forceAll || !slot.hasRootMatrixCache;
    if (!rootChanged) {
      for (let k = 0; k < 16; k++) {
        if (re[k] !== prev[k]) {
          rootChanged = true;
          break;
        }
      }
    }
    if (rootChanged) {
      if (root.parent) {
        root.matrixWorld.multiplyMatrices(root.parent.matrixWorld, root.matrix);
      } else {
        root.matrixWorld.copy(root.matrix);
      }
      prev.set(re);
      slot.hasRootMatrixCache = true;
      dirty[0] = 1;
    } else {
      dirty[0] = 0;
    }

    for (let i = 1; i < len; i++) {
      const pDirty = dirty[parentIdx[i]] === 1;
      const isDyn = dynMask[i] === 1 || forceAll;
      if (isDyn) {
        const node = nodes[i];
        node.updateMatrix();
        node.matrixWorld.multiplyMatrices(nodes[parentIdx[i]].matrixWorld, node.matrix);
        dirty[i] = 1;
      } else if (pDirty) {
        const node = nodes[i];
        node.matrixWorld.multiplyMatrices(nodes[parentIdx[i]].matrixWorld, node.matrix);
        dirty[i] = 1;
      } else {
        dirty[i] = 0;
      }
    }
    for (let oi = 0; oi < slot.outlineMeshes.length; oi++) {
      const pair = slot.outlineMeshes[oi];
      pair.outline.matrixWorld.copy(pair.main.matrixWorld);
    }
  }

  private syncSlotSkeletons(slot: SceneCharacterSlot, forceAll = false) {
    const binders = slot.skeletonBinders;
    const bLen = binders.length;
    if (bLen === 0) return;

    if (forceAll || !slot.skeletonSyncedOnce) {
      for (let i = 0; i < bLen; i++) {
        binders[i].rawUpdate();
      }
      slot.skeletonSyncedOnce = true;
      return;
    }

    const dirty = slot.topoDirtyScratch;
    for (let i = 0; i < bLen; i++) {
      const { skeleton, boneTopoIndices } = binders[i];
      const bones = skeleton.bones;
      const boneInverses = skeleton.boneInverses;
      const boneMatrices = skeleton.boneMatrices;
      if (!boneMatrices) continue;
      let anyChanged = false;
      for (let j = 0, jl = bones.length; j < jl; j++) {
        const tIdx = boneTopoIndices[j];
        if (tIdx < 0 || dirty[tIdx] === 1) {
          const bone = bones[j];
          if (bone) {
            _skelOffsetMatrix.multiplyMatrices(bone.matrixWorld, boneInverses[j]);
          } else {
            _skelOffsetMatrix.copy(boneInverses[j]);
          }
          _skelOffsetMatrix.toArray(boneMatrices, j * 16);
          anyChanged = true;
        }
      }
      if (anyChanged && skeleton.boneTexture !== null) {
        skeleton.boneTexture.needsUpdate = true;
      }
    }
  }

  private applyGrants(slot: SceneCharacterSlot) {
    const grants = slot.compiledGrants;
    const len = grants.length;
    if (len === 0) return;

    // Snapshot pre-grant parent rotations when localGrant (0x0080) is used
    for (let i = 0; i < len; i++) {
      const g = grants[i];
      if (g.localGrant) {
        g.preGrantParentQuat.copy(g.parent.quaternion);
      }
    }

    for (let i = 0; i < len; i++) {
      const grant = grants[i];
      const bone = grant.bone;
      const parent = grant.parent;

      if (grant.grantRotation) {
        const srcQuat = grant.localGrant ? grant.preGrantParentQuat : parent.quaternion;
        if (grant.restParentQuat) {
          _grantDeltaQ.copy(grant.restParentQuat).invert().multiply(srcQuat);
        } else {
          _grantDeltaQ.copy(srcQuat);
        }
        if (grant.ratio < 0) _grantDeltaQ.invert();
        if (_grantDeltaQ.w < 0) {
          _grantDeltaQ.set(-_grantDeltaQ.x, -_grantDeltaQ.y, -_grantDeltaQ.z, -_grantDeltaQ.w);
        }
        const absRatio = Math.abs(grant.ratio);
        if (absRatio <= 1.0) {
          _grantLerpQ.identity().slerp(_grantDeltaQ, absRatio);
        } else {
          const halfAngle = Math.acos(THREE.MathUtils.clamp(_grantDeltaQ.w, -1, 1));
          const sinHalf = Math.sqrt(Math.max(0, 1 - _grantDeltaQ.w * _grantDeltaQ.w));
          if (sinHalf > 1e-5) {
            _grantAxis.set(_grantDeltaQ.x / sinHalf, _grantDeltaQ.y / sinHalf, _grantDeltaQ.z / sinHalf);
            _grantLerpQ.setFromAxisAngle(_grantAxis, halfAngle * 2 * absRatio);
          } else {
            _grantLerpQ.identity();
          }
        }
        bone.quaternion.multiply(_grantLerpQ);
      }

      if (grant.grantTranslation && grant.restParentPos) {
        _grantVec.copy(parent.position).sub(grant.restParentPos).multiplyScalar(grant.ratio);
        bone.position.add(_grantVec);
      }
    }
  }

  setShader(id: ShaderId, params: ShaderParams) {
    this.shaderId = id;
    this.shaderParams = params;
    this.shadowDirty = true;
    const azRad = THREE.MathUtils.degToRad(params.lightAzimuth);
    const elRad = THREE.MathUtils.degToRad(params.lightElevation ?? 42);
    const rHoriz = Math.cos(elRad) * 5.2;
    this.keyLight.position.set(Math.sin(azRad) * rHoriz, Math.max(0.6, Math.sin(elRad) * 5.8), Math.cos(azRad) * rHoriz);
    this.keyLight.color.set(params.keyLightTint || '#fff5ea');
    for (const slot of this.characters) {
      applyShaderPresetToModel(slot.model, id, params, slot.uniforms);
      slot.uniforms.uLightDirView.value
        .copy(slot.uniforms.uLightDir.value)
        .transformDirection(this.camera.matrixWorldInverse)
        .normalize();
    }
  }

  private applyModularBackdrop(backdrop: StageBackdrop) {
    if (backdrop === 'transparent_dark' || backdrop === 'nothing_at_all') {
      this.scene.background = new THREE.Color(0x0b0d12);
      this.scene.fog = null;
      this.stageBuilder.stageGroup.visible = false;
      this.gridHelper.visible = false;
    } else if (backdrop === 'midnight_cyclorama' || backdrop === 'midnight_galaxy') {
      this.scene.background = new THREE.Color(0x060913);
      this.scene.fog = this.fogEnabled ? new THREE.FogExp2(0x060913, 0.05) : null;
      this.stageBuilder.stageGroup.visible = true;
      this.gridHelper.visible = false;
    } else if (backdrop === 'idol_concert' || backdrop === 'sunset_idol') {
      this.scene.background = new THREE.Color(0x160824);
      this.scene.fog = this.fogEnabled ? new THREE.FogExp2(0x1a092e, 0.042) : null;
      this.stageBuilder.stageGroup.visible = true;
      this.gridHelper.visible = this.showGrid;
    } else if (backdrop === 'cyberpunk_arena' || backdrop === 'neon_light' || backdrop === 'aurora_borealis') {
      this.scene.background = new THREE.Color(0x03111c);
      this.scene.fog = this.fogEnabled ? new THREE.FogExp2(0x041624, 0.045) : null;
      this.stageBuilder.stageGroup.visible = true;
      this.gridHelper.visible = this.showGrid;
    } else if (backdrop === 'sakura_shrine' || backdrop === 'sakura_dream' || backdrop === 'butterfly_fairy') {
      this.scene.background = new THREE.Color(0x21101d);
      this.scene.fog = this.fogEnabled ? new THREE.FogExp2(0x281322, 0.038) : null;
      this.stageBuilder.stageGroup.visible = true;
      this.gridHelper.visible = this.showGrid;
    } else if (backdrop === 'studio_grid' || backdrop === 'crystal_prism') {
      this.scene.background = new THREE.Color(0x0d1018);
      this.scene.fog = this.fogEnabled ? new THREE.FogExp2(0x0d1018, 0.045) : null;
      this.stageBuilder.stageGroup.visible = true;
      this.gridHelper.visible = this.showGrid;
    } else {
      this.scene.background = new THREE.Color(0x0b0d12);
      this.scene.fog = this.fogEnabled ? new THREE.FogExp2(0x0b0d12, 0.045) : null;
      this.stageBuilder.stageGroup.visible = true;
      this.gridHelper.visible = this.showGrid;
    }
  }

  setBackdrop(backdrop: StageBackdrop) {
    this.currentBackdrop = backdrop;
    if (this.stageBuilder.hasImportedStage()) {
      this.kawaiiStage.setActive(false);
      this.stageBuilder.stageGroup.visible = false;
      this.gridHelper.visible = false;
      if (this.stageConfig.stageAutoLuminous?.preserveOriginalColors !== false) {
        this.scene.fog = null;
      }
      return;
    }
    if ((this.stageConfig.stageMode ?? 'kawaii360') === 'kawaii360') {
      this.stageBuilder.stageGroup.visible = false;
      this.gridHelper.visible = false;
      this.kawaiiStage.setActive(true);
      this.kawaiiStage.setBackdrop(backdrop);
      this.kawaiiStage.setStageProperties(this.stageConfig.kawaiiProperties ?? DEFAULT_STAGE_PROPERTIES);
      return;
    }
    this.kawaiiStage.setActive(false);
    this.applyModularBackdrop(backdrop);
  }

  setShowGrid(show: boolean) {
    this.showGrid = show;
    if ((this.stageConfig.stageMode ?? 'kawaii360') === 'kawaii360') {
      this.gridHelper.visible = false;
      return;
    }
    if (this.currentBackdrop !== 'transparent_dark' && this.currentBackdrop !== 'midnight_cyclorama') {
      this.gridHelper.visible = show;
    }
  }

  setShowAxes(show: boolean) {
    this.showAxes = show;
    this.axesHelper.visible = show;
  }

  setShadowsEnabled(enabled: boolean) {
    this.shadowsEnabled = enabled;
    const activeShadow = enabled && !this.isSoftwareGl;
    this.renderer.shadowMap.enabled = activeShadow;
    this.keyLight.castShadow = activeShadow;
    this.floorMesh.receiveShadow = activeShadow;
    for (const slot of this.characters) {
      slot.contactShadow.visible = enabled && slot.visible;
      for (const mesh of slot.model.skinnedMeshes) {
        mesh.castShadow = activeShadow;
      }
    }
    this.shadowDirty = true;
  }

  setFogEnabled(enabled: boolean) {
    this.fogEnabled = enabled;
    if (this.stageBuilder.hasImportedStage() && this.stageConfig.stageAutoLuminous?.preserveOriginalColors !== false) {
      this.scene.fog = null;
      return;
    }
    if ((this.stageConfig.stageMode ?? 'kawaii360') === 'kawaii360') {
      this.kawaiiStage.setSceneFogEnabled(enabled);
      return;
    }
    this.applyModularBackdrop(this.currentBackdrop);
  }

  setLoopPlayback(enabled: boolean) {
    this.loopPlayback = enabled;
  }

  setPhysicsFrozen(frozen: boolean) {
    this.physicsFrozen = frozen;
  }

  setLipSyncEnabled(enabled: boolean) {
    this.lipSyncEnabled = enabled;
  }

  setAudioOffset(offsetSec: number) {
    this.audioOffsetSec = THREE.MathUtils.clamp(offsetSec, -1.0, 1.0);
    audioSyncManager.markExplicitSeek();
  }

  private getEffectiveTimelineDuration(hasCustomCamActive: boolean): number {
    const camDur = this.getEffectiveCameraVMD()?.duration || 0;
    const boneDur = this.activeVMD?.duration || 0;
    const audioDur = audioSyncManager.getActiveTrackDuration() || 0;
    const best = Math.max(
      boneDur,
      camDur,
      hasCustomCamActive ? this.getCustomCameraDuration() : 0,
      audioDur
    );
    return Math.max(0.1, best || 8.0);
  }

  stepFrame(deltaFrames: number) {
    const hasCustomCamActive =
      this.customCameraEnabled &&
      this.customCameraPlaying &&
      this.customCameraKeyframes.length > 0;
    const dur = this.getEffectiveTimelineDuration(hasCustomCamActive);
    const stepSec = deltaFrames / 30;
    let next = this.currentTime + stepSec;
    if (next < 0) next = dur + (next % dur);
    if (next >= dur) next = next % dur;
    this.currentTime = next;
    audioSyncManager.markExplicitSeek();
    for (const slot of this.characters) {
      slot.jiggleEngine.notifyTimeDiscontinuity();
      slot.secondJiggleEngine.notifyTimeDiscontinuity();
      slot.pmxBulletEngine.notifyTimeDiscontinuity();
    }
    this.callbacks.onTimeUpdate?.(this.currentTime, dur);
  }

  setShowSkeleton(show: boolean) {
    this.showSkeleton = show;
    for (const slot of this.characters) {
      if (show && !slot.skeletonHelper) {
        slot.skeletonHelper = new THREE.SkeletonHelper(slot.model.root);
        this.scene.add(slot.skeletonHelper);
      }
      if (slot.skeletonHelper) {
        slot.skeletonHelper.visible = show && slot.visible;
      }
    }
  }

  setEyeTracking(enabled: boolean) {
    this.eyeTracking = enabled;
  }

  setAutoBlink(enabled: boolean) {
    this.autoBlink = enabled;
  }

  private syncSlotClothesCover(slot: SceneCharacterSlot) {
    const clothingParts = slot.model.parts.filter((p) => p.category === 'clothing');
    const allOpaqueClothingVisible =
      clothingParts.length > 0 && clothingParts.every((p) => p.visible);
    slot.uniforms.uClothesCoverActive.value = allOpaqueClothingVisible ? 1.0 : 0.0;
  }

  setPartVisibility(partId: string, visible: boolean) {
    const slot = this.activeCharacter;
    if (!slot) return;
    const part = slot.model.parts.find((p) => p.id === partId);
    if (!part) return;
    part.visible = visible;
    const mesh = slot.model.skinnedMeshes[part.meshIndex];
    if (!mesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const mat = mats[part.materialIndex];
    if (mat) mat.visible = visible;
    this.syncSlotClothesCover(slot);
    this.syncSlotOutlineMeshes(slot);
    this.shadowDirty = true;
  }

  setAllPartsVisible(visible: boolean) {
    const slot = this.activeCharacter;
    if (!slot) return;
    for (const part of slot.model.parts) {
      part.visible = visible;
      const mesh = slot.model.skinnedMeshes[part.meshIndex];
      const mats = mesh ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
      const mat = mats[part.materialIndex];
      if (mat) mat.visible = visible;
    }
    this.syncSlotClothesCover(slot);
    this.syncSlotOutlineMeshes(slot);
    this.shadowDirty = true;
  }

  setBonePoseOffset(boneName: string, offset: BonePoseOffset) {
    const slot = this.activeCharacter;
    if (!slot) return;
    slot.poseOverrides.set(boneName, offset);
    this.syncCompiledPoseOverrides(slot);
    this.shadowDirty = true;
  }

  resetSingleBoneOffset(boneName: string) {
    const slot = this.activeCharacter;
    if (!slot || !boneName) return;
    slot.poseOverrides.delete(boneName);
    this.syncCompiledPoseOverrides(slot);
    this.shadowDirty = true;
  }

  clearPoseOverrides() {
    const slot = this.activeCharacter;
    if (!slot) return;
    slot.poseOverrides.clear();
    slot.compiledPoseOverrides = [];
    this.rebuildSlotDynamicBoneCache(slot);
    this.shadowDirty = true;
  }

  mirrorActivePose(): Record<string, BonePoseOffset> {
    const slot = this.activeCharacter;
    if (!slot) return {};
    const swapLR = (name: string): string => {
      if (name.startsWith('左')) return '右' + name.slice(1);
      if (name.startsWith('右')) return '左' + name.slice(1);
      if (/_l\b/i.test(name)) return name.replace(/_l\b/i, '_r');
      if (/_r\b/i.test(name)) return name.replace(/_r\b/i, '_l');
      return name;
    };
    const nextMap = new Map<string, BonePoseOffset>();
    slot.poseOverrides.forEach((off, bName) => {
      const targetName = swapLR(bName);
      nextMap.set(targetName, { rx: off.rx, ry: -off.ry, rz: -off.rz });
    });
    slot.poseOverrides = nextMap;
    this.syncCompiledPoseOverrides(slot);
    this.shadowDirty = true;
    const out: Record<string, BonePoseOffset> = {};
    slot.poseOverrides.forEach((v, k) => { out[k] = v; });
    return out;
  }

  copyActivePose(): boolean {
    const slot = this.activeCharacter;
    if (!slot) return false;
    const copy: Record<string, BonePoseOffset> = {};
    slot.poseOverrides.forEach((v, k) => { copy[k] = { ...v }; });
    this.copiedPoseClipboard = copy;
    return true;
  }

  pastePoseToActive(): Record<string, BonePoseOffset> | null {
    const slot = this.activeCharacter;
    if (!slot || !this.copiedPoseClipboard) return null;
    slot.poseOverrides.clear();
    Object.entries(this.copiedPoseClipboard).forEach(([k, v]) => {
      slot.poseOverrides.set(k, { ...v });
    });
    this.syncCompiledPoseOverrides(slot);
    this.shadowDirty = true;
    return { ...this.copiedPoseClipboard };
  }

  setMorphWeight(morphName: string, weight: number) {
    const slot = this.activeCharacter;
    if (!slot) return;
    slot.morphOverrides.set(morphName, weight);
    this.syncCompiledMorphOverrides(slot);
  }

  applyMorphPreset(preset: MorphQuickPreset): Record<string, number> {
    const slot = this.activeCharacter;
    if (!slot) return {};
    slot.morphOverrides.clear();
    const setMatching = (pattern: RegExp, weight: number) => {
      for (const mn of slot.model.morphNames) {
        if (pattern.test(mn.trim())) {
          slot.morphOverrides.set(mn, weight);
        }
      }
    };
    if (preset === 'smile') {
      setMatching(/^(笑い|にこり|smile|happy|にやり|あ|mouth_?smile)$/i, 0.85);
    } else if (preset === 'wink') {
      setMatching(/^(ウィンク|ウィンク左|wink|wink_l|笑い)$/i, 0.95);
    } else if (preset === 'surprised') {
      setMatching(/^(びっくり|驚き|surprise|お|o|見開き)$/i, 0.9);
    } else if (preset === 'shy') {
      setMatching(/^(照れ|赤面|blush|困る|shy|にこり)$/i, 0.85);
    }
    this.syncCompiledMorphOverrides(slot);
    const out: Record<string, number> = {};
    slot.morphOverrides.forEach((v, k) => { out[k] = v; });
    return out;
  }

  applyPosePreset(preset: ExtendedPosePreset) {
    const slot = this.activeCharacter;
    if (!slot) return;
    this.shadowDirty = true;
    slot.poseOverrides.clear();
    if (preset === 't_pose') {
      slot.compiledPoseOverrides = [];
      return;
    }

    if (preset === 'model_pose') {
      slot.poseOverrides.set('腰', { rx: 0, ry: 0.22, rz: 0.08 });
      slot.poseOverrides.set('上半身', { rx: -0.05, ry: -0.18, rz: -0.06 });
      slot.poseOverrides.set('頭', { rx: 0.05, ry: -0.08, rz: 0.08 });
      slot.poseOverrides.set('左腕', { rx: 0.15, ry: 0, rz: 0.95 });
      slot.poseOverrides.set('左ひじ', { rx: 0, ry: 0, rz: 0.55 });
      slot.poseOverrides.set('右腕', { rx: 0.2, ry: 0, rz: -1.1 });
      slot.poseOverrides.set('右ひじ', { rx: -0.3, ry: 0, rz: -0.45 });
      slot.poseOverrides.set('左足', { rx: -0.08, ry: 0, rz: -0.04 });
      slot.poseOverrides.set('右足', { rx: 0.08, ry: 0, rz: 0.07 });
    } else if (preset === 'hip_sway') {
      slot.poseOverrides.set('腰', { rx: 0.06, ry: -0.25, rz: -0.22 });
      slot.poseOverrides.set('上半身', { rx: -0.06, ry: 0.22, rz: 0.18 });
      slot.poseOverrides.set('左腕', { rx: 0.25, ry: 0, rz: 0.85 });
      slot.poseOverrides.set('右腕', { rx: -0.1, ry: 0, rz: -0.95 });
      if (this.physicsEngineMode === 'pmx_bullet') {
        slot.pmxBulletEngine.injectImpulse('all', 1.35);
      } else if (this.physicsEngineMode === 'softbody_50') {
        slot.secondJiggleEngine.injectImpulse('all', 1.35);
      } else {
        slot.jiggleEngine.injectImpulse('all', 1.35);
      }
    } else if (preset === 'sit') {
      slot.poseOverrides.set('センター', { rx: 0, ry: 0, rz: 0 });
      slot.poseOverrides.set('下半身', { rx: 0.2, ry: 0, rz: 0 });
      slot.poseOverrides.set('左足', { rx: -1.35, ry: 0, rz: -0.08 });
      slot.poseOverrides.set('右足', { rx: -1.35, ry: 0, rz: 0.08 });
      slot.poseOverrides.set('左ひざ', { rx: 1.4, ry: 0, rz: 0 });
      slot.poseOverrides.set('右ひざ', { rx: 1.4, ry: 0, rz: 0 });
      slot.poseOverrides.set('左腕', { rx: 0.15, ry: 0, rz: -0.85 });
      slot.poseOverrides.set('右腕', { rx: 0.15, ry: 0, rz: 0.85 });
    } else if (preset === 'jump') {
      slot.poseOverrides.set('上半身', { rx: -0.12, ry: 0, rz: 0 });
      slot.poseOverrides.set('頭', { rx: -0.08, ry: 0, rz: 0 });
      slot.poseOverrides.set('左腕', { rx: -0.2, ry: 0, rz: 0.65 });
      slot.poseOverrides.set('右腕', { rx: -0.2, ry: 0, rz: -0.65 });
      slot.poseOverrides.set('左ひじ', { rx: 0.35, ry: 0, rz: 0.4 });
      slot.poseOverrides.set('右ひじ', { rx: 0.35, ry: 0, rz: -0.4 });
      slot.poseOverrides.set('左足', { rx: -0.45, ry: 0, rz: -0.12 });
      slot.poseOverrides.set('右足', { rx: 0.28, ry: 0, rz: 0.12 });
      slot.poseOverrides.set('左ひざ', { rx: 1.15, ry: 0, rz: 0 });
      slot.poseOverrides.set('右ひざ', { rx: 0.45, ry: 0, rz: 0 });
      if (this.physicsEngineMode === 'pmx_bullet') {
        slot.pmxBulletEngine.injectImpulse('all', 1.6);
      } else if (this.physicsEngineMode === 'softbody_50') {
        slot.secondJiggleEngine.injectImpulse('all', 1.6);
      } else {
        slot.jiggleEngine.injectImpulse('all', 1.6);
      }
    } else {
      slot.poseOverrides.set('左腕', { rx: 0.05, ry: 0, rz: -1.05 });
      slot.poseOverrides.set('右腕', { rx: 0.05, ry: 0, rz: 1.05 });
    }
    this.syncCompiledPoseOverrides(slot);
  }

  setCameraMode(mode: CameraViewMode) {
    this.camTransitionActive = false;
    this.cameraMode = mode;
    this.useVMDCamera = mode === 'vmd';

    if (mode === 'free360') {
      this.camera.up.set(0, 1, 0);
      this.controls.enabled = true;
      this.controls.update();
    } else {
      this.controls.enabled = false;
    }
  }

  setAutoOrbit360(enabled: boolean) {
    this.autoOrbit360 = enabled;
    this.controls.autoRotate = enabled;
    this.controls.autoRotateSpeed = 2.0;
  }

  setCameraFov(fovDeg: number) {
    this.camera.fov = THREE.MathUtils.clamp(fovDeg, 16, 85);
    this.camera.updateProjectionMatrix();
  }

  setCameraFollowActive(enabled: boolean) {
    this.followActiveChar = enabled;
    this.hasPrevFollowPos = false;
  }

  setAutoCenterMode(mode: AutoCenterMode) {
    this.autoCenterMode = mode;
    this.controls.enablePan = true;
    this.hasPrevAutoCenter = false;
    this.activePresetOffsetX = 0;
    if (mode !== 'off') {
      const center = this.computeLiveStageCenter(_liveCenter);
      if (center) {
        const dx = center.x - this.controls.target.x;
        const dy = center.y - this.controls.target.y;
        const dz = center.z - this.controls.target.z;
        this.controls.target.set(center.x, center.y, center.z);
        this.camera.position.x += dx;
        this.camera.position.y += dy;
        this.camera.position.z += dz;
        this.controls.update();
        this.prevAutoCenter.copy(center);
        this.hasPrevAutoCenter = true;
      }
    }
  }

  setCameraPresetConfigs(configs: Record<CameraPreset, CameraPresetConfig>) {
    this.cameraPresetConfigs = configs;
  }

  setCustomCameraTrack(enabled: boolean, playing: boolean, keyframes: CustomCameraKeyframe[]) {
    this.customCameraEnabled = enabled;
    this.customCameraPlaying = playing;
    this.customCameraKeyframes = [...keyframes].sort((a, b) => a.frame - b.frame);
    if (enabled && playing && this.cameraMode === 'free360') {
      this.controls.enabled = false;
    } else if (this.cameraMode === 'free360') {
      this.controls.enabled = true;
    }
  }

  private getCustomCameraDuration(): number {
    const kfs = this.customCameraKeyframes;
    if (!kfs || kfs.length === 0) return 8.0;
    return Math.max(2.0, kfs[kfs.length - 1].frame / 30);
  }

  private computeLiveStageCenter(out: THREE.Vector3): THREE.Vector3 | null {
    if (this.characters.length === 0) return null;
    if (this.autoCenterMode === 'all' && this.characters.length > 1) {
      let sx = 0;
      let sy = 0;
      let sz = 0;
      let count = 0;
      for (let i = 0; i < this.characters.length; i++) {
        const s = this.characters[i];
        if (!s.visible) continue;
        const h = (s.model.modelHeight || 1.65) * s.scale;
        const hipBone = s.hitBones.hipCenterBone;
        if (hipBone) {
          hipBone.getWorldPosition(_pelvisWorld);
          sx += _pelvisWorld.x;
          sy += s.posY + h * 0.56;
          sz += _pelvisWorld.z;
        } else {
          sx += s.posX;
          sy += s.posY + h * 0.56;
          sz += s.posZ;
        }
        count++;
      }
      if (count === 0) return null;
      out.set(sx / count, sy / count, sz / count);
      return out;
    }

    const slot = this.activeCharacter;
    if (!slot || !slot.visible) return null;
    const h = (slot.model.modelHeight || 1.65) * slot.scale;
    const hipBone = slot.hitBones.hipCenterBone;
    if (hipBone) {
      hipBone.getWorldPosition(_pelvisWorld);
      out.set(_pelvisWorld.x, _pelvisWorld.y + h * 0.04, _pelvisWorld.z);
    } else {
      out.set(slot.posX, slot.posY + h * 0.56, slot.posZ);
    }
    return out;
  }

  private snapshotCurrentCameraParams() {
    const active = this.activeCharacter;
    const h = (active?.model.modelHeight || 1.65) * (active?.scale || 1);
    const cx = active?.posX || 0;
    const cy = active?.posY || 0;
    const cz = active?.posZ || 0;
    const charRotY = active?.rotationY || 0;

    const tgt = this.controls.target;
    const relX = this.camera.position.x - tgt.x;
    const relY = this.camera.position.y - tgt.y;
    const relZ = this.camera.position.z - tgt.z;
    const rawDist = Math.max(0.16, Math.hypot(relX, relY, relZ));
    const normDist = THREE.MathUtils.clamp(rawDist / Math.max(0.45, h / 1.65), 0.16, 7.0);

    let yawDeg = ((Math.atan2(relX, relZ) - charRotY) * 180) / Math.PI;
    while (yawDeg > 180) yawDeg -= 360;
    while (yawDeg < -180) yawDeg += 360;
    const horiz = Math.max(1e-4, Math.hypot(relX, relZ));
    const pitchDeg = THREE.MathUtils.clamp((Math.atan2(relY, horiz) * 180) / Math.PI, -88, 88);
    const targetYFrac = THREE.MathUtils.clamp((tgt.y - cy) / Math.max(0.4, h), -0.2, 1.3);

    const dxT = tgt.x - cx;
    const dzT = tgt.z - cz;
    const targetOffsetX = THREE.MathUtils.clamp(
      dxT * Math.cos(charRotY) - dzT * Math.sin(charRotY),
      -1.5,
      1.5
    );

    return {
      yawDeg: Math.round(yawDeg),
      pitchDeg: Math.round(pitchDeg),
      distance: +normDist.toFixed(2),
      targetYFrac: +targetYFrac.toFixed(2),
      targetOffsetX: +targetOffsetX.toFixed(2),
      fov: Math.round(this.camera.fov),
    };
  }

  captureCurrentViewAsPreset(presetId: CameraPreset): CameraPresetConfig {
    const prev = this.cameraPresetConfigs[presetId];
    const snap = this.snapshotCurrentCameraParams();
    const updated: CameraPresetConfig = {
      ...prev,
      ...snap,
    };
    this.cameraPresetConfigs[presetId] = updated;
    return updated;
  }

  captureCurrentViewAsKeyframe(
    frame: number,
    curve: CameraKeyframeCurve = 'smooth',
    presetTag?: CameraPreset
  ): CustomCameraKeyframe {
    const snap = this.snapshotCurrentCameraParams();
    return {
      id: `ckf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      frame: Math.max(0, Math.round(frame)),
      yawDeg: snap.yawDeg,
      pitchDeg: snap.pitchDeg,
      rollDeg: 0,
      distance: snap.distance,
      targetYFrac: snap.targetYFrac,
      targetOffsetX: snap.targetOffsetX,
      fov: snap.fov,
      curve,
      presetTag,
    };
  }

  previewCustomKeyframe(kf: CustomCameraKeyframe) {
    const active = this.activeCharacter;
    const h = (active?.model.modelHeight || 1.65) * (active?.scale || 1);
    const cx = active?.posX || 0;
    const cy = active?.posY || 0;
    const cz = active?.posZ || 0;
    const charRotY = active?.rotationY || 0;

    if (this.cameraMode === 'vmd') {
      this.setCameraMode('free360');
    }

    const dist = kf.distance * (h / 1.65);
    const yawRad = (kf.yawDeg * Math.PI) / 180 + charRotY;
    const pitchRad = THREE.MathUtils.clamp((kf.pitchDeg * Math.PI) / 180, -1.53, 1.53);
    const targetY = cy + h * kf.targetYFrac;

    const cosC = Math.cos(charRotY);
    const sinC = Math.sin(charRotY);
    this.activePresetOffsetX = kf.targetOffsetX * cosC;

    _camGoalTarget.set(cx + kf.targetOffsetX * cosC, targetY, cz - kf.targetOffsetX * sinC);
    const horiz = dist * Math.cos(pitchRad);
    _camGoalPos.set(
      _camGoalTarget.x + Math.sin(yawRad) * horiz,
      Math.max(-0.42, _camGoalTarget.y + Math.sin(pitchRad) * dist),
      _camGoalTarget.z + Math.cos(yawRad) * horiz
    );
    this.setCameraFov(kf.fov);
    this.camTransitionActive = true;
  }

  focusCharacterFace(characterId?: string) {
    const slot = characterId
      ? this.characters.find((c) => c.id === characterId)
      : this.activeCharacter;
    if (!slot) return;
    if (this.cameraMode === 'vmd') {
      this.setCameraMode('free360');
    }
    const h = (slot.model.modelHeight || 1.65) * slot.scale;
    const headY = slot.posY + h * 0.85;
    this.activePresetOffsetX = 0;
    _camGoalTarget.set(slot.posX, headY, slot.posZ);
    const sinY = Math.sin(slot.rotationY);
    const cosY = Math.cos(slot.rotationY);
    _camGoalPos.set(slot.posX + sinY * 0.72, headY + 0.04, slot.posZ + cosY * 0.72);
    this.camTransitionActive = true;
  }

  setCameraPreset(preset: CameraPreset) {
    const cfg = this.cameraPresetConfigs[preset] || cloneDefaultCameraPresets()[preset];
    const active = this.activeCharacter;
    const h = (active?.model.modelHeight || 1.65) * (active?.scale || 1);
    const cx = active?.posX || 0;
    const cy = active?.posY || 0;
    const cz = active?.posZ || 0;
    const charRotY = active?.rotationY || 0;
    const spread =
      this.characters.length > 1 && (preset === 'front' || preset === 'back' || preset === 'top')
        ? 1 + (this.characters.length - 1) * 0.2
        : 1;
    const dist = cfg.distance * (h / 1.65) * spread;
    const targetY = cy + h * cfg.targetYFrac;

    if (this.cameraMode === 'vmd') {
      this.setCameraMode('free360');
    }

    const cosC = Math.cos(charRotY);
    const sinC = Math.sin(charRotY);
    this.activePresetOffsetX = cfg.targetOffsetX * cosC;

    _camGoalTarget.set(cx + cfg.targetOffsetX * cosC, targetY, cz - cfg.targetOffsetX * sinC);
    this.camera.up.set(0, 1, 0);

    const yawRad = (cfg.yawDeg * Math.PI) / 180 + charRotY;
    const pitchRad = THREE.MathUtils.clamp((cfg.pitchDeg * Math.PI) / 180, -1.53, 1.53);
    const horiz = dist * Math.cos(pitchRad);

    _camGoalPos.set(
      _camGoalTarget.x + Math.sin(yawRad) * horiz,
      Math.max(-0.42, _camGoalTarget.y + Math.sin(pitchRad) * dist),
      _camGoalTarget.z + Math.cos(yawRad) * horiz
    );

    this.setCameraFov(cfg.fov);
    this.camTransitionActive = true;
  }

  resetCameraView() {
    const h = this.model?.modelHeight || 1.65;
    const spread = this.characters.length > 1 ? 1 + (this.characters.length - 1) * 0.24 : 1;
    this.camTransitionActive = false;
    this.activePresetOffsetX = 0;
    this.setCameraMode('free360');
    this.camera.fov = 40;
    this.camera.up.set(0, 1, 0);
    this.camera.updateProjectionMatrix();
    const center = this.computeLiveStageCenter(_liveCenter);
    const tx = center?.x ?? 0;
    const ty = center?.y ?? h * 0.56;
    const tz = center?.z ?? 0;
    this.controls.target.set(tx, ty, tz);
    this.camera.position.set(tx, ty + h * 0.12, tz + h * 1.68 * spread);
    this.controls.update();
  }

  capturePNG(transparentBg: boolean): string {
    if (!transparentBg) {
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    }

    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;
    const prevStage = this.stageBuilder.stageGroup.visible;
    const prevKawaii = this.kawaiiStage.getStageGroup().visible;
    const prevGrid = this.gridHelper.visible;
    const prevRing = this.activeCharRing.visible;
    const prevShadows = this.characters.map((c) => c.contactShadow.visible);
    const prevRt = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    const prevClearAlpha = this.renderer.getClearAlpha();
    this.renderer.getClearColor(_prevClearColTmp);

    const w = Math.max(1, this.renderer.domElement.width);
    const h = Math.max(1, this.renderer.domElement.height);
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });

    let dataUrl = '';
    try {
      this.scene.background = null;
      this.scene.fog = null;
      this.stageBuilder.stageGroup.visible = false;
      this.kawaiiStage.getStageGroup().visible = false;
      this.gridHelper.visible = false;
      this.activeCharRing.visible = false;
      this.characters.forEach((c) => {
        c.contactShadow.visible = false;
      });

      this.renderer.setRenderTarget(rt);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.autoClear = true;
      this.renderer.clear(true, true, true);
      this.renderer.render(this.scene, this.camera);

      const pixels = new Uint8Array(w * h * 4);
      this.renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixels);

      const srgbLut = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        const lin = i / 255;
        const srgb = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
        srgbLut[i] = Math.min(255, Math.max(0, Math.round(srgb * 255)));
      }

      const outCanvas = document.createElement('canvas');
      outCanvas.width = w;
      outCanvas.height = h;
      const ctx = outCanvas.getContext('2d');
      if (ctx) {
        const imgData = ctx.createImageData(w, h);
        const dst = imgData.data;
        const rowBytes = w * 4;
        for (let y = 0; y < h; y++) {
          const srcOff = (h - 1 - y) * rowBytes;
          const dstOff = y * rowBytes;
          for (let x = 0; x < rowBytes; x += 4) {
            const a = pixels[srcOff + x + 3];
            dst[dstOff + x] = srgbLut[pixels[srcOff + x]];
            dst[dstOff + x + 1] = srgbLut[pixels[srcOff + x + 1]];
            dst[dstOff + x + 2] = srgbLut[pixels[srcOff + x + 2]];
            dst[dstOff + x + 3] = a;
          }
        }
        ctx.putImageData(imgData, 0, 0);
        dataUrl = outCanvas.toDataURL('image/png');
      }
    } finally {
      this.renderer.setRenderTarget(prevRt);
      this.renderer.setClearColor(_prevClearColTmp, prevClearAlpha);
      this.renderer.autoClear = prevAutoClear;
      rt.dispose();

      this.scene.background = prevBg;
      this.scene.fog = prevFog;
      this.stageBuilder.stageGroup.visible = prevStage;
      this.kawaiiStage.getStageGroup().visible = prevKawaii;
      this.gridHelper.visible = prevGrid;
      this.activeCharRing.visible = prevRing;
      this.characters.forEach((c, idx) => {
        c.contactShadow.visible = prevShadows[idx];
      });
    }
    return dataUrl || this.renderer.domElement.toDataURL('image/png');
  }

  start60FPSRecording(
    quality: VideoExportQuality,
    onComplete: (blob: Blob, ext: string) => void,
    onError: (msg: string) => void
  ): () => void {
    const canvas = this.renderer.domElement;
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      onError('Video MediaRecorder capture is not supported in this browser.');
      return () => {};
    }

    const origWidth = this.container.clientWidth || window.innerWidth;
    const origHeight = this.container.clientHeight || window.innerHeight;
    const nativeDpr = window.devicePixelRatio || 1;

    let rawW = origWidth;
    let rawH = origHeight;
    let maxEdge = 1280;
    let maxPixels = 1280 * 720;
    let targetFps = 60;
    let bitrate = 3_800_000;

    if (quality === 'mobile_720p_60') {
      const scale = Math.min(nativeDpr, 1.5);
      rawW = origWidth * scale;
      rawH = origHeight * scale;
      maxEdge = 1280;
      maxPixels = 1280 * 720;
      targetFps = 60;
      bitrate = 4_200_000;
    } else if (quality === 'hd_720p_30') {
      rawW = origWidth * Math.min(nativeDpr, 1.35);
      rawH = origHeight * Math.min(nativeDpr, 1.35);
      maxEdge = 1280;
      maxPixels = 1280 * 720;
      targetFps = 30;
      bitrate = 3_000_000;
    } else if (quality === 'lite_30') {
      rawW = origWidth;
      rawH = origHeight;
      maxEdge = 960;
      maxPixels = 960 * 540;
      targetFps = 30;
      bitrate = 2_400_000;
    } else if (quality === 'hd_1080p_30' || quality === 'native_30') {
      const scale = Math.min(nativeDpr, 1.75);
      rawW = origWidth * scale;
      rawH = origHeight * scale;
      maxEdge = 1920;
      maxPixels = 1920 * 1080;
      targetFps = 30;
      bitrate = 4_800_000;
    } else {
      // 'hd_1080p_60' | 'native_60'
      const scale = this.isMobileDevice ? Math.min(nativeDpr, 1.75) : Math.min(nativeDpr, 1.5);
      rawW = origWidth * scale;
      rawH = origHeight * scale;
      maxEdge = 1920;
      maxPixels = 1920 * 1080;
      targetFps = 60;
      bitrate = 6_200_000;
    }

    const edgeRatio = Math.max(rawW, rawH) > maxEdge ? maxEdge / Math.max(rawW, rawH) : 1;
    const pixelCount = rawW * edgeRatio * (rawH * edgeRatio);
    const pixelRatioCap = pixelCount > maxPixels ? Math.sqrt(maxPixels / Math.max(1, pixelCount)) : 1;
    const totalScale = edgeRatio * pixelRatioCap;

    // Hardware H.264 / MTK encoders require even (mod 2 === 0) dimensions for fast path
    const recW = Math.max(320, Math.round(rawW * totalScale) & ~1);
    const recH = Math.max(320, Math.round(rawH * totalScale) & ~1);

    this.isExportRecording = true;
    this.recordingTargetFps = targetFps;
    this.recordingFrameSkip = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(recW, recH, false);
    this.syncComposerSize();

    const canRequestFrame =
      typeof window !== 'undefined' &&
      'CanvasCaptureMediaStreamTrack' in window &&
      typeof (
        window as unknown as {
          CanvasCaptureMediaStreamTrack?: { prototype?: { requestFrame?: unknown } };
        }
      ).CanvasCaptureMediaStreamTrack?.prototype?.requestFrame === 'function';

    // captureStream(0) + explicit requestFrame() post-render prevents 60Hz timer drift that locks Android MediaRecorder to 30fps
    const canvasStream = canRequestFrame ? canvas.captureStream(0) : canvas.captureStream(targetFps);
    const videoTrack = canvasStream.getVideoTracks()[0] as
      | (MediaStreamTrack & { requestFrame?: () => void })
      | undefined;
    this.activeRecordTrack = canRequestFrame && videoTrack ? videoTrack : null;

    const audioTracks = audioSyncManager.getRecordingAudioTracks();
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioTracks,
    ]);

    // Strictly prefer hardware-accelerated H.264 / VP8 over CPU-heavy VP9 on mobile GPUs
    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=h264,opus',
      'video/webm;codecs=h264',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp8',
      'video/webm',
    ];

    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

    const restoreRenderer = () => {
      this.isExportRecording = false;
      this.activeRecordTrack = null;
      canvasStream.getTracks().forEach((t) => t.stop());
      if (!this.disposed) {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.renderer.setPixelRatio(this.computeTargetPixelRatio());
        this.renderer.setSize(w, h);
        this.syncComposerSize();
      }
    };

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combinedStream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: bitrate,
        ...(audioTracks.length > 0 ? { audioBitsPerSecond: 128_000 } : {}),
      });
    } catch {
      restoreRenderer();
      onError('Could not initialize video encoder on this device.');
      return () => {};
    }

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      restoreRenderer();
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      onComplete(blob, ext);
    };

    // Larger 2s muxer timeslice avoids frequent blob/chunk GC spikes mid-recording
    recorder.start(2000);
    this.activeRecordTrack?.requestFrame?.();

    return () => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    };
  }

  private startLoop() {
    const tick = (rafTs?: number) => {
      if (this.disposed) return;

      const pacingNow = typeof rafTs === 'number' && rafTs > 0 ? rafTs : performance.now();
      const targetFps = this.getTargetRenderFps();
      if (targetFps < 60 && !this.isSoftwareGl && !this.isExportRecording) {
        const intervalMs = 1000 / targetFps;
        const vsyncMargin = Math.min(7.5, intervalMs * 0.24);
        if (this.lastRenderPacingMs === 0) {
          this.lastRenderPacingMs = pacingNow;
        } else {
          const elapsedSinceTarget = pacingNow - this.lastRenderPacingMs;
          if (elapsedSinceTarget < intervalMs - vsyncMargin) {
            this.frameId = requestAnimationFrame(tick);
            return;
          }
          // Phase-locked grid accumulator prevents Android rAF dispatch jitter from skipping 30fps down to 20fps
          if (elapsedSinceTarget > intervalMs * 1.45) {
            this.lastRenderPacingMs = pacingNow;
          } else {
            this.lastRenderPacingMs = Math.min(pacingNow, this.lastRenderPacingMs + intervalMs);
          }
        }
      } else {
        this.lastRenderPacingMs = pacingNow;
      }

      if (this.lastRenderedTimestampMs > 0) {
        const actualDeltaMs = pacingNow - this.lastRenderedTimestampMs;
        const expectedIntervalMs = targetFps < 60 ? 1000 / targetFps : 16.67;
        if (actualDeltaMs > expectedIntervalMs * 1.38) {
          this.pacerCadenceMisses++;
        }
      }
      this.lastRenderedTimestampMs = pacingNow;

      this.pollGpuTimerQueries();

      // Sync camera aspect dynamically if mobile viewport rotated before resize event arrived
      if (!this.isExportRecording && this.container) {
        const cw = this.container.clientWidth;
        const ch = this.container.clientHeight;
        if (cw >= 2 && ch >= 2) {
          const liveAspect = cw / ch;
          if (Math.abs(liveAspect - this.camera.aspect) > 0.015) {
            this.onWindowResize();
          }
        }
      }

      const workStartMs = performance.now();
      const now = workStartMs;
      const wallDt = Math.max(0, (now - this.lastTickMs) / 1000);
      // Keep physics/damping clamped at <=50ms, but allow timeline clock up to 500ms so slow Native DPR frames never desync audio!
      const rawDt = Math.min(wallDt, 0.05);
      const timelineDt = Math.min(wallDt, 0.5);
      this.lastTickMs = now;
      const dt = timelineDt * this.playbackSpeed;

      // Measure real FPS, GPU timer & main-thread work duration to drive stable adaptive DPR without ping-ponging
      this.fpsFrameCount++;
      const fpsElapsed = now - this.fpsWindowStart;
      if (fpsElapsed >= 500) {
        const measuredFps = Math.round((this.fpsFrameCount * 1000) / fpsElapsed);
        const avgWorkMs = this.frameWorkMsSum / Math.max(1, this.fpsFrameCount);
        const cadenceMisses = this.pacerCadenceMisses;
        this.frameWorkMsSum = 0;
        this.pacerCadenceMisses = 0;
        this.lastMeasuredFps = measuredFps;
        this.callbacks.onFpsUpdate?.(measuredFps);

        const effectiveFrameMs = this.hasGpuTimerSample
          ? Math.max(avgWorkMs, this.smoothedGpuFrameMs)
          : avgWorkMs;

        const visibleCount = this.getVisibleCharacterCount();
        const dynResActive =
          this.advancedRender.quality.dynamicResolutionEnabled ||
          this.performanceMode === 'helio_60fps';
        if (
          dynResActive &&
          !this.isTrueNativePreset() &&
          !this.isSoftwareGl &&
          !this.isExportRecording
        ) {
          const dynTarget = this.advancedRender.quality.dynamicResolutionEnabled
            ? Math.min(targetFps, this.advancedRender.quality.dynamicResTargetFps)
            : targetFps;
          const nativeDpr = Math.max(1, window.devicePixelRatio || 1);
          const customCap =
            this.resolutionPreset === 'custom'
              ? Math.max(0.5, nativeDpr * THREE.MathUtils.clamp(this.customResolutionScale, 0.4, 1.0))
              : nativeDpr;
          const qMinFloor = this.advancedRender.quality.dynamicResMinScale;
          const baseFloor = this.isMobileDevice ? Math.min(visibleCount >= 3 ? 0.65 : qMinFloor, qMinFloor) : 0.9;
          const minFloor = Math.min(customCap, baseFloor);
          const mobileMax =
            dynTarget <= 30
              ? (visibleCount >= 3 ? 1.15 : this.resolutionPreset === 'custom' ? 1.55 : 1.35)
              : (visibleCount >= 3 ? 1.05 : this.resolutionPreset === 'custom' ? 1.35 : 1.25);
          const maxCap = Math.min(
            customCap,
            this.isMobileDevice ? Math.min(nativeDpr, mobileMax) : Math.min(nativeDpr, 1.85)
          );
          const maxWorkBudgetMs = dynTarget <= 30 ? 22.0 : dynTarget <= 45 ? 15.0 : 12.0;
          const stepUpWorkMs = dynTarget <= 30 ? 15.0 : dynTarget <= 45 ? 10.5 : 8.5;
          const stepUpGpuMs = dynTarget <= 30 ? 18.5 : dynTarget <= 45 ? 12.5 : 10.0;
          const headroomOk =
            measuredFps >= dynTarget - 1 &&
            cadenceMisses === 0 &&
            avgWorkMs < stepUpWorkMs &&
            (!this.hasGpuTimerSample || this.smoothedGpuFrameMs < stepUpGpuMs);

          let nextScale = this.dynamicDprScale;
          if (
            (measuredFps < dynTarget - 2 || cadenceMisses > 1 || effectiveFrameMs > maxWorkBudgetMs) &&
            this.dynamicDprScale > minFloor
          ) {
            this.dprStepUpStableWindows = 0;
            nextScale = Math.max(minFloor, +(this.dynamicDprScale - 0.08).toFixed(2));
          } else if (headroomOk && this.dynamicDprScale < maxCap) {
            this.dprStepUpStableWindows++;
            if (this.dprStepUpStableWindows >= 7) {
              this.dprStepUpStableWindows = 0;
              nextScale = Math.min(maxCap, +(this.dynamicDprScale + 0.04).toFixed(2));
            }
          } else {
            if (!headroomOk) this.dprStepUpStableWindows = 0;
            if (this.dynamicDprScale > maxCap) {
              nextScale = maxCap;
            }
          }
          if (Math.abs(nextScale - this.dynamicDprScale) >= 0.04) {
            this.dynamicDprScale = nextScale;
            this.renderer.setPixelRatio(this.computeTargetPixelRatio());
            this.syncComposerSize();
          }
        }

        if (now - this.lastStatsNotifyMs >= 1200) {
          this.lastStatsNotifyMs = now;
          this.callbacks.onStatsUpdate?.(this.getRenderStats());
        }
        this.fpsFrameCount = 0;
        this.fpsWindowStart = now;
      }

      const hasCustomCamActive =
        !this.useVMDCamera &&
        this.cameraMode === 'free360' &&
        this.customCameraEnabled &&
        this.customCameraPlaying &&
        this.customCameraKeyframes.length > 0;

      const activeAudioTrack = audioSyncManager.getActiveTrack();
      const hasExternalAudio = Boolean(activeAudioTrack && !activeAudioTrack.isProcedural);

      const effectiveCamVmd = this.getEffectiveCameraVMD();
      if (this.isPlaying && (this.activeVMD || effectiveCamVmd || hasCustomCamActive || hasExternalAudio)) {
        const dur = this.getEffectiveTimelineDuration(hasCustomCamActive);
        let nextTime = this.currentTime + dt;
        // Let hardware audio clock gently correct timeline drift instead of seeking/stuttering audio on heavy frames
        if (hasExternalAudio && audioSyncManager.isExternalAudioActivelyPlaying()) {
          const audioClockTime = audioSyncManager.getExternalAudioTime() - this.audioOffsetSec;
          const diff = audioClockTime - nextTime;
          if (Math.abs(diff) > 0.035 && Math.abs(diff) < 1.1 && audioClockTime >= 0 && audioClockTime < dur) {
            nextTime += diff * 0.35;
          }
        }
        if (this.loopPlayback) {
          if (nextTime >= dur) {
            audioSyncManager.markExplicitSeek();
            for (const slot of this.characters) {
              slot.jiggleEngine.notifyTimeDiscontinuity();
              slot.secondJiggleEngine.notifyTimeDiscontinuity();
              slot.pmxBulletEngine.notifyTimeDiscontinuity();
            }
          }
          this.currentTime = nextTime % dur;
        } else if (nextTime >= dur) {
          this.currentTime = dur;
          this.isPlaying = false;
        } else {
          this.currentTime = nextTime;
        }
      }

      const nowSec = now / 1000;
      const swayK = 145;
      const swayC = 17;
      if (this.holdGesture.holdActive) {
        const driveDecay = Math.exp(-9 * rawDt);
        this.holdGesture.driveX *= driveDecay;
        this.holdGesture.driveY *= driveDecay;
        this.holdGesture.driveZ *= driveDecay;
        this.holdGesture.yawDrive *= driveDecay;
      }

      const importedStageBounds = this.stageBuilder.hasImportedStage()
        ? this.stageBuilder.getImportedStageWorldBounds()
        : null;
      const stageFloorY = this.stageBuilder.hasImportedStage()
        ? (this.stageConfig.stageAutoLuminous?.stageOffsetY ?? 0)
        : 0;
      const effectiveFloorY = this.getEffectiveFloorY();

      // Update Camera & Free Look Orbit Dynamics first so jiggle engine reads current frame look velocity
      if (this.useVMDCamera && effectiveCamVmd) {
        const ac = this.activeCharacter;
        if (ac && ac.visible && this.vmdCameraAdapt.modelTrackFollow > 1e-4) {
          const hipBone = ac.hitBones.hipCenterBone;
          if (hipBone) {
            hipBone.getWorldPosition(_pelvisWorld);
            _vmdAnchorDelta.set(_pelvisWorld.x, 0, _pelvisWorld.z);
          } else {
            _vmdAnchorDelta.set(ac.posX, 0, ac.posZ);
          }
        } else {
          _vmdAnchorDelta.set(0, 0, 0);
        }
        this.lastVmdEvalResult = evaluateVMDCameraAtTime(
          effectiveCamVmd,
          this.currentTime,
          this.camera,
          _camTarget,
          this.vmdCameraAdapt,
          _vmdAnchorDelta,
          stageFloorY,
          importedStageBounds
        );
      } else if (hasCustomCamActive) {
        const active = this.activeCharacter;
        const center = this.computeLiveStageCenter(_liveCenter);
        const cx = this.autoCenterMode !== 'off' && center ? center.x : active?.posX || 0;
        const cy = active?.posY || 0;
        const cz = this.autoCenterMode !== 'off' && center ? center.z : active?.posZ || 0;
        evaluateCustomCameraTrack(
          this.customCameraKeyframes,
          this.currentTime,
          cx,
          cy,
          cz,
          active?.rotationY || 0,
          active?.model.modelHeight || 1.65,
          active?.scale || 1.0,
          this.camera,
          _customCamTarget,
          _customCamPos,
          _customRollAxis,
          _customRollQuat
        );
        this.controls.target.copy(_customCamTarget);
      } else {
        this.camera.up.set(0, 1, 0);
        if (this.camTransitionActive) {
          const dampAlpha = 1 - Math.exp(-9 * rawDt);
          this.controls.target.lerp(_camGoalTarget, dampAlpha);
          this.camera.position.lerp(_camGoalPos, dampAlpha);
          if (
            this.camera.position.distanceToSquared(_camGoalPos) < 0.0004 &&
            this.controls.target.distanceToSquared(_camGoalTarget) < 0.0004
          ) {
            this.camera.position.copy(_camGoalPos);
            this.controls.target.copy(_camGoalTarget);
            this.camTransitionActive = false;
          }
        }
        const wantFreeClamp = Boolean(
          importedStageBounds &&
            this.vmdCameraAdapt.stageBoundsAdaptEnabled &&
            this.vmdCameraAdapt.freeCamStageClamp
        );
        this.controls.maxDistance = wantFreeClamp && importedStageBounds
          ? THREE.MathUtils.clamp(
              importedStageBounds.horizRadius * 1.45,
              Math.max(1.8, this.vmdCameraAdapt.minStageCamDist),
              Math.min(16, this.vmdCameraAdapt.maxStageCamDist)
            )
          : 16;
        this.controls.update();
        if (wantFreeClamp) {
          clampPositionInsideStageBounds(
            this.camera.position,
            this.controls.target,
            importedStageBounds,
            this.vmdCameraAdapt,
            stageFloorY
          );
        }

        // Track horizontal camera orbit velocity around target for free look swipe jiggle
        const camTarget = this.controls.target;
        const camRelX = this.camera.position.x - camTarget.x;
        const camRelZ = this.camera.position.z - camTarget.z;
        const currentCamAzimuth = Math.atan2(camRelX, camRelZ);

        if (!this.camAzimuthInitialized || this.camTransitionActive) {
          this.prevCamAzimuth = currentCamAzimuth;
          this.camAzimuthInitialized = true;
          this.smoothOrbitYawVel = 0;
        }

        let dAzimuth = currentCamAzimuth - this.prevCamAzimuth;
        while (dAzimuth > Math.PI) dAzimuth -= Math.PI * 2;
        while (dAzimuth < -Math.PI) dAzimuth += Math.PI * 2;

        if (Math.abs(dAzimuth) > 0.45) {
          this.prevCamAzimuth = currentCamAzimuth;
          this.smoothOrbitYawVel = 0;
          dAzimuth = 0;
        }

        const rawOrbitYawVel = rawDt > 0.001 ? dAzimuth / rawDt : 0;
        const orbitAlpha = 1 - Math.exp(-22 * rawDt);
        this.smoothOrbitYawVel += (rawOrbitYawVel - this.smoothOrbitYawVel) * orbitAlpha;
        this.prevCamAzimuth = currentCamAzimuth;
      }

      // Swiping left and right in free look triggers inertial jiggle on all soft-body parts
      const isFreeLookSwipe =
        !this.useVMDCamera &&
        this.cameraMode === 'free360' &&
        Math.abs(this.smoothOrbitYawVel) > 0.035;

      if (isFreeLookSwipe) {
        this.swipeDriveActive = true;
        this.camera.getWorldDirection(_camLookDir);
        _camRightVec.crossVectors(_camLookDir, this.camera.up).normalize();

        const swipeMult =
          this.physicsEngineMode === 'softbody_50'
            ? THREE.MathUtils.clamp(this.secondPhysics.cameraSwipeInertia, 0, 2.5)
            : 1.0;

        // Tangential acceleration opposite to orbit direction
        _camSwipeAccel.copy(_camRightVec).multiplyScalar(-this.smoothOrbitYawVel * 8.2 * swipeMult);
        const swipeYaw = -this.smoothOrbitYawVel * 5.4 * swipeMult;

        for (const slot of this.characters) {
          if (!this.holdGesture.holdActive) {
            if (this.physicsEngineMode === 'pmx_bullet') {
              slot.pmxBulletEngine.setExternalHoldDrive(
                true,
                'all',
                _camSwipeAccel.x,
                _camSwipeAccel.y,
                _camSwipeAccel.z,
                swipeYaw
              );
            } else if (this.physicsEngineMode === 'softbody_50') {
              slot.secondJiggleEngine.setExternalHoldDrive(
                swipeMult > 0.01,
                'all',
                _camSwipeAccel.x,
                _camSwipeAccel.y,
                _camSwipeAccel.z,
                swipeYaw
              );
            } else {
              slot.jiggleEngine.setExternalHoldDrive(
                true,
                'all',
                _camSwipeAccel.x,
                _camSwipeAccel.y,
                _camSwipeAccel.z,
                swipeYaw
              );
            }
            slot.holdTargetYaw = THREE.MathUtils.clamp(-this.smoothOrbitYawVel * 0.065, -0.22, 0.22);
          }
        }
      } else if (this.swipeDriveActive) {
        this.swipeDriveActive = false;
        for (const slot of this.characters) {
          if (!this.holdGesture.holdActive) {
            slot.jiggleEngine.setExternalHoldDrive(false, 'all', 0, 0, 0, 0);
            slot.secondJiggleEngine.setExternalHoldDrive(false, 'all', 0, 0, 0, 0);
            slot.pmxBulletEngine.setExternalHoldDrive(false, 'all', 0, 0, 0, 0);
            slot.holdTargetYaw = 0;
          }
        }
      }

      // Recover cleanly if any VMD camera or orbit math ever produces non-finite coordinates
      if (
        !Number.isFinite(this.camera.position.x) ||
        !Number.isFinite(this.camera.position.y) ||
        !Number.isFinite(this.camera.position.z) ||
        !Number.isFinite(this.controls.target.x) ||
        !Number.isFinite(this.controls.target.y) ||
        !Number.isFinite(this.controls.target.z)
      ) {
        const h = this.activeCharacter?.model.modelHeight || 1.65;
        this.camera.position.set(0, h * 0.68, h * 1.68);
        this.controls.target.set(0, h * 0.56, 0);
        this.controls.update();
      }

      // Sync camera world matrix inverse once per frame so GPU shaders skip per-fragment viewMatrix math
      this.camera.updateMatrixWorld();
      this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();

      const advL = this.advancedRender.lighting;
      const fAz = THREE.MathUtils.degToRad(advL.fillAzimuthDeg);
      const fEl = THREE.MathUtils.degToRad(advL.fillElevationDeg);
      _fillDirWorld.set(Math.sin(fAz) * Math.cos(fEl), Math.sin(fEl), Math.cos(fAz) * Math.cos(fEl)).normalize();
      _pointPosWorld.set(advL.pointPosX, advL.pointPosY, advL.pointPosZ).applyMatrix4(this.camera.matrixWorldInverse);
      _spotPosWorld.copy(this.spotLight.position).applyMatrix4(this.camera.matrixWorldInverse);
      _spotDirWorld.subVectors(_spotTargetWorld, this.spotLight.position).normalize().transformDirection(this.camera.matrixWorldInverse).normalize();
      const spotOuterCos = Math.cos(this.spotLight.angle);
      const spotInnerCos = Math.cos(this.spotLight.angle * (1 - advL.spotPenumbra * 0.72));

      const hasFootIK = Boolean(this.activeVMD?.hasFootIKMotion);

      for (let cIdx = 0; cIdx < this.characters.length; cIdx++) {
        const slot = this.characters[cIdx];
        slot.uniforms.uTime.value = nowSec;
        slot.uniforms.uLightDirView.value
          .copy(slot.uniforms.uLightDir.value)
          .transformDirection(this.camera.matrixWorldInverse);
        if (slot.uniforms.uLightDirView.value.lengthSq() > 1e-6) {
          slot.uniforms.uLightDirView.value.normalize();
        } else {
          slot.uniforms.uLightDirView.value.set(0.4, 0.7, 0.6).normalize();
        }
        slot.uniforms.uFillLightDirView.value.copy(_fillDirWorld).transformDirection(this.camera.matrixWorldInverse).normalize();
        slot.uniforms.uFillLightColor.value.copy(this.cachedFillColor).multiplyScalar(advL.fillEnabled ? advL.fillIntensity : 0.0);
        slot.uniforms.uPointLightPosView.value.copy(_pointPosWorld);
        slot.uniforms.uPointLightColor.value.copy(this.cachedPointColor).multiplyScalar(advL.pointEnabled ? advL.pointIntensity : 0.0);
        slot.uniforms.uPointLightRadius.value = Math.max(0.5, advL.pointRadius);
        slot.uniforms.uSpotLightPosView.value.copy(_spotPosWorld);
        slot.uniforms.uSpotLightDirView.value.copy(_spotDirWorld);
        slot.uniforms.uSpotLightColor.value.copy(this.cachedSpotColor).multiplyScalar(advL.spotEnabled ? advL.spotIntensity : 0.0);
        slot.uniforms.uSpotLightParams.value.set(spotInnerCos, spotOuterCos, 12.0, 0.0);
        this.resetDynamicBonesToRest(slot);
        const gr = slot.gazeRig;
        for (let bi = 0; bi < gr.blinkMorphs.length; bi++) {
          const bm = gr.blinkMorphs[bi];
          bm.influences[bm.index] = 0;
        }

        // Hold-on-model left/right sway + look spring (works even when motion playback is paused)
        if (this.holdGesture.holdActive && slot.id === this.holdGesture.slotId) {
          if (this.physicsEngineMode === 'pmx_bullet') {
            slot.pmxBulletEngine.setExternalHoldDrive(
              true,
              this.holdGesture.zone,
              this.holdGesture.driveX,
              this.holdGesture.driveY,
              this.holdGesture.driveZ,
              this.holdGesture.yawDrive
            );
          } else if (this.physicsEngineMode === 'softbody_50') {
            slot.secondJiggleEngine.setExternalHoldDrive(
              true,
              this.holdGesture.zone,
              this.holdGesture.driveX,
              this.holdGesture.driveY,
              this.holdGesture.driveZ,
              this.holdGesture.yawDrive
            );
          } else {
            slot.jiggleEngine.setExternalHoldDrive(
              true,
              this.holdGesture.zone,
              this.holdGesture.driveX,
              this.holdGesture.driveY,
              this.holdGesture.driveZ,
              this.holdGesture.yawDrive
            );
          }
        }
        const axSway = swayK * (slot.holdTargetSway.x - slot.holdSwayPos.x) - swayC * slot.holdSwayVel.x;
        const aySway = swayK * (slot.holdTargetSway.y - slot.holdSwayPos.y) - swayC * slot.holdSwayVel.y;
        const azSway = swayK * (slot.holdTargetSway.z - slot.holdSwayPos.z) - swayC * slot.holdSwayVel.z;
        slot.holdSwayVel.x += axSway * rawDt;
        slot.holdSwayVel.y += aySway * rawDt;
        slot.holdSwayVel.z += azSway * rawDt;
        slot.holdSwayPos.addScaledVector(slot.holdSwayVel, rawDt);

        const ayYaw = swayK * (slot.holdTargetYaw - slot.holdYaw) - swayC * slot.holdYawVel;
        slot.holdYawVel += ayYaw * rawDt;
        slot.holdYaw += slot.holdYawVel * rawDt;
        if (
          !Number.isFinite(slot.holdSwayPos.x) ||
          !Number.isFinite(slot.holdSwayPos.y) ||
          !Number.isFinite(slot.holdSwayPos.z) ||
          !Number.isFinite(slot.holdYaw)
        ) {
          slot.holdSwayPos.set(0, 0, 0);
          slot.holdSwayVel.set(0, 0, 0);
          slot.holdYaw = 0;
          slot.holdYawVel = 0;
        }

        slot.model.root.visible = slot.visible;
        slot.contactShadow.visible = this.shadowsEnabled && slot.visible;
        if (!slot.visible) continue;

        const safeScale = Number.isFinite(slot.scale) && slot.scale >= 0.05 ? slot.scale : 1.0;
        slot.model.root.scale.setScalar(safeScale);

        const totalYaw = slot.rotationY + slot.holdYaw;

        slot.model.root.position.set(
          slot.posX + slot.holdSwayPos.x,
          slot.model.baseY * safeScale + slot.posY + slot.holdSwayPos.y,
          slot.posZ + slot.holdSwayPos.z
        );
        slot.model.root.rotation.order = 'YXZ';
        slot.model.root.rotation.set(0, totalYaw, 0, 'YXZ');
        slot.contactShadow.scale.setScalar(slot.scale * Math.max(0.5, 1.0 - Math.max(0, slot.posY - effectiveFloorY) * 0.25));
        slot.contactShadow.position.set(
          slot.posX + slot.holdSwayPos.x,
          effectiveFloorY + 0.008,
          slot.posZ + slot.holdSwayPos.z
        );

        if (slot.compiledVMD) {
          evaluateCompiledVMDAtTime(slot.compiledVMD, this.currentTime);
        }

        const cPoses = slot.compiledPoseOverrides;
        for (let pIdx = 0, pLen = cPoses.length; pIdx < pLen; pIdx++) {
          const entry = cPoses[pIdx];
          entry.bone.quaternion.multiply(entry.quat);
        }

        const cMorphs = slot.compiledMorphOverrides;
        for (let mIdx = 0, mLen = cMorphs.length; mIdx < mLen; mIdx++) {
          const entry = cMorphs[mIdx];
          entry.influences[entry.index] = entry.weight;
        }

        if (this.lipSyncEnabled && this.isPlaying && slot.lipMorphs.length > 0) {
          const energy = audioSyncManager.getAudioEnergy();
          const lipOpen = THREE.MathUtils.clamp((energy.mid * 0.85 + energy.bass * 0.45) * 1.15, 0, 0.92);
          for (let li = 0; li < slot.lipMorphs.length; li++) {
            const lm = slot.lipMorphs[li];
            if (lipOpen > lm.influences[lm.index]) {
              lm.influences[lm.index] = lipOpen;
            }
          }
        }

        // Natural irregular Auto-Blink (layered softly over VMD/manual expressions)
        let blinkVal = 0;
        if (this.autoBlink) {
          gr.blinkTimer -= rawDt;
          if (gr.blinkTimer <= 0) {
            const u = -gr.blinkTimer / gr.blinkDuration;
            if (u >= 1.0) {
              if (gr.doubleBlinkPending) {
                gr.blinkTimer = 0.065;
                gr.doubleBlinkPending = false;
              } else {
                gr.blinkTimer = 2.3 + Math.random() * 2.9;
                gr.doubleBlinkPending = Math.random() < 0.2;
              }
              blinkVal = 0;
            } else if (u < 0.34) {
              const s = u / 0.34;
              blinkVal = s * s * (3 - 2 * s);
            } else if (u < 0.48) {
              blinkVal = 1.0;
            } else {
              const s = (u - 0.48) / 0.52;
              blinkVal = 1.0 - s * s * (3 - 2 * s);
            }
          }
          gr.currentBlink = blinkVal;
          for (let bi = 0; bi < gr.blinkMorphs.length; bi++) {
            const bm = gr.blinkMorphs[bi];
            if (blinkVal > bm.influences[bm.index]) {
              bm.influences[bm.index] = blinkVal;
            }
          }
        } else {
          gr.currentBlink = 0;
        }

        let hasActiveMorph = false;
        for (let mi = 0, mLen = slot.model.skinnedMeshes.length; mi < mLen; mi++) {
          const inf = slot.model.skinnedMeshes[mi].morphTargetInfluences;
          if (!inf) continue;
          for (let k = 0, kLen = inf.length; k < kLen; k++) {
            if (Math.abs(inf[k]) > 1e-4) {
              hasActiveMorph = true;
              break;
            }
          }
          if (hasActiveMorph) break;
        }
        slot.uniforms.uHasActiveMorphs.value = hasActiveMorph ? 1.0 : 0.0;

        const needsGazeSolve =
          this.eyeTracking ||
          Math.abs(gr.headYaw) > 1e-4 ||
          Math.abs(gr.headPitch) > 1e-4 ||
          Math.abs(gr.eyeYaw) > 1e-4 ||
          Math.abs(gr.eyePitch) > 1e-4;

        if ((slot.ikSolver && hasFootIK) || slot.compiledGrants.length > 0 || needsGazeSolve) {
          if ((slot.ikSolver && hasFootIK) || needsGazeSolve) {
            this.syncSlotChain(slot.preIkAndGazeChain);
          }
          if (slot.ikSolver && hasFootIK) {
            const frameNow = (this.currentTime % Math.max(0.1, this.activeVMD?.duration || 1)) * 30;
            const iks = slot.ikSolver.iks;
            for (let k = 0; k < iks.length; k++) {
              const ik = iks[k];
              if (!ik.links || ik.links.length === 0) continue;
              let enabled = true;
              const track = slot.ikEnableTracks[k];
              if (track && track.length > 0) {
                let c = slot.ikEnableCursors[k];
                if (c >= track.length) c = track.length - 1;
                while (c > 0 && track[c].frame > frameNow) c--;
                while (c + 1 < track.length && track[c + 1].frame <= frameNow) c++;
                slot.ikEnableCursors[k] = c;
                enabled = track[c].enabled;
              }
              ik.links[0].enabled = enabled;
            }
            slot.ikSolver.update();
          }

          // Camera Look-At Gaze ("Look at Me"): head + neck lead smoothly, eyes lock onto camera
          if (needsGazeSolve) {
            const aimRef = gr.headBone || gr.neckBone;
            let targetHeadYaw = 0;
            let targetHeadPitch = 0;
            let targetEyeYaw = 0;
            let targetEyePitch = 0;
            let vis = 0;

            if (this.eyeTracking && aimRef) {
              readMatWorldPosAndQuat(aimRef.matrixWorld, _gazeHeadPos, _gazeHeadQuat);
              _gazeToCam.subVectors(this.camera.position, _gazeHeadPos);
              if (_gazeToCam.lengthSq() > 1e-5) {
                _gazeToCam.normalize().applyQuaternion(_gazeHeadQuat.invert());
                vis = THREE.MathUtils.smoothstep(_gazeToCam.z, -0.18, 0.32);
                const rawYaw = Math.atan2(_gazeToCam.x, _gazeToCam.z);
                const rawPitch = -Math.asin(THREE.MathUtils.clamp(_gazeToCam.y, -1, 1));
                targetHeadYaw = THREE.MathUtils.clamp(rawYaw * 0.56 * vis, -0.38, 0.38);
                targetHeadPitch = THREE.MathUtils.clamp(rawPitch * 0.50 * vis, -0.22, 0.22);
              }
            }

            const headAlpha = 1 - Math.exp(-8.5 * rawDt);
            gr.headYaw += (targetHeadYaw - gr.headYaw) * headAlpha;
            gr.headPitch += (targetHeadPitch - gr.headPitch) * headAlpha;

            if (gr.neckBone && (Math.abs(gr.headYaw) > 1e-4 || Math.abs(gr.headPitch) > 1e-4)) {
              _gazeEuler.set(gr.headPitch * 0.30, gr.headYaw * 0.30, 0, 'YXZ');
              _gazeDeltaQ.setFromEuler(_gazeEuler);
              gr.neckBone.quaternion.multiply(_gazeDeltaQ);
            }
            if (gr.headBone && (Math.abs(gr.headYaw) > 1e-4 || Math.abs(gr.headPitch) > 1e-4)) {
              _gazeEuler.set(gr.headPitch * 0.70, gr.headYaw * 0.70, 0, 'YXZ');
              _gazeDeltaQ.setFromEuler(_gazeEuler);
              gr.headBone.quaternion.multiply(_gazeDeltaQ);
            }

            if (this.eyeTracking && aimRef) {
              if (gr.neckBone) {
                gr.neckBone.updateMatrix();
                if (gr.neckBone.parent) {
                  gr.neckBone.matrixWorld.multiplyMatrices(gr.neckBone.parent.matrixWorld, gr.neckBone.matrix);
                } else {
                  gr.neckBone.matrixWorld.copy(gr.neckBone.matrix);
                }
              }
              if (gr.headBone) {
                gr.headBone.updateMatrix();
                if (gr.headBone.parent) {
                  gr.headBone.matrixWorld.multiplyMatrices(gr.headBone.parent.matrixWorld, gr.headBone.matrix);
                } else {
                  gr.headBone.matrixWorld.copy(gr.headBone.matrix);
                }
              }
              readMatWorldPosAndQuat(aimRef.matrixWorld, _gazeHeadPos, _gazeHeadQuat);
              _gazeToCam.subVectors(this.camera.position, _gazeHeadPos);
              if (_gazeToCam.lengthSq() > 1e-5) {
                _gazeToCam.normalize().applyQuaternion(_gazeHeadQuat.invert());
                const eyeVis = THREE.MathUtils.smoothstep(_gazeToCam.z, -0.15, 0.28);
                const remYaw = Math.atan2(_gazeToCam.x, _gazeToCam.z);
                const remPitch = -Math.asin(THREE.MathUtils.clamp(_gazeToCam.y, -1, 1));
                targetEyeYaw = THREE.MathUtils.clamp(remYaw * eyeVis, -0.19, 0.19);
                targetEyePitch = THREE.MathUtils.clamp(remPitch * eyeVis, -0.13, 0.13);
              }
            }

            const eyeAlpha = 1 - Math.exp(-22 * rawDt);
            gr.eyeYaw += (targetEyeYaw - gr.eyeYaw) * eyeAlpha;
            gr.eyePitch += (targetEyePitch - gr.eyePitch) * eyeAlpha;

            if (
              gr.bothEyesBone &&
              !gr.leftEyeBone &&
              !gr.rightEyeBone &&
              (Math.abs(gr.eyeYaw) > 1e-4 || Math.abs(gr.eyePitch) > 1e-4)
            ) {
              _gazeEuler.set(gr.eyePitch, gr.eyeYaw, 0, 'YXZ');
              _gazeDeltaQ.setFromEuler(_gazeEuler);
              gr.bothEyesBone.quaternion.multiply(_gazeDeltaQ);
            }
          }

          this.applyGrants(slot);

          if (Math.abs(gr.eyeYaw) > 1e-4 || Math.abs(gr.eyePitch) > 1e-4) {
            _gazeEuler.set(gr.eyePitch, gr.eyeYaw, 0, 'YXZ');
            _gazeDeltaQ.setFromEuler(_gazeEuler);
            if (gr.leftEyeBone) gr.leftEyeBone.quaternion.multiply(_gazeDeltaQ);
            if (gr.rightEyeBone) gr.rightEyeBone.quaternion.multiply(_gazeDeltaQ);
          }
        }

        const updateFace = slot.model.root.userData.updateProceduralFace as
          | ((b: number, gx: number, gy: number) => void)
          | undefined;
        if (updateFace) {
          updateFace(
            gr.currentBlink,
            this.eyeTracking ? THREE.MathUtils.clamp(gr.eyeYaw / 0.19, -1, 1) : 0,
            this.eyeTracking ? THREE.MathUtils.clamp(-gr.eyePitch / 0.13, -1, 1) : 0
          );
        }

        // Floor Anti-Clip Grounding: lift root cleanly if sitting/kneeling/low keyframes push bones below floor
        this.applyFloorAntiClip(slot, rawDt, effectiveFloorY);

        if (!this.physicsFrozen) {
          this.syncSlotChain(slot.prePhysicsChain);
          if (this.physicsEngineMode === 'pmx_bullet') {
            slot.pmxBulletEngine.update(rawDt, this.pmxBulletPhysics, slot.uniforms, slot.model.modelHeight, true);
          } else if (this.physicsEngineMode === 'softbody_50') {
            slot.secondJiggleEngine.update(rawDt, this.secondPhysics, slot.uniforms, slot.model.modelHeight, true);
          } else {
            slot.jiggleEngine.update(rawDt, this.zzzPhysics, slot.uniforms, slot.model.modelHeight, true);
          }
        }
        this.updateSlotTopoMatrices(slot);
        this.syncSlotSkeletons(slot);
        if (slot.id === this.activeCharacterId && this.activeCharRing.visible) {
          this.positionActiveRing(slot);
        }
      }

      // Keep model(s) centered on screen cleanly (works even without Camera Motion Creator)
      if (this.useVMDCamera && effectiveCamVmd) {
        // Detect hard VMD camera cuts so guard doesn't drag across scene transitions
        const jumpedFar =
          !this.hasLastVmdRawCamPos ||
          this.camera.position.distanceToSquared(this.lastVmdRawCamPos) > 1.44;
        if (this.lastVmdEvalResult?.isHardCutSpan || jumpedFar) {
          this.vmdGuardOffset.set(0, 0, 0);
          this.vmdGuardPullback = 0;
        }
        this.lastVmdRawCamPos.copy(this.camera.position);
        this.hasLastVmdRawCamPos = true;

        const adapt = this.vmdCameraAdapt;
        if (this.autoCenterMode !== 'off' && adapt.keepInFrameStrength > 0.01) {
          const liveCenter = this.computeLiveStageCenter(_liveCenter);
          if (liveCenter) {
            this.camera.updateMatrixWorld();
            this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();

            const ac = this.activeCharacter;
            const modelH = (ac?.model.modelHeight || 1.65) * (ac?.scale || 1.0);
            _camRightVec.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
            _camUpVec.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
            _camLookDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);

            // Check horizontal edges (pelvis + chest) and vertical torso framing without dragging close-ups downward
            let worstExcessX = 0;
            let worstExcessY = 0;
            let minFwdDist = Infinity;
            let pelvisBelow = 0;
            let chestBelow = 0;

            const marginX = THREE.MathUtils.clamp(adapt.safeFrameMarginX, 0.25, 0.96);
            const marginY = THREE.MathUtils.clamp(adapt.safeFrameMarginY, 0.25, 0.96);

            for (let sIdx = 0; sIdx < 2; sIdx++) {
              const yOff = sIdx === 0 ? 0 : modelH * 0.28;
              _vmdSamplePt.set(liveCenter.x, liveCenter.y + yOff, liveCenter.z);
              _camViewFwd.subVectors(_vmdSamplePt, this.camera.position);
              const fwdDist = _camViewFwd.dot(_camLookDir);
              if (fwdDist < minFwdDist) minFwdDist = fwdDist;

              _vmdProjTmp.copy(_vmdSamplePt).project(this.camera);
              let ex = 0;
              if (_vmdProjTmp.x > marginX) ex = _vmdProjTmp.x - marginX;
              else if (_vmdProjTmp.x < -marginX) ex = _vmdProjTmp.x + marginX;

              if (sIdx === 0) {
                if (_vmdProjTmp.y < -marginY) pelvisBelow = _vmdProjTmp.y + marginY;
                if (_vmdProjTmp.y > marginY) worstExcessY = _vmdProjTmp.y - marginY;
              } else {
                if (_vmdProjTmp.y > marginY && _vmdProjTmp.y - marginY > worstExcessY) {
                  worstExcessY = _vmdProjTmp.y - marginY;
                }
                if (_vmdProjTmp.y < -marginY) chestBelow = _vmdProjTmp.y + marginY;
              }

              // Flip sign if sample passed behind camera plane
              if (fwdDist <= 0.05) {
                ex = -Math.sign(ex || 1) * 0.6;
              }
              if (Math.abs(ex) > Math.abs(worstExcessX)) worstExcessX = ex;
            }

            // Only nudge downward if BOTH pelvis and chest fell completely below the bottom edge
            if (pelvisBelow < -1e-4 && chestBelow < -1e-4 && Math.abs(chestBelow) > Math.abs(worstExcessY)) {
              worstExcessY = chestBelow;
            }

            const halfTanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
            const refDist = Math.max(0.65, liveCenter.distanceTo(this.camera.position));
            const halfH = refDist * halfTanV;
            const halfW = halfH * Math.max(0.3, this.camera.aspect);
            const str = adapt.keepInFrameStrength;

            _vmdGuardGoal.set(0, 0, 0);
            if (Math.abs(worstExcessX) > 1e-4) {
              _vmdGuardGoal.addScaledVector(_camRightVec, worstExcessX * halfW * str);
            }
            if (Math.abs(worstExcessY) > 1e-4) {
              _vmdGuardGoal.addScaledVector(_camUpVec, worstExcessY * halfH * str);
            }
            let goalPullback = 0;
            if (minFwdDist < 0.35) {
              goalPullback = (0.35 - minFwdDist) * str;
            }

            const guardAlpha = 1 - Math.exp(-adapt.guardSmoothness * rawDt);
            this.vmdGuardOffset.lerp(_vmdGuardGoal, guardAlpha);
            this.vmdGuardPullback += (goalPullback - this.vmdGuardPullback) * guardAlpha;

            // Apply roll-preserving world pan + pullback (never calls lookAt so VMD Z-roll is intact!)
            this.camera.position.add(this.vmdGuardOffset);
            if (this.vmdGuardPullback > 1e-4) {
              this.camera.position.addScaledVector(_camLookDir, -this.vmdGuardPullback);
            }
          }
        }
        clampPositionInsideStageBounds(
          this.camera.position,
          _camTarget,
          importedStageBounds,
          adapt,
          stageFloorY
        );
      } else if (this.autoCenterMode !== 'off' && !hasCustomCamActive) {
        const liveCenter = this.computeLiveStageCenter(_liveCenter);
        if (liveCenter && !this.camTransitionActive) {
          if (!this.hasPrevAutoCenter) {
            this.prevAutoCenter.copy(liveCenter);
            this.hasPrevAutoCenter = true;
          }
          const dX = liveCenter.x - this.prevAutoCenter.x;
          const dY = liveCenter.y - this.prevAutoCenter.y;
          const dZ = liveCenter.z - this.prevAutoCenter.z;
          if (Math.abs(dX) > 1e-4 || Math.abs(dZ) > 1e-4 || Math.abs(dY) > 1e-4) {
            this.controls.target.x += dX;
            this.controls.target.y += dY;
            this.controls.target.z += dZ;
            this.camera.position.x += dX;
            this.camera.position.y += dY;
            this.camera.position.z += dZ;
          }
          this.prevAutoCenter.copy(liveCenter);
        }
      } else if (this.followActiveChar && !this.useVMDCamera && !hasCustomCamActive && this.activeCharacter) {
        const ac = this.activeCharacter;
        if (!this.hasPrevFollowPos) {
          this.prevFollowPos.set(ac.posX, ac.posY, ac.posZ);
          this.hasPrevFollowPos = true;
        } else {
          _followCharDelta.set(
            ac.posX - this.prevFollowPos.x,
            ac.posY - this.prevFollowPos.y,
            ac.posZ - this.prevFollowPos.z
          );
          if (_followCharDelta.lengthSq() > 1e-7) {
            this.controls.target.add(_followCharDelta);
            this.camera.position.add(_followCharDelta);
            this.controls.update();
          }
          this.prevFollowPos.set(ac.posX, ac.posY, ac.posZ);
        }
      }

      const audioTime = Math.max(0, this.currentTime + this.audioOffsetSec);
      audioSyncManager.syncPlayback(this.isPlaying, audioTime, this.playbackSpeed, this.loopPlayback);

      if (now - this.lastHudNotifyMs > (this.isMobileDevice ? 120 : 85)) {
        this.lastHudNotifyMs = now;
        const hudDur = this.getEffectiveTimelineDuration(hasCustomCamActive);
        this.callbacks.onTimeUpdate?.(this.currentTime, hudDur);
      }

      if (this.isExportRecording) {
        this.recordingFrameSkip = !this.recordingFrameSkip;
      }

      // Evaluate VMD Light Track + Imported Stage AutoLuminous, Morphs & Lighting
      const alCfg = this.stageConfig.stageAutoLuminous;
      const activeLightSrc =
        this.stageBuilder.getImportedStageVMD()?.hasLight
          ? this.stageBuilder.getImportedStageVMD()
          : this.activeCameraVMD?.hasLight
            ? this.activeCameraVMD
            : this.activeVMD?.hasLight
              ? this.activeVMD
              : null;

      const baseCharSlot = this.activeCharacter;
      const preserveStageColors =
        this.stageBuilder.hasImportedStage() && (alCfg?.preserveOriginalColors !== false);
      if (baseCharSlot) {
        _stgLightDirWorld.copy(baseCharSlot.uniforms.uLightDir.value);
        if (preserveStageColors) {
          const neut = THREE.MathUtils.clamp(alCfg?.neutralLightBalance ?? 1.0, 0, 1.5);
          _vmdLightColTmp.setRGB(1, 1, 1);
          _stgLightColor.copy(baseCharSlot.uniforms.uKeyLightColor.value).lerp(_vmdLightColTmp, Math.min(1.0, neut));
          if (neut > 1.0) _stgLightColor.multiplyScalar(1 + (neut - 1) * 0.28);
        } else {
          _stgLightColor.copy(baseCharSlot.uniforms.uKeyLightColor.value);
        }
      } else {
        _stgLightDirWorld.set(0.4, 0.75, 0.55).normalize();
        _stgLightColor.setRGB(1, preserveStageColors ? 1 : 0.96, preserveStageColors ? 1 : 0.92);
      }

      if (activeLightSrc && (alCfg?.vmdLightStrength ?? 1.0) > 0.01) {
        if (evaluateVMDLightAtTime(activeLightSrc, this.currentTime, _vmdLightColTmp, _vmdLightDirTmp)) {
          const blend = THREE.MathUtils.clamp(alCfg?.vmdLightStrength ?? 1.0, 0, 2.0);
          const dirW = Math.min(1.0, blend);
          _stgLightDirWorld.lerp(_vmdLightDirTmp, dirW).normalize();
          _stgLightColor.lerp(_vmdLightColTmp, dirW);
          if (blend > 1.0) {
            _stgLightColor.multiplyScalar(1 + (blend - 1) * 0.45);
          }
          this.keyLight.color.copy(_stgLightColor);
          this.keyLight.position.set(_stgLightDirWorld.x * 5.8, Math.max(0.6, _stgLightDirWorld.y * 5.8), _stgLightDirWorld.z * 5.8);
          for (let ci = 0; ci < this.characters.length; ci++) {
            const cSlot = this.characters[ci];
            cSlot.uniforms.uKeyLightColor.value.copy(_stgLightColor);
            cSlot.uniforms.uLightDirView.value.copy(_stgLightDirWorld).transformDirection(this.camera.matrixWorldInverse).normalize();
          }
        }
      }

      _stgLightDirView.copy(_stgLightDirWorld).transformDirection(this.camera.matrixWorldInverse);
      if (_stgLightDirView.lengthSq() > 1e-6) _stgLightDirView.normalize();
      else _stgLightDirView.set(0.4, 0.75, 0.55).normalize();

      this.stageBuilder.updateImportedStageFrame(
        this.currentTime,
        alCfg,
        _stgLightDirView,
        _stgLightColor
      );
      this.syncStageFloorReflectionFrame();

      // Update 360° Kawaii stage or procedural modular stage every frame when no imported stage is overriding
      const audioEnergy = audioSyncManager.getAudioEnergy();
      if (!this.stageBuilder.hasImportedStage()) {
        if ((this.stageConfig.stageMode ?? 'kawaii360') === 'kawaii360') {
          const focusChar = this.activeCharacter;
          this.kawaiiStage.update(rawDt, {
            focusX: focusChar?.posX ?? 0,
            focusZ: focusChar?.posZ ?? 0,
          });
        } else {
          this.stageBuilder.updateFrame(
            rawDt,
            nowSec,
            this.stageConfig,
            this.crowdConfig,
            audioEnergy,
            this.isPlaying,
            this.performanceMode === 'helio_60fps' && this.isMobileDevice,
            Math.max(1, this.getVisibleCharacterCount())
          );
        }
      }

      if (this.renderer.shadowMap.enabled) {
        if (this.isPlaying || this.holdGesture.holdActive || this.swipeDriveActive || this.shadowDirty) {
          if (!this.isExportRecording || this.recordingFrameSkip || this.shadowDirty) {
            this.renderer.shadowMap.needsUpdate = true;
            this.shadowDirty = false;
          }
        }
      }

      const usePostFX = this.needsAnyPostFX();

      let activeGpuQuery: WebGLQuery | null = null;
      const glCtx = this.gpuTimerExt ? (this.renderer.getContext() as WebGL2RenderingContext) : null;
      if (this.gpuTimerExt && glCtx && this.pendingGpuQueries.length < 2 && !glCtx.isContextLost?.()) {
        try {
          activeGpuQuery = glCtx.createQuery();
          if (activeGpuQuery) {
            glCtx.beginQuery(this.gpuTimerExt.TIME_ELAPSED_EXT, activeGpuQuery);
          }
        } catch {
          activeGpuQuery = null;
        }
      }

      try {
        if (usePostFX) {
          this.ensureComposer();
          if (this.hasBodyPartMaskActive()) {
            this.renderScopeMask();
          }

          if (this.uberPostPass && this.experimentalSettings.motionBlurEnabled) {
            if (!this.hasPrevCamPosForBlur) {
              this.prevCamPosForBlur.copy(this.camera.position);
              this.hasPrevCamPosForBlur = true;
            }
            // Project real camera displacement onto screen right/up axes
            this.camDeltaTmp.subVectors(this.camera.position, this.prevCamPosForBlur);
            this.prevCamPosForBlur.copy(this.camera.position);

            _camRightVec.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
            _camUpVec.set(0, 1, 0).applyQuaternion(this.camera.quaternion);

            const rawCamVx = -this.camDeltaTmp.dot(_camRightVec) * 0.55 - this.smoothOrbitYawVel * 0.004;
            const rawCamVy = -this.camDeltaTmp.dot(_camUpVec) * 0.55;
            // Suppress tiny autoCenter hip micro-shifts so still camera feels sharp
            let blurVx = Math.abs(rawCamVx) > 0.0018 ? rawCamVx : 0;
            let blurVy = Math.abs(rawCamVy) > 0.0018 ? rawCamVy : 0;

            // For Model / Body Part targets, include dancer's live projected screen motion & physics drive
            const activeSlot = this.activeCharacter;
            const mbTarget = this.experimentalSettings.motionBlurTarget;
            if (activeSlot && (mbTarget === 'model' || mbTarget === 'body_part')) {
              const h = (activeSlot.model.modelHeight || 1.65) * activeSlot.scale;
              const partYFrac =
                mbTarget === 'body_part'
                  ? this.experimentalSettings.motionBlurBodyPart === 'head'
                    ? 0.88
                    : this.experimentalSettings.motionBlurBodyPart === 'thighs'
                      ? 0.34
                      : this.experimentalSettings.motionBlurBodyPart === 'ass'
                        ? 0.50
                        : 0.68
                  : 0.54;
              const trackBone =
                mbTarget === 'body_part'
                  ? this.experimentalSettings.motionBlurBodyPart === 'head'
                    ? activeSlot.hitBones.headBone
                    : this.experimentalSettings.motionBlurBodyPart === 'chest'
                      ? activeSlot.hitBones.chestCenterBone
                      : this.experimentalSettings.motionBlurBodyPart === 'ass'
                        ? activeSlot.hitBones.hipCenterBone
                        : this.experimentalSettings.motionBlurBodyPart === 'thighs'
                          ? activeSlot.hitBones.thighLeftBone
                          : activeSlot.hitBones.chestCenterBone || activeSlot.hitBones.hipCenterBone
                  : activeSlot.hitBones.chestCenterBone;

              if (trackBone) {
                this.focusWorldTmp.setFromMatrixPosition(trackBone.matrixWorld);
              } else {
                this.focusWorldTmp.set(activeSlot.posX, activeSlot.posY + h * partYFrac, activeSlot.posZ);
              }
              this.focusWorldTmp.project(this.camera);
              const curU = this.focusWorldTmp.x * 0.5 + 0.5;
              const curV = this.focusWorldTmp.y * 0.5 + 0.5;

              if (!this.hasPrevCharUvForBlur) {
                this.prevCharUvForBlur.set(curU, curV);
                this.hasPrevCharUvForBlur = true;
              }
              const charDu = (curU - this.prevCharUvForBlur.x) * 1.45;
              const charDv = (curV - this.prevCharUvForBlur.y) * 1.45;
              this.prevCharUvForBlur.set(curU, curV);

              blurVx += charDu;
              blurVy += charDv;
              if ((this.isPlaying && this.activeVMD) || this.holdGesture.holdActive) {
                blurVy += Math.sin(nowSec * 16) * 0.0022;
              }
            }

            (this.uberPostPass.uniforms.uBlurVel.value as THREE.Vector2).set(
              THREE.MathUtils.clamp(blurVx, -0.045, 0.045),
              THREE.MathUtils.clamp(blurVy, -0.045, 0.045)
            );
          } else {
            this.hasPrevCamPosForBlur = false;
            this.hasPrevCharUvForBlur = false;
          }

          if (this.composer) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.camera);
          }
        } else {
          this.hasPrevCamPosForBlur = false;
          this.hasPrevCharUvForBlur = false;
          this.renderer.render(this.scene, this.camera);
        }
      } finally {
        if (activeGpuQuery && this.gpuTimerExt && glCtx) {
          try {
            glCtx.endQuery(this.gpuTimerExt.TIME_ELAPSED_EXT);
            this.pendingGpuQueries.push(activeGpuQuery);
          } catch {
            try {
              glCtx.deleteQuery(activeGpuQuery);
            } catch {
              // Ignore cleanup error
            }
          }
        }
      }

      if (this.isExportRecording && this.activeRecordTrack?.requestFrame) {
        if (this.recordingTargetFps >= 60 || this.recordingFrameSkip) {
          this.activeRecordTrack.requestFrame();
        }
      }

      this.frameWorkMsSum += Math.max(0, performance.now() - workStartMs);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private onWindowResize = () => {
    if (!this.container || this.disposed || this.isExportRecording) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w < 2 || h < 2) return;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.computeTargetPixelRatio());
    this.renderer.setSize(w, h);
    this.syncComposerSize();
    this.callbacks.onOrientationChange?.(aspect < 0.98 ? 'portrait' : 'landscape', aspect);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
    window.visualViewport?.removeEventListener('resize', this.onWindowResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.onPointerUp);
    this.controls.removeEventListener('start', this.onCameraControlStart);
    this.controls.dispose();
    const allSlots = [...this.characters];
    this.characters = [];
    allSlots.forEach((slot) => this.disposeSlot(slot));
    this.stageBuilder.dispose();
    this.kawaiiStage.dispose();
    this.scopeMaskTarget?.dispose();
    this.disposeComposer();
    this.hdrEnvTarget?.dispose();
    this.hdrEnvTarget = null;
    this.contactShadowTex.dispose();
    this.activeCharRing.geometry.dispose();
    (this.activeCharRing.material as THREE.Material).dispose();
    this.clearPendingGpuQueries(true);
    audioSyncManager.stopProceduralGroove();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
