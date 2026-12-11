import {
  AutoCenterMode,
  AutoLoadResourcesSettings,
  CameraPreset,
  CameraPresetConfig,
  CameraViewMode,
  CrowdSilhouetteConfig,
  CustomCameraKeyframe,
  DEFAULT_STAGE_PROPERTIES,
  DockTab,
  EffectTargetScope,
  ExperimentalBodyPart,
  ExperimentalSettings,
  FloorGroundingConfig,
  FullStudioSettingsBackup,
  LastUsedResourcesSnapshot,
  ModularStageVariant,
  PerformanceMode,
  PhysicsEngineMode,
  PMXBulletPhysicsConfig,
  ResolutionPreset,
  SecondJiggleConfig,
  SecondJiggleCustomPreset,
  ShaderId,
  ShaderParams,
  StageAdvancedConfig,
  StageAutoLuminousConfig,
  StageBackdrop,
  StageFloorPattern,
  StageFloorReflectionConfig,
  StageFloorShape,
  StageFloorType,
  StageParticleType,
  StageProperties,
  StudioAppSettings,
  UserPhysicsVault,
  VideoExportQuality,
  ZipArchivePrefix,
  ZipExportConfig,
  ZZZCustomPreset,
  ZZZPhysicsConfig,
} from '../types';
import {
  DEFAULT_CROWD_CONFIG,
  DEFAULT_EXPERIMENTAL_SETTINGS,
  DEFAULT_FLOOR_GROUNDING_CONFIG,
  DEFAULT_STAGE_ADVANCED_CONFIG,
  DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG,
  DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG,
  sanitizeFloorGroundingConfig,
} from './StageThemes';
import { loadUserVaultRecord, saveUserVaultRecord } from './AssetCache';
import {
  CAMERA_PRESET_ORDER,
  DEFAULT_CAMERA_PRESETS,
  loadSavedCameraPresets,
  saveCameraPresets,
} from './CameraPresets';
import {
  createDefaultShaderSettingsMap,
  DEFAULT_PER_SHADER_PARAMS,
  SHADER_PRESETS,
} from './ShaderLibrary';
import {
  DEFAULT_ZZZ_CONFIG,
  loadSavedCustomZZZPresets,
  loadSavedZZZPhysics,
  sanitizeZZZPhysicsConfig,
  saveCustomZZZPresets,
  saveZZZPhysics,
} from './ZZZPhysicsEngine';
import {
  DEFAULT_SECOND_CONFIG,
  loadSavedCustomSecondPresets,
  loadSavedSecondPhysics,
  sanitizeSecondPhysicsConfig,
  saveCustomSecondPresets,
  saveSecondPhysics,
} from './SecondJigglePhysicsEngine';
import {
  DEFAULT_PMX_BULLET_CONFIG,
  sanitizePMXBulletConfig,
} from './PMXBulletPhysicsEngine';
import { DEFAULT_UI_HUD_SETTINGS, sanitizeUiHudSettings } from './UiTheme';
import { DEFAULT_VMD_CAMERA_ADAPT_CONFIG, sanitizeVmdCameraAdaptConfig } from './VMDParser';
import {
  createDefaultAdvancedRenderConfig,
  sanitizeAdvancedRenderConfig,
} from './AdvancedRenderConfig';

const VAULT_LOCAL_KEY = 'mmd_studio_user_vault_v1';
const VAULT_IDB_RECORD_ID = 'physics_vault_v1';
const ENGINE_MODE_LOCAL_KEY = 'mmd_studio_physics_engine_mode_v1';
const PMX_BULLET_LOCAL_KEY = 'mmd_studio_pmx_bullet_v1';
const APP_SETTINGS_LOCAL_KEY = 'mmd_studio_app_settings_v1';
const APP_SETTINGS_IDB_RECORD_ID = 'studio_app_settings_v1';
const LAST_RESOURCES_LOCAL_KEY = 'mmd_studio_last_resources_v1';
const LAST_RESOURCES_IDB_RECORD_ID = 'last_resources_v1';

export const DEFAULT_AUTO_LOAD_SETTINGS: AutoLoadResourcesSettings = {
  enabled: true,
  autoLoadModels: true,
  modelLoadMode: 'replace',
  maxAutoModels:
    typeof window !== 'undefined' &&
    (window.innerWidth < 820 || /Android|Mobile|Mali|Helio/i.test(navigator.userAgent))
      ? 2
      : 3,
  autoLoadDanceVmd: true,
  autoLoadCameraVmd: true,
  autoLoadAudio: true,
  autoLoadStageProp: true,
  autoLoadStageVmd: true,
  autoPlayOnRestore: true,
  applySavedPoseOnRestore: true,
  startupDelayMs: 150,
  maxAssetSizeMb: 120,
  fastParallelLoad: false,
};

export const DEFAULT_ZIP_EXPORT_CONFIG: ZipExportConfig = {
  compressionLevel: 6,
  includeCompiledApkRoot: true,
  includeSourceFolder: true,
  includeAssets: true,
  includeDocs: true,
  includeServerFiles: true,
  includeStageShaders: true,
  customArchivePrefix: 'mmd-studio',
  timestampFilenames: true,
  platformMode: 'UNIX',
  preferLiveServerSource: true,
  autoExportCurrentSettings: true,
};

let hadLocalVaultOnBoot: boolean | null = null;
let hadLocalStudioOnBoot: boolean | null = null;

export function loadSavedPmxBulletPhysics(): PMXBulletPhysicsConfig {
  try {
    const raw = localStorage.getItem(PMX_BULLET_LOCAL_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PMX_BULLET_CONFIG,
        parts: { ...DEFAULT_PMX_BULLET_CONFIG.parts },
      };
    }
    return sanitizePMXBulletConfig(JSON.parse(raw), DEFAULT_PMX_BULLET_CONFIG);
  } catch {
    return {
      ...DEFAULT_PMX_BULLET_CONFIG,
      parts: { ...DEFAULT_PMX_BULLET_CONFIG.parts },
    };
  }
}

export function loadInitialUserVault(): UserPhysicsVault {
  // Always read existing local keys so legacy setups never vanish on upgrade
  const legacyZzz = loadSavedZZZPhysics();
  const legacySecond = loadSavedSecondPhysics();
  const legacyPmxBullet = loadSavedPmxBulletPhysics();
  const legacyZzzPresets = loadSavedCustomZZZPresets();
  const legacySecondPresets = loadSavedCustomSecondPresets();
  let mode: PhysicsEngineMode = 'zzz_120fps';
  try {
    const rawMode = localStorage.getItem(ENGINE_MODE_LOCAL_KEY);
    if (rawMode === 'softbody_50' || rawMode === 'zzz_120fps' || rawMode === 'pmx_bullet') {
      mode = rawMode;
    }
  } catch {
    // ignore
  }

  try {
    const raw = localStorage.getItem(VAULT_LOCAL_KEY);
    if (hadLocalVaultOnBoot === null) {
      hadLocalVaultOnBoot = Boolean(raw);
    }
    if (!raw) {
      return {
        version: 1,
        updatedAt: Date.now(),
        physicsEngineMode: mode,
        zzzPhysics: legacyZzz,
        secondPhysics: legacySecond,
        pmxBulletPhysics: legacyPmxBullet,
        zzzCustomPresets: legacyZzzPresets,
        secondCustomPresets: legacySecondPresets,
      };
    }
    const parsed = JSON.parse(raw) as Partial<UserPhysicsVault>;
    return normalizeVault(parsed, {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      physicsEngineMode: mode,
      zzzPhysics: legacyZzz,
      secondPhysics: legacySecond,
      pmxBulletPhysics: legacyPmxBullet,
      zzzCustomPresets: legacyZzzPresets,
      secondCustomPresets: legacySecondPresets,
    });
  } catch {
    if (hadLocalVaultOnBoot === null) hadLocalVaultOnBoot = false;
    return {
      version: 1,
      updatedAt: Date.now(),
      physicsEngineMode: mode,
      zzzPhysics: legacyZzz,
      secondPhysics: legacySecond,
      pmxBulletPhysics: legacyPmxBullet,
      zzzCustomPresets: legacyZzzPresets,
      secondCustomPresets: legacySecondPresets,
    };
  }
}

export function normalizeVault(
  raw: Partial<UserPhysicsVault>,
  fallback: UserPhysicsVault
): UserPhysicsVault {
  const mode: PhysicsEngineMode =
    raw.physicsEngineMode === 'softbody_50' ||
    raw.physicsEngineMode === 'zzz_120fps' ||
    raw.physicsEngineMode === 'pmx_bullet'
      ? raw.physicsEngineMode
      : fallback.physicsEngineMode;

  const zzzPhysics = raw.zzzPhysics
    ? sanitizeZZZPhysicsConfig(raw.zzzPhysics, DEFAULT_ZZZ_CONFIG)
    : fallback.zzzPhysics;

  const secondPhysics = raw.secondPhysics
    ? sanitizeSecondPhysicsConfig(raw.secondPhysics, DEFAULT_SECOND_CONFIG)
    : fallback.secondPhysics;

  const pmxBulletPhysics = raw.pmxBulletPhysics
    ? sanitizePMXBulletConfig(raw.pmxBulletPhysics, DEFAULT_PMX_BULLET_CONFIG)
    : sanitizePMXBulletConfig(fallback.pmxBulletPhysics, DEFAULT_PMX_BULLET_CONFIG);

  const zzzCustomPresets: ZZZCustomPreset[] = Array.isArray(raw.zzzCustomPresets)
    ? raw.zzzCustomPresets
        .filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && x.config)
        .map((x) => ({
          ...x,
          config: sanitizeZZZPhysicsConfig(x.config),
        }))
    : fallback.zzzCustomPresets;

  const secondCustomPresets: SecondJiggleCustomPreset[] = Array.isArray(raw.secondCustomPresets)
    ? raw.secondCustomPresets
        .filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && x.config)
        .map((x) => ({
          ...x,
          config: sanitizeSecondPhysicsConfig(x.config),
        }))
    : fallback.secondCustomPresets;

  return {
    version: 1,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    physicsEngineMode: mode,
    zzzPhysics,
    secondPhysics,
    pmxBulletPhysics,
    zzzCustomPresets,
    secondCustomPresets,
  };
}

let pendingVaultLocalTimer: number | null = null;
let pendingVaultIdbTimer: number | null = null;
let latestPendingVault: UserPhysicsVault | null = null;
let latestVaultForIdb: UserPhysicsVault | null = null;

function flushVaultLocal(vault: UserPhysicsVault): void {
  try {
    localStorage.setItem(VAULT_LOCAL_KEY, JSON.stringify(vault));
    localStorage.setItem(ENGINE_MODE_LOCAL_KEY, vault.physicsEngineMode);
    if (vault.pmxBulletPhysics) {
      localStorage.setItem(PMX_BULLET_LOCAL_KEY, JSON.stringify(vault.pmxBulletPhysics));
    }
    saveZZZPhysics(vault.zzzPhysics);
    saveSecondPhysics(vault.secondPhysics);
    saveCustomZZZPresets(vault.zzzCustomPresets);
    saveCustomSecondPresets(vault.secondCustomPresets);
  } catch {
    // Ignore localStorage quota issues
  }
}

export function persistUserVault(vault: UserPhysicsVault, immediateIdb = false): void {
  ensureFlushListeners();
  const stamped: UserPhysicsVault = {
    ...vault,
    version: 1,
    updatedAt: vault.updatedAt || Date.now(),
  };

  latestPendingVault = stamped;
  latestVaultForIdb = stamped;

  if (pendingVaultLocalTimer !== null) {
    window.clearTimeout(pendingVaultLocalTimer);
    pendingVaultLocalTimer = null;
  }
  if (pendingVaultIdbTimer !== null) {
    window.clearTimeout(pendingVaultIdbTimer);
    pendingVaultIdbTimer = null;
  }

  if (immediateIdb) {
    flushVaultLocal(stamped);
    latestPendingVault = null;
    latestVaultForIdb = null;
    void saveUserVaultRecord(VAULT_IDB_RECORD_ID, stamped);
  } else {
    pendingVaultLocalTimer = window.setTimeout(() => {
      pendingVaultLocalTimer = null;
      if (latestPendingVault) {
        flushVaultLocal(latestPendingVault);
        latestPendingVault = null;
      }
    }, 60);
    pendingVaultIdbTimer = window.setTimeout(() => {
      pendingVaultIdbTimer = null;
      if (latestVaultForIdb) {
        const snap = latestVaultForIdb;
        latestVaultForIdb = null;
        void saveUserVaultRecord(VAULT_IDB_RECORD_ID, snap);
      }
    }, 180);
  }
}

export async function hydrateUserVaultFromIDB(
  currentVault: UserPhysicsVault
): Promise<UserPhysicsVault | null> {
  const idbVault = await loadUserVaultRecord<Partial<UserPhysicsVault>>(VAULT_IDB_RECORD_ID);
  if (!idbVault || typeof idbVault !== 'object') {
    // Seed IndexedDB copy immediately from localStorage so future browser updates cannot lose it
    void saveUserVaultRecord(VAULT_IDB_RECORD_ID, currentVault);
    return null;
  }
  const normalizedIdb = normalizeVault(idbVault, currentVault);
  // Restore from IndexedDB if boot localStorage had no vault record or IDB copy is strictly newer
  let hasLocalVault = hadLocalVaultOnBoot ?? false;
  if (hadLocalVaultOnBoot === null) {
    try {
      hasLocalVault = Boolean(localStorage.getItem(VAULT_LOCAL_KEY));
    } catch {
      hasLocalVault = false;
    }
  }

  if (!hasLocalVault || normalizedIdb.updatedAt > currentVault.updatedAt + 500) {
    flushVaultLocal(normalizedIdb);
    return normalizedIdb;
  }
  return null;
}

export function exportFullVaultBackupJson(vault: UserPhysicsVault): string {
  return JSON.stringify(
    {
      app: 'MMD Studio Physics Vault',
      exportedAt: new Date().toISOString(),
      ...vault,
    },
    null,
    2
  );
}

export function parseFullVaultBackupJson(
  rawText: string,
  fallback: UserPhysicsVault
): UserPhysicsVault {
  const parsed = JSON.parse(rawText) as Partial<UserPhysicsVault>;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Backup file is not a valid JSON object.');
  }
  const normalized = normalizeVault(parsed, fallback);
  normalized.updatedAt = Date.now();
  return normalized;
}

const VALID_SHADER_IDS = new Set<ShaderId>(SHADER_PRESETS.map((s) => s.id));
const VALID_BACKDROPS = new Set<StageBackdrop>([
  'idol_concert',
  'cyberpunk_arena',
  'sakura_shrine',
  'obsidian',
  'studio_grid',
  'midnight_cyclorama',
  'transparent_dark',
  'vanilla_normal',
  'sakura_dream',
  'butterfly_fairy',
  'crystal_prism',
  'aurora_borealis',
  'sunset_idol',
  'midnight_galaxy',
  'nothing_at_all',
  'neon_light',
]);
const VALID_STAGE_FLOOR_PATTERNS = new Set<StageFloorPattern>(['clean', 'grid', 'hearts', 'stars']);

const VALID_DOCK_TABS = new Set<DockTab>([
  'import',
  'resource_editor',
  'stages',
  'physics',
  'motion',
  'shaders',
  'rendering',
  'export',
  'experimental',
  'ui',
]);

const VALID_EXPORT_QUALITIES = new Set<VideoExportQuality>([
  'mobile_720p_60',
  'native_60',
  'lite_30',
  'hd_1080p_60',
  'hd_1080p_30',
  'hd_720p_30',
  'native_30',
]);

const VALID_RESOLUTIONS = new Set<ResolutionPreset>([
  'custom',
  '1080p_60',
  '1080p_30',
  '720p_60',
  '720p_30',
  'native_60',
  'native_30',
  'true_native_25',
  'true_native_30',
  'true_native_35',
  'true_native_40',
  'true_native_45',
  'true_native_60',
]);

const VALID_FLOOR_SHAPES = new Set<StageFloorShape>(['square', 'triangle', 'circle', 'hexagon', 'octagon']);
const VALID_FLOOR_TYPES = new Set<StageFloorType>(['office', 'mosaic', 'white', 'grid', 'mirror']);
const VALID_MODULAR_VARIANTS = new Set<ModularStageVariant>([
  'classic_room',
  'neon_catwalk',
  'halo_arena',
  'prism_shrine',
  'skydeck_monolith',
]);
const VALID_PARTICLES = new Set<StageParticleType>(['love', 'sakura', 'ice', 'fire', 'star', 'ember', 'bubble']);
const VALID_EFFECT_SCOPES = new Set<EffectTargetScope>(['scene', 'model', 'body_part', 'stage_floor']);
const VALID_BODY_PARTS = new Set<ExperimentalBodyPart>(['all', 'chest', 'ass', 'thighs', 'head']);

function sanitizeHexColor(v: unknown, fallback: string): string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim() : fallback;
}

export const STUDIO_SETTINGS_SCHEMA_VERSION = 15;

export function migrateLegacyShaderId(rawId: unknown): ShaderId | null {
  if (typeof rawId !== 'string') return null;
  if (rawId === 'matte' || rawId === 'metallic' || rawId === 'blender_wet_sugarcoat') {
    return rawId;
  }
  if (rawId === 'ue5_pbr' || rawId === 'bodycam' || rawId === 'rtx_studio' || rawId === 'toon' || rawId === 'simple_anime') {
    return 'matte';
  }
  if (rawId === 'dlss5') {
    return 'metallic';
  }
  if (rawId === 'wet_clearcoat') {
    return 'blender_wet_sugarcoat';
  }
  return null;
}

export function createDefaultStudioAppSettings(): StudioAppSettings {
  return {
    version: STUDIO_SETTINGS_SCHEMA_VERSION,
    updatedAt: Date.now(),
    shaderId: 'matte',
    shaderSettings: createDefaultShaderSettingsMap(),
    backdrop: 'obsidian',
    showGrid: true,
    showAxes: false,
    shadowsEnabled: false,
    fogEnabled: true,
    physicsFrozen: false,
    cameraMode: 'free360',
    cameraFov: 40,
    followActiveChar: false,
    autoCenterMode: 'active',
    autoOrbit360: false,
    cameraPresets: loadSavedCameraPresets(),
    camKeyframes: [],
    vmdCameraAdapt: { ...DEFAULT_VMD_CAMERA_ADAPT_CONFIG },
    floorGrounding: { ...DEFAULT_FLOOR_GROUNDING_CONFIG },
    perfMode: 'helio_60fps',
    audioVolume: 0.85,
    audioMuted: false,
    audioOffset: 0,
    lipSync: false,
    studioBeatEnabled: true,
    eyeTracking: true,
    autoBlink: true,
    exportQuality: 'mobile_720p_60',
    transparentSnapshot: false,
    showFreeViewHud: true,
    showFloatingPause: true,
    activeTab: 'resource_editor',
    dockCollapsed: false,
    playbackSpeed: 1.0,
    loopPlayback: true,
    uiSettings: { ...DEFAULT_UI_HUD_SETTINGS },
    stageConfig: { ...DEFAULT_STAGE_ADVANCED_CONFIG },
    crowdConfig: { ...DEFAULT_CROWD_CONFIG, enabled: false },
    experimentalSettings: { ...DEFAULT_EXPERIMENTAL_SETTINGS },
    resolutionPreset: 'custom',
    customResolutionScale:
      typeof window !== 'undefined' &&
      (window.innerWidth < 820 || /Android|Mobile|Mali|Helio/i.test(navigator.userAgent))
        ? 0.75
        : 1.0,
    customTargetFps:
      typeof window !== 'undefined' &&
      (window.innerWidth < 820 || /Android|Mobile|Mali|Helio/i.test(navigator.userAgent))
        ? 30
        : 60,
    autoLoadSettings: { ...DEFAULT_AUTO_LOAD_SETTINGS },
    advancedRender: createDefaultAdvancedRenderConfig(),
    zipExportConfig: { ...DEFAULT_ZIP_EXPORT_CONFIG },
  };
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
}

const VALID_ZIP_PREFIXES = new Set<ZipArchivePrefix>([
  'mmd-studio',
  'mmd-mobile',
  'mmd-release',
  'mmd-backup',
]);

export function sanitizeZipExportConfig(
  raw: unknown,
  fallback: ZipExportConfig = DEFAULT_ZIP_EXPORT_CONFIG
): ZipExportConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const inc = raw as Partial<ZipExportConfig>;
  return {
    compressionLevel: Math.round(clampNum(inc.compressionLevel, 0, 9, fallback.compressionLevel)),
    includeCompiledApkRoot:
      typeof inc.includeCompiledApkRoot === 'boolean'
        ? inc.includeCompiledApkRoot
        : fallback.includeCompiledApkRoot,
    includeSourceFolder:
      typeof inc.includeSourceFolder === 'boolean'
        ? inc.includeSourceFolder
        : fallback.includeSourceFolder,
    includeAssets:
      typeof inc.includeAssets === 'boolean' ? inc.includeAssets : fallback.includeAssets,
    includeDocs:
      typeof inc.includeDocs === 'boolean' ? inc.includeDocs : fallback.includeDocs,
    includeServerFiles:
      typeof inc.includeServerFiles === 'boolean'
        ? inc.includeServerFiles
        : fallback.includeServerFiles,
    includeStageShaders:
      typeof inc.includeStageShaders === 'boolean'
        ? inc.includeStageShaders
        : fallback.includeStageShaders,
    customArchivePrefix:
      typeof inc.customArchivePrefix === 'string' && VALID_ZIP_PREFIXES.has(inc.customArchivePrefix as ZipArchivePrefix)
        ? (inc.customArchivePrefix as ZipArchivePrefix)
        : fallback.customArchivePrefix,
    timestampFilenames:
      typeof inc.timestampFilenames === 'boolean'
        ? inc.timestampFilenames
        : fallback.timestampFilenames,
    platformMode: inc.platformMode === 'DOS' || inc.platformMode === 'UNIX' ? inc.platformMode : fallback.platformMode,
    preferLiveServerSource:
      typeof inc.preferLiveServerSource === 'boolean'
        ? inc.preferLiveServerSource
        : fallback.preferLiveServerSource,
    autoExportCurrentSettings:
      typeof inc.autoExportCurrentSettings === 'boolean'
        ? inc.autoExportCurrentSettings
        : fallback.autoExportCurrentSettings,
  };
}

export function sanitizeAutoLoadSettings(
  raw: unknown,
  fallback: AutoLoadResourcesSettings = DEFAULT_AUTO_LOAD_SETTINGS
): AutoLoadResourcesSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const inc = raw as Partial<AutoLoadResourcesSettings>;
  return {
    enabled: typeof inc.enabled === 'boolean' ? inc.enabled : fallback.enabled,
    autoLoadModels: typeof inc.autoLoadModels === 'boolean' ? inc.autoLoadModels : fallback.autoLoadModels,
    modelLoadMode: inc.modelLoadMode === 'add' || inc.modelLoadMode === 'replace' ? inc.modelLoadMode : fallback.modelLoadMode,
    maxAutoModels: Math.round(clampNum(inc.maxAutoModels, 1, 4, fallback.maxAutoModels)),
    autoLoadDanceVmd: typeof inc.autoLoadDanceVmd === 'boolean' ? inc.autoLoadDanceVmd : fallback.autoLoadDanceVmd,
    autoLoadCameraVmd: typeof inc.autoLoadCameraVmd === 'boolean' ? inc.autoLoadCameraVmd : fallback.autoLoadCameraVmd,
    autoLoadAudio: typeof inc.autoLoadAudio === 'boolean' ? inc.autoLoadAudio : fallback.autoLoadAudio,
    autoLoadStageProp: typeof inc.autoLoadStageProp === 'boolean' ? inc.autoLoadStageProp : fallback.autoLoadStageProp,
    autoLoadStageVmd: typeof inc.autoLoadStageVmd === 'boolean' ? inc.autoLoadStageVmd : fallback.autoLoadStageVmd,
    autoPlayOnRestore: typeof inc.autoPlayOnRestore === 'boolean' ? inc.autoPlayOnRestore : fallback.autoPlayOnRestore,
    applySavedPoseOnRestore:
      typeof inc.applySavedPoseOnRestore === 'boolean'
        ? inc.applySavedPoseOnRestore
        : fallback.applySavedPoseOnRestore,
    startupDelayMs: Math.round(clampNum(inc.startupDelayMs, 0, 2000, fallback.startupDelayMs)),
    maxAssetSizeMb: Math.round(clampNum(inc.maxAssetSizeMb, 10, 300, fallback.maxAssetSizeMb)),
    fastParallelLoad: typeof inc.fastParallelLoad === 'boolean' ? inc.fastParallelLoad : fallback.fastParallelLoad,
  };
}

export function normalizeStudioAppSettings(
  raw: Partial<StudioAppSettings>,
  fallback: StudioAppSettings
): StudioAppSettings {
  const migratedId = migrateLegacyShaderId(raw.shaderId);
  const shaderId: ShaderId =
    migratedId && VALID_SHADER_IDS.has(migratedId)
      ? migratedId
      : fallback.shaderId;

  // Preserve & migrate existing user shader values cleanly across schema updates
  const shaderSettings = createDefaultShaderSettingsMap();
  const rawMap = raw.shaderSettings as Record<string, Partial<ShaderParams> | undefined> | undefined;
  for (const preset of SHADER_PRESETS) {
    const id = preset.id;
    const base = fallback.shaderSettings[id] ?? DEFAULT_PER_SHADER_PARAMS[id];
    const legacyKey = id === 'matte' ? 'ue5_pbr' : id === 'metallic' ? 'dlss5' : 'wet_clearcoat';
    const incoming = rawMap?.[id] ?? rawMap?.[legacyKey];
    if (incoming && typeof incoming === 'object') {
      const cleaned: ShaderParams = { ...base };
      (Object.keys(DEFAULT_PER_SHADER_PARAMS[id]) as (keyof ShaderParams)[]).forEach((k) => {
        const v = incoming[k];
        if (k === 'keyLightTint') {
          if (typeof v === 'string' && v.trim()) cleaned.keyLightTint = v.trim();
        } else if (typeof v === 'number' && Number.isFinite(v)) {
          (cleaned[k] as number) = v;
        }
      });
      shaderSettings[id] = cleaned;
    } else {
      shaderSettings[id] = { ...base };
    }
  }

  const backdrop: StageBackdrop =
    typeof raw.backdrop === 'string' && VALID_BACKDROPS.has(raw.backdrop as StageBackdrop)
      ? (raw.backdrop as StageBackdrop)
      : fallback.backdrop;

  const cameraMode: CameraViewMode =
    raw.cameraMode === 'free360' || raw.cameraMode === 'vmd' ? raw.cameraMode : fallback.cameraMode;
  const autoCenterMode: AutoCenterMode =
    raw.autoCenterMode === 'off' || raw.autoCenterMode === 'active' || raw.autoCenterMode === 'all'
      ? raw.autoCenterMode
      : fallback.autoCenterMode;
  const perfMode: PerformanceMode =
    raw.perfMode === 'helio_60fps' || raw.perfMode === 'native_max' ? raw.perfMode : fallback.perfMode;
  const exportQuality: VideoExportQuality =
    typeof raw.exportQuality === 'string' && VALID_EXPORT_QUALITIES.has(raw.exportQuality as VideoExportQuality)
      ? (raw.exportQuality as VideoExportQuality)
      : fallback.exportQuality;

  const cameraPresets = {} as Record<CameraPreset, CameraPresetConfig>;
  for (const id of CAMERA_PRESET_ORDER) {
    const fbPreset = fallback.cameraPresets[id] ?? DEFAULT_CAMERA_PRESETS[id];
    const inc = raw.cameraPresets?.[id];
    cameraPresets[id] =
      inc && typeof inc === 'object'
        ? {
            ...fbPreset,
            yawDeg: clampNum(inc.yawDeg, -180, 180, fbPreset.yawDeg),
            pitchDeg: clampNum(inc.pitchDeg, -88, 88, fbPreset.pitchDeg),
            distance: clampNum(inc.distance, 0.35, 7.0, fbPreset.distance),
            targetYFrac: clampNum(inc.targetYFrac, -0.2, 1.3, fbPreset.targetYFrac),
            targetOffsetX: clampNum(inc.targetOffsetX, -1.5, 1.5, fbPreset.targetOffsetX),
            fov: clampNum(inc.fov, 16, 85, fbPreset.fov),
          }
        : { ...fbPreset };
  }

  const camKeyframes: CustomCameraKeyframe[] = Array.isArray(raw.camKeyframes)
    ? raw.camKeyframes.filter(
        (k) =>
          k &&
          typeof k.id === 'string' &&
          typeof k.frame === 'number' &&
          typeof k.yawDeg === 'number' &&
          typeof k.distance === 'number'
      )
    : fallback.camKeyframes;

  const fbStage = fallback.stageConfig ?? DEFAULT_STAGE_ADVANCED_CONFIG;
  const fbKawaii = fbStage.kawaiiProperties ?? DEFAULT_STAGE_PROPERTIES;
  const incStage = raw.stageConfig;
  const incKawaii = incStage?.kawaiiProperties;
  const kawaiiProperties: StageProperties =
    incKawaii && typeof incKawaii === 'object'
      ? {
          floorAmbient: clampNum(incKawaii.floorAmbient, 0.03, 0.55, fbKawaii.floorAmbient),
          spotlightIntensity: clampNum(incKawaii.spotlightIntensity, 0, 2.2, fbKawaii.spotlightIntensity),
          neonGlow: clampNum(incKawaii.neonGlow, 0, 2.2, fbKawaii.neonGlow),
          skyBrightness: clampNum(incKawaii.skyBrightness, 0, 2.0, fbKawaii.skyBrightness),
          skyRotationSpeed: clampNum(incKawaii.skyRotationSpeed, 0, 2.0, fbKawaii.skyRotationSpeed),
          particleDensity: clampNum(incKawaii.particleDensity, 0, 1.0, fbKawaii.particleDensity),
          particleSpeed: clampNum(incKawaii.particleSpeed, 0.1, 2.5, fbKawaii.particleSpeed),
          particleSize: clampNum(incKawaii.particleSize, 0.4, 2.4, fbKawaii.particleSize),
          fogDensity: clampNum(incKawaii.fogDensity, 0, 1.5, fbKawaii.fogDensity),
          fogSpeed: clampNum(incKawaii.fogSpeed, 0, 2.5, fbKawaii.fogSpeed),
          stageScale: clampNum(incKawaii.stageScale, 0.75, 1.35, fbKawaii.stageScale),
          propsVisible: typeof incKawaii.propsVisible === 'boolean' ? incKawaii.propsVisible : fbKawaii.propsVisible,
          floorPattern: VALID_STAGE_FLOOR_PATTERNS.has(incKawaii.floorPattern)
            ? incKawaii.floorPattern
            : fbKawaii.floorPattern,
          customTintEnabled:
            typeof incKawaii.customTintEnabled === 'boolean'
              ? incKawaii.customTintEnabled
              : fbKawaii.customTintEnabled,
          customNeonColor: sanitizeHexColor(incKawaii.customNeonColor, fbKawaii.customNeonColor),
          outlineGrooveEnabled:
            typeof incKawaii.outlineGrooveEnabled === 'boolean'
              ? incKawaii.outlineGrooveEnabled
              : fbKawaii.outlineGrooveEnabled,
          outlineGrooveSpeed: clampNum(incKawaii.outlineGrooveSpeed, 0, 3.0, fbKawaii.outlineGrooveSpeed),
          outlineGrooveDensity: clampNum(incKawaii.outlineGrooveDensity, 0.1, 1.5, fbKawaii.outlineGrooveDensity),
          outlineGrooveSize: clampNum(incKawaii.outlineGrooveSize, 0.35, 2.4, fbKawaii.outlineGrooveSize),
          outlineGrooveBloom: clampNum(incKawaii.outlineGrooveBloom, 0, 2.5, fbKawaii.outlineGrooveBloom),
          outlineGrooveFireMix: clampNum(incKawaii.outlineGrooveFireMix, 0, 1.0, fbKawaii.outlineGrooveFireMix),
        }
      : { ...fbKawaii };

  const fbAL = fbStage.stageAutoLuminous ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG;
  const incAL = incStage?.stageAutoLuminous;
  const stageAutoLuminous: StageAutoLuminousConfig =
    incAL && typeof incAL === 'object'
      ? {
          enabled: typeof incAL.enabled === 'boolean' ? incAL.enabled : fbAL.enabled,
          intensity: clampNum(incAL.intensity, 0, 4.0, fbAL.intensity),
          powerThreshold: clampNum(incAL.powerThreshold, 10, 150, fbAL.powerThreshold),
          powerCurve: clampNum(incAL.powerCurve, 0.4, 2.5, fbAL.powerCurve),
          saturation: clampNum(incAL.saturation, 0.5, 2.0, fbAL.saturation),
          ambientBoost: clampNum(incAL.ambientBoost, 0, 2.5, fbAL.ambientBoost),
          diffuseTintMix: clampNum(incAL.diffuseTintMix, 0, 1.5, fbAL.diffuseTintMix),
          sphereMapStrength: clampNum(incAL.sphereMapStrength, 0, 2.0, fbAL.sphereMapStrength),
          toonShadowLift: clampNum(incAL.toonShadowLift, 0, 1.0, fbAL.toonShadowLift),
          stageExposure: clampNum(incAL.stageExposure, 0.3, 2.5, fbAL.stageExposure),
          stageMorphSpeed: clampNum(incAL.stageMorphSpeed, 0.25, 3.0, fbAL.stageMorphSpeed),
          vmdLightStrength: clampNum(incAL.vmdLightStrength, 0, 2.0, fbAL.vmdLightStrength),
          stageShadowReceive:
            typeof incAL.stageShadowReceive === 'boolean' ? incAL.stageShadowReceive : fbAL.stageShadowReceive,
          fallbackNeonDetect:
            typeof incAL.fallbackNeonDetect === 'boolean' ? incAL.fallbackNeonDetect : fbAL.fallbackNeonDetect,
          stageScale: clampNum(incAL.stageScale, 0.25, 2.5, fbAL.stageScale),
          stageOffsetY: clampNum(incAL.stageOffsetY, -3.0, 3.0, fbAL.stageOffsetY),
          preserveOriginalColors:
            typeof incAL.preserveOriginalColors === 'boolean'
              ? incAL.preserveOriginalColors
              : fbAL.preserveOriginalColors,
          neutralLightBalance: clampNum(incAL.neutralLightBalance, 0, 1.5, fbAL.neutralLightBalance),
          xEmissiveFidelity: clampNum(incAL.xEmissiveFidelity, 0, 1.5, fbAL.xEmissiveFidelity),
          doubleSidedStage:
            typeof incAL.doubleSidedStage === 'boolean'
              ? incAL.doubleSidedStage
              : fbAL.doubleSidedStage,
        }
      : { ...fbAL };

  const fbFR = fbStage.floorReflection ?? DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG;
  const incFR = incStage?.floorReflection;
  const floorReflection: StageFloorReflectionConfig =
    incFR && typeof incFR === 'object'
      ? {
          enabled: typeof incFR.enabled === 'boolean' ? incFR.enabled : fbFR.enabled,
          opacity: clampNum(incFR.opacity, 0.05, 0.95, fbFR.opacity),
          fresnelPower: clampNum(incFR.fresnelPower, 0.0, 4.0, fbFR.fresnelPower),
          heightFade: clampNum(incFR.heightFade, 0.3, 6.0, fbFR.heightFade),
          blurRadius: clampNum(incFR.blurRadius, 0.0, 2.5, fbFR.blurRadius),
          tintColor: sanitizeHexColor(incFR.tintColor, fbFR.tintColor),
          brightness: clampNum(incFR.brightness, 0.3, 2.0, fbFR.brightness),
          saturation: clampNum(incFR.saturation, 0.0, 2.0, fbFR.saturation),
          floorOffsetY: clampNum(incFR.floorOffsetY, -0.25, 0.25, fbFR.floorOffsetY),
          autoMatchStageFloor:
            typeof incFR.autoMatchStageFloor === 'boolean'
              ? incFR.autoMatchStageFloor
              : fbFR.autoMatchStageFloor,
          reflectionRadius: clampNum(incFR.reflectionRadius, 3.0, 28.0, fbFR.reflectionRadius),
          edgeFeather: clampNum(incFR.edgeFeather, 0.02, 0.85, fbFR.edgeFeather),
          resolutionScale: clampNum(incFR.resolutionScale, 0.2, 1.0, fbFR.resolutionScale),
          halfRateMobile:
            typeof incFR.halfRateMobile === 'boolean' ? incFR.halfRateMobile : fbFR.halfRateMobile,
          hideMirrorProxyQuads:
            typeof incFR.hideMirrorProxyQuads === 'boolean'
              ? incFR.hideMirrorProxyQuads
              : fbFR.hideMirrorProxyQuads,
        }
      : { ...fbFR };

  const stageConfig: StageAdvancedConfig =
    incStage && typeof incStage === 'object'
      ? {
          stageMode:
            incStage.stageMode === 'modular' || incStage.stageMode === 'kawaii360'
              ? incStage.stageMode
              : (fbStage.stageMode ?? 'kawaii360'),
          modularVariant:
            typeof incStage.modularVariant === 'string' &&
            VALID_MODULAR_VARIANTS.has(incStage.modularVariant as ModularStageVariant)
              ? (incStage.modularVariant as ModularStageVariant)
              : (fbStage.modularVariant ?? 'classic_room'),
          kawaiiBackdrop:
            typeof incStage.kawaiiBackdrop === 'string' && VALID_BACKDROPS.has(incStage.kawaiiBackdrop)
              ? incStage.kawaiiBackdrop
              : (fbStage.kawaiiBackdrop ?? 'vanilla_normal'),
          kawaiiFloorFog:
            typeof incStage.kawaiiFloorFog === 'boolean'
              ? incStage.kawaiiFloorFog
              : (fbStage.kawaiiFloorFog ?? true),
          kawaiiProperties,
          stageAutoLuminous,
          floorReflection,
          floorEnabled: typeof incStage.floorEnabled === 'boolean' ? incStage.floorEnabled : fbStage.floorEnabled,
          ceilingEnabled: typeof incStage.ceilingEnabled === 'boolean' ? incStage.ceilingEnabled : fbStage.ceilingEnabled,
          wallEnabled: typeof incStage.wallEnabled === 'boolean' ? incStage.wallEnabled : fbStage.wallEnabled,
          floorShape: VALID_FLOOR_SHAPES.has(incStage.floorShape) ? incStage.floorShape : fbStage.floorShape,
          floorType: VALID_FLOOR_TYPES.has(incStage.floorType) ? incStage.floorType : fbStage.floorType,
          floorSize: clampNum(incStage.floorSize, 4, 24, fbStage.floorSize),
          wallHeight: clampNum(incStage.wallHeight, 2, 10, fbStage.wallHeight),
          ceilingHeight: clampNum(incStage.ceilingHeight, 2.5, 10, fbStage.ceilingHeight),
          wallOpacity: clampNum(incStage.wallOpacity, 0.05, 1.0, fbStage.wallOpacity),
          ceilingOpacity: clampNum(incStage.ceilingOpacity, 0.05, 1.0, fbStage.ceilingOpacity),
          reflectiveReflection: clampNum(incStage.reflectiveReflection, 0, 1.0, fbStage.reflectiveReflection),
          neonOutlines: typeof incStage.neonOutlines === 'boolean' ? incStage.neonOutlines : fbStage.neonOutlines,
          outlineIntensity: clampNum(incStage.outlineIntensity, 0.1, 3.0, fbStage.outlineIntensity),
          grooveFog: typeof incStage.grooveFog === 'boolean' ? incStage.grooveFog : fbStage.grooveFog,
          fogDensity: clampNum(incStage.fogDensity, 0, 2.0, fbStage.fogDensity),
          themeIndex: Math.round(clampNum(incStage.themeIndex, 0, 99, fbStage.themeIndex)),
          customColorsEnabled:
            typeof incStage.customColorsEnabled === 'boolean'
              ? incStage.customColorsEnabled
              : fbStage.customColorsEnabled,
          primaryColor: sanitizeHexColor(incStage.primaryColor, fbStage.primaryColor),
          secondaryColor: sanitizeHexColor(incStage.secondaryColor, fbStage.secondaryColor),
          floorColor: sanitizeHexColor(incStage.floorColor, fbStage.floorColor),
          fogColor: sanitizeHexColor(incStage.fogColor, fbStage.fogColor),
          particleTypeOverride:
            incStage.particleTypeOverride === 'auto' || VALID_PARTICLES.has(incStage.particleTypeOverride)
              ? incStage.particleTypeOverride
              : fbStage.particleTypeOverride,
          particleSize: clampNum(incStage.particleSize, 0.3, 3.0, fbStage.particleSize),
          particleSpeed: clampNum(incStage.particleSpeed, 0.2, 3.0, fbStage.particleSpeed),
          particleGlow: clampNum(incStage.particleGlow, 0.2, 3.5, fbStage.particleGlow),
          particleCount: Math.round(clampNum(incStage.particleCount, 12, 240, fbStage.particleCount)),
        }
      : { ...fbStage };

  const fbCrowd = fallback.crowdConfig ?? DEFAULT_CROWD_CONFIG;
  const incCrowd = raw.crowdConfig;
  const crowdConfig: CrowdSilhouetteConfig =
    incCrowd && typeof incCrowd === 'object'
      ? {
          enabled: typeof incCrowd.enabled === 'boolean' ? incCrowd.enabled : fbCrowd.enabled,
          outlineNeonOnly:
            typeof incCrowd.outlineNeonOnly === 'boolean' ? incCrowd.outlineNeonOnly : fbCrowd.outlineNeonOnly,
          backgroundOpacity: clampNum(incCrowd.backgroundOpacity, 0, 1.0, fbCrowd.backgroundOpacity),
          count: Math.round(clampNum(incCrowd.count, 4, 64, fbCrowd.count)),
          cheerSpeed: clampNum(incCrowd.cheerSpeed, 0.3, 3.0, fbCrowd.cheerSpeed),
        }
      : { ...fbCrowd };

  const isPreV6Schema = typeof raw.version !== 'number' || raw.version < 6;
  const fbExp = fallback.experimentalSettings ?? DEFAULT_EXPERIMENTAL_SETTINGS;
  const incExp = raw.experimentalSettings;
  const hadUntouchedOldBloomDefaults =
    isPreV6Schema &&
    incExp &&
    typeof incExp === 'object' &&
    Math.abs((incExp.bloomIntensity ?? 0.45) - 0.45) < 0.001 &&
    Math.abs((incExp.bloomRadius ?? 0.45) - 0.45) < 0.001 &&
    Math.abs((incExp.bloomThreshold ?? 0.65) - 0.65) < 0.001;

  const experimentalSettings: ExperimentalSettings =
    incExp && typeof incExp === 'object'
      ? {
          autoOptimizeHighPoly:
            typeof incExp.autoOptimizeHighPoly === 'boolean'
              ? incExp.autoOptimizeHighPoly
              : fbExp.autoOptimizeHighPoly,
          bloomEnabled: typeof incExp.bloomEnabled === 'boolean' ? incExp.bloomEnabled : fbExp.bloomEnabled,
          bloomIntensity: hadUntouchedOldBloomDefaults
            ? fbExp.bloomIntensity
            : clampNum(incExp.bloomIntensity, 0.05, 2.5, fbExp.bloomIntensity),
          bloomRadius: hadUntouchedOldBloomDefaults
            ? fbExp.bloomRadius
            : clampNum(incExp.bloomRadius, 0.05, 1.2, fbExp.bloomRadius),
          bloomThreshold: hadUntouchedOldBloomDefaults
            ? fbExp.bloomThreshold
            : clampNum(incExp.bloomThreshold, 0.05, 0.98, fbExp.bloomThreshold),
          bloomSoftKnee: clampNum(incExp.bloomSoftKnee, 0, 1.0, fbExp.bloomSoftKnee),
          bloomClamp: clampNum(incExp.bloomClamp, 0.5, 5.0, fbExp.bloomClamp),
          bloomSaturation: clampNum(incExp.bloomSaturation, 0.2, 2.2, fbExp.bloomSaturation),
          bloomScatterMix: clampNum(incExp.bloomScatterMix, 0, 1.0, fbExp.bloomScatterMix),
          bloomFloorReaction: clampNum(incExp.bloomFloorReaction, 0, 2.5, fbExp.bloomFloorReaction),
          bloomModelPreserve: clampNum(incExp.bloomModelPreserve, 0, 1.0, fbExp.bloomModelPreserve),
          bloomTintMix: clampNum(incExp.bloomTintMix, 0, 1.0, fbExp.bloomTintMix),
          bloomTint: sanitizeHexColor(incExp.bloomTint, fbExp.bloomTint),
          bloomTarget: VALID_EFFECT_SCOPES.has(incExp.bloomTarget) ? incExp.bloomTarget : fbExp.bloomTarget,
          bloomBodyPart:
            incExp.bloomBodyPart && VALID_BODY_PARTS.has(incExp.bloomBodyPart)
              ? incExp.bloomBodyPart
              : (fbExp.bloomBodyPart ?? 'all'),
          motionBlurEnabled:
            typeof incExp.motionBlurEnabled === 'boolean' ? incExp.motionBlurEnabled : fbExp.motionBlurEnabled,
          motionBlurStrength: clampNum(incExp.motionBlurStrength, 0, 1.0, fbExp.motionBlurStrength),
          motionBlurTarget: VALID_EFFECT_SCOPES.has(incExp.motionBlurTarget)
            ? incExp.motionBlurTarget
            : fbExp.motionBlurTarget,
          motionBlurBodyPart:
            incExp.motionBlurBodyPart && VALID_BODY_PARTS.has(incExp.motionBlurBodyPart)
              ? incExp.motionBlurBodyPart
              : (fbExp.motionBlurBodyPart ?? 'all'),
          stageShaderApplier:
            typeof incExp.stageShaderApplier === 'boolean'
              ? incExp.stageShaderApplier
              : fbExp.stageShaderApplier,
        }
      : { ...fbExp };

  const isPreV7Mobile =
    (typeof raw.version !== 'number' || raw.version < 7) &&
    typeof window !== 'undefined' &&
    (window.innerWidth < 820 || /Android|Mobile|Mali|Helio/i.test(navigator.userAgent));

  let resolutionPreset: ResolutionPreset =
    typeof raw.resolutionPreset === 'string' && VALID_RESOLUTIONS.has(raw.resolutionPreset as ResolutionPreset)
      ? (raw.resolutionPreset as ResolutionPreset)
      : (fallback.resolutionPreset ?? 'custom');

  let customResolutionScale = clampNum(raw.customResolutionScale, 0.4, 1.0, fallback.customResolutionScale ?? 0.85);
  let customTargetFps = Math.round(clampNum(raw.customTargetFps, 20, 60, fallback.customTargetFps ?? (isPreV7Mobile ? 30 : 60)));

  if (!resolutionPreset.startsWith('true_native_') && resolutionPreset !== 'custom') {
    if (resolutionPreset === '720p_30' || resolutionPreset === '720p_60') {
      customResolutionScale = 0.65;
    } else if (resolutionPreset === '1080p_30' || resolutionPreset === '1080p_60' || resolutionPreset === 'native_30') {
      customResolutionScale = 0.85;
    } else if (resolutionPreset === 'native_60') {
      customResolutionScale = 1.0;
    }
    customTargetFps = resolutionPreset.endsWith('_30') ? 30 : 60;
    resolutionPreset = 'custom';
  }

  const rawTab: string = typeof raw.activeTab === 'string' ? raw.activeTab : '';
  const migratedTab: DockTab =
    rawTab === 'model_editor' || rawTab === 'editor'
      ? 'resource_editor'
      : VALID_DOCK_TABS.has(rawTab as DockTab)
        ? (rawTab as DockTab)
        : (fallback.activeTab ?? 'resource_editor');

  let advancedRender = sanitizeAdvancedRenderConfig(
    raw.advancedRender,
    fallback.advancedRender ?? createDefaultAdvancedRenderConfig()
  );
  const isPreV14Mobile =
    (typeof raw.version !== 'number' || raw.version < 14) &&
    typeof window !== 'undefined' &&
    (window.innerWidth < 820 || /Android|Mobile|Mali|Helio/i.test(navigator.userAgent));
  if (isPreV14Mobile && advancedRender.quality.presetId === 'balanced_mobile') {
    advancedRender = {
      ...advancedRender,
      quality: {
        ...advancedRender.quality,
        dynamicResTargetFps: Math.min(advancedRender.quality.dynamicResTargetFps, 30),
        dynamicResMinScale: Math.min(advancedRender.quality.dynamicResMinScale, 0.55),
        maxAnisotropy: 1,
        postFxPrecision: 'fast_rgba8',
      },
    };
  }

  return {
    version: STUDIO_SETTINGS_SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    shaderId,
    shaderSettings,
    backdrop,
    showGrid: typeof raw.showGrid === 'boolean' ? raw.showGrid : fallback.showGrid,
    showAxes: typeof raw.showAxes === 'boolean' ? raw.showAxes : fallback.showAxes,
    shadowsEnabled: isPreV6Schema
      ? false
      : typeof raw.shadowsEnabled === 'boolean'
        ? raw.shadowsEnabled
        : fallback.shadowsEnabled,
    fogEnabled: typeof raw.fogEnabled === 'boolean' ? raw.fogEnabled : fallback.fogEnabled,
    physicsFrozen: typeof raw.physicsFrozen === 'boolean' ? raw.physicsFrozen : fallback.physicsFrozen,
    cameraMode,
    cameraFov: clampNum(raw.cameraFov, 16, 85, fallback.cameraFov),
    followActiveChar: typeof raw.followActiveChar === 'boolean' ? raw.followActiveChar : fallback.followActiveChar,
    autoCenterMode,
    autoOrbit360: typeof raw.autoOrbit360 === 'boolean' ? raw.autoOrbit360 : fallback.autoOrbit360,
    cameraPresets,
    camKeyframes,
    vmdCameraAdapt:
      typeof raw.version !== 'number' || raw.version < 12
        ? { ...DEFAULT_VMD_CAMERA_ADAPT_CONFIG }
        : sanitizeVmdCameraAdaptConfig(
            raw.vmdCameraAdapt,
            fallback.vmdCameraAdapt ?? DEFAULT_VMD_CAMERA_ADAPT_CONFIG
          ),
    floorGrounding: sanitizeFloorGroundingConfig(
      raw.floorGrounding,
      fallback.floorGrounding ?? DEFAULT_FLOOR_GROUNDING_CONFIG
    ),
    perfMode,
    audioVolume: clampNum(raw.audioVolume, 0, 1, fallback.audioVolume),
    audioMuted: typeof raw.audioMuted === 'boolean' ? raw.audioMuted : fallback.audioMuted,
    audioOffset: clampNum(raw.audioOffset, -0.5, 0.5, fallback.audioOffset),
    lipSync: typeof raw.lipSync === 'boolean' ? raw.lipSync : fallback.lipSync,
    studioBeatEnabled: typeof raw.studioBeatEnabled === 'boolean' ? raw.studioBeatEnabled : fallback.studioBeatEnabled,
    eyeTracking: typeof raw.eyeTracking === 'boolean' ? raw.eyeTracking : fallback.eyeTracking,
    autoBlink: typeof raw.autoBlink === 'boolean' ? raw.autoBlink : fallback.autoBlink,
    exportQuality,
    transparentSnapshot:
      typeof raw.transparentSnapshot === 'boolean' ? raw.transparentSnapshot : fallback.transparentSnapshot,
    showFreeViewHud:
      typeof raw.showFreeViewHud === 'boolean' ? raw.showFreeViewHud : fallback.showFreeViewHud,
    showFloatingPause:
      typeof raw.showFloatingPause === 'boolean' ? raw.showFloatingPause : fallback.showFloatingPause,
    activeTab: migratedTab,
    dockCollapsed:
      typeof raw.dockCollapsed === 'boolean' ? raw.dockCollapsed : fallback.dockCollapsed,
    playbackSpeed: clampNum(raw.playbackSpeed, 0.25, 2.0, fallback.playbackSpeed ?? 1.0),
    loopPlayback:
      typeof raw.loopPlayback === 'boolean' ? raw.loopPlayback : (fallback.loopPlayback ?? true),
    uiSettings:
      typeof raw.version !== 'number' || raw.version < 8
        ? { ...DEFAULT_UI_HUD_SETTINGS }
        : sanitizeUiHudSettings(raw.uiSettings, fallback.uiSettings),
    stageConfig,
    crowdConfig: { ...crowdConfig, enabled: false },
    experimentalSettings,
    resolutionPreset,
    customResolutionScale,
    customTargetFps,
    autoLoadSettings: sanitizeAutoLoadSettings(
      raw.autoLoadSettings,
      fallback.autoLoadSettings ?? DEFAULT_AUTO_LOAD_SETTINGS
    ),
    advancedRender,
    zipExportConfig: sanitizeZipExportConfig(
      raw.zipExportConfig,
      fallback.zipExportConfig ?? DEFAULT_ZIP_EXPORT_CONFIG
    ),
  };
}

export function loadInitialStudioAppSettings(): StudioAppSettings {
  const defaults = createDefaultStudioAppSettings();
  try {
    const raw = localStorage.getItem(APP_SETTINGS_LOCAL_KEY);
    if (hadLocalStudioOnBoot === null) {
      hadLocalStudioOnBoot = Boolean(raw);
    }
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StudioAppSettings>;
    return normalizeStudioAppSettings(parsed, defaults);
  } catch {
    if (hadLocalStudioOnBoot === null) hadLocalStudioOnBoot = false;
    return defaults;
  }
}

let pendingAppSettingsLocalTimer: number | null = null;
let pendingAppSettingsIdbTimer: number | null = null;
let latestPendingAppSettings: StudioAppSettings | null = null;
let latestStudioForIdb: StudioAppSettings | null = null;
let flushListenersAttached = false;

function flushStudioSettingsLocal(settings: StudioAppSettings): void {
  try {
    localStorage.setItem(APP_SETTINGS_LOCAL_KEY, JSON.stringify(settings));
    saveCameraPresets(settings.cameraPresets);
  } catch {
    // ignore quota issues
  }
}

function flushAllPendingSettings(): void {
  if (pendingVaultLocalTimer !== null) {
    window.clearTimeout(pendingVaultLocalTimer);
    pendingVaultLocalTimer = null;
  }
  if (pendingVaultIdbTimer !== null) {
    window.clearTimeout(pendingVaultIdbTimer);
    pendingVaultIdbTimer = null;
  }
  if (pendingAppSettingsLocalTimer !== null) {
    window.clearTimeout(pendingAppSettingsLocalTimer);
    pendingAppSettingsLocalTimer = null;
  }
  if (pendingAppSettingsIdbTimer !== null) {
    window.clearTimeout(pendingAppSettingsIdbTimer);
    pendingAppSettingsIdbTimer = null;
  }
  if (latestPendingVault) {
    flushVaultLocal(latestPendingVault);
    latestPendingVault = null;
  }
  if (latestVaultForIdb) {
    const vaultSnap = latestVaultForIdb;
    latestVaultForIdb = null;
    void saveUserVaultRecord(VAULT_IDB_RECORD_ID, vaultSnap);
  }
  if (latestPendingAppSettings) {
    flushStudioSettingsLocal(latestPendingAppSettings);
    latestPendingAppSettings = null;
  }
  if (latestStudioForIdb) {
    const studioSnap = latestStudioForIdb;
    latestStudioForIdb = null;
    void saveUserVaultRecord(APP_SETTINGS_IDB_RECORD_ID, studioSnap);
  }
}

function ensureFlushListeners(): void {
  if (flushListenersAttached || typeof window === 'undefined') return;
  flushListenersAttached = true;
  window.addEventListener('pagehide', flushAllPendingSettings);
  window.addEventListener('beforeunload', flushAllPendingSettings);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushAllPendingSettings();
      }
    });
  }
}

export function persistStudioAppSettings(settings: StudioAppSettings, immediateIdb = false): void {
  ensureFlushListeners();
  const stamped: StudioAppSettings = {
    ...settings,
    version: STUDIO_SETTINGS_SCHEMA_VERSION,
    updatedAt: settings.updatedAt || Date.now(),
  };

  latestPendingAppSettings = stamped;
  latestStudioForIdb = stamped;

  if (pendingAppSettingsLocalTimer !== null) {
    window.clearTimeout(pendingAppSettingsLocalTimer);
    pendingAppSettingsLocalTimer = null;
  }
  if (pendingAppSettingsIdbTimer !== null) {
    window.clearTimeout(pendingAppSettingsIdbTimer);
    pendingAppSettingsIdbTimer = null;
  }

  if (immediateIdb) {
    flushStudioSettingsLocal(stamped);
    latestPendingAppSettings = null;
    latestStudioForIdb = null;
    void saveUserVaultRecord(APP_SETTINGS_IDB_RECORD_ID, stamped);
  } else {
    pendingAppSettingsLocalTimer = window.setTimeout(() => {
      pendingAppSettingsLocalTimer = null;
      if (latestPendingAppSettings) {
        flushStudioSettingsLocal(latestPendingAppSettings);
        latestPendingAppSettings = null;
      }
    }, 60);
    pendingAppSettingsIdbTimer = window.setTimeout(() => {
      pendingAppSettingsIdbTimer = null;
      if (latestStudioForIdb) {
        const snap = latestStudioForIdb;
        latestStudioForIdb = null;
        void saveUserVaultRecord(APP_SETTINGS_IDB_RECORD_ID, snap);
      }
    }, 180);
  }
}

export async function hydrateStudioAppSettingsFromIDB(
  currentSettings: StudioAppSettings
): Promise<StudioAppSettings | null> {
  const idbSettings = await loadUserVaultRecord<Partial<StudioAppSettings>>(APP_SETTINGS_IDB_RECORD_ID);
  if (!idbSettings || typeof idbSettings !== 'object') {
    void saveUserVaultRecord(APP_SETTINGS_IDB_RECORD_ID, currentSettings);
    return null;
  }
  const normalizedIdb = normalizeStudioAppSettings(idbSettings, currentSettings);
  let hasLocal = hadLocalStudioOnBoot ?? false;
  if (hadLocalStudioOnBoot === null) {
    try {
      hasLocal = Boolean(localStorage.getItem(APP_SETTINGS_LOCAL_KEY));
    } catch {
      hasLocal = false;
    }
  }
  if (!hasLocal || normalizedIdb.updatedAt > currentSettings.updatedAt + 500) {
    flushStudioSettingsLocal(normalizedIdb);
    return normalizedIdb;
  }
  return null;
}

export function exportFullSettingsBackupJson(backup: FullStudioSettingsBackup): string {
  return JSON.stringify(
    {
      app: 'MMD Studio Full Settings',
      formatVersion: 2,
      exportedAt: new Date().toISOString(),
      ...backup,
    },
    null,
    2
  );
}

export function parseFullSettingsBackupJson(
  rawText: string,
  fallback: FullStudioSettingsBackup
): { backup: FullStudioSettingsBackup; hasStudioSettings: boolean } {
  const parsed = JSON.parse(rawText) as Partial<FullStudioSettingsBackup>;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Settings file is not a valid JSON object.');
  }

  const now = Date.now();
  const normalizedVault = normalizeVault(parsed, fallback);
  normalizedVault.updatedAt = now;

  const hasStudioSettings = Boolean(
    parsed.studioSettings && typeof parsed.studioSettings === 'object' && !Array.isArray(parsed.studioSettings)
  );

  const normalizedStudio = hasStudioSettings
    ? normalizeStudioAppSettings(parsed.studioSettings!, fallback.studioSettings)
    : { ...fallback.studioSettings };
  normalizedStudio.updatedAt = now;

  return {
    backup: {
      ...normalizedVault,
      studioSettings: normalizedStudio,
    },
    hasStudioSettings,
  };
}

export function createEmptyLastResourcesSnapshot(): LastUsedResourcesSnapshot {
  return {
    version: 1,
    updatedAt: 0,
    modelCacheIds: [],
    danceVmdCacheId: null,
    cameraVmdCacheId: null,
    audioCacheId: null,
    stagePropCacheId: null,
    stageVmdCacheId: null,
  };
}

export function normalizeLastResourcesSnapshot(raw: unknown): LastUsedResourcesSnapshot {
  const empty = createEmptyLastResourcesSnapshot();
  if (!raw || typeof raw !== 'object') return empty;
  const r = raw as Partial<LastUsedResourcesSnapshot>;
  return {
    version: 1,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
    modelCacheIds: Array.isArray(r.modelCacheIds)
      ? r.modelCacheIds.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 8)
      : [],
    danceVmdCacheId: typeof r.danceVmdCacheId === 'string' && r.danceVmdCacheId ? r.danceVmdCacheId : null,
    cameraVmdCacheId: typeof r.cameraVmdCacheId === 'string' && r.cameraVmdCacheId ? r.cameraVmdCacheId : null,
    audioCacheId: typeof r.audioCacheId === 'string' && r.audioCacheId ? r.audioCacheId : null,
    stagePropCacheId: typeof r.stagePropCacheId === 'string' && r.stagePropCacheId ? r.stagePropCacheId : null,
    stageVmdCacheId: typeof r.stageVmdCacheId === 'string' && r.stageVmdCacheId ? r.stageVmdCacheId : null,
  };
}

export function loadLastUsedResourcesSnapshot(): LastUsedResourcesSnapshot {
  try {
    const raw = localStorage.getItem(LAST_RESOURCES_LOCAL_KEY);
    if (!raw) return createEmptyLastResourcesSnapshot();
    return normalizeLastResourcesSnapshot(JSON.parse(raw));
  } catch {
    return createEmptyLastResourcesSnapshot();
  }
}

export function saveLastUsedResourcesSnapshot(snapshot: LastUsedResourcesSnapshot): void {
  const clean = normalizeLastResourcesSnapshot({ ...snapshot, updatedAt: Date.now() });
  try {
    localStorage.setItem(LAST_RESOURCES_LOCAL_KEY, JSON.stringify(clean));
  } catch {
    // ignore quota issues
  }
  void saveUserVaultRecord(LAST_RESOURCES_IDB_RECORD_ID, clean);
}

export async function hydrateLastUsedResourcesFromIDB(
  current: LastUsedResourcesSnapshot
): Promise<LastUsedResourcesSnapshot | null> {
  const idbSnap = await loadUserVaultRecord<Partial<LastUsedResourcesSnapshot>>(LAST_RESOURCES_IDB_RECORD_ID);
  if (!idbSnap || typeof idbSnap !== 'object') {
    if (current.updatedAt > 0) {
      void saveUserVaultRecord(LAST_RESOURCES_IDB_RECORD_ID, current);
    }
    return null;
  }
  const normalized = normalizeLastResourcesSnapshot(idbSnap);
  if (current.updatedAt === 0 || normalized.updatedAt > current.updatedAt + 500) {
    try {
      localStorage.setItem(LAST_RESOURCES_LOCAL_KEY, JSON.stringify(normalized));
    } catch {
      // ignore
    }
    return normalized;
  }
  return null;
}
