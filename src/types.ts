import * as THREE from 'three';
import type {
  AdvancedRenderConfig,
  MaterialRole,
  MaterialSlotOverride,
} from './mmd/AdvancedRenderConfig';

export type ShaderId =
  | 'matte'
  | 'metallic'
  | 'blender_wet_sugarcoat';

export interface ShaderPresetInfo {
  id: ShaderId;
  name: string;
  badge: string;
  summary: string;
  swatch: string;
  realistic?: boolean;
}

export interface ShaderParams {
  // Shared Studio Lighting & Color Controls
  saturation: number;
  contrast: number;
  lightAzimuth: number;
  lightElevation: number;     // 10 to 85 degrees light height
  keyLightTint: string;       // Hex tint for key studio light
  rimIntensity: number;
  glossiness: number;
  specularIntensity: number;
  aoStrength: number;         // 0.0 to 1.5 micro-cavity ambient occlusion
  exposure: number;           // 0.50 to 1.65 linear HDR exposure

  // Matte Shader (ex-UE5 PBR Velvet/Porcelain Matte)
  matteVelvet: number;        // 0.0 to 1.5 soft grazing velvet sheen
  matteMicroGrain: number;    // 0.0 to 1.5 organic surface micro-diffusion
  matteScatter: number;       // 0.0 to 1.5 Oren-Nayar shadow wrap scatter
  sssStrength: number;        // 0.0 to 1.8 translucent subsurface scatter bleed

  // Metallic Shader (ex-DLSS5 Ultra Crisp Chrome BRDF)
  metallic: number;           // 0.0 to 1.0 chrome metalness
  dlssSharpness: number;      // 0.0 to 1.5 micro-edge lens sharpness
  dlssClarity: number;        // 0.0 to 1.5 micro-contrast clarity
  metalAnisotropy: number;    // 0.0 to 1.5 brushed directional reflection band
  metalChromeDepth: number;   // 0.0 to 1.5 reflection horizon contrast

  // Blender Wet & Sugarcoat Shader (4K Droplets + See-Through Refraction)
  clearcoat: number;          // 0.0 to 1.8 clearcoat wet water sheet
  wetSeeThrough: number;      // 0.0 to 1.5 translucent see-through refraction depth
  rainDropletDensity: number; // 0.25 to 2.5 4K droplet UV tiling density
  rainDropletSize: number;    // 0.0 to 2.0 droplet normal bulge & bead height
  rainSlideSpeed: number;     // 0.0 to 1.5 animated gravity rain slide speed
  sugarcoatSparkle: number;   // 0.0 to 2.0 crystal micro-sugarcoat prism sparkle
  sugarcoatRoughness: number; // 0.02 to 0.45 clearcoat / crystal sheen roughness
  wetEdgeFresnel: number;     // 0.0 to 1.8 see-through glass edge wrap
  wetRefractionIor: number;   // 1.15 to 1.75 water/sugar optical IOR
  wetAbsorption: number;      // 0.0 to 1.0 wet optical color deepening
}

export type ZZZPresetId =
  | 'zzz_signature'
  | 'soft_bouncy'
  | 'athletic_tight'
  | 'heavy_gelatin'
  | 'turnaround_max';

export type ZZZPartKey =
  | 'boobs'
  | 'ass'
  | 'thighs'
  | 'belly'
  | 'hair'
  | 'skirt'
  | 'arms'
  | 'head';

export interface ZZZPartOverride {
  enabled: boolean;
  intensity: number; // 0.20 to 2.00 per-zone multiplier
  locked?: boolean;
}

export type JigglePartToggles = Record<ZZZPartKey, ZZZPartOverride>;

export type TapJiggleZone =
  | 'chest_l'
  | 'chest_r'
  | 'chest'
  | 'ass_l'
  | 'ass_r'
  | 'hips'
  | 'thigh_l'
  | 'thigh_r'
  | 'belly'
  | 'arm_l'
  | 'arm_r'
  | 'head'
  | 'all';

export interface ZZZPhysicsConfig {
  enabled: boolean;
  presetId: ZZZPresetId;
  // Group 1: Core ZZZ Solver & Motion Rails (5 properties)
  stiffness: number;       // 01: 1.0 - 8.0 spring tension / Hz rate
  damping: number;         // 02: 0.04 - 0.85 Rayleigh energy dissipation
  inertia: number;         // 03: 0.0 - 2.5 skeleton momentum transfer
  impactSnap: number;      // 04: 0.0 - 2.5 asymmetric ZZZ directional recoil punch
  railClamp: number;       // 05: 0.2 - 1.5 combat rail limiter against over-stretch/clipping
  // Group 2: Volume & Squash-Stretch Deformation (4 properties)
  squashStretch: number;   // 06: 0.0 - 2.0 axial elongation/compression
  volumePreserve: number;  // 07: 0.0 - 1.5 Poisson Jacobian bulge (1 / sqrt(S))
  gravitySag: number;      // 08: 0.0 - 1.6 downward gravity droop & teardrop weight
  softnessWave: number;    // 09: 0.0 - 2.5 secondary apex ripple phase lag
  // Group 3: Body Zone Bounce & Recoil (6 properties)
  chestBounce: number;     // 10: 0.0 - 2.5 bilateral chest bounce & cleavage compression
  chestRecoil: number;     // 11: 0.5 - 2.0 chest snapback speed multiplier
  gluteBounce: number;     // 12: 0.0 - 2.5 bilateral glute inertia & hip sway
  gluteRecoil: number;     // 13: 0.5 - 2.0 glute crisp return multiplier
  thighWave: number;       // 14: 0.0 - 2.4 step-impact thigh soft-flesh wave
  bellySquish: number;     // 15: 0.0 - 2.2 torso breathing & landing compression
  // Group 4: Hair, Cloth, Colliders & Stage Forces (5 properties)
  hairFlow: number;        // 16: 0.0 - 2.4 Kawaii-style hair & twin-tail chain swing
  skirtFlare: number;      // 17: 0.0 - 2.4 skirt, ribbon & cloth drape swing
  centrifugalWhip: number; // 18: 0.0 - 2.5 spin angular whip outward throw
  colliderMargin: number;  // 19: 0.0 - 1.5 ribcage/pelvis self-collider pushout margin
  windGust: number;        // 20: 0.0 - 2.5 stage wind gust turbulence
  // Per-Part Enable + Intensity Overrides
  parts: JigglePartToggles;
}

export interface ZZZCustomPreset {
  id: string;
  name: string;
  basedOn: ZZZPresetId;
  config: ZZZPhysicsConfig;
  createdAt: number;
}

export type PhysicsEngineMode = 'zzz_120fps' | 'softbody_50' | 'pmx_bullet';

export type PMXBulletPresetId =
  | 'pc_mmd_faithful'
  | 'silk_skirt_flow'
  | 'strict_anti_clip'
  | 'windy_idol'
  | 'zero_bounce_rigid';

export interface PMXBulletPhysicsConfig {
  enabled: boolean;               // 01: Master PMX RigidBody & Joint solver switch
  presetId: PMXBulletPresetId;
  substeps: number;               // 02: 1 - 6 solver substeps per frame
  gravity: number;                // 03: 0.0 - 25.0 gravity acceleration (m/s^2)
  globalStiffness: number;        // 04: 0.1 - 3.0 overall joint spring stiffness
  linearDamping: number;          // 05: 0.0 - 0.98 translational energy damping
  angularDamping: number;         // 06: 0.0 - 0.98 rotational swing damping
  colliderMargin: number;         // 07: 0.5 - 2.0 anti-clip capsule/sphere radius cushion
  floorColliderY: number;         // 08: -0.25 - 0.35 floor plane collision height (m)
  skirtStiffnessScale: number;    // 09: 0.1 - 3.0 skirt & dress spring multiplier
  hairStiffnessScale: number;     // 10: 0.1 - 3.0 hair, bangs & twin-tail spring multiplier
  tailStiffnessScale: number;     // 11: 0.1 - 3.0 tail, ribbon & sleeve spring multiplier
  maxAngularVelocity: number;     // 12: 2.0 - 35.0 spin velocity clamp (rad/s)
  jointCompliance: number;        // 13: 0.0 - 1.0 joint constraint softness / silkiness
  teleportResetDist: number;      // 14: 0.2 - 3.0 discontinuity snap threshold (m)
  windStrength: number;           // 15: 0.0 - 2.5 stage breeze turbulence on cloth/hair/tail
  hybridSoftTissueScale: number;  // 16: 0.0 - 2.0 ZZZ breast/glute/thigh soft jiggle alongside Bullet
  parts: JigglePartToggles;
}

export type SecondJigglePresetId =
  | 'silk_smooth'
  | 'ultra_jelly'
  | 'anime_bounce'
  | 'heavy_realism'
  | 'dancer_tight';

export interface SecondJiggleConfig {
  enabled: boolean;
  presetId: SecondJigglePresetId;
  // Group 1: Core Spring & Solver Dynamics (8 properties)
  masterStrength: number;
  baseFrequency: number;
  dampingRatio: number;
  linearSensitivity: number;
  angularSensitivity: number;
  transientPunch: number;
  substepPrecision: number;
  maxDisplacement: number;
  // Group 2: Anisotropy & Tissue Mechanics (7 properties)
  verticalStiffnessRatio: number;
  horizontalStiffnessRatio: number;
  depthStiffnessRatio: number;
  squashStretchGain: number;
  poissonVolumeBulge: number;
  gravityWeight: number;
  reboundAsymmetry: number;
  // Group 3: Chest / Bust Multi-Axis & Phase (8 properties)
  chestBounce: number;
  chestDamping: number;
  chestSwayLateral: number;
  chestCleavagePinch: number;
  chestUpwardLiftBias: number;
  chestPhaseOffset: number;
  chestRippleAmp: number;
  chestRippleFreq: number;
  // Group 4: Glutes / Hips / Pelvis Coupling (8 properties)
  gluteBounce: number;
  gluteDamping: number;
  gluteSpreadX: number;
  gluteStepImpact: number;
  gluteRippleAmp: number;
  pelvisCounterSway: number;
  waistTwistInertia: number;
  gluteGravityPull: number;
  // Group 5: Thighs & Belly Breathing / Core (6 properties)
  thighSoftness: number;
  thighStepShock: number;
  thighVolumeBulge: number;
  bellyJiggle: number;
  bellyBreathDepth: number;
  bellyBreathRate: number;
  // Group 6: Hair, Skirt, Sleeves & Head Follow-Through (7 properties)
  hairFlow: number;
  hairChainLag: number;
  hairAirDrag: number;
  skirtFlare: number;
  skirtCentrifugal: number;
  armFollowThrough: number;
  headFollowThrough: number;
  // Group 7: Colliders, Environment & Touch Forces (6 properties)
  chestColliderCushion: number;
  hipColliderCushion: number;
  skirtLegCollision: number;
  windTurbulence: number;
  touchPokePower: number;
  cameraSwipeInertia: number;
  // Per-Part Enable + Intensity Overrides
  parts: JigglePartToggles;
}

export interface SecondJiggleCustomPreset {
  id: string;
  name: string;
  basedOn: SecondJigglePresetId;
  config: SecondJiggleConfig;
  createdAt: number;
}

export interface UserPhysicsVault {
  version: number;
  updatedAt: number;
  physicsEngineMode: PhysicsEngineMode;
  zzzPhysics: ZZZPhysicsConfig;
  secondPhysics: SecondJiggleConfig;
  pmxBulletPhysics?: PMXBulletPhysicsConfig;
  zzzCustomPresets: ZZZCustomPreset[];
  secondCustomPresets: SecondJiggleCustomPreset[];
}

export type VideoExportQuality =
  | 'mobile_720p_60'
  | 'native_60'
  | 'lite_30'
  | 'hd_1080p_60'
  | 'hd_1080p_30'
  | 'hd_720p_30'
  | 'native_30';

export type VmdCameraOrientationMode = 'auto' | 'portrait' | 'landscape';

export interface VmdCameraAdaptConfig {
  // 25 adjustable PC MMD Camera, Portrait/Landscape Adaptation & Stage Containment properties
  orientationMode: VmdCameraOrientationMode; // 01: Auto-detect vs forced Portrait/Landscape
  referenceAspect: number;        // 02: 1.33 - 2.39 PC MMD authoring aspect baseline (1.78 = 16:9)
  horPlusBlend: number;           // 03: 0.0 - 1.0 Hor+ horizontal FOV preservation blend
  portraitDistanceScale: number;  // 04: 0.75 - 2.20 Camera pullback multiplier in Portrait
  landscapeDistanceScale: number; // 05: 0.70 - 1.80 Camera pullback multiplier in Landscape
  maxAdaptedFov: number;          // 06: 45 - 95 Max vertical FOV ceiling during Hor+ adaptation
  keepInFrameStrength: number;    // 07: 0.0 - 1.0 Off-screen dancer guard strength
  safeFrameMarginX: number;       // 08: 0.30 - 0.95 Horizontal safe-zone before guard pans/zooms
  safeFrameMarginY: number;       // 09: 0.30 - 0.95 Vertical safe-zone before guard pans/zooms
  guardSmoothness: number;        // 10: 1.0 - 20.0 Guard damping responsiveness
  modelTrackFollow: number;       // 11: 0.0 - 1.0 Follow active dancer stage travel
  vmdRollWeight: number;          // 12: 0.0 - 1.5 Z-axis roll / Dutch-angle weight
  vmdHeightOffset: number;        // 13: -1.0 - 1.0 Vertical camera target trim (m)
  vmdDistanceBias: number;        // 14: -2.0 - 3.0 Signed camera distance trim (m)
  floorClearance: number;         // 15: 0.00 - 0.50 Minimum height above stage floor (m)
  portraitFovRatioBalance: number; // 16: 0.0 - 1.0 Split portrait ratio compensation: 0=FOV boost, 1=proportional distance pullback
  stageBoundsAdaptEnabled: boolean; // 17: Enable stage-aware zoom scaling & boundary containment
  smallStageZoomCompress: number; // 18: 0.0 - 1.0 Soft-compress oversized VMD zoom inside small custom stages
  stageZoomRefRadius: number;     // 19: 3.0 - 20.0 Reference stage radius (m) below which zoom compression activates
  minStageCamDist: number;        // 20: 0.25 - 2.50 Minimum camera distance from target inside custom stage (m)
  maxStageCamDist: number;        // 21: 2.0 - 40.0 Maximum camera distance inside custom stage (m)
  clampCameraInsideWalls: boolean; // 22: Ray-clip camera inside custom stage horizontal walls
  stageWallPadding: number;       // 23: 0.05 - 1.50 Inner wall/ceiling near-plane cushion (m)
  clampCeilingHeight: boolean;    // 24: Prevent camera rising above custom stage ceiling
  freeCamStageClamp: boolean;     // 25: Clamp Free 360° orbit inside custom stage walls/ceiling
}

export interface FloorGroundingConfig {
  // 12 adjustable Floor Anti-Clip Grounding & Sit/Low-Dance Contact properties
  enabled: boolean;               // 01: Master Floor Anti-Clip Grounding solver
  autoFloorY: boolean;            // 02: Auto-sync floor height with active imported stage
  manualFloorY: number;           // 03: -1.00 - 1.50 Custom floor plane height (m)
  footMargin: number;             // 04: -0.05 - 0.15 Ankle / sole / toe floor clearance (m)
  pelvisSitMargin: number;        // 05: 0.00 - 0.25 Pelvis / glute cushion when sitting or crouching (m)
  kneeMargin: number;             // 06: 0.00 - 0.18 Knee / shin clearance when kneeling (m)
  handMargin: number;             // 07: 0.00 - 0.15 Wrist / hand floor clearance (m)
  preventHandsClip: boolean;      // 08: Include wrists in floor anti-clip check
  preventHeadClip: boolean;       // 09: Include head bone in floor anti-clip check
  sinkTolerance: number;          // 10: 0.000 - 0.060 Tiny contact deadzone before lifting (m)
  riseSmoothness: number;         // 11: 4 - 40 Smooth upward release rate when standing back up
  maxAutoLift: number;            // 12: 0.15 - 1.50 Max protective upward root lift (m)
}

export interface StudioAppSettings {
  version: number;
  updatedAt: number;
  shaderId: ShaderId;
  shaderSettings: Record<ShaderId, ShaderParams>;
  backdrop: StageBackdrop;
  showGrid: boolean;
  showAxes: boolean;
  shadowsEnabled: boolean;
  fogEnabled: boolean;
  physicsFrozen: boolean;
  cameraMode: CameraViewMode;
  cameraFov: number;
  followActiveChar: boolean;
  autoCenterMode: AutoCenterMode;
  autoOrbit360: boolean;
  cameraPresets: Record<CameraPreset, CameraPresetConfig>;
  camKeyframes: CustomCameraKeyframe[];
  vmdCameraAdapt?: VmdCameraAdaptConfig;
  floorGrounding?: FloorGroundingConfig;
  perfMode: PerformanceMode;
  audioVolume: number;
  audioMuted: boolean;
  audioOffset: number;
  lipSync: boolean;
  studioBeatEnabled: boolean;
  eyeTracking: boolean;
  autoBlink: boolean;
  exportQuality: VideoExportQuality;
  transparentSnapshot: boolean;
  showFreeViewHud: boolean;
  showFloatingPause: boolean;
  activeTab?: DockTab;
  dockCollapsed?: boolean;
  playbackSpeed?: number;
  loopPlayback?: boolean;
  uiSettings: UiHudSettings;
  stageConfig?: StageAdvancedConfig;
  crowdConfig?: CrowdSilhouetteConfig;
  experimentalSettings?: ExperimentalSettings;
  resolutionPreset?: ResolutionPreset;
  customResolutionScale?: number;
  customTargetFps?: number;
  autoLoadSettings?: AutoLoadResourcesSettings;
  advancedRender?: AdvancedRenderConfig;
  zipExportConfig?: ZipExportConfig;
}

export interface AutoLoadResourcesSettings {
  enabled: boolean;               // 1. Master toggle: Auto-load previous resources on startup
  autoLoadModels: boolean;        // 2. Restore previous PMX/PMD models
  modelLoadMode: 'replace' | 'add'; // 3. Replace default character or Auto-Add alongside cast
  maxAutoModels: number;          // 4. Max previous models to restore (1 - 4)
  autoLoadDanceVmd: boolean;      // 5. Restore previous Dance Motion (.vmd)
  autoLoadCameraVmd: boolean;     // 6. Restore previous Camera Motion (.vmd)
  autoLoadAudio: boolean;         // 7. Restore previous Audio track (.mp3/.wav)
  autoLoadStageProp: boolean;     // 8. Restore previous 3D Stage Prop
  autoLoadStageVmd: boolean;      // 9. Restore previous Stage Animation/Light VMD
  autoPlayOnRestore: boolean;     // 10. Auto-play playback after restoring resources
  applySavedPoseOnRestore: boolean; // 11. Auto-apply saved body proportions & pose overrides
  startupDelayMs: number;         // 12. Startup delay before loading heavy assets on phone (0 - 2000ms)
  maxAssetSizeMb: number;         // 13. Mobile RAM safety cap per cached asset (10 - 300 MB)
  fastParallelLoad: boolean;      // 14. Parallel decode vs staggered frame-yielding mobile mode
}

export interface LastUsedResourcesSnapshot {
  version: number;
  updatedAt: number;
  modelCacheIds: string[];
  danceVmdCacheId: string | null;
  cameraVmdCacheId: string | null;
  audioCacheId: string | null;
  stagePropCacheId: string | null;
  stageVmdCacheId: string | null;
}

export interface FullStudioSettingsBackup extends UserPhysicsVault {
  studioSettings: StudioAppSettings;
}

export interface BonePoseOffset {
  rx: number;
  ry: number;
  rz: number;
}

export interface PMXIKLink {
  index: number;
  enabled?: boolean;
  limitation?: THREE.Vector3;
  rotationMin?: THREE.Vector3;
  rotationMax?: THREE.Vector3;
}

export interface PMXIKData {
  target: number;
  effector: number;
  iteration: number;
  maxAngle: number;
  links: PMXIKLink[];
}

export interface PMXGrantData {
  boneIndex: number;
  parentIndex: number;
  ratio: number;
  grantRotation: boolean;
  grantTranslation: boolean;
  localGrant?: boolean;
  layer?: number;
}

export interface ModelPartInfo {
  id: string;
  materialIndex: number;
  meshIndex: number;
  rawName: string;
  name: string;
  category: 'clothing' | 'hair' | 'accessory' | 'body' | 'face';
  materialRole?: MaterialRole;
  visible: boolean;
}

export interface ModelAnatomyBounds {
  minY: number;
  chestCenterY: number;
  chestMaxY: number;
  chestCenterZ: number;
  chestHalfX: number;
  waistY: number;
  hipCenterY: number;
  hipCenterZ: number;
  hipHalfX: number;
  thighTopY: number;
  kneeY: number;
  thighHalfX: number;
  thighCenterZ: number;
}

export interface BodyProportions {
  boobSize: number;         // 0.50 to 2.20, default 1.0
  boobProjection?: number;  // 0.60 to 1.80, default 1.0 (forward breast depth only)
  boobSpacing?: number;     // 0.70 to 1.40, default 1.0 (inner/outer gap)
  boobDrop?: number;        // -0.05 to 0.06, default 0.0 (downward gravity settle)
  chestUpperCutoff?: number; // 0.55 to 1.15, default 0.85 (protects upper chest/neck/chin)
  assSize: number;          // 0.50 to 2.20, default 1.0
  assLift?: number;         // -0.05 to 0.06, default 0.0
  waistSize?: number;       // 0.72 to 1.25, default 1.0
  hipWidth?: number;        // 0.75 to 1.45, default 1.0
  thighSize: number;        // 0.50 to 2.00, default 1.0
  outfitClearance?: number; // 0.50 to 2.50, default 1.0 (Air cushion clearance)
  hideInnerBody?: boolean;  // Method 2: Mask skin under clothes (true = invisible inner body)
}

export interface SavedModelState {
  key: string; // cacheId or builtin:<variant> or name:<name>
  modelName: string;
  proportions: BodyProportions;
  partVisibility: Record<string, boolean>;
  poseOverrides: Record<string, BonePoseOffset>;
  morphOverrides: Record<string, number>;
  posX: number;
  posY?: number;
  posZ: number;
  rotationY: number;
  scale?: number;
  visible?: boolean;
  shaderId?: ShaderId;
  shaderParams?: ShaderParams;
  backdrop?: StageBackdrop;
  zzzPhysics?: ZZZPhysicsConfig;
  secondJigglePhysics?: SecondJiggleConfig;
  pmxBulletPhysics?: PMXBulletPhysicsConfig;
  physicsEngineMode?: PhysicsEngineMode;
  advancedRender?: AdvancedRenderConfig;
  materialOverrides?: Record<number, MaterialSlotOverride>;
  floorGrounding?: FloorGroundingConfig;
  savedAt: number;
}

export interface SceneCharacterSummary {
  id: string;
  name: string;
  source: 'builtin' | 'pmx' | 'pmd' | 'x';
  saveKey: string;
  posX: number;
  posY: number;
  posZ: number;
  rotationY: number;
  scale: number;
  visible: boolean;
  vertexCount: number;
  triangleCount: number;
  boneCount: number;
  proportions: BodyProportions;
}

export type StageInteractionMode = 'jiggle' | 'move_xz' | 'rotate_y';

export type CastFormation = 'solo' | 'duo' | 'trio_v' | 'lineup' | 'circle';

export type ExtendedPosePreset = 'idle' | 'model_pose' | 'hip_sway' | 'sit' | 'jump' | 't_pose';

export type MorphQuickPreset = 'smile' | 'wink' | 'surprised' | 'shy' | 'neutral';

export type LightPresetTint = 'warm' | 'daylight' | 'cyan' | 'magenta' | 'sunset';

export type BuiltinMotionPreset = 'model_walk';

export interface PMXMaterialMeta {
  index: number;
  name: string;
  diffuse: [number, number, number, number];
  specular: [number, number, number];
  specularPower: number;
  ambient: [number, number, number];
  edgeColor: [number, number, number, number];
  edgeSize: number;
  sphereMode: 0 | 1 | 2 | 3;
  hasTexture: boolean;
  hasSphereMap: boolean;
  isAutoLuminous: boolean;
  hasNeonHint: boolean;
  emissive: [number, number, number];
}

export type PMXMorphType = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface PMXGroupMorphOffset {
  morphIndex: number;
  ratio: number;
}

export interface PMXBoneMorphOffset {
  boneIndex: number;
  translation: [number, number, number];
  rotation: [number, number, number, number];
}

export interface PMXMaterialMorphOffset {
  materialIndex: number; // -1 applies to all materials
  op: 0 | 1; // 0 = Mul, 1 = Add
  diffuse: [number, number, number, number];
  specular: [number, number, number];
  specularPower: number;
  ambient: [number, number, number];
  edgeColor: [number, number, number, number];
  edgeSize: number;
  texCoef: [number, number, number, number];
  sphereCoef: [number, number, number, number];
  toonCoef: [number, number, number, number];
}

export interface PMXUVMorphOffset {
  vertexIndex: number;
  uvDelta: [number, number, number, number];
}

export interface PMXMorphDef {
  index: number;
  name: string;
  englishName: string;
  panel: number;
  type: PMXMorphType;
  vertexMorphIndex?: number; // Index into geometry.morphAttributes.position when type === 1
  groupOffsets?: PMXGroupMorphOffset[];
  boneOffsets?: PMXBoneMorphOffset[];
  materialOffsets?: PMXMaterialMorphOffset[];
  uvOffsets?: PMXUVMorphOffset[];
}

export interface PMXRigidBodyData {
  index: number;
  name: string;
  englishName: string;
  boneIndex: number;
  group: number;
  collisionMask: number;
  shapeType: 0 | 1 | 2; // 0 = Sphere, 1 = Box, 2 = Capsule
  size: [number, number, number];
  position: [number, number, number];
  rotation: [number, number, number];
  mass: number;
  linearDamping: number;
  angularDamping: number;
  restitution: number;
  friction: number;
  physicsMode: 0 | 1 | 2; // 0 = FollowBone, 1 = Physics, 2 = Physics + BoneAlignment
}

export interface PMXJointData {
  index: number;
  name: string;
  englishName: string;
  type: number;
  rigidBodyA: number;
  rigidBodyB: number;
  position: [number, number, number];
  rotation: [number, number, number];
  linearLowerLimit: [number, number, number];
  linearUpperLimit: [number, number, number];
  angularLowerLimit: [number, number, number];
  angularUpperLimit: [number, number, number];
  linearSpring: [number, number, number];
  angularSpring: [number, number, number];
}

export interface LoadedMMDModel {
  id: string;
  name: string;
  source: 'builtin' | 'pmx' | 'pmd' | 'x';
  builtinVariant?: 'aria_idol' | 'luna_cyber';
  cacheId?: string;
  root: THREE.Group;
  skinnedMeshes: THREE.SkinnedMesh[];
  bones: THREE.Bone[];
  boneNames: string[];
  morphNames: string[];
  materialMetas?: PMXMaterialMeta[];
  pmxMorphs?: PMXMorphDef[];
  pmxRigidBodies?: PMXRigidBodyData[];
  pmxJoints?: PMXJointData[];
  parts: ModelPartInfo[];
  iks: PMXIKData[];
  grants: PMXGrantData[];
  movableBones: Set<THREE.Bone>;
  vertexCount: number;
  triangleCount: number;
  materialCount: number;
  chestCenterY: number;
  hipCenterY: number;
  modelHeight: number;
  baseY: number;
  anatomy: ModelAnatomyBounds;
  originalMaterials: Map<THREE.Material, {
    color: THREE.Color;
    map: THREE.Texture | null;
    emissive: THREE.Color;
    transparent: boolean;
    opacity: number;
    alphaTest: number;
    side: THREE.Side;
    roughness: number;
    metalness: number;
  }>;
}

export interface VMDBoneKeyframe {
  boneName: string;
  frame: number;
  position: [number, number, number];
  quaternion: [number, number, number, number];
  /** Optional 16-byte VMD Bezier curve table [X_x1..R_x1, X_y1..R_y1, X_x2..R_x2, X_y2..R_y2] */
  interp?: number[];
}

export interface VMDMorphKeyframe {
  morphName: string;
  frame: number;
  weight: number;
}

export interface VMDCameraKeyframe {
  frame: number;
  distance: number;
  position: [number, number, number];
  rotation: [number, number, number];
  fov: number;
  perspective: boolean;
  /** Optional 24-byte VMD camera Bezier curve table [x1,x2,y1,y2] x 6 channels (X,Y,Z,Rot,Dist,FOV) */
  interp?: number[];
}

export interface VMDLightKeyframe {
  frame: number;
  color: [number, number, number];
  direction: [number, number, number];
}

export interface ParsedVMD {
  id: string;
  name: string;
  modelName: string;
  cacheId?: string;
  builtinPreset?: BuiltinMotionPreset;
  duration: number;
  boneFrames: Map<string, VMDBoneKeyframe[]>;
  morphFrames: Map<string, VMDMorphKeyframe[]>;
  cameraFrames: VMDCameraKeyframe[];
  lightFrames?: VMDLightKeyframe[];
  ikEnableFrames?: Map<string, { frame: number; enabled: boolean }[]>;
  hasCamera: boolean;
  hasLight?: boolean;
  hasFootIKMotion: boolean;
}

export interface ImportedAudioTrack {
  id: string;
  name: string;
  url: string;
  duration: number;
  isProcedural?: boolean;
}

export interface CachedAssetEntry {
  id: string;
  name: string;
  kind: 'model' | 'motion' | 'audio' | 'stage' | 'stage_vmd';
  sizeBytes: number;
  createdAt: number;
}

export type DockTab =
  | 'import'
  | 'resource_editor'
  | 'stages'
  | 'physics'
  | 'motion'
  | 'shaders'
  | 'rendering'
  | 'export'
  | 'experimental'
  | 'ui';

export type UiThemePresetId =
  | 'obsidian_metallic'
  | 'titanium_chrome'
  | 'stealth_graphite'
  | 'platinum_ice'
  | 'carbon_matte'
  | 'cyber_neon'
  | 'crystal_clear'
  | 'obsidian_glass'
  | 'sakura_glow'
  | 'stealth_minimal'
  | 'synthwave_magenta'
  | 'acid_matrix'
  | 'solar_flare'
  | 'plasma_ultraviolet'
  | 'crimson_sith'
  | 'ocean_aqua';

/**
 * Animated neon line modes for panel borders and UI frames.
 */
export type NeonAnimStyle =
  | 'laser_orbit'       // Rotating dual-photon beam tracing the panel perimeter
  | 'electric_sweep'     // Sweeping high-speed laser ray across borders & dividers
  | 'breathe_pulse'      // Harmonic breathing luminescence
  | 'cyber_strobe'       // Sci-fi high-energy rhythmic strobe
  | 'chroma_cycle'       // Continuous dynamic spectrum hue flow
  | 'solid_radiant';     // Pure steady hyper-bright neon wire

/**
 * Mobile GPU rendering profile for neon animations.
 */
export type NeonPerformanceMode = 'turbo_gpu' | 'ultra_fx';

export type WindowSnapMode =
  | 'free'
  | 'top_right'
  | 'top_left'
  | 'bottom_right'
  | 'bottom_left'
  | 'bottom_sheet';

export type ZipArchivePrefix = 'mmd-studio' | 'mmd-mobile' | 'mmd-release' | 'mmd-backup';

export interface ZipExportConfig {
  // 12 adjustable Source Code & APK ZIP Extractor properties
  compressionLevel: number;           // 01: 0 (fast store) - 9 (max deflate)
  includeCompiledApkRoot: boolean;    // 02: Bundle FreeWebToAPK compiled root files
  includeSourceFolder: boolean;       // 03: Bundle editable source/ folder
  includeAssets: boolean;             // 04: Bundle image textures & public assets
  includeDocs: boolean;               // 05: Bundle docs/ & README/FEATURE_MANIFEST
  includeServerFiles: boolean;        // 06: Bundle server.ts & root build configs
  includeStageShaders: boolean;       // 07: Include full Shader/PostFX/Render submodules in packs
  customArchivePrefix: ZipArchivePrefix; // 08: Output ZIP filename prefix
  timestampFilenames: boolean;        // 09: Append unix timestamp to ZIP filename
  platformMode: 'UNIX' | 'DOS';       // 10: ZIP file attribute platform mode
  preferLiveServerSource: boolean;    // 11: Fetch live source from /source-archive.json in dev
  autoExportCurrentSettings: boolean; // 12: Include live studio-settings-snapshot.json in source/
}

/**
 * Full configuration for UI theme, glowing lines, color changer, phone ergonomics, and moveable window.
 * Contains over 30 adjustable properties for deep customization.
 */
export interface UiHudSettings {
  // Preset identifier
  presetId: UiThemePresetId;

  // Typography & Readability
  textColor: string;          // Main text hex color
  textGlow: number;           // Neon text emission intensity (0.0 - 3.0)
  textShadowDepth: number;    // Dark contrast drop-shadow depth (0.0 - 2.0)

  // Primary & Secondary Neon Line Colors
  accentColor: string;        // Primary neon border & accent line hex color
  secondaryColor: string;     // Secondary accent line & gradient flow hex color
  neonGlowColor: string;      // Dedicated outer bloom & atmospheric halo hex color

  // Neon Line Glowing Properties
  neonStrength: number;       // Glow intensity multiplier (0.0 - 4.0)
  neonLineSpread: number;     // Glow diffusion & bloom radius in px (2 - 36)
  neonBorderWidth: number;    // Neon line border thickness in px (0.5 - 5.0)
  borderOpacity: number;      // Neon line core base opacity (0.1 - 1.0)

  // Animation Controls
  neonPulseEnabled: boolean;  // Master toggle for glowing line animations
  neonAnimStyle: NeonAnimStyle; // Active animation style mode
  neonPulseSpeed: number;     // Animation cycle speed multiplier (0.2 - 3.5)
  neonPulseDepth: number;     // Breathing pulse depth amplitude (0.1 - 1.0)
  neonDualColorMix: boolean;  // Two-tone gradient flow along laser lines
  neonChromaSpeed: number;    // Hue rotation speed for chroma_cycle mode (0.2 - 3.0)

  // Cyber Line Detailing
  neonCornerGlow: number;     // Corner bracket notch size in px (0 - 24)
  neonLineCornerAccent: boolean; // Show cyber corner brackets on panels
  neonLaserBarHeight: number; // Divider laser line thickness in px (1 - 8)
  neonOrbitIntensity: number; // Orbiting photon tracer brightness (0.0 - 2.5)

  // Surface & Backing Plates
  panelBgOpacity: number;     // Glass backdrop opacity (0.0 - 0.95)
  panelBgColor: string;       // Glass backdrop tint hex color
  panelBlur: number;          // Backdrop blur (0 for maximum 60fps mobile GPU speed)
  panelRadius: number;        // Panel & card corner curvature radius in px (0 - 24)

  // Phone & Layout Ergonomics
  hudScale: number;           // Scale multiplier for HUD badges on mobile (0.70 - 1.30)
  floatingPauseOpacity: number; // Transparency of floating controls
  neonPerformanceMode: NeonPerformanceMode; // Mobile GPU performance mode
  showTopStats: boolean;      // Show top performance statistics

  // Moveable UI Settings Window (12 adjustable properties)
  windowDraggable?: boolean;       // 01: Allow dragging UI Settings window
  windowPosX?: number;             // 02: Saved X coordinate (-1 = auto from anchor)
  windowPosY?: number;             // 03: Saved Y coordinate (-1 = auto from anchor)
  windowScale?: number;            // 04: Window scale multiplier (0.50 - 1.10)
  windowWidthPx?: number;          // 05: Window width in px (250 - 400)
  windowMaxHeightPct?: number;     // 06: Window max height % of screen (28 - 90)
  windowSnapMode?: WindowSnapMode; // 07: Quick anchor preset or free floating
  windowEdgeSnap?: boolean;        // 08: Magnetic snap near screen edges
  windowEdgeSnapMargin?: number;   // 09: Magnetic snap distance in px (4 - 32)
  windowDragOpacity?: number;      // 10: Translucent opacity while dragging (0.35 - 1.0)
  windowDragHeaderOnly?: boolean;  // 11: Drag strictly from title header vs panel frame
  windowCompactMode?: boolean;     // 12: Compact slim layout to reduce view obstruction

  // Quick Action HUD & Fullscreen Bar (12 adjustable properties)
  quickHudVisible?: boolean;         // 01: Master visibility for quick action stack
  quickFullscreenBtn?: boolean;      // 02: Show Fullscreen button above Love
  quickBounceBtn?: boolean;          // 03: Show Jiggle Bounce Love button
  quickCameraModeBtn?: boolean;      // 04: Show 360/M/C/V camera mode cycle button
  quickResetCamBtn?: boolean;        // 05: Show Reset Camera button
  quickFullscreenHideUi?: boolean;   // 06: Hide HUD/Dock automatically in Fullscreen
  quickFullscreenAutoZen?: boolean;  // 07: Fall back to cinema hide-UI if native fullscreen blocked
  quickHudSide?: 'left' | 'right';   // 08: Thumb-edge anchor side (left or right)
  quickHudIconScale?: number;        // 09: Icon size multiplier (0.75 - 1.45)
  quickHudButtonGap?: number;        // 10: Vertical spacing between quick buttons in px (4 - 20)
  quickHudBottomOffset?: number;     // 11: Extra bottom clearance in px (0 - 120)
  quickHudOpacity?: number;          // 12: Quick stack opacity (0.35 - 1.0)
}

export type StageBackdrop =
  | 'idol_concert'
  | 'cyberpunk_arena'
  | 'sakura_shrine'
  | 'obsidian'
  | 'studio_grid'
  | 'midnight_cyclorama'
  | 'transparent_dark'
  | 'vanilla_normal'
  | 'sakura_dream'
  | 'butterfly_fairy'
  | 'crystal_prism'
  | 'aurora_borealis'
  | 'sunset_idol'
  | 'midnight_galaxy'
  | 'nothing_at_all'
  | 'neon_light';

export type StageFloorPattern = 'clean' | 'grid' | 'hearts' | 'stars';

export interface StageProperties {
  floorAmbient: number;         // 0.03 to 0.55
  spotlightIntensity: number;   // 0.0 to 2.2
  neonGlow: number;             // 0.0 to 2.2
  skyBrightness: number;        // 0.0 to 2.0
  skyRotationSpeed: number;     // 0.0 to 2.0
  particleDensity: number;      // 0.0 to 1.0
  particleSpeed: number;        // 0.1 to 2.5
  particleSize: number;         // 0.4 to 2.4
  fogDensity: number;           // 0.0 to 1.5
  fogSpeed: number;             // 0.0 to 2.5
  stageScale: number;           // 0.75 to 1.35
  propsVisible: boolean;
  floorPattern: StageFloorPattern;
  customTintEnabled: boolean;
  customNeonColor: string;
  outlineGrooveEnabled: boolean;
  outlineGrooveSpeed: number;
  outlineGrooveDensity: number;
  outlineGrooveSize: number;
  outlineGrooveBloom: number;
  outlineGrooveFireMix: number;
}

export const DEFAULT_STAGE_PROPERTIES: StageProperties = {
  floorAmbient: 0.14,
  spotlightIntensity: 1.15,
  neonGlow: 1.0,
  skyBrightness: 1.0,
  skyRotationSpeed: 0.45,
  particleDensity: 1.0,
  particleSpeed: 1.0,
  particleSize: 1.0,
  fogDensity: 0.65,
  fogSpeed: 1.0,
  stageScale: 1.0,
  propsVisible: true,
  floorPattern: 'clean',
  customTintEnabled: false,
  customNeonColor: '#ff2e74',
  outlineGrooveEnabled: true,
  outlineGrooveSpeed: 1.0,
  outlineGrooveDensity: 1.0,
  outlineGrooveSize: 1.0,
  outlineGrooveBloom: 1.25,
  outlineGrooveFireMix: 0.72,
};

export type StageParticleMode = 'sakura' | 'neon_embers' | 'confetti' | 'none';

export interface StageEnvironmentSettings {
  backdrop: StageBackdrop;
  particles: StageParticleMode;
  audioReactiveLights: boolean;
  floorMirror: boolean;
  windStrength: number;
  windDirection: number;
  autoDirectorCamera: boolean;
}

export interface GazeAndExpressionSettings {
  eyeTracking: boolean;
  autoBlink: boolean;
  spontaneousSmile: boolean;
  manualSmileWeight: number;
  manualWink: boolean;
  manualBlush: number;
}

export type CameraViewMode = 'free360' | 'vmd';

export type CameraPreset =
  | 'front'
  | 'back'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'ass'
  | 'boob'
  | 'under';

export interface CameraPresetConfig {
  id: CameraPreset;
  label: string;
  yawDeg: number;
  pitchDeg: number;
  distance: number;
  targetYFrac: number;
  targetOffsetX: number;
  fov: number;
}

export type CameraCreatorMode = 'simple' | 'advanced';

export type CameraKeyframeCurve = 'smooth' | 'linear' | 'ease_in_out' | 'snap';

export interface CustomCameraKeyframe {
  id: string;
  frame: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  distance: number;
  targetYFrac: number;
  targetOffsetX: number;
  fov: number;
  curve: CameraKeyframeCurve;
  presetTag?: CameraPreset;
}

export type AutoCenterMode = 'off' | 'active' | 'all';

export type PerformanceMode = 'helio_60fps' | 'native_max';

export interface StageRenderStats {
  fps: number;
  activeModelName: string;
  activeVertices: number;
  activeTriangles: number;
  sceneVertices: number;
  sceneTriangles: number;
  renderedTriangles: number;
  drawCalls: number;
  visibleModelCount: number;
  totalModelCount: number;
  activeBones: number;
  totalCastBones: number;
  springBones: number;
  ikChains: number;
  ikIterations: number;
  grantBones: number;
  movableBones: number;
  materialCount: number;
  morphCount: number;
  pixelRatio: number;
  isSoftwareGl: boolean;
  shadowsEnabled: boolean;
  showSkeleton: boolean;
  physicsFrozen: boolean;
  physicsEngineMode: PhysicsEngineMode;
  pmxBulletStats?: { total: number; dynamic: number; kinematic: number; joints: number };
  shaderId: ShaderId;
  perfMode: PerformanceMode;
}

export type StageParticleType = 'love' | 'sakura' | 'ice' | 'fire' | 'star' | 'ember' | 'bubble';

export type StageFloorShape = 'square' | 'triangle' | 'circle' | 'hexagon' | 'octagon';

export type StageFloorType = 'office' | 'mosaic' | 'white' | 'grid' | 'mirror';

export type ModularStageVariant =
  | 'classic_room'
  | 'neon_catwalk'
  | 'halo_arena'
  | 'prism_shrine'
  | 'skydeck_monolith';

export interface StageThemeConfig {
  themeId: number;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  floorColor: string;
  fogColor: string;
  particleType: StageParticleType;
  particleSize: number;
  particleSpeed: number;
  particleGlow: number;
}

export interface StageAutoLuminousConfig {
  // 20 adjustable PC MMD Stage AutoLuminous, Lighting, Color Fidelity, Grounding & Morph controls
  enabled: boolean;             // 01: Master AutoLuminous HDR glow switch
  intensity: number;            // 02: 0.0 - 4.0 HDR radiance gain
  powerThreshold: number;       // 03: 10 - 150 Specular power threshold (PC MMD standard = 100)
  powerCurve: number;           // 04: 0.4 - 2.5 Specular ramp steepness curve
  saturation: number;           // 05: 0.5 - 2.0 Neon chroma saturation boost
  ambientBoost: number;         // 06: 0.0 - 2.5 PMX ambient RGB lift
  diffuseTintMix: number;       // 07: 0.0 - 1.5 PMX diffuse color tint blend
  sphereMapStrength: number;    // 08: 0.0 - 2.0 MMD .spa/.sph reflection map strength
  toonShadowLift: number;       // 09: 0.0 - 1.0 Soft ambient lift inside stage shadows
  stageExposure: number;        // 10: 0.3 - 2.5 Imported stage overall exposure
  stageMorphSpeed: number;      // 11: 0.25 - 3.0 Stage Material/Bone/Vertex morph speed
  vmdLightStrength: number;     // 12: 0.0 - 2.0 Stage/Motion VMD Light track influence
  stageShadowReceive: boolean;  // 13: Receive directional shadow on stage surfaces
  fallbackNeonDetect: boolean;  // 14: Auto-detect neon/LED materials when specPower <= 100
  stageScale: number;           // 15: 0.25 - 2.5 Imported stage user scale multiplier
  stageOffsetY: number;         // 16: -3.0 - 3.0 Imported stage vertical height trim (m)
  preserveOriginalColors: boolean; // 17: Protect imported stage from Kawaii/Character light & fog color tinting
  neutralLightBalance: number;  // 18: 0.0 - 1.5 White PC MMD stage lighting vs character light tint balance
  xEmissiveFidelity: number;    // 19: 0.0 - 1.5 Soft self-lit emissive balance on standard .x/.pmx stages
  doubleSidedStage: boolean;    // 20: Render both front and back faces on custom stage meshes
}

export interface StageFloorReflectionConfig {
  // 15 adjustable PC MMD WorkingFloor planar reflection & proxy suppression properties
  enabled: boolean;              // 01: Master PC MMD planar floor reflection switch
  opacity: number;               // 02: 0.05 - 0.95 Mirror blend strength over stage floor
  fresnelPower: number;          // 03: 0.0 - 4.0 Grazing angle Fresnel curve
  heightFade: number;            // 04: 0.3 - 6.0 Vertical height falloff from floor (meters)
  blurRadius: number;            // 05: 0.0 - 2.5 Soft 4-tap WorkingFloor reflection blur
  tintColor: string;             // 06: Mirror tint color (#ffffff = true reflection)
  brightness: number;            // 07: 0.3 - 2.0 Reflection luminance gain
  saturation: number;            // 08: 0.0 - 2.0 Reflection chroma saturation
  floorOffsetY: number;          // 09: -0.25 - 0.25 Vertical reflector offset above floor (m)
  autoMatchStageFloor: boolean;  // 10: Auto-match reflector height & radius to loaded stage
  reflectionRadius: number;      // 11: 3.0 - 28.0 Coverage radius (meters)
  edgeFeather: number;           // 12: 0.02 - 0.85 Smooth radial outer edge fade
  resolutionScale: number;       // 13: 0.20 - 1.00 Reflection RT scale (mobile GPU friendly)
  halfRateMobile: boolean;       // 14: Render mirror at 1/2 rate on phones for steady FPS
  hideMirrorProxyQuads: boolean; // 15: Auto-hide WorkingFloor / Mirror / Dummy white quads
}

export interface StageAdvancedConfig {
  stageMode?: 'kawaii360' | 'modular';
  modularVariant?: ModularStageVariant;
  kawaiiBackdrop?: StageBackdrop;
  kawaiiFloorFog?: boolean;
  kawaiiProperties?: StageProperties;
  stageAutoLuminous?: StageAutoLuminousConfig;
  floorReflection?: StageFloorReflectionConfig;
  floorEnabled: boolean;
  ceilingEnabled: boolean;
  wallEnabled: boolean;
  floorShape: StageFloorShape;
  floorType: StageFloorType;
  floorSize: number;
  wallHeight: number;
  ceilingHeight: number;
  wallOpacity: number;
  ceilingOpacity: number;
  reflectiveReflection: number;
  neonOutlines: boolean;
  outlineIntensity: number;
  grooveFog: boolean;
  fogDensity: number;
  themeIndex: number;
  customColorsEnabled: boolean;
  primaryColor: string;
  secondaryColor: string;
  floorColor: string;
  fogColor: string;
  particleTypeOverride: 'auto' | StageParticleType;
  particleSize: number;
  particleSpeed: number;
  particleGlow: number;
  particleCount: number;
}

export interface CrowdSilhouetteConfig {
  enabled: boolean;
  outlineNeonOnly: boolean;
  backgroundOpacity: number;
  count: number;
  cheerSpeed: number;
}

export type EffectTargetScope = 'scene' | 'model' | 'body_part' | 'stage_floor';

export type ExperimentalBodyPart = 'all' | 'chest' | 'ass' | 'thighs' | 'head';

export interface ExperimentalSettings {
  autoOptimizeHighPoly: boolean;
  bloomEnabled: boolean;
  bloomIntensity: number;
  bloomRadius: number;
  bloomThreshold: number;
  bloomSoftKnee: number;
  bloomClamp: number;
  bloomSaturation: number;
  bloomScatterMix: number;
  bloomFloorReaction: number;
  bloomModelPreserve: number;
  bloomTintMix: number;
  bloomTint: string;
  bloomTarget: EffectTargetScope;
  bloomBodyPart?: ExperimentalBodyPart;
  motionBlurEnabled: boolean;
  motionBlurStrength: number;
  motionBlurTarget: EffectTargetScope;
  motionBlurBodyPart?: ExperimentalBodyPart;
  stageShaderApplier: boolean;
}

export type ResolutionPreset =
  | 'custom'
  | '1080p_60'
  | '1080p_30'
  | '720p_60'
  | '720p_30'
  | 'native_60'
  | 'native_30'
  | 'true_native_25'
  | 'true_native_30'
  | 'true_native_35'
  | 'true_native_40'
  | 'true_native_45'
  | 'true_native_60';

export interface JigglePhysicsSample {
  chestDispLMagMm: number;
  chestDispRMagMm: number;
  chestAvgXMm: number;
  chestAvgYMm: number;
  chestAvgZMm: number;
  chestBonePitchRad: number;
  chestVelMag: number;
  gluteDispLMagMm: number;
  gluteDispRMagMm: number;
  gluteAvgYMm: number;
  gluteAvgZMm: number;
  gluteVelMag: number;
  thighDispMagMm: number;
  hasChestBones: boolean;
  hasHipBones: boolean;
}

