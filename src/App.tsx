import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff, FolderOpen, Palette, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  AutoCenterMode,
  AutoLoadResourcesSettings,
  BodyProportions,
  BonePoseOffset,
  BuiltinMotionPreset,
  CachedAssetEntry,
  CameraCreatorMode,
  CameraKeyframeCurve,
  CameraPreset,
  CameraPresetConfig,
  CameraViewMode,
  CastFormation,
  CustomCameraKeyframe,
  DockTab,
  ExperimentalSettings,
  ExtendedPosePreset,
  FloorGroundingConfig,
  FullStudioSettingsBackup,
  ImportedAudioTrack,
  LastUsedResourcesSnapshot,
  LoadedMMDModel,
  ModelPartInfo,
  MorphQuickPreset,
  ParsedVMD,
  PerformanceMode,
  PhysicsEngineMode,
  PMXBulletPhysicsConfig,
  ResolutionPreset,
  SavedModelState,
  SceneCharacterSummary,
  SecondJiggleConfig,
  SecondJiggleCustomPreset,
  ShaderId,
  ShaderParams,
  StageAdvancedConfig,
  StageBackdrop,
  StageInteractionMode,
  StageRenderStats,
  StudioAppSettings,
  TapJiggleZone,
  UiHudSettings,
  UserPhysicsVault,
  VideoExportQuality,
  VmdCameraAdaptConfig,
  ZipExportConfig,
  ZZZCustomPreset,
  ZZZPhysicsConfig,
} from './types';
import { DEFAULT_UI_HUD_SETTINGS, syncUiThemeEffects } from './mmd/UiTheme';
import { MMDStageEngine } from './mmd/MMDStageEngine';
import { DEFAULT_PMX_BULLET_CONFIG } from './mmd/PMXBulletPhysicsEngine';
import {
  DEFAULT_EXPERIMENTAL_SETTINGS,
  DEFAULT_FLOOR_GROUNDING_CONFIG,
  DEFAULT_STAGE_ADVANCED_CONFIG,
} from './mmd/StageThemes';
import {
  DEFAULT_BODY_PROPORTIONS,
  DEFAULT_PER_SHADER_PARAMS,
} from './mmd/ShaderLibrary';
import {
  AdvancedRenderConfig,
  createDefaultAdvancedRenderConfig,
  MaterialSlotOverride,
  MaterialSlotSummary,
} from './mmd/AdvancedRenderConfig';
import {
  buildKeyframesFromPresetChain,
  createSimpleRecipeKeyframes,
  DEFAULT_CAMERA_PRESETS,
  saveCameraPresets,
  SimpleCameraRecipe,
} from './mmd/CameraPresets';
import {
  DEFAULT_AUTO_LOAD_SETTINGS,
  DEFAULT_ZIP_EXPORT_CONFIG,
  exportFullSettingsBackupJson,
  exportFullVaultBackupJson,
  hydrateLastUsedResourcesFromIDB,
  hydrateStudioAppSettingsFromIDB,
  hydrateUserVaultFromIDB,
  loadInitialStudioAppSettings,
  loadInitialUserVault,
  loadLastUsedResourcesSnapshot,
  migrateLegacyShaderId,
  parseFullSettingsBackupJson,
  parseFullVaultBackupJson,
  persistStudioAppSettings,
  persistUserVault,
  saveLastUsedResourcesSnapshot,
  STUDIO_SETTINGS_SCHEMA_VERSION,
} from './mmd/SettingsVault';
import { StudioDock } from './components/StudioDock';
import { ImportedStageMorphItem, ImportedStageStatsInfo } from './components/dock/StagesTab';
import { BonesLagModal } from './components/BonesLagModal';
import { FloatingFpsBadge } from './components/FloatingFpsBadge';
import { NeonOutlineIcon } from './components/NeonOutlineIcon';
import { NeonOutlineOrbit } from './components/NeonOutlineOrbit';
import {
  decodeTexturesFromCache,
  processImportedFiles,
  processStageImportFiles,
} from './mmd/AssetImporter';
import {
  deleteCachedAsset,
  deleteSavedModelChanges,
  getCachedAsset,
  getSavedModelChanges,
  listCachedAssets,
  listSavedModelChanges,
  saveModelChanges,
} from './mmd/AssetCache';
import { createBuiltinDanceVMD, DEFAULT_VMD_CAMERA_ADAPT_CONFIG, parseVMD } from './mmd/VMDParser';
import { audioSyncManager } from './mmd/AudioSyncManager';
import {
  downloadFreeWebToAPKBundle,
  downloadFullSourceZip,
  downloadShadersFeaturePackZip,
  downloadStagesFeaturePackZip,
} from './mmd/ZipExporter';
import { isShirtPartName, isSkirtPartName } from './mmd/AutoTranslator';

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const EMPTY_BONE_OFFSET: BonePoseOffset = { rx: 0, ry: 0, rz: 0 };

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MMDStageEngine | null>(null);
  const stopRecordingRef = useRef<(() => void) | null>(null);
  const fpsTextRef = useRef<HTMLSpanElement>(null);
  const timeTextRef = useRef<HTMLSpanElement>(null);
  const durationTextRef = useRef<HTMLSpanElement>(null);
  const frameTextRef = useRef<HTMLSpanElement>(null);
  const timeRangeRef = useRef<HTMLInputElement>(null);
  const timelineVisibleRef = useRef(true);

  const initialStudioRef = useRef<StudioAppSettings | null>(null);
  if (!initialStudioRef.current) {
    initialStudioRef.current = loadInitialStudioAppSettings();
  }

  const [zenMode, setZenMode] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(() => initialStudioRef.current!.dockCollapsed ?? false);
  const [dockView, setDockView] = useState<'menu' | 'detail'>('menu');
  const [activeTab, setActiveTab] = useState<DockTab>(() => initialStudioRef.current!.activeTab ?? 'resource_editor');
  const [dragActive, setDragActive] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Playback & Camera state
  const [isPlaying, setIsPlaying] = useState(true);
  const [loopPlayback, setLoopPlayback] = useState(() => initialStudioRef.current!.loopPlayback ?? true);
  const [playbackSpeed, setPlaybackSpeed] = useState(() => initialStudioRef.current!.playbackSpeed ?? 1.0);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>(() => initialStudioRef.current!.cameraMode);
  const [cameraFov, setCameraFov] = useState(() => initialStudioRef.current!.cameraFov);
  const [followActiveChar, setFollowActiveChar] = useState(() => initialStudioRef.current!.followActiveChar);
  const [autoCenterMode, setAutoCenterMode] = useState<AutoCenterMode>(() => initialStudioRef.current!.autoCenterMode);
  const [cameraPresets, setCameraPresets] = useState<Record<CameraPreset, CameraPresetConfig>>(
    () => initialStudioRef.current!.cameraPresets
  );
  const cameraPresetsRef = useRef(cameraPresets);
  cameraPresetsRef.current = cameraPresets;
  const [camCreatorEnabled, setCamCreatorEnabled] = useState(false);
  const [camCreatorMode, setCamCreatorMode] = useState<CameraCreatorMode>('simple');
  const [camCreatorPlaying, setCamCreatorPlaying] = useState(false);
  const [camKeyframes, setCamKeyframes] = useState<CustomCameraKeyframe[]>(
    () => initialStudioRef.current!.camKeyframes
  );
  const [autoOrbit360, setAutoOrbit360] = useState(() => initialStudioRef.current!.autoOrbit360);
  const [vmdCameraAdapt, setVmdCameraAdapt] = useState<VmdCameraAdaptConfig>(
    () => initialStudioRef.current!.vmdCameraAdapt ?? { ...DEFAULT_VMD_CAMERA_ADAPT_CONFIG }
  );
  const [floorGrounding, setFloorGrounding] = useState<FloorGroundingConfig>(
    () => initialStudioRef.current!.floorGrounding ?? { ...DEFAULT_FLOOR_GROUNDING_CONFIG }
  );
  const [deviceOrientation, setDeviceOrientation] = useState<'portrait' | 'landscape'>(() =>
    typeof window !== 'undefined' && window.innerHeight > 0 && window.innerWidth / window.innerHeight < 0.98
      ? 'portrait'
      : 'landscape'
  );
  const [viewportAspect, setViewportAspect] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerWidth / window.innerHeight : 16 / 9
  );

  // Multi-Model Cast, Interaction Mode & Motion state
  const [model, setModel] = useState<LoadedMMDModel | null>(null);
  const [cast, setCast] = useState<SceneCharacterSummary[]>([]);
  const [activeCharacterId, setActiveCharacterId] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'add'>('replace');
  const [stageInteractionMode, setStageInteractionMode] = useState<StageInteractionMode>('jiggle');
  const [modelParts, setModelParts] = useState<ModelPartInfo[]>([]);
  const [activeBuiltinModel, setActiveBuiltinModel] = useState<'aria_idol' | 'luna_cyber' | 'custom'>('aria_idol');
  const [activeVMD, setActiveVMD] = useState<ParsedVMD | null>(null);
  const [activeCameraVMD, setActiveCameraVMD] = useState<ParsedVMD | null>(null);
  const [importStatus, setImportStatus] = useState('');
  const [cachedAssets, setCachedAssets] = useState<CachedAssetEntry[]>([]);

  // Saved Model Changes state
  const [savedModels, setSavedModels] = useState<SavedModelState[]>([]);
  const [saveStatus, setSaveStatus] = useState('');

  // Audio & LipSync state
  const [audioTrack, setAudioTrack] = useState<ImportedAudioTrack | null>(null);
  const [audioMuted, setAudioMuted] = useState(() => initialStudioRef.current!.audioMuted);
  const [audioVolume, setAudioVolume] = useState(() => initialStudioRef.current!.audioVolume);
  const [audioOffset, setAudioOffset] = useState(() => initialStudioRef.current!.audioOffset);
  const [lipSync, setLipSync] = useState(() => initialStudioRef.current!.lipSync);
  const [studioBeatEnabled, setStudioBeatEnabled] = useState(() => initialStudioRef.current!.studioBeatEnabled);

  // Dual Separated Physics Engines + Update-Safe Settings Vault
  const initialVaultRef = useRef<UserPhysicsVault | null>(null);
  if (!initialVaultRef.current) {
    initialVaultRef.current = loadInitialUserVault();
  }
  const [physicsEngineMode, setPhysicsEngineMode] = useState<PhysicsEngineMode>(
    () => initialVaultRef.current!.physicsEngineMode
  );
  const [zzzPhysics, setZzzPhysics] = useState<ZZZPhysicsConfig>(
    () => initialVaultRef.current!.zzzPhysics
  );
  const [secondPhysics, setSecondPhysics] = useState<SecondJiggleConfig>(
    () => initialVaultRef.current!.secondPhysics
  );
  const [pmxBulletPhysics, setPmxBulletPhysics] = useState<PMXBulletPhysicsConfig>(
    () => initialVaultRef.current!.pmxBulletPhysics ?? DEFAULT_PMX_BULLET_CONFIG
  );
  const [zzzCustomPresets, setZzzCustomPresets] = useState<ZZZCustomPreset[]>(
    () => initialVaultRef.current!.zzzCustomPresets
  );
  const [secondCustomPresets, setSecondCustomPresets] = useState<SecondJiggleCustomPreset[]>(
    () => initialVaultRef.current!.secondCustomPresets
  );
  const [vaultUpdatedAt, setVaultUpdatedAt] = useState<number>(
    () => initialVaultRef.current!.updatedAt
  );
  const [physicsFrozen, setPhysicsFrozen] = useState(() => initialStudioRef.current!.physicsFrozen);
  const commitVaultRef = useRef<(patch: Partial<UserPhysicsVault>, immediateIdb?: boolean) => void>(() => {});

  // Diagnostics Modal & Live Stage Polygon / Bone Telemetry
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [renderStats, setRenderStats] = useState<StageRenderStats>({
    fps: 60,
    activeModelName: 'Aria',
    activeVertices: 0,
    activeTriangles: 0,
    sceneVertices: 0,
    sceneTriangles: 0,
    renderedTriangles: 0,
    drawCalls: 0,
    visibleModelCount: 1,
    totalModelCount: 1,
    activeBones: 0,
    totalCastBones: 0,
    springBones: 0,
    ikChains: 0,
    ikIterations: 0,
    grantBones: 0,
    movableBones: 0,
    materialCount: 0,
    morphCount: 0,
    pixelRatio: 1,
    isSoftwareGl: false,
    shadowsEnabled: initialStudioRef.current!.shadowsEnabled,
    showSkeleton: false,
    physicsFrozen: initialStudioRef.current!.physicsFrozen,
    physicsEngineMode: initialVaultRef.current!.physicsEngineMode,
    shaderId: initialStudioRef.current!.shaderId,
    perfMode: initialStudioRef.current!.perfMode,
  });

  // Shaders (each with independent settings) & Stage Environment
  const [shaderId, setShaderId] = useState<ShaderId>(() => initialStudioRef.current!.shaderId);
  const [shaderSettings, setShaderSettings] = useState<Record<ShaderId, ShaderParams>>(
    () => initialStudioRef.current!.shaderSettings
  );
  const [backdrop, setBackdrop] = useState<StageBackdrop>(() => initialStudioRef.current!.backdrop);
  const [showGrid, setShowGrid] = useState(() => initialStudioRef.current!.showGrid);
  const [showAxes, setShowAxes] = useState(() => initialStudioRef.current!.showAxes);
  const [shadowsEnabled, setShadowsEnabled] = useState(() => initialStudioRef.current!.shadowsEnabled);
  const [fogEnabled, setFogEnabled] = useState(() => initialStudioRef.current!.fogEnabled);

  // Bone & Morph Editor
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [eyeTracking, setEyeTracking] = useState(() => initialStudioRef.current!.eyeTracking);
  const [autoBlink, setAutoBlink] = useState(() => initialStudioRef.current!.autoBlink);
  const [selectedBone, setSelectedBone] = useState('腰');
  const [boneOffsets, setBoneOffsets] = useState<Record<string, BonePoseOffset>>({});
  const [hasCopiedPose, setHasCopiedPose] = useState(false);
  const [morphValues, setMorphValues] = useState<Record<string, number>>({});

  // Export & APK
  const [exportQuality, setExportQuality] = useState<VideoExportQuality>(() => initialStudioRef.current!.exportQuality);
  const [perfMode, setPerfMode] = useState<PerformanceMode>(() => initialStudioRef.current!.perfMode);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transparentSnapshot, setTransparentSnapshot] = useState(() => initialStudioRef.current!.transparentSnapshot);
  const [showFreeViewHud, setShowFreeViewHud] = useState(() => initialStudioRef.current!.showFreeViewHud);
  const [showFloatingFps, setShowFloatingFps] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mmd_studio_show_floating_fps_v1');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [fpsResetTrigger, setFpsResetTrigger] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const fullscreenZenRef = useRef(false);
  const [uiSettings, setUiSettings] = useState<UiHudSettings>(() => initialStudioRef.current!.uiSettings);
  const [zipExportConfig, setZipExportConfig] = useState<ZipExportConfig>(
    () => initialStudioRef.current!.zipExportConfig ?? { ...DEFAULT_ZIP_EXPORT_CONFIG }
  );
  const zipExportConfigRef = useRef(zipExportConfig);
  zipExportConfigRef.current = zipExportConfig;
  const [exportStatus, setExportStatus] = useState('');
  const [importedStageName, setImportedStageName] = useState<string | null>(null);
  const [importedStageVMDName, setImportedStageVMDName] = useState<string | null>(null);
  const [importedStageMorphs, setImportedStageMorphs] = useState<ImportedStageMorphItem[]>([]);
  const [importedStageStats, setImportedStageStats] = useState<ImportedStageStatsInfo | null>(null);

  const [stageConfig, setStageConfig] = useState<StageAdvancedConfig>(
    () => initialStudioRef.current!.stageConfig ?? { ...DEFAULT_STAGE_ADVANCED_CONFIG }
  );

  const [experimentalSettings, setExperimentalSettings] = useState<ExperimentalSettings>(
    () => initialStudioRef.current!.experimentalSettings ?? { ...DEFAULT_EXPERIMENTAL_SETTINGS }
  );

  const [advancedRender, setAdvancedRender] = useState<AdvancedRenderConfig>(
    () => initialStudioRef.current!.advancedRender ?? createDefaultAdvancedRenderConfig()
  );
  const [materialSlots, setMaterialSlots] = useState<MaterialSlotSummary[]>([]);

  const [resolutionPreset, setResolutionPreset] = useState<ResolutionPreset>(
    () => initialStudioRef.current!.resolutionPreset ?? 'custom'
  );
  const [customResolutionScale, setCustomResolutionScale] = useState<number>(
    () => initialStudioRef.current!.customResolutionScale ?? 0.75
  );
  const [customTargetFps, setCustomTargetFps] = useState<number>(
    () => initialStudioRef.current!.customTargetFps ?? 30
  );

  const [autoLoadSettings, setAutoLoadSettings] = useState<AutoLoadResourcesSettings>(
    () => initialStudioRef.current!.autoLoadSettings ?? { ...DEFAULT_AUTO_LOAD_SETTINGS }
  );
  const autoLoadSettingsRef = useRef(autoLoadSettings);
  autoLoadSettingsRef.current = autoLoadSettings;

  const initialLastResourcesRef = useRef<LastUsedResourcesSnapshot | null>(null);
  if (!initialLastResourcesRef.current) {
    initialLastResourcesRef.current = loadLastUsedResourcesSnapshot();
  }
  const [lastResourcesSnapshot, setLastResourcesSnapshot] = useState<LastUsedResourcesSnapshot>(
    () => initialLastResourcesRef.current!
  );
  const lastResourcesRef = useRef<LastUsedResourcesSnapshot>(lastResourcesSnapshot);
  const [isAutoLoadingResources, setIsAutoLoadingResources] = useState(false);
  const restoreInFlightRef = useRef(false);

  const updateLastResourcesSnapshot = useCallback(
    (updater: (prev: LastUsedResourcesSnapshot) => LastUsedResourcesSnapshot) => {
      const next = updater(lastResourcesRef.current);
      const stamped: LastUsedResourcesSnapshot = {
        ...next,
        version: 1,
        updatedAt: Date.now(),
      };
      lastResourcesRef.current = stamped;
      setLastResourcesSnapshot(stamped);
      saveLastUsedResourcesSnapshot(stamped);
    },
    []
  );

  useEffect(() => {
    syncUiThemeEffects(uiSettings);
  }, [uiSettings]);

  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const onFsChange = () => {
      const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreen(active);
      if (!active && fullscreenZenRef.current) {
        fullscreenZenRef.current = false;
        setZenMode(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const activeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
    if (activeFs) {
      try {
        if (doc.exitFullscreen) {
          void doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen();
        }
      } catch {
        // ignore fullscreen exit error
      }
      if (fullscreenZenRef.current) {
        fullscreenZenRef.current = false;
        setZenMode(false);
      }
      return;
    }

    const applyHideUiIfWanted = () => {
      if (uiSettings.quickFullscreenHideUi) {
        fullscreenZenRef.current = true;
        setZenMode(true);
      }
    };

    const fallbackCinema = () => {
      if (uiSettings.quickFullscreenAutoZen !== false) {
        fullscreenZenRef.current = true;
        setZenMode(true);
      }
    };

    let requestedNative = false;
    try {
      if (rootEl.requestFullscreen) {
        requestedNative = true;
        rootEl
          .requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions)
          .then(applyHideUiIfWanted)
          .catch(() => {
            rootEl
              .requestFullscreen()
              .then(applyHideUiIfWanted)
              .catch(fallbackCinema);
          });
      } else if (rootEl.webkitRequestFullscreen) {
        requestedNative = true;
        rootEl.webkitRequestFullscreen();
        applyHideUiIfWanted();
      }
    } catch {
      requestedNative = false;
    }
    if (!requestedNative) {
      fallbackCinema();
    }
  }, [uiSettings.quickFullscreenHideUi, uiSettings.quickFullscreenAutoZen]);

  const quickCamTag: '360' | 'M' | 'C' | 'V' =
    cameraMode === 'vmd'
      ? 'V'
      : autoCenterMode === 'active'
        ? 'M'
        : autoCenterMode === 'all'
          ? 'C'
          : '360';

  const handleCycleQuickCameraMode = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (quickCamTag === '360') {
      engine.setCameraMode('free360');
      engine.setAutoCenterMode('active');
      setCameraMode('free360');
      setAutoCenterMode('active');
    } else if (quickCamTag === 'M') {
      engine.setCameraMode('free360');
      engine.setAutoCenterMode('all');
      setCameraMode('free360');
      setAutoCenterMode('all');
    } else if (quickCamTag === 'C') {
      engine.setCameraMode('vmd');
      setCameraMode('vmd');
    } else {
      engine.setCameraMode('free360');
      engine.setAutoCenterMode('off');
      setCameraMode('free360');
      setAutoCenterMode('off');
    }
  }, [quickCamTag]);

  const syncTimelineDOM = useCallback((t: number, d: number) => {
    if (timeTextRef.current) timeTextRef.current.textContent = formatTime(t);
    if (durationTextRef.current) durationTextRef.current.textContent = formatTime(d);
    if (frameTextRef.current) frameTextRef.current.textContent = `F${Math.round(t * 30)}`;
    if (timeRangeRef.current) {
      timeRangeRef.current.max = String(Math.max(0.1, d));
      timeRangeRef.current.value = String(Math.min(t, d));
    }
  }, []);

  useEffect(() => {
    timelineVisibleRef.current = !zenMode && !dockCollapsed;
    if (!zenMode && engineRef.current) {
      const dur =
        Math.max(
          engineRef.current.activeVMD?.duration || 0,
          engineRef.current.getEffectiveCameraVMD()?.duration || 0,
          audioSyncManager.getActiveTrackDuration() || 0
        ) || 8.0;
      syncTimelineDOM(engineRef.current.currentTime, dur);
    }
  }, [zenMode, dockCollapsed, syncTimelineDOM]);

  const refreshCachedLibrary = useCallback(async () => {
    const items = await listCachedAssets();
    setCachedAssets(items);
  }, []);

  const refreshSavedModels = useCallback(async () => {
    const saves = await listSavedModelChanges();
    setSavedModels(saves);
  }, []);

  const syncFromSlot = useCallback((loaded: LoadedMMDModel | null, nextCast: SceneCharacterSummary[], activeId: string) => {
    setModel(loaded);
    setCast(nextCast);
    setActiveCharacterId(activeId);
    setModelParts(loaded ? loaded.parts.map((p) => ({ ...p })) : []);
    if (loaded) {
      setSelectedBone(loaded.boneNames.find((n) => n === '腰' || n.toLowerCase().includes('hip')) || loaded.boneNames[0] || '');
    }
    const slot = engineRef.current?.activeCharacter;
    if (slot) {
      const po: Record<string, BonePoseOffset> = {};
      slot.poseOverrides.forEach((v, k) => {
        po[k] = v;
      });
      setBoneOffsets(po);
      const mo: Record<string, number> = {};
      slot.morphOverrides.forEach((v, k) => {
        mo[k] = v;
      });
      setMorphValues(mo);
    } else {
      setBoneOffsets({});
      setMorphValues({});
    }
    setMaterialSlots(engineRef.current ? engineRef.current.getMaterialSlots(activeId) : []);
  }, []);

  const tryAutoApplySavedForSlot = useCallback(async (charId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    const slot = engine.characters.find((c) => c.id === charId);
    if (!slot) return;
    const key = engine.getSaveKey(slot);
    const saved = await getSavedModelChanges(key);
    if (!saved) return;
    engine.applySavedModelState(saved, slot.id);
    if (slot.id === engine.activeCharacterId) {
      setMaterialSlots(engine.getMaterialSlots(slot.id));
    }
    // IMPORTANT: Never overwrite live real-time shaders, backdrop, or jiggle physics sliders
    // when refreshing the page or loading a model so real-time user settings always persist.
    setSaveStatus(`Loaded saved shape/pose for ${saved.modelName}`);
  }, []);

  useEffect(() => {
    if (!canvasMountRef.current) return;

    const engine = new MMDStageEngine(canvasMountRef.current, {
      onTimeUpdate: (t, d) => {
        if (!timelineVisibleRef.current) return;
        syncTimelineDOM(t, d);
      },
      onFpsUpdate: (measured) => {
        if (fpsTextRef.current) {
          fpsTextRef.current.textContent = String(measured);
        }
      },
      onStatsUpdate: (stats) => {
        setRenderStats(stats);
      },
      onModelLoaded: (loaded, nextCast, activeId) => {
        syncFromSlot(loaded, nextCast, activeId);
        if (engineRef.current) {
          setRenderStats(engineRef.current.getRenderStats());
        }
      },
      onCastChanged: (nextCast, activeId, activeModel) => {
        syncFromSlot(activeModel, nextCast, activeId);
        if (engineRef.current) {
          setRenderStats(engineRef.current.getRenderStats());
        }
      },

      onOrientationChange: (ori, aspect) => {
        setDeviceOrientation(ori);
        setViewportAspect(aspect);
      },

      onContextLost: (lost) => setContextLost(lost),
    });

    const s0 = initialStudioRef.current!;
    engineRef.current = engine;
    engine.setCameraPresetConfigs(s0.cameraPresets);
    engine.setVmdCameraAdapt(s0.vmdCameraAdapt ?? DEFAULT_VMD_CAMERA_ADAPT_CONFIG);
    engine.setFloorGrounding(s0.floorGrounding ?? DEFAULT_FLOOR_GROUNDING_CONFIG);
    engine.zzzPhysics = zzzPhysicsRef.current;
    engine.secondPhysics = secondPhysicsRef.current;
    engine.pmxBulletPhysics = pmxBulletPhysicsRef.current;
    engine.setPhysicsEngineMode(physicsEngineModeRef.current);
    engine.setShader(s0.shaderId, s0.shaderSettings[s0.shaderId] ?? DEFAULT_PER_SHADER_PARAMS[s0.shaderId]);
    engine.setBackdrop(s0.backdrop);
    engine.setShowGrid(s0.showGrid);
    engine.setShowAxes(s0.showAxes);
    engine.setShadowsEnabled(s0.shadowsEnabled);
    engine.setFogEnabled(s0.fogEnabled);
    engine.setPhysicsFrozen(s0.physicsFrozen);
    engine.setCameraFov(s0.cameraFov);
    engine.setCameraFollowActive(s0.followActiveChar);
    engine.setAutoCenterMode(s0.autoCenterMode);
    engine.setAutoOrbit360(s0.autoOrbit360);
    engine.setPerformanceMode(s0.perfMode);
    engine.setEyeTracking(s0.eyeTracking);
    engine.setAutoBlink(s0.autoBlink);
    engine.setLipSyncEnabled(s0.lipSync);
    engine.setAudioOffset(s0.audioOffset);
    engine.playbackSpeed = s0.playbackSpeed ?? 1.0;
    engine.setLoopPlayback(s0.loopPlayback ?? true);
    engine.setStageConfig(s0.stageConfig ?? DEFAULT_STAGE_ADVANCED_CONFIG);
    engine.setExperimentalSettings(s0.experimentalSettings ?? DEFAULT_EXPERIMENTAL_SETTINGS);
    engine.setAdvancedRenderConfig(s0.advancedRender ?? createDefaultAdvancedRenderConfig());
    engine.setCustomResolution(s0.customResolutionScale ?? 0.75, s0.customTargetFps ?? 30);
    engine.setResolutionPreset(s0.resolutionPreset ?? 'custom');
    audioSyncManager.setVolume(s0.audioVolume);
    audioSyncManager.setMuted(s0.audioMuted);
    audioSyncManager.setProceduralBeatEnabled(s0.studioBeatEnabled);

    syncFromSlot(engine.model, engine.getCastSummaries(), engine.activeCharacterId || '');
    setRenderStats(engine.getRenderStats());
    setActiveVMD(engine.activeVMD);
    setActiveCameraVMD(engine.activeCameraVMD);
    refreshCachedLibrary();
    refreshSavedModels();
    if (engine.activeCharacterId) {
      tryAutoApplySavedForSlot(engine.activeCharacterId);
    }

    // Hydrate from IndexedDB vault if browser update wiped localStorage or IDB is newer
    hydrateUserVaultFromIDB({
      version: 1,
      updatedAt: vaultUpdatedAtRef.current,
      physicsEngineMode: physicsEngineModeRef.current,
      zzzPhysics: zzzPhysicsRef.current,
      secondPhysics: secondPhysicsRef.current,
      pmxBulletPhysics: pmxBulletPhysicsRef.current,
      zzzCustomPresets: zzzCustomPresetsRef.current,
      secondCustomPresets: secondCustomPresetsRef.current,
    }).then((restored) => {
      if (!restored) return;
      setPhysicsEngineMode(restored.physicsEngineMode);
      setZzzPhysics(restored.zzzPhysics);
      setSecondPhysics(restored.secondPhysics);
      if (restored.pmxBulletPhysics) {
        setPmxBulletPhysics(restored.pmxBulletPhysics);
      }
      setZzzCustomPresets(restored.zzzCustomPresets);
      setSecondCustomPresets(restored.secondCustomPresets);
      setVaultUpdatedAt(restored.updatedAt);
      if (engineRef.current) {
        engineRef.current.zzzPhysics = restored.zzzPhysics;
        engineRef.current.secondPhysics = restored.secondPhysics;
        if (restored.pmxBulletPhysics) {
          engineRef.current.pmxBulletPhysics = restored.pmxBulletPhysics;
        }
        engineRef.current.setPhysicsEngineMode(restored.physicsEngineMode);
      }
    });

    const studioHydratePromise = hydrateStudioAppSettingsFromIDB(s0).then((restoredStudio) => {
      if (!restoredStudio) return;
      setShaderId(restoredStudio.shaderId);
      setShaderSettings(restoredStudio.shaderSettings);
      setBackdrop(restoredStudio.backdrop);
      setShowGrid(restoredStudio.showGrid);
      setShowAxes(restoredStudio.showAxes);
      setShadowsEnabled(restoredStudio.shadowsEnabled);
      setFogEnabled(restoredStudio.fogEnabled);
      setPhysicsFrozen(restoredStudio.physicsFrozen);
      setCameraMode(restoredStudio.cameraMode);
      setCameraFov(restoredStudio.cameraFov);
      setFollowActiveChar(restoredStudio.followActiveChar);
      setAutoCenterMode(restoredStudio.autoCenterMode);
      setAutoOrbit360(restoredStudio.autoOrbit360);
      setCameraPresets(restoredStudio.cameraPresets);
      setCamKeyframes(restoredStudio.camKeyframes);
      setPerfMode(restoredStudio.perfMode);
      setAudioVolume(restoredStudio.audioVolume);
      setAudioMuted(restoredStudio.audioMuted);
      setAudioOffset(restoredStudio.audioOffset);
      setLipSync(restoredStudio.lipSync);
      setStudioBeatEnabled(restoredStudio.studioBeatEnabled);
      setEyeTracking(restoredStudio.eyeTracking);
      setAutoBlink(restoredStudio.autoBlink);
      setExportQuality(restoredStudio.exportQuality);
      setTransparentSnapshot(restoredStudio.transparentSnapshot);
      setShowFreeViewHud(restoredStudio.showFreeViewHud);
      if (restoredStudio.activeTab) setActiveTab(restoredStudio.activeTab);
      if (typeof restoredStudio.dockCollapsed === 'boolean') setDockCollapsed(restoredStudio.dockCollapsed);
      if (typeof restoredStudio.playbackSpeed === 'number') setPlaybackSpeed(restoredStudio.playbackSpeed);
      if (typeof restoredStudio.loopPlayback === 'boolean') setLoopPlayback(restoredStudio.loopPlayback);
      setUiSettings(restoredStudio.uiSettings);
      if (restoredStudio.stageConfig) setStageConfig(restoredStudio.stageConfig);
      if (restoredStudio.experimentalSettings) setExperimentalSettings(restoredStudio.experimentalSettings);
      if (restoredStudio.advancedRender) setAdvancedRender(restoredStudio.advancedRender);
      if (typeof restoredStudio.customResolutionScale === 'number') {
        setCustomResolutionScale(restoredStudio.customResolutionScale);
      }
      if (typeof restoredStudio.customTargetFps === 'number') {
        setCustomTargetFps(restoredStudio.customTargetFps);
      }
      if (restoredStudio.resolutionPreset) setResolutionPreset(restoredStudio.resolutionPreset);
      if (restoredStudio.vmdCameraAdapt) setVmdCameraAdapt(restoredStudio.vmdCameraAdapt);
      if (restoredStudio.floorGrounding) setFloorGrounding(restoredStudio.floorGrounding);
      if (restoredStudio.autoLoadSettings) {
        autoLoadSettingsRef.current = restoredStudio.autoLoadSettings;
        setAutoLoadSettings(restoredStudio.autoLoadSettings);
      }
      if (restoredStudio.zipExportConfig) {
        zipExportConfigRef.current = restoredStudio.zipExportConfig;
        setZipExportConfig(restoredStudio.zipExportConfig);
      }

      audioSyncManager.setVolume(restoredStudio.audioVolume);
      audioSyncManager.setMuted(restoredStudio.audioMuted);
      audioSyncManager.setProceduralBeatEnabled(restoredStudio.studioBeatEnabled);

      const eng = engineRef.current;
      if (eng) {
        eng.setShader(
          restoredStudio.shaderId,
          restoredStudio.shaderSettings[restoredStudio.shaderId] ??
            DEFAULT_PER_SHADER_PARAMS[restoredStudio.shaderId]
        );
        eng.setBackdrop(restoredStudio.backdrop);
        eng.setShowGrid(restoredStudio.showGrid);
        eng.setShowAxes(restoredStudio.showAxes);
        eng.setShadowsEnabled(restoredStudio.shadowsEnabled);
        eng.setFogEnabled(restoredStudio.fogEnabled);
        eng.setPhysicsFrozen(restoredStudio.physicsFrozen);
        eng.setCameraFov(restoredStudio.cameraFov);
        eng.setCameraFollowActive(restoredStudio.followActiveChar);
        eng.setAutoCenterMode(restoredStudio.autoCenterMode);
        eng.setAutoOrbit360(restoredStudio.autoOrbit360);
        eng.setCameraPresetConfigs(restoredStudio.cameraPresets);
        if (restoredStudio.vmdCameraAdapt) eng.setVmdCameraAdapt(restoredStudio.vmdCameraAdapt);
        if (restoredStudio.floorGrounding) eng.setFloorGrounding(restoredStudio.floorGrounding);
        eng.setPerformanceMode(restoredStudio.perfMode);
        eng.setEyeTracking(restoredStudio.eyeTracking);
        eng.setAutoBlink(restoredStudio.autoBlink);
        eng.setLipSyncEnabled(restoredStudio.lipSync);
        eng.setAudioOffset(restoredStudio.audioOffset);
        eng.playbackSpeed = restoredStudio.playbackSpeed ?? 1.0;
        eng.setLoopPlayback(restoredStudio.loopPlayback ?? true);
        if (restoredStudio.stageConfig) eng.setStageConfig(restoredStudio.stageConfig);
        if (restoredStudio.experimentalSettings) eng.setExperimentalSettings(restoredStudio.experimentalSettings);
        if (restoredStudio.advancedRender) eng.setAdvancedRenderConfig(restoredStudio.advancedRender);
        if (
          typeof restoredStudio.customResolutionScale === 'number' ||
          typeof restoredStudio.customTargetFps === 'number'
        ) {
          eng.setCustomResolution(
            restoredStudio.customResolutionScale ?? 0.75,
            restoredStudio.customTargetFps ?? 30
          );
        }
        if (restoredStudio.resolutionPreset) eng.setResolutionPreset(restoredStudio.resolutionPreset);
      }
    });

    // Startup Auto-Load / Auto-Add Previous Resources (StrictMode-safe with cancellation guard)
    let cancelled = false;
    void (async () => {
      const [, hydratedSnap] = await Promise.all([
        studioHydratePromise,
        hydrateLastUsedResourcesFromIDB(lastResourcesRef.current),
      ]);
      if (cancelled || engineRef.current !== engine) return;
      if (hydratedSnap) {
        lastResourcesRef.current = hydratedSnap;
        setLastResourcesSnapshot(hydratedSnap);
      }

      const cfg = autoLoadSettingsRef.current;
      const snap = lastResourcesRef.current;
      const hasAnySaved =
        snap.modelCacheIds.length > 0 ||
        Boolean(snap.danceVmdCacheId) ||
        Boolean(snap.cameraVmdCacheId) ||
        Boolean(snap.audioCacheId) ||
        Boolean(snap.stagePropCacheId) ||
        Boolean(snap.stageVmdCacheId);

      if (!cfg.enabled || !hasAnySaved) return;

      if (cfg.startupDelayMs > 0) {
        await new Promise<void>((r) => window.setTimeout(r, cfg.startupDelayMs));
      }
      if (cancelled || engineRef.current !== engine) return;

      await runRestorePreviousResources(engine, cfg, snap, () => cancelled || engineRef.current !== engine);
    })();

    return () => {
      cancelled = true;
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshCachedLibrary, refreshSavedModels, syncFromSlot, syncTimelineDOM, tryAutoApplySavedForSlot]);

  const didMountStudioSaveRef = useRef(false);
  useEffect(() => {
    if (!didMountStudioSaveRef.current) {
      didMountStudioSaveRef.current = true;
      return;
    }
    const snapshot: StudioAppSettings = {
      version: STUDIO_SETTINGS_SCHEMA_VERSION,
      updatedAt: Date.now(),
      shaderId,
      shaderSettings,
      backdrop,
      showGrid,
      showAxes,
      shadowsEnabled,
      fogEnabled,
      physicsFrozen,
      cameraMode,
      cameraFov,
      followActiveChar,
      autoCenterMode,
      autoOrbit360,
      cameraPresets,
      camKeyframes,
      perfMode,
      audioVolume,
      audioMuted,
      audioOffset,
      lipSync,
      studioBeatEnabled,
      eyeTracking,
      autoBlink,
      exportQuality,
      transparentSnapshot,
      showFreeViewHud,
      showFloatingPause: false,
      activeTab,
      dockCollapsed,
      playbackSpeed,
      loopPlayback,
      uiSettings,
      stageConfig,
      experimentalSettings,
      advancedRender,
      resolutionPreset,
      customResolutionScale,
      customTargetFps,
      vmdCameraAdapt,
      floorGrounding,
      autoLoadSettings,
      zipExportConfig,
    };
    persistStudioAppSettings(snapshot, false);
  }, [
    activeTab,
    advancedRender,
    audioMuted,
    audioOffset,
    audioVolume,
    autoBlink,
    autoCenterMode,
    autoLoadSettings,
    autoOrbit360,
    backdrop,
    camKeyframes,
    cameraFov,
    cameraMode,
    cameraPresets,
    customResolutionScale,
    customTargetFps,
    dockCollapsed,
    experimentalSettings,
    exportQuality,
    eyeTracking,
    fogEnabled,
    followActiveChar,
    lipSync,
    loopPlayback,
    perfMode,
    physicsFrozen,
    playbackSpeed,
    resolutionPreset,
    shaderId,
    shaderSettings,
    shadowsEnabled,
    showAxes,
    showFreeViewHud,
    showGrid,
    stageConfig,
    studioBeatEnabled,
    transparentSnapshot,
    uiSettings,
    vmdCameraAdapt,
    floorGrounding,
    zipExportConfig,
  ]);

  useEffect(() => {
    engineRef.current?.setVmdCameraAdapt(vmdCameraAdapt);
  }, [vmdCameraAdapt]);

  useEffect(() => {
    engineRef.current?.setFloorGrounding(floorGrounding);
  }, [floorGrounding]);

  useEffect(() => {
    engineRef.current?.setStageConfig(stageConfig);
  }, [stageConfig]);

  useEffect(() => {
    engineRef.current?.setExperimentalSettings(experimentalSettings);
  }, [experimentalSettings]);

  useEffect(() => {
    engineRef.current?.setAdvancedRenderConfig(advancedRender);
  }, [advancedRender]);

  useEffect(() => {
    engineRef.current?.setCustomResolution(customResolutionScale, customTargetFps);
  }, [customResolutionScale, customTargetFps]);

  useEffect(() => {
    engineRef.current?.setResolutionPreset(resolutionPreset);
  }, [resolutionPreset]);

  useEffect(() => {
    engineRef.current?.setCustomCameraTrack(camCreatorEnabled, camCreatorPlaying, camKeyframes);
  }, [camCreatorEnabled, camCreatorPlaying, camKeyframes]);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const id = window.setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  const activeSummary = useMemo(
    () => cast.find((c) => c.id === activeCharacterId) ?? cast[0] ?? null,
    [cast, activeCharacterId]
  );

  const activeBodyProportions: BodyProportions = activeSummary?.proportions ?? DEFAULT_BODY_PROPORTIONS;
  const activeCharacterTransform = useMemo(
    () => ({
      posX: activeSummary?.posX ?? 0,
      posY: activeSummary?.posY ?? 0,
      posZ: activeSummary?.posZ ?? 0,
      rotationY: activeSummary?.rotationY ?? 0,
      scale: activeSummary?.scale ?? 1.0,
      visible: activeSummary?.visible ?? true,
    }),
    [activeSummary]
  );

  const refreshImportedStageMetadata = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setImportedStageVMDName(engine.getImportedStageVMDName());
    setImportedStageMorphs(engine.getImportedStageMorphInfo());
    const st = engine.getImportedStageStats();
    setImportedStageStats(st.source === 'NONE' ? null : st);
  }, []);

  const runRestorePreviousResources = useCallback(
    async (
      engine: MMDStageEngine,
      cfg: AutoLoadResourcesSettings,
      snap: LastUsedResourcesSnapshot,
      isCancelled: () => boolean
    ) => {
      if (restoreInFlightRef.current) return;
      restoreInFlightRef.current = true;
      setIsAutoLoadingResources(true);

      try {
        const maxBytes = Math.max(10, cfg.maxAssetSizeMb) * 1024 * 1024;
        const batchSize = cfg.fastParallelLoad ? 6 : undefined;
        const yieldStep = async () => {
          if (!cfg.fastParallelLoad) {
            await new Promise<void>((r) => window.setTimeout(r, 16));
          }
        };

        const restoredParts: string[] = [];
        const skippedParts: string[] = [];

        const isWithinCap = (size?: number) => typeof size !== 'number' || size <= maxBytes;

        // 1. Restore character models
        if (cfg.autoLoadModels && snap.modelCacheIds.length > 0) {
          const idsToLoad = snap.modelCacheIds.slice(0, Math.max(1, cfg.maxAutoModels));
          let loadedModelCount = 0;
          for (let i = 0; i < idsToLoad.length; i++) {
            if (isCancelled()) return;
            const payload = await getCachedAsset(idsToLoad[i]);
            if (isCancelled()) return;
            if (!payload || payload.kind !== 'model' || !payload.buffer) continue;
            if (!isWithinCap(payload.sizeBytes)) {
              skippedParts.push(`${payload.name} (> ${cfg.maxAssetSizeMb}MB)`);
              continue;
            }
            const texMap = await decodeTexturesFromCache(payload.textures || [], batchSize);
            if (isCancelled()) return;
            const mode = loadedModelCount === 0 ? cfg.modelLoadMode : 'add';
            const loaded = engine.loadBinaryModel(payload.buffer, payload.name, texMap, mode, payload.id);
            setActiveBuiltinModel('custom');
            if (cfg.applySavedPoseOnRestore) {
              await tryAutoApplySavedForSlot(loaded.id);
              if (isCancelled()) return;
            }
            loadedModelCount++;
            restoredParts.push(payload.name);
            await yieldStep();
          }
        }

        // 2. Restore 3D Stage Prop
        if (cfg.autoLoadStageProp && snap.stagePropCacheId) {
          if (isCancelled()) return;
          const payload = await getCachedAsset(snap.stagePropCacheId);
          if (isCancelled()) return;
          if (payload && payload.kind === 'stage' && payload.buffer) {
            if (!isWithinCap(payload.sizeBytes)) {
              skippedParts.push(`${payload.name} (> ${cfg.maxAssetSizeMb}MB)`);
            } else {
              const texMap = await decodeTexturesFromCache(payload.textures || [], batchSize);
              if (isCancelled()) return;
              await engine.loadImportedStageAsset({
                name: payload.name,
                kind: payload.stageKind || 'pmx',
                buffer: payload.buffer,
                textures: texMap,
                extraParts: payload.extraParts,
                cacheId: payload.id,
              });
              if (isCancelled()) return;
              setImportedStageName(engine.getImportedStageName() || payload.name);
              refreshImportedStageMetadata();
              restoredParts.push(`Stage:${payload.name}`);
              await yieldStep();
            }
          }
        }

        // 3. Restore Stage VMD / Lighting
        if (cfg.autoLoadStageVmd && snap.stageVmdCacheId) {
          if (isCancelled()) return;
          const payload = await getCachedAsset(snap.stageVmdCacheId);
          if (isCancelled()) return;
          if (payload && payload.buffer && isWithinCap(payload.sizeBytes)) {
            const vmd = parseVMD(payload.buffer, payload.name);
            vmd.cacheId = payload.id;
            engine.loadImportedStageVMD(vmd);
            refreshImportedStageMetadata();
            restoredParts.push(`StageVMD:${payload.name}`);
            await yieldStep();
          }
        }

        // 4. Restore Dance VMD Motion
        if (cfg.autoLoadDanceVmd && snap.danceVmdCacheId) {
          if (isCancelled()) return;
          const payload = await getCachedAsset(snap.danceVmdCacheId);
          if (isCancelled()) return;
          if (payload && payload.buffer) {
            if (!isWithinCap(payload.sizeBytes)) {
              skippedParts.push(`${payload.name} (> ${cfg.maxAssetSizeMb}MB)`);
            } else {
              const vmd = parseVMD(payload.buffer, payload.name);
              vmd.cacheId = payload.id;
              engine.setVMDMotion(vmd);
              setActiveVMD(vmd);
              if (vmd.hasCamera && !snap.cameraVmdCacheId) {
                engine.setCameraVMDMotion(null);
                setActiveCameraVMD(null);
                engine.setCameraMode('vmd');
                setCameraMode('vmd');
              }
              restoredParts.push(payload.name);
              await yieldStep();
            }
          }
        }

        // 5. Restore Camera VMD Motion
        if (cfg.autoLoadCameraVmd && snap.cameraVmdCacheId) {
          if (isCancelled()) return;
          const payload = await getCachedAsset(snap.cameraVmdCacheId);
          if (isCancelled()) return;
          if (payload && payload.buffer && isWithinCap(payload.sizeBytes)) {
            const camVmd = parseVMD(payload.buffer, payload.name);
            camVmd.cacheId = payload.id;
            if (camVmd.hasCamera && camVmd.cameraFrames.length > 0) {
              engine.setCameraVMDMotion(camVmd);
              setActiveCameraVMD(camVmd);
              engine.setCameraMode('vmd');
              setCameraMode('vmd');
              restoredParts.push(`Cam:${payload.name}`);
            }
            await yieldStep();
          }
        }

        // 6. Restore Audio Track
        if (cfg.autoLoadAudio && snap.audioCacheId) {
          if (isCancelled()) return;
          const payload = await getCachedAsset(snap.audioCacheId);
          if (isCancelled()) return;
          const audioSource = payload?.blob ?? payload?.buffer;
          if (payload && audioSource) {
            if (!isWithinCap(payload.sizeBytes)) {
              skippedParts.push(`${payload.name} (> ${cfg.maxAssetSizeMb}MB)`);
            } else {
              const track = await audioSyncManager.loadAudioFile(audioSource, payload.name, payload.mimeType);
              if (isCancelled()) return;
              setAudioTrack(track);
              restoredParts.push(payload.name);
            }
          }
        }

        if (isCancelled()) return;

        if (restoredParts.length > 0) {
          engine.currentTime = 0;
          engine.isPlaying = cfg.autoPlayOnRestore;
          setIsPlaying(cfg.autoPlayOnRestore);
          const dur =
            Math.max(
              engine.activeVMD?.duration || 0,
              engine.getEffectiveCameraVMD()?.duration || 0,
              audioSyncManager.getActiveTrackDuration() || 0
            ) || 8.0;
          syncTimelineDOM(0, dur);
          const skipSuffix = skippedParts.length > 0 ? ` · Skipped: ${skippedParts.join(', ')}` : '';
          setImportStatus(`Auto-loaded: ${restoredParts.join(' · ')}${skipSuffix}`);
        } else if (skippedParts.length > 0) {
          setImportStatus(`Skipped oversized auto-load: ${skippedParts.join(', ')}`);
        }
      } catch (err) {
        if (!isCancelled()) {
          setImportStatus(err instanceof Error ? err.message : 'Auto-load failed cleanly.');
        }
      } finally {
        restoreInFlightRef.current = false;
        setIsAutoLoadingResources(false);
      }
    },
    [refreshImportedStageMetadata, syncTimelineDOM, tryAutoApplySavedForSlot]
  );

  const handleRestorePreviousNow = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    void runRestorePreviousResources(
      engine,
      autoLoadSettingsRef.current,
      lastResourcesRef.current,
      () => engineRef.current !== engine
    );
  }, [runRestorePreviousResources]);

  const handleResetAutoLoadSettings = useCallback(() => {
    setAutoLoadSettings({ ...DEFAULT_AUTO_LOAD_SETTINGS });
  }, []);

  const handleUploadFiles = useCallback(
    async (files: FileList | File[], forceMode?: 'replace' | 'add') => {
      const engine = engineRef.current;
      if (!engine) return;
      setImportStatus('Fast-loading MMD assets...');

      try {
        const res = await processImportedFiles(files, {
          parallelDecode: autoLoadSettingsRef.current.fastParallelLoad,
        });
        const loadMode = forceMode ?? importMode;

        let importedDanceCacheId: string | null | undefined;
        let importedCamCacheId: string | null | undefined;
        let importedAudioCacheId: string | null | undefined;

        if (res.modelFiles.length > 0) {
          for (let idx = 0; idx < res.modelFiles.length; idx++) {
            const mf = res.modelFiles[idx];
            const mode = idx === 0 ? loadMode : 'add';
            const loaded = engine.loadBinaryModel(mf.buffer, mf.name, mf.textures, mode, mf.cacheId);
            await tryAutoApplySavedForSlot(loaded.id);
          }
          setActiveBuiltinModel('custom');
        }

        if (res.vmdFiles.length > 0) {
          let danceVMD: ParsedVMD | null = null;
          let camVMD: ParsedVMD | null = null;

          for (let i = 0; i < res.vmdFiles.length; i++) {
            const parsed = parseVMD(res.vmdFiles[i].buffer, res.vmdFiles[i].name);
            parsed.cacheId = res.vmdFiles[i].cacheId;
            if (parsed.boneFrames.size > 0 && !danceVMD) {
              danceVMD = parsed;
            }
            if (parsed.hasCamera && parsed.boneFrames.size === 0 && !camVMD) {
              camVMD = parsed;
            } else if (parsed.hasCamera && parsed.boneFrames.size > 0 && parsed === danceVMD) {
              // Combined dance + camera VMD
              camVMD = null;
            }
          }

          if (danceVMD) {
            engine.setVMDMotion(danceVMD);
            setActiveVMD(danceVMD);
            importedDanceCacheId = danceVMD.cacheId ?? null;
            if (danceVMD.hasCamera && !camVMD) {
              engine.setCameraVMDMotion(null);
              setActiveCameraVMD(null);
              importedCamCacheId = null;
            }
          }

          if (camVMD) {
            engine.setCameraVMDMotion(camVMD);
            setActiveCameraVMD(camVMD);
            importedCamCacheId = camVMD.cacheId ?? null;
            engine.setCameraMode('vmd');
            setCameraMode('vmd');
          } else if (danceVMD?.hasCamera) {
            engine.setCameraMode('vmd');
            setCameraMode('vmd');
          }

          engine.isPlaying = true;
          setIsPlaying(true);
          const dur =
            Math.max(
              engine.activeVMD?.duration || 0,
              engine.getEffectiveCameraVMD()?.duration || 0,
              audioSyncManager.getActiveTrackDuration() || 0
            ) || 8.0;
          syncTimelineDOM(0, dur);
        }

        if (res.audioFiles.length > 0) {
          const af = res.audioFiles[0];
          const source = af.file ?? af.buffer;
          if (source) {
            const track = await audioSyncManager.loadAudioFile(source, af.name, af.mimeType);
            af.buffer = undefined;
            setAudioTrack(track);
            if (!af.skippedCache) {
              importedAudioCacheId = af.cacheId;
            }
            if (audioMuted) {
              audioSyncManager.setMuted(false);
              setAudioMuted(false);
            }
            engine.currentTime = 0;
            engine.isPlaying = true;
            setIsPlaying(true);
            const dur =
              Math.max(
                engine.activeVMD?.duration || 0,
                engine.getEffectiveCameraVMD()?.duration || 0,
                track.duration || 0
              ) || 8.0;
            syncTimelineDOM(0, dur);
          }
        }

        const castModelCacheIds = engine.characters
          .map((c) => c.model.cacheId)
          .filter((x): x is string => Boolean(x))
          .slice(0, 4);

        updateLastResourcesSnapshot((prev) => ({
          ...prev,
          modelCacheIds: res.modelFiles.length > 0 ? castModelCacheIds : prev.modelCacheIds,
          danceVmdCacheId: importedDanceCacheId !== undefined ? importedDanceCacheId : prev.danceVmdCacheId,
          cameraVmdCacheId: importedCamCacheId !== undefined ? importedCamCacheId : prev.cameraVmdCacheId,
          audioCacheId: importedAudioCacheId !== undefined ? importedAudioCacheId : prev.audioCacheId,
        }));

        setImportStatus(res.summary);
        void res.cacheWritePromise?.then(() => refreshCachedLibrary());
      } catch (err) {
        setImportStatus(err instanceof Error ? err.message : 'Failed to parse MMD file.');
      }
    },
    [audioMuted, importMode, refreshCachedLibrary, syncTimelineDOM, tryAutoApplySavedForSlot, updateLastResourcesSnapshot]
  );

  const activeCharIdRef = useRef(activeCharacterId);
  activeCharIdRef.current = activeCharacterId;
  const shaderSettingsRef = useRef(shaderSettings);
  shaderSettingsRef.current = shaderSettings;
  const backdropRef = useRef(backdrop);
  backdropRef.current = backdrop;
  const shaderIdRef = useRef(shaderId);
  shaderIdRef.current = shaderId;
  const physicsEngineModeRef = useRef(physicsEngineMode);
  physicsEngineModeRef.current = physicsEngineMode;
  const zzzPhysicsRef = useRef(zzzPhysics);
  zzzPhysicsRef.current = zzzPhysics;
  const secondPhysicsRef = useRef(secondPhysics);
  secondPhysicsRef.current = secondPhysics;
  const pmxBulletPhysicsRef = useRef(pmxBulletPhysics);
  pmxBulletPhysicsRef.current = pmxBulletPhysics;
  const zzzCustomPresetsRef = useRef(zzzCustomPresets);
  zzzCustomPresetsRef.current = zzzCustomPresets;
  const secondCustomPresetsRef = useRef(secondCustomPresets);
  secondCustomPresetsRef.current = secondCustomPresets;
  const vaultUpdatedAtRef = useRef(vaultUpdatedAt);
  vaultUpdatedAtRef.current = vaultUpdatedAt;
  const importModeRef = useRef(importMode);
  importModeRef.current = importMode;
  const exportQualityRef = useRef(exportQuality);
  exportQualityRef.current = exportQuality;
  const transparentSnapshotRef = useRef(transparentSnapshot);
  transparentSnapshotRef.current = transparentSnapshot;
  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;

  const commitVault = useCallback(
    (patch: Partial<UserPhysicsVault>, immediateIdb = false) => {
      const nextTs = Date.now();
      setVaultUpdatedAt(nextTs);
      const nextVault: UserPhysicsVault = {
        version: 1,
        updatedAt: nextTs,
        physicsEngineMode: patch.physicsEngineMode ?? physicsEngineModeRef.current,
        zzzPhysics: patch.zzzPhysics ?? zzzPhysicsRef.current,
        secondPhysics: patch.secondPhysics ?? secondPhysicsRef.current,
        pmxBulletPhysics: patch.pmxBulletPhysics ?? pmxBulletPhysicsRef.current,
        zzzCustomPresets: patch.zzzCustomPresets ?? zzzCustomPresetsRef.current,
        secondCustomPresets: patch.secondCustomPresets ?? secondCustomPresetsRef.current,
      };
      persistUserVault(nextVault, immediateIdb);
    },
    []
  );
  commitVaultRef.current = commitVault;

  const handleLoadCachedAsset = useCallback(
    async (entry: CachedAssetEntry) => {
      const engine = engineRef.current;
      if (!engine) return;
      const payload = await getCachedAsset(entry.id);
      if (!payload) return;

      const batchSize = autoLoadSettingsRef.current.fastParallelLoad ? 6 : undefined;
      const mode = importModeRef.current;
      if (payload.kind === 'model') {
        if (!payload.buffer) return;
        const texMap = await decodeTexturesFromCache(payload.textures || [], batchSize);
        const loaded = engine.loadBinaryModel(payload.buffer, payload.name, texMap, mode, entry.id);
        setActiveBuiltinModel('custom');
        await tryAutoApplySavedForSlot(loaded.id);
        const castModelIds = engine.characters
          .map((c) => c.model.cacheId)
          .filter((x): x is string => Boolean(x))
          .slice(0, 4);
        updateLastResourcesSnapshot((prev) => ({ ...prev, modelCacheIds: castModelIds }));
        setImportStatus(`${mode === 'add' ? 'Added' : 'Loaded'} cached model: ${payload.name}`);
      } else if (payload.kind === 'motion') {
        if (!payload.buffer) return;
        const vmd = parseVMD(payload.buffer, payload.name);
        vmd.cacheId = entry.id;
        if (vmd.hasCamera && vmd.boneFrames.size === 0) {
          engine.setCameraVMDMotion(vmd);
          setActiveCameraVMD(vmd);
          engine.setCameraMode('vmd');
          setCameraMode('vmd');
          updateLastResourcesSnapshot((prev) => ({ ...prev, cameraVmdCacheId: entry.id }));
          setImportStatus(`Loaded cached camera motion: ${payload.name}`);
        } else {
          engine.setVMDMotion(vmd);
          setActiveVMD(vmd);
          if (vmd.hasCamera) {
            engine.setCameraVMDMotion(null);
            setActiveCameraVMD(null);
            engine.setCameraMode('vmd');
            setCameraMode('vmd');
          }
          updateLastResourcesSnapshot((prev) => ({
            ...prev,
            danceVmdCacheId: entry.id,
            cameraVmdCacheId: vmd.hasCamera ? null : prev.cameraVmdCacheId,
          }));
          setImportStatus(`Loaded cached motion: ${payload.name}`);
        }
        engine.isPlaying = true;
        setIsPlaying(true);
        const dur =
          Math.max(
            engine.activeVMD?.duration || 0,
            engine.getEffectiveCameraVMD()?.duration || 0,
            audioSyncManager.getActiveTrackDuration() || 0
          ) || 8.0;
        syncTimelineDOM(0, dur);
      } else if (payload.kind === 'audio') {
        const audioSource = payload.blob ?? payload.buffer;
        if (!audioSource) return;
        const track = await audioSyncManager.loadAudioFile(audioSource, payload.name, payload.mimeType);
        setAudioTrack(track);
        updateLastResourcesSnapshot((prev) => ({ ...prev, audioCacheId: entry.id }));
        if (audioMuted) {
          audioSyncManager.setMuted(false);
          setAudioMuted(false);
        }
        engine.currentTime = 0;
        engine.isPlaying = true;
        setIsPlaying(true);
        const dur =
          Math.max(
            engine.activeVMD?.duration || 0,
            engine.getEffectiveCameraVMD()?.duration || 0,
            track.duration || 0
          ) || 8.0;
        syncTimelineDOM(0, dur);
        setImportStatus(`Synced cached audio: ${payload.name}`);
      } else if (payload.kind === 'stage') {
        if (!payload.buffer) return;
        const texMap = await decodeTexturesFromCache(payload.textures || [], batchSize);
        const loadedName = await engine.loadImportedStageAsset({
          name: payload.name,
          kind: payload.stageKind || 'pmx',
          buffer: payload.buffer,
          textures: texMap,
          extraParts: payload.extraParts,
          cacheId: entry.id,
        });
        setImportedStageName(engine.getImportedStageName() || payload.name);
        refreshImportedStageMetadata();
        updateLastResourcesSnapshot((prev) => ({ ...prev, stagePropCacheId: entry.id }));
        setImportStatus(loadedName);
      } else if (payload.kind === 'stage_vmd') {
        if (!payload.buffer) return;
        const vmd = parseVMD(payload.buffer, payload.name);
        vmd.cacheId = entry.id;
        engine.loadImportedStageVMD(vmd);
        refreshImportedStageMetadata();
        updateLastResourcesSnapshot((prev) => ({ ...prev, stageVmdCacheId: entry.id }));
        setImportStatus(`Loaded cached Stage VMD: ${payload.name}`);
      }
    },
    [audioMuted, refreshImportedStageMetadata, syncTimelineDOM, tryAutoApplySavedForSlot, updateLastResourcesSnapshot]
  );

  const handleDeleteCachedAsset = useCallback(
    async (id: string) => {
      await deleteCachedAsset(id);
      updateLastResourcesSnapshot((prev) => ({
        ...prev,
        modelCacheIds: prev.modelCacheIds.filter((x) => x !== id),
        danceVmdCacheId: prev.danceVmdCacheId === id ? null : prev.danceVmdCacheId,
        cameraVmdCacheId: prev.cameraVmdCacheId === id ? null : prev.cameraVmdCacheId,
        audioCacheId: prev.audioCacheId === id ? null : prev.audioCacheId,
        stagePropCacheId: prev.stagePropCacheId === id ? null : prev.stagePropCacheId,
        stageVmdCacheId: prev.stageVmdCacheId === id ? null : prev.stageVmdCacheId,
      }));
      await refreshCachedLibrary();
    },
    [refreshCachedLibrary, updateLastResourcesSnapshot]
  );

  const handleSaveModelChanges = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const state = engine.exportCharacterSaveState(activeCharIdRef.current);
    if (!state) return;
    state.backdrop = backdropRef.current;
    await saveModelChanges(state);
    await refreshSavedModels();
    setSaveStatus(`Saved changes for ${state.modelName}`);
  }, [refreshSavedModels]);

  const handleExportPMX = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const state = engine.exportCharacterSaveState(activeCharIdRef.current);
    if (!state) return;
    const curShaderId = shaderIdRef.current;
    state.backdrop = backdropRef.current;
    state.shaderId = curShaderId;
    state.shaderParams = shaderSettingsRef.current[curShaderId];
    state.physicsEngineMode = physicsEngineModeRef.current;
    state.zzzPhysics = zzzPhysicsRef.current;
    state.secondJigglePhysics = secondPhysicsRef.current;
    state.pmxBulletPhysics = pmxBulletPhysicsRef.current;
    const jsonStr = JSON.stringify(state, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.modelName || 'mmd-model'}-modified-export.pmx.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setSaveStatus(`Exported modified PMX model package for ${state.modelName}`);
  }, []);

  const handleApplySavedChanges = useCallback(async (key: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    const saved = await getSavedModelChanges(key);
    if (!saved) return;
    engine.applySavedModelState(saved, activeCharIdRef.current);
    const migratedSavedId = migrateLegacyShaderId(saved.shaderId);
    if (migratedSavedId && migratedSavedId in DEFAULT_PER_SHADER_PARAMS) {
      const safeId = migratedSavedId;
      const mergedParams: ShaderParams = {
        ...DEFAULT_PER_SHADER_PARAMS[safeId],
        ...(saved.shaderParams || {}),
      };
      setShaderId(safeId);
      setShaderSettings((prev) => ({ ...prev, [safeId]: mergedParams }));
      engine.setShader(safeId, mergedParams);
    }
    if (saved.backdrop) {
      setBackdrop(saved.backdrop);
      engine.setBackdrop(saved.backdrop);
    }
    setMaterialSlots(engine.getMaterialSlots(activeCharIdRef.current));
    setSaveStatus(`Applied saved shape/pose preset: ${saved.modelName}`);
  }, []);

  const handleDeleteSavedChanges = useCallback(
    async (key: string) => {
      await deleteSavedModelChanges(key);
      await refreshSavedModels();
      setSaveStatus('Removed saved model preset.');
    },
    [refreshSavedModels]
  );

  const handleTogglePlay = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.isPlaying = !engine.isPlaying;
    setIsPlaying(engine.isPlaying);
  }, []);

  const handleToggleLoop = useCallback(() => {
    setLoopPlayback((prev) => {
      const next = !prev;
      engineRef.current?.setLoopPlayback(next);
      return next;
    });
  }, []);

  const handleStepFrame = useCallback((deltaFrames: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.isPlaying = false;
    setIsPlaying(false);
    engine.stepFrame(deltaFrames);
  }, []);

  const handleSeek = useCallback(
    (t: number) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.seekToTime(t);
      const dur =
        Math.max(
          engine.activeVMD?.duration || 0,
          engine.getEffectiveCameraVMD()?.duration || 0,
          audioSyncManager.getActiveTrackDuration() || 0
        ) || 8.0;
      syncTimelineDOM(t, dur);
    },
    [syncTimelineDOM]
  );

  const handleSpeedChange = useCallback((s: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.playbackSpeed = s;
    setPlaybackSpeed(s);
  }, []);

  const handleCameraModeChange = useCallback((mode: CameraViewMode) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setCameraMode(mode);
    setCameraMode(mode);
  }, []);

  const handleCameraFovChange = useCallback((fov: number) => {
    setCameraFov(fov);
    engineRef.current?.setCameraFov(fov);
  }, []);

  const handleToggleFollowActiveChar = useCallback(() => {
    setFollowActiveChar((prev) => {
      const next = !prev;
      engineRef.current?.setCameraFollowActive(next);
      return next;
    });
  }, []);

  const handleCycleAutoCenterMode = useCallback(() => {
    setAutoCenterMode((prev) => {
      const next: AutoCenterMode = prev === 'active' ? 'all' : prev === 'all' ? 'off' : 'active';
      engineRef.current?.setAutoCenterMode(next);
      return next;
    });
  }, []);

  const handleUpdateCameraPreset = useCallback((id: CameraPreset, next: CameraPresetConfig) => {
    setCameraPresets((prev) => {
      const updated = { ...prev, [id]: next };
      saveCameraPresets(updated);
      engineRef.current?.setCameraPresetConfigs(updated);
      engineRef.current?.setCameraPreset(id);
      return updated;
    });
  }, []);

  const handleCaptureCurrentAsPreset = useCallback((id: CameraPreset) => {
    const engine = engineRef.current;
    if (!engine) return;
    const captured = engine.captureCurrentViewAsPreset(id);
    setCameraPresets((prev) => {
      const updated = { ...prev, [id]: captured };
      saveCameraPresets(updated);
      engine.setCameraPresetConfigs(updated);
      return updated;
    });
  }, []);

  const handleResetCameraPreset = useCallback((id: CameraPreset) => {
    const def = { ...DEFAULT_CAMERA_PRESETS[id] };
    setCameraPresets((prev) => {
      const updated = { ...prev, [id]: def };
      saveCameraPresets(updated);
      engineRef.current?.setCameraPresetConfigs(updated);
      engineRef.current?.setCameraPreset(id);
      return updated;
    });
  }, []);

  const handleToggleCamCreatorEnabled = useCallback(() => {
    setCamCreatorEnabled((prev) => {
      const next = !prev;
      if (!next) setCamCreatorPlaying(false);
      return next;
    });
  }, []);

  const handleToggleCamCreatorPlaying = useCallback(() => {
    setCamCreatorPlaying((prev) => !prev);
  }, []);

  const handleApplySimpleCamRecipe = useCallback(
    (recipe: SimpleCameraRecipe, zoomScale: number, cycles: number, curve: CameraKeyframeCurve) => {
      const dur = activeVMD?.duration || 8.0;
      const kfs = createSimpleRecipeKeyframes(
        recipe,
        cameraPresetsRef.current,
        dur,
        zoomScale,
        cycles,
        curve
      );
      setCamKeyframes(kfs);
      setCamCreatorPlaying(true);
    },
    [activeVMD]
  );

  const handleApplySimpleCamChain = useCallback(
    (chain: CameraPreset[], zoomScale: number, cycles: number, curve: CameraKeyframeCurve) => {
      const dur = activeVMD?.duration || 8.0;
      const kfs = buildKeyframesFromPresetChain(chain, cameraPresetsRef.current, dur, {
        zoomScale,
        speedCycles: cycles,
        curve,
      });
      setCamKeyframes(kfs);
      setCamCreatorPlaying(true);
    },
    [activeVMD]
  );

  const handleAddCamKeyframeAtNow = useCallback((presetTag?: CameraPreset) => {
    const engine = engineRef.current;
    if (!engine) return;
    const frame = Math.round((engine.currentTime || 0) * 30);
    let kf: CustomCameraKeyframe;
    if (presetTag) {
      const p = cameraPresetsRef.current[presetTag];
      kf = {
        id: `ckf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        frame,
        yawDeg: p.yawDeg,
        pitchDeg: p.pitchDeg,
        rollDeg: 0,
        distance: p.distance,
        targetYFrac: p.targetYFrac,
        targetOffsetX: p.targetOffsetX,
        fov: p.fov,
        curve: 'smooth',
        presetTag,
      };
      engine.previewCustomKeyframe(kf);
    } else {
      kf = engine.captureCurrentViewAsKeyframe(frame, 'smooth');
    }
    setCamKeyframes((prev) => {
      const filtered = prev.filter((item) => item.frame !== kf.frame);
      return [...filtered, kf].sort((a, b) => a.frame - b.frame);
    });
  }, []);

  const handleUpdateCamKeyframeFromNow = useCallback((id: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    setCamKeyframes((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const snap = engine.captureCurrentViewAsKeyframe(item.frame, item.curve, item.presetTag);
        return { ...snap, id: item.id, rollDeg: item.rollDeg };
      })
    );
  }, []);

  const handleUpdateCamKeyframeFields = useCallback(
    (id: string, patch: Partial<CustomCameraKeyframe>) => {
      setCamKeyframes((prev) => {
        const next = prev
          .map((item) => (item.id === id ? { ...item, ...patch } : item))
          .sort((a, b) => a.frame - b.frame);
        const updated = next.find((item) => item.id === id);
        if (updated && !camCreatorPlaying) {
          engineRef.current?.previewCustomKeyframe(updated);
        }
        return next;
      });
    },
    [camCreatorPlaying]
  );

  const handleDuplicateCamKeyframe = useCallback((id: string) => {
    setCamKeyframes((prev) => {
      const src = prev.find((item) => item.id === id);
      if (!src) return prev;
      const dup: CustomCameraKeyframe = {
        ...src,
        id: `ckf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        frame: src.frame + 30,
      };
      return [...prev, dup].sort((a, b) => a.frame - b.frame);
    });
  }, []);

  const handleDeleteCamKeyframe = useCallback((id: string) => {
    setCamKeyframes((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearCamKeyframes = useCallback(() => {
    setCamCreatorPlaying(false);
    setCamKeyframes([]);
  }, []);

  const handlePreviewCamKeyframe = useCallback((kf: CustomCameraKeyframe) => {
    setCamCreatorPlaying(false);
    const engine = engineRef.current;
    if (!engine) return;
    engine.currentTime = kf.frame / 30;
    syncTimelineDOM(engine.currentTime, engine.activeVMD?.duration || 8.0);
    engine.previewCustomKeyframe(kf);
  }, [syncTimelineDOM]);

  const handleFocusFace = useCallback(() => {
    engineRef.current?.focusCharacterFace(activeCharIdRef.current || undefined);
    setCameraMode('free360');
  }, []);

  const handleToggleAutoOrbit360 = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setAutoOrbit360((prev) => {
      const next = !prev;
      engine.setAutoOrbit360(next);
      if (next && engine.cameraMode === 'vmd') {
        engine.setCameraMode(engine.freeViewMode);
        setCameraMode(engine.freeViewMode);
      }
      return next;
    });
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPreset) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setCameraPreset(preset);
    setCameraMode(engine.cameraMode);
  }, []);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.resetCameraView();
    setCameraMode(engineRef.current?.cameraMode || 'free360');
  }, []);

  const handlePhysicsEngineModeChange = useCallback(
    (mode: PhysicsEngineMode) => {
      setPhysicsEngineMode(mode);
      engineRef.current?.setPhysicsEngineMode(mode);
      commitVault({ physicsEngineMode: mode }, true);
    },
    [commitVault]
  );

  const handleZzzPhysicsChange = useCallback(
    (cfg: ZZZPhysicsConfig) => {
      setZzzPhysics(cfg);
      if (engineRef.current) {
        engineRef.current.zzzPhysics = cfg;
      }
      commitVault({ zzzPhysics: cfg });
    },
    [commitVault]
  );

  const handleSecondPhysicsChange = useCallback(
    (cfg: SecondJiggleConfig) => {
      setSecondPhysics(cfg);
      if (engineRef.current) {
        engineRef.current.secondPhysics = cfg;
      }
      commitVault({ secondPhysics: cfg });
    },
    [commitVault]
  );

  const handlePmxBulletPhysicsChange = useCallback(
    (cfg: PMXBulletPhysicsConfig) => {
      setPmxBulletPhysics(cfg);
      if (engineRef.current) {
        engineRef.current.pmxBulletPhysics = cfg;
      }
      commitVault({ pmxBulletPhysics: cfg });
    },
    [commitVault]
  );

  const handleZzzCustomPresetsChange = useCallback(
    (list: ZZZCustomPreset[]) => {
      setZzzCustomPresets(list);
      commitVault({ zzzCustomPresets: list }, true);
    },
    [commitVault]
  );

  const handleSecondCustomPresetsChange = useCallback(
    (list: SecondJiggleCustomPreset[]) => {
      setSecondCustomPresets(list);
      commitVault({ secondCustomPresets: list }, true);
    },
    [commitVault]
  );

  const handleExportVaultBackup = useCallback(() => {
    const vault: UserPhysicsVault = {
      version: 1,
      updatedAt: vaultUpdatedAtRef.current,
      physicsEngineMode: physicsEngineModeRef.current,
      zzzPhysics: zzzPhysicsRef.current,
      secondPhysics: secondPhysicsRef.current,
      pmxBulletPhysics: pmxBulletPhysicsRef.current,
      zzzCustomPresets: zzzCustomPresetsRef.current,
      secondCustomPresets: secondCustomPresetsRef.current,
    };
    const json = exportFullVaultBackupJson(vault);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mmd-studio-physics-vault-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, []);

  const buildCurrentFullBackup = useCallback((): FullStudioSettingsBackup => {
    const now = Date.now();
    return {
      version: 1,
      updatedAt: vaultUpdatedAtRef.current || now,
      physicsEngineMode: physicsEngineModeRef.current,
      zzzPhysics: zzzPhysicsRef.current,
      secondPhysics: secondPhysicsRef.current,
      pmxBulletPhysics: pmxBulletPhysicsRef.current,
      zzzCustomPresets: zzzCustomPresetsRef.current,
      secondCustomPresets: secondCustomPresetsRef.current,
      studioSettings: {
        version: STUDIO_SETTINGS_SCHEMA_VERSION,
        updatedAt: now,
        shaderId: shaderIdRef.current,
        shaderSettings: shaderSettingsRef.current,
        backdrop: backdropRef.current,
        showGrid,
        showAxes,
        shadowsEnabled,
        fogEnabled,
        physicsFrozen,
        cameraMode,
        cameraFov,
        followActiveChar,
        autoCenterMode,
        autoOrbit360,
        cameraPresets: cameraPresetsRef.current,
        camKeyframes,
        perfMode,
        audioVolume,
        audioMuted,
        audioOffset,
        lipSync,
        studioBeatEnabled,
        eyeTracking,
        autoBlink,
        exportQuality: exportQualityRef.current,
        transparentSnapshot: transparentSnapshotRef.current,
        showFreeViewHud,
        showFloatingPause: false,
        activeTab,
        dockCollapsed,
        playbackSpeed,
        loopPlayback,
        uiSettings,
        stageConfig,
        experimentalSettings,
        advancedRender,
        resolutionPreset,
        customResolutionScale,
        customTargetFps,
        vmdCameraAdapt,
        floorGrounding,
        autoLoadSettings,
        zipExportConfig,
      },
    };
  }, [
    activeTab,
    advancedRender,
    audioMuted,
    audioOffset,
    audioVolume,
    autoBlink,
    autoCenterMode,
    autoLoadSettings,
    autoOrbit360,
    camKeyframes,
    cameraFov,
    cameraMode,
    customResolutionScale,
    customTargetFps,
    dockCollapsed,
    experimentalSettings,
    eyeTracking,
    fogEnabled,
    followActiveChar,
    lipSync,
    loopPlayback,
    perfMode,
    physicsFrozen,
    playbackSpeed,
    resolutionPreset,
    shadowsEnabled,
    showAxes,
    showFreeViewHud,
    showGrid,
    stageConfig,
    studioBeatEnabled,
    uiSettings,
    vmdCameraAdapt,
    floorGrounding,
    zipExportConfig,
  ]);

  const handleSaveAllSettingsNow = useCallback(() => {
    const full = buildCurrentFullBackup();
    const now = Date.now();
    full.updatedAt = now;
    full.studioSettings.updatedAt = now;
    setVaultUpdatedAt(now);
    persistUserVault(full, true);
    persistStudioAppSettings(full.studioSettings, true);
    setExportStatus('Saved all physics, shader, camera & stage settings to browser & IndexedDB storage.');
  }, [buildCurrentFullBackup]);

  const handleExportSettingsBackup = useCallback(() => {
    const full = buildCurrentFullBackup();
    const json = exportFullSettingsBackupJson(full);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dayTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `mmd-studio-settings-${dayTag}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setExportStatus(`Exported settings to device storage (mmd-studio-settings-${dayTag}.json).`);
  }, [buildCurrentFullBackup]);

  const handleImportSettingsBackup = useCallback(
    async (file: File) => {
      const text = await file.text();
      const currentBackup = buildCurrentFullBackup();
      const { backup: restored, hasStudioSettings } = parseFullSettingsBackupJson(text, currentBackup);

      setPhysicsEngineMode(restored.physicsEngineMode);
      setZzzPhysics(restored.zzzPhysics);
      setSecondPhysics(restored.secondPhysics);
      if (restored.pmxBulletPhysics) {
        setPmxBulletPhysics(restored.pmxBulletPhysics);
      }
      setZzzCustomPresets(restored.zzzCustomPresets);
      setSecondCustomPresets(restored.secondCustomPresets);
      setVaultUpdatedAt(restored.updatedAt);
      persistUserVault(restored, true);

      const eng = engineRef.current;
      if (eng) {
        eng.zzzPhysics = restored.zzzPhysics;
        eng.secondPhysics = restored.secondPhysics;
        if (restored.pmxBulletPhysics) {
          eng.pmxBulletPhysics = restored.pmxBulletPhysics;
        }
        eng.setPhysicsEngineMode(restored.physicsEngineMode);
      }

      if (hasStudioSettings) {
        const s = restored.studioSettings;
        setShaderId(s.shaderId);
        setShaderSettings(s.shaderSettings);
        setBackdrop(s.backdrop);
        setShowGrid(s.showGrid);
        setShowAxes(s.showAxes);
        setShadowsEnabled(s.shadowsEnabled);
        setFogEnabled(s.fogEnabled);
        setPhysicsFrozen(s.physicsFrozen);
        setCameraMode(s.cameraMode);
        setCameraFov(s.cameraFov);
        setFollowActiveChar(s.followActiveChar);
        setAutoCenterMode(s.autoCenterMode);
        setAutoOrbit360(s.autoOrbit360);
        setCameraPresets(s.cameraPresets);
        setCamKeyframes(s.camKeyframes);
        setPerfMode(s.perfMode);
        setAudioVolume(s.audioVolume);
        setAudioMuted(s.audioMuted);
        setAudioOffset(s.audioOffset);
        setLipSync(s.lipSync);
        setStudioBeatEnabled(s.studioBeatEnabled);
        setEyeTracking(s.eyeTracking);
        setAutoBlink(s.autoBlink);
        setExportQuality(s.exportQuality);
        setTransparentSnapshot(s.transparentSnapshot);
        setShowFreeViewHud(s.showFreeViewHud);
        if (s.activeTab) setActiveTab(s.activeTab);
        if (typeof s.dockCollapsed === 'boolean') setDockCollapsed(s.dockCollapsed);
        if (typeof s.playbackSpeed === 'number') setPlaybackSpeed(s.playbackSpeed);
        if (typeof s.loopPlayback === 'boolean') setLoopPlayback(s.loopPlayback);
        setUiSettings(s.uiSettings);
        if (s.stageConfig) setStageConfig(s.stageConfig);
        if (s.experimentalSettings) setExperimentalSettings(s.experimentalSettings);
        if (s.advancedRender) setAdvancedRender(s.advancedRender);
        if (typeof s.customResolutionScale === 'number') setCustomResolutionScale(s.customResolutionScale);
        if (typeof s.customTargetFps === 'number') setCustomTargetFps(s.customTargetFps);
        if (s.resolutionPreset) setResolutionPreset(s.resolutionPreset);
        if (s.vmdCameraAdapt) setVmdCameraAdapt(s.vmdCameraAdapt);
        if (s.floorGrounding) setFloorGrounding(s.floorGrounding);
        if (s.autoLoadSettings) setAutoLoadSettings(s.autoLoadSettings);
        if (s.zipExportConfig) setZipExportConfig(s.zipExportConfig);

        audioSyncManager.setVolume(s.audioVolume);
        audioSyncManager.setMuted(s.audioMuted);
        audioSyncManager.setProceduralBeatEnabled(s.studioBeatEnabled);
        persistStudioAppSettings(s, true);

        if (eng) {
          eng.setShader(s.shaderId, s.shaderSettings[s.shaderId] ?? DEFAULT_PER_SHADER_PARAMS[s.shaderId]);
          eng.setBackdrop(s.backdrop);
          eng.setShowGrid(s.showGrid);
          eng.setShowAxes(s.showAxes);
          eng.setShadowsEnabled(s.shadowsEnabled);
          eng.setFogEnabled(s.fogEnabled);
          eng.setPhysicsFrozen(s.physicsFrozen);
          eng.setCameraMode(s.cameraMode);
          eng.setCameraFov(s.cameraFov);
          eng.setCameraFollowActive(s.followActiveChar);
          eng.setAutoCenterMode(s.autoCenterMode);
          eng.setAutoOrbit360(s.autoOrbit360);
          eng.setCameraPresetConfigs(s.cameraPresets);
          if (s.vmdCameraAdapt) eng.setVmdCameraAdapt(s.vmdCameraAdapt);
          if (s.floorGrounding) eng.setFloorGrounding(s.floorGrounding);
          eng.setPerformanceMode(s.perfMode);
          eng.setEyeTracking(s.eyeTracking);
          eng.setAutoBlink(s.autoBlink);
          eng.setLipSyncEnabled(s.lipSync);
          eng.setAudioOffset(s.audioOffset);
          eng.playbackSpeed = s.playbackSpeed ?? 1.0;
          eng.setLoopPlayback(s.loopPlayback ?? true);
          if (s.stageConfig) eng.setStageConfig(s.stageConfig);
          if (s.experimentalSettings) eng.setExperimentalSettings(s.experimentalSettings);
          if (s.advancedRender) eng.setAdvancedRenderConfig(s.advancedRender);
          if (typeof s.customResolutionScale === 'number' || typeof s.customTargetFps === 'number') {
            eng.setCustomResolution(s.customResolutionScale ?? 0.75, s.customTargetFps ?? 30);
          }
          if (s.resolutionPreset) eng.setResolutionPreset(s.resolutionPreset);
        }
      }

      setExportStatus(`Imported & saved settings from ${file.name}.`);
    },
    [buildCurrentFullBackup]
  );

  const handleImportVaultBackup = useCallback(
    async (file: File) => {
      const text = await file.text();
      const currentVault: UserPhysicsVault = {
        version: 1,
        updatedAt: vaultUpdatedAtRef.current,
        physicsEngineMode: physicsEngineModeRef.current,
        zzzPhysics: zzzPhysicsRef.current,
        secondPhysics: secondPhysicsRef.current,
        pmxBulletPhysics: pmxBulletPhysicsRef.current,
        zzzCustomPresets: zzzCustomPresetsRef.current,
        secondCustomPresets: secondCustomPresetsRef.current,
      };
      const restored = parseFullVaultBackupJson(text, currentVault);
      setPhysicsEngineMode(restored.physicsEngineMode);
      setZzzPhysics(restored.zzzPhysics);
      setSecondPhysics(restored.secondPhysics);
      if (restored.pmxBulletPhysics) {
        setPmxBulletPhysics(restored.pmxBulletPhysics);
      }
      setZzzCustomPresets(restored.zzzCustomPresets);
      setSecondCustomPresets(restored.secondCustomPresets);
      setVaultUpdatedAt(restored.updatedAt);
      if (engineRef.current) {
        engineRef.current.zzzPhysics = restored.zzzPhysics;
        engineRef.current.secondPhysics = restored.secondPhysics;
        if (restored.pmxBulletPhysics) {
          engineRef.current.pmxBulletPhysics = restored.pmxBulletPhysics;
        }
        engineRef.current.setPhysicsEngineMode(restored.physicsEngineMode);
      }
      persistUserVault(restored, true);
    },
    []
  );

  const handleTogglePhysicsFrozen = useCallback(() => {
    setPhysicsFrozen((prev) => {
      const next = !prev;
      engineRef.current?.setPhysicsFrozen(next);
      return next;
    });
  }, []);

  const handleSelectShader = useCallback((id: ShaderId) => {
    const nextParams = shaderSettingsRef.current[id] ?? DEFAULT_PER_SHADER_PARAMS[id];
    setShaderId(id);
    engineRef.current?.setShader(id, nextParams);
  }, []);

  const handleShaderChange = useCallback((id: ShaderId, params: ShaderParams) => {
    setShaderId(id);
    setShaderSettings((prev) => ({ ...prev, [id]: params }));
    engineRef.current?.setShader(id, params);
  }, []);

  const handleResetShader = useCallback((id: ShaderId) => {
    const resetParams = { ...DEFAULT_PER_SHADER_PARAMS[id] };
    setShaderId(id);
    setShaderSettings((prev) => ({ ...prev, [id]: resetParams }));
    engineRef.current?.setShader(id, resetParams);
  }, []);

  const handleMaterialSlotOverride = useCallback(
    (materialIndex: number, patch: Partial<MaterialSlotOverride>) => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.setMaterialSlotOverride(materialIndex, patch, activeCharIdRef.current);
      setMaterialSlots(eng.getMaterialSlots(activeCharIdRef.current));
    },
    []
  );

  const handleResetMaterialOverrides = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.resetMaterialOverrides(activeCharIdRef.current);
    setMaterialSlots(eng.getMaterialSlots(activeCharIdRef.current));
  }, []);

  const handleAutoDetectMaterialRoles = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.autoDetectMaterialRoles(activeCharIdRef.current);
    setMaterialSlots(eng.getMaterialSlots(activeCharIdRef.current));
  }, []);

  const handleBackdropChange = useCallback((b: StageBackdrop) => {
    setBackdrop(b);
    engineRef.current?.setBackdrop(b);
  }, []);

  const handleToggleGrid = useCallback(() => {
    setShowGrid((prev) => {
      const next = !prev;
      engineRef.current?.setShowGrid(next);
      return next;
    });
  }, []);

  const handleToggleAxes = useCallback(() => {
    setShowAxes((prev) => {
      const next = !prev;
      engineRef.current?.setShowAxes(next);
      return next;
    });
  }, []);

  const handleToggleShadows = useCallback(() => {
    setShadowsEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setShadowsEnabled(next);
      return next;
    });
  }, []);

  const handleToggleFog = useCallback(() => {
    setFogEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setFogEnabled(next);
      return next;
    });
  }, []);

  const handleBoneOffsetChange = useCallback((boneName: string, offset: BonePoseOffset) => {
    if (!boneName) return;
    setBoneOffsets((prev) => ({ ...prev, [boneName]: offset }));
    engineRef.current?.setBonePoseOffset(boneName, offset);
  }, []);

  const handleResetSingleBone = useCallback((boneName: string) => {
    if (!boneName) return;
    engineRef.current?.resetSingleBoneOffset(boneName);
    setBoneOffsets((prev) => {
      const next = { ...prev };
      delete next[boneName];
      return next;
    });
  }, []);

  const handleMirrorPose = useCallback(() => {
    const next = engineRef.current?.mirrorActivePose();
    if (next) setBoneOffsets(next);
  }, []);

  const handleCopyPose = useCallback(() => {
    const ok = engineRef.current?.copyActivePose();
    if (ok) setHasCopiedPose(true);
  }, []);

  const handlePastePose = useCallback(() => {
    const pasted = engineRef.current?.pastePoseToActive();
    if (pasted) setBoneOffsets(pasted);
  }, []);

  const handleApplyPosePreset = useCallback((preset: ExtendedPosePreset) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setVMDMotion(null);
    engine.isPlaying = false;
    setActiveVMD(null);
    setIsPlaying(false);
    engine.applyPosePreset(preset);
    setBoneOffsets({});
  }, []);

  const handleResetPose = useCallback(() => {
    engineRef.current?.clearPoseOverrides();
    setBoneOffsets({});
  }, []);

  const handleTogglePart = useCallback((partId: string, visible: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPartVisibility(partId, visible);
    setModelParts((prev) => prev.map((p) => (p.id === partId ? { ...p, visible } : p)));
  }, []);

  const handleTogglePartKeyword = useCallback((keyword: 'skirt' | 'shirt', visible: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    const matcher = keyword === 'skirt' ? isSkirtPartName : isShirtPartName;
    const slotParts = engine.activeCharacter?.model.parts || [];
    for (const p of slotParts) {
      if (matcher(p.rawName, p.name)) {
        engine.setPartVisibility(p.id, visible);
      }
    }
    setModelParts((prev) => prev.map((p) => (matcher(p.rawName, p.name) ? { ...p, visible } : p)));
  }, []);

  const handleRestoreAllParts = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setAllPartsVisible(true);
    setModelParts((prev) => prev.map((p) => ({ ...p, visible: true })));
  }, []);

  const handleToggleRecording = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;

    if (isRecordingRef.current) {
      stopRecordingRef.current?.();
      stopRecordingRef.current = null;
      setIsRecording(false);
      return;
    }

    const q = exportQualityRef.current;
    const qLabels: Record<VideoExportQuality, string> = {
      hd_1080p_60: '1080p 60FPS',
      hd_1080p_30: '1080p 30FPS',
      mobile_720p_60: '720p 60FPS',
      hd_720p_30: '720p 30FPS',
      native_60: 'Native 60FPS',
      native_30: 'Native 30FPS',
      lite_30: '30FPS Safe',
    };
    const qLabel = qLabels[q] || '1080p 60FPS';
    setExportStatus(`Recording ${qLabel} video + synced audio...`);
    setIsRecording(true);
    stopRecordingRef.current = engine.start60FPSRecording(
      q,
      (blob, ext) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mmd-studio-${q}-${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setExportStatus(`Saved ${qLabel} ${ext.toUpperCase()} (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`);
      },
      (msg) => {
        setIsRecording(false);
        setExportStatus(msg);
      }
    );
  }, []);

  const handleCapturePNG = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const dataUrl = engine.capturePNG(transparentSnapshotRef.current);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `mmd-studio-render-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setExportStatus('Saved PNG snapshot to device.');
  }, []);

  const handleResetZipExportConfig = useCallback(() => {
    setZipExportConfig({ ...DEFAULT_ZIP_EXPORT_CONFIG });
  }, []);

  const handleDownloadAPKBundle = useCallback(async () => {
    setExportStatus('Compiling offline FreeWebToAPK HTML5 bundle...');
    try {
      const { fileCount, sizeBytes } = await downloadFreeWebToAPKBundle(zipExportConfigRef.current);
      const mb = (sizeBytes / (1024 * 1024)).toFixed(2);
      setExportStatus(`FreeWebToAPK .ZIP ready (${fileCount} compiled files, ${mb} MB) — upload directly to FreeWebToAPK.`);
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Failed to package FreeWebToAPK bundle.');
    }
  }, []);

  const handleDownloadSourceZip = useCallback(async () => {
    setExportStatus('Packaging WebFreeAPK-ready .zip + latest live source/ folder...');
    try {
      const cfg = zipExportConfigRef.current;
      const snapshotJson = cfg.autoExportCurrentSettings
        ? exportFullSettingsBackupJson(buildCurrentFullBackup())
        : undefined;
      const { fileCount, sizeBytes } = await downloadFullSourceZip(cfg, snapshotJson);
      const mb = (sizeBytes / (1024 * 1024)).toFixed(2);
      setExportStatus(`Source .ZIP ready (${fileCount} files, ${mb} MB, live workspace archive).`);
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Failed to package source zip.');
    }
  }, [buildCurrentFullBackup]);

  const handleDownloadShadersPack = useCallback(async () => {
    setExportStatus('Packaging standalone [SHADERS] Feature Pack .zip...');
    try {
      const { fileCount } = await downloadShadersFeaturePackZip(zipExportConfigRef.current);
      setExportStatus(`Shaders Feature Pack .ZIP ready (${fileCount} latest shader & render files).`);
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Failed to package shaders feature pack.');
    }
  }, []);

  const handleDownloadStagesPack = useCallback(async () => {
    setExportStatus('Packaging standalone [STAGES] Dual Feature Pack (Kawaii + Modular) .zip...');
    try {
      const { fileCount } = await downloadStagesFeaturePackZip(zipExportConfigRef.current);
      setExportStatus(`Stages Feature Pack .ZIP ready (${fileCount} latest stage files + textures).`);
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Failed to package stages feature pack.');
    }
  }, []);

  const handleTabChange = useCallback((tab: DockTab) => {
    setActiveTab(tab);
    setDockCollapsed(false);
  }, []);

  const handleCustomResolutionChange = useCallback((scale: number, fps: number) => {
    setCustomResolutionScale(scale);
    setCustomTargetFps(fps);
  }, []);

  const handleToggleCollapse = useCallback(() => setDockCollapsed((c) => !c), []);

  const handleToggleMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      audioSyncManager.setMuted(next);
      return next;
    });
  }, []);

  const handleVolumeChange = useCallback((v: number) => {
    setAudioVolume(v);
    audioSyncManager.setVolume(v);
  }, []);

  const handleAudioOffsetChange = useCallback((sec: number) => {
    setAudioOffset(sec);
    engineRef.current?.setAudioOffset(sec);
  }, []);

  const handleToggleLipSync = useCallback(() => {
    setLipSync((prev) => {
      const next = !prev;
      engineRef.current?.setLipSyncEnabled(next);
      return next;
    });
  }, []);

  const handleRemoveAudio = useCallback(() => {
    audioSyncManager.clearExternalTrack(true);
    setAudioTrack(null);
    setStudioBeatEnabled(false);
    updateLastResourcesSnapshot((prev) => ({ ...prev, audioCacheId: null }));
    setImportStatus('Audio removed.');
  }, [updateLastResourcesSnapshot]);

  const handleToggleStudioBeat = useCallback(() => {
    setStudioBeatEnabled((prev) => {
      const next = !prev;
      audioSyncManager.setProceduralBeatEnabled(next);
      return next;
    });
  }, []);

  const handleSelectCharacter = useCallback((id: string) => {
    engineRef.current?.selectCharacter(id);
  }, []);

  const handleCloneCharacter = useCallback((id: string) => {
    engineRef.current?.cloneCharacter(id);
  }, []);

  const handleToggleCharacterVisible = useCallback((id: string, visible: boolean) => {
    engineRef.current?.setCharacterVisibility(id, visible);
  }, []);

  const handleRemoveCharacter = useCallback((id: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.removeCharacter(id);
    const remainingIds = engine.characters
      .map((c) => c.model.cacheId)
      .filter((x): x is string => Boolean(x))
      .slice(0, 4);
    updateLastResourcesSnapshot((prev) => ({ ...prev, modelCacheIds: remainingIds }));
  }, [updateLastResourcesSnapshot]);

  const handleApplyFormation = useCallback((formation: CastFormation) => {
    engineRef.current?.applyCastFormation(formation);
  }, []);

  const handleStageInteractionModeChange = useCallback((mode: StageInteractionMode) => {
    setStageInteractionMode(mode);
    engineRef.current?.setStageInteractionMode(mode);
  }, []);

  const handleAddBuiltinModel = useCallback(
    async (v: 'aria_idol' | 'luna_cyber') => {
      const loaded = engineRef.current?.loadBuiltinModel(v, 'add');
      if (loaded) await tryAutoApplySavedForSlot(loaded.id);
    },
    [tryAutoApplySavedForSlot]
  );

  const handleUploadExtraModelFiles = useCallback(
    (files: FileList | File[]) => handleUploadFiles(files, 'add'),
    [handleUploadFiles]
  );

  const handleBodyProportionsChange = useCallback((p: BodyProportions) => {
    if (activeCharIdRef.current) {
      engineRef.current?.setBodyProportions(activeCharIdRef.current, p);
    }
  }, []);

  const handleCharacterTransformChange = useCallback(
    (posX: number, posZ: number, rotationY: number, posY?: number, scale?: number) => {
      if (activeCharIdRef.current) {
        engineRef.current?.setCharacterTransform(
          activeCharIdRef.current,
          posX,
          posZ,
          rotationY,
          posY,
          scale
        );
      }
    },
    []
  );

  const handleResetCharacterTransform = useCallback(() => {
    if (activeCharIdRef.current) {
      engineRef.current?.resetCharacterTransform(activeCharIdRef.current);
    }
  }, []);

  const handleSelectBuiltinModel = useCallback(
    async (v: 'aria_idol' | 'luna_cyber') => {
      const loaded = engineRef.current?.loadBuiltinModel(v, importModeRef.current);
      setActiveBuiltinModel(v);
      if (importModeRef.current === 'replace') {
        updateLastResourcesSnapshot((prev) => ({ ...prev, modelCacheIds: [] }));
      }
      if (loaded) await tryAutoApplySavedForSlot(loaded.id);
    },
    [tryAutoApplySavedForSlot, updateLastResourcesSnapshot]
  );

  const handleSelectBuiltinVMD = useCallback(
    (preset: BuiltinMotionPreset) => {
      const vmd = createBuiltinDanceVMD(preset);
      engineRef.current?.setVMDMotion(vmd);
      if (engineRef.current) engineRef.current.isPlaying = true;
      setActiveVMD(vmd);
      updateLastResourcesSnapshot((prev) => ({ ...prev, danceVmdCacheId: null }));
      syncTimelineDOM(0, vmd.duration);
      setIsPlaying(true);
    },
    [syncTimelineDOM, updateLastResourcesSnapshot]
  );

  const handleClearVMD = useCallback(() => {
    engineRef.current?.setVMDMotion(null);
    setActiveVMD(null);
    updateLastResourcesSnapshot((prev) => ({ ...prev, danceVmdCacheId: null }));
  }, [updateLastResourcesSnapshot]);

  const handleUploadCameraVMD = useCallback(
    async (files: FileList | File[]) => {
      const engine = engineRef.current;
      if (!engine) return;
      setImportStatus('Parsing VMD camera track...');
      try {
        const res = await processImportedFiles(files, {
          parallelDecode: autoLoadSettingsRef.current.fastParallelLoad,
        });
        let camVmd: ParsedVMD | null = null;
        for (const vf of res.vmdFiles) {
          const parsed = parseVMD(vf.buffer, vf.name);
          parsed.cacheId = vf.cacheId;
          if (parsed.hasCamera && parsed.cameraFrames.length > 0) {
            camVmd = parsed;
            break;
          }
        }
        if (!camVmd) {
          setImportStatus(
            res.vmdFiles.length > 0
              ? 'Selected VMD contains bone animation only (0 camera keyframes). Use Import Dance Motion for bone VMDs.'
              : 'No valid .vmd or .zip camera motion found.'
          );
          return;
        }
        engine.setCameraVMDMotion(camVmd);
        setActiveCameraVMD(camVmd);
        engine.setCameraMode('vmd');
        setCameraMode('vmd');
        engine.isPlaying = true;
        setIsPlaying(true);
        const dur =
          Math.max(
            engine.activeVMD?.duration || 0,
            camVmd.duration || 0,
            audioSyncManager.getActiveTrackDuration() || 0
          ) || 8.0;
        syncTimelineDOM(0, dur);
        updateLastResourcesSnapshot((prev) => ({
          ...prev,
          cameraVmdCacheId: camVmd.cacheId ?? null,
        }));
        setImportStatus(`Loaded PC MMD Camera: ${camVmd.name} (${camVmd.cameraFrames.length} keyframes)`);
        void res.cacheWritePromise?.then(() => refreshCachedLibrary());
      } catch (err) {
        setImportStatus(err instanceof Error ? err.message : 'Failed to parse VMD camera motion.');
      }
    },
    [refreshCachedLibrary, syncTimelineDOM, updateLastResourcesSnapshot]
  );

  const handleClearCameraVMD = useCallback(() => {
    const engine = engineRef.current;
    if (engine) {
      engine.setCameraVMDMotion(null);
      if (!engine.activeVMD?.hasCamera) {
        engine.setCameraMode('free360');
        setCameraMode('free360');
      }
      const dur =
        Math.max(engine.activeVMD?.duration || 0, audioSyncManager.getActiveTrackDuration() || 0) || 8.0;
      syncTimelineDOM(engine.currentTime, dur);
    }
    setActiveCameraVMD(null);
    updateLastResourcesSnapshot((prev) => ({ ...prev, cameraVmdCacheId: null }));
    setImportStatus('Cleared imported VMD camera track.');
  }, [syncTimelineDOM, updateLastResourcesSnapshot]);

  const handleVmdCameraAdaptChange = useCallback((cfg: VmdCameraAdaptConfig) => {
    setVmdCameraAdapt(cfg);
    engineRef.current?.setVmdCameraAdapt(cfg);
  }, []);

  const handleResetVmdCameraAdapt = useCallback(() => {
    const reset = { ...DEFAULT_VMD_CAMERA_ADAPT_CONFIG };
    setVmdCameraAdapt(reset);
    engineRef.current?.setVmdCameraAdapt(reset);
  }, []);

  const handleFloorGroundingChange = useCallback((cfg: FloorGroundingConfig) => {
    setFloorGrounding(cfg);
    engineRef.current?.setFloorGrounding(cfg);
  }, []);

  const handleResetFloorGrounding = useCallback(() => {
    const reset = { ...DEFAULT_FLOOR_GROUNDING_CONFIG };
    setFloorGrounding(reset);
    engineRef.current?.setFloorGrounding(reset);
  }, []);

  const handleUploadDefault = useCallback((files: FileList | File[]) => handleUploadFiles(files), [handleUploadFiles]);

  const handleTriggerImpulse = useCallback((target: TapJiggleZone) => {
    engineRef.current?.injectImpulseAll(target, 1.35);
  }, []);

  const handleToggleSkeleton = useCallback(() => {
    setShowSkeleton((prev) => {
      const next = !prev;
      engineRef.current?.setShowSkeleton(next);
      return next;
    });
  }, []);

  const handleToggleEyeTracking = useCallback(() => {
    setEyeTracking((prev) => {
      const next = !prev;
      engineRef.current?.setEyeTracking(next);
      return next;
    });
  }, []);

  const handleToggleAutoBlink = useCallback(() => {
    setAutoBlink((prev) => {
      const next = !prev;
      engineRef.current?.setAutoBlink(next);
      return next;
    });
  }, []);

  const handleMorphChange = useCallback((name: string, val: number) => {
    setMorphValues((prev) => ({ ...prev, [name]: val }));
    engineRef.current?.setMorphWeight(name, val);
  }, []);

  const handleApplyMorphPreset = useCallback((preset: MorphQuickPreset) => {
    const updated = engineRef.current?.applyMorphPreset(preset);
    if (updated) setMorphValues(updated);
  }, []);

  const handleToggleTransparentSnapshot = useCallback(() => setTransparentSnapshot((t) => !t), []);
  const handleToggleFreeViewHud = useCallback(() => setShowFreeViewHud((v) => !v), []);
  const handleToggleFloatingFps = useCallback(() => {
    setShowFloatingFps((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mmd_studio_show_floating_fps_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);
  const handleResetFloatingFpsPos = useCallback(() => setFpsResetTrigger((n) => n + 1), []);
  const handleResetUiSettings = useCallback(() => setUiSettings({ ...DEFAULT_UI_HUD_SETTINGS }), []);

  const handleUploadStageFiles = useCallback(async (files: FileList | File[]) => {
    const engine = engineRef.current;
    if (!engine) return;
    setImportStatus('Fast-loading 3D stage prop...');
    try {
      const asset = await processStageImportFiles(files, {
        parallelDecode: autoLoadSettingsRef.current.fastParallelLoad,
      });
      if (!asset) {
        setImportStatus('No valid .glb/.gltf/.obj/.pmx/.pmd/.x/.zip stage file found.');
        return;
      }
      const loadedName = await engine.loadImportedStageAsset(asset);
      setImportedStageName(engine.getImportedStageName() || asset.name);
      refreshImportedStageMetadata();
      updateLastResourcesSnapshot((prev) => ({
        ...prev,
        stagePropCacheId: asset.cacheId ?? prev.stagePropCacheId,
        stageVmdCacheId: asset.stageVmd?.cacheId ?? prev.stageVmdCacheId,
      }));
      setImportStatus(loadedName);
      void asset.cacheWritePromise?.then(() => refreshCachedLibrary());
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Failed to load 3D stage.');
    }
  }, [refreshCachedLibrary, refreshImportedStageMetadata, updateLastResourcesSnapshot]);

  const handleClearStageProp = useCallback(() => {
    engineRef.current?.clearImportedStageProp();
    setImportedStageName(null);
    setImportedStageVMDName(null);
    setImportedStageMorphs([]);
    setImportedStageStats(null);
    updateLastResourcesSnapshot((prev) => ({ ...prev, stagePropCacheId: null, stageVmdCacheId: null }));
    setImportStatus('Cleared imported 3D stage prop.');
  }, [updateLastResourcesSnapshot]);

  const handleUploadStageVMD = useCallback(async (files: FileList | File[]) => {
    const engine = engineRef.current;
    if (!engine) return;
    setImportStatus('Parsing Stage VMD / Light track...');
    try {
      const res = await processImportedFiles(files, {
        parallelDecode: autoLoadSettingsRef.current.fastParallelLoad,
      });
      if (res.vmdFiles.length === 0) {
        setImportStatus('No .vmd file found for stage animation or lighting.');
        return;
      }
      const vf = res.vmdFiles[0];
      const vmd = parseVMD(vf.buffer, vf.name);
      vmd.cacheId = vf.cacheId;
      engine.loadImportedStageVMD(vmd);
      refreshImportedStageMetadata();
      updateLastResourcesSnapshot((prev) => ({ ...prev, stageVmdCacheId: vf.cacheId ?? null }));
      const lightInfo = vmd.hasLight ? ` + ${vmd.lightFrames?.length ?? 0} light keys` : '';
      setImportStatus(`Loaded Stage VMD: ${vmd.name} (${vmd.morphFrames.size} morphs${lightInfo})`);
      void res.cacheWritePromise?.then(() => refreshCachedLibrary());
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Failed to load Stage VMD.');
    }
  }, [refreshCachedLibrary, refreshImportedStageMetadata, updateLastResourcesSnapshot]);

  const handleClearStageVMD = useCallback(() => {
    engineRef.current?.clearImportedStageVMD();
    setImportedStageVMDName(null);
    updateLastResourcesSnapshot((prev) => ({ ...prev, stageVmdCacheId: null }));
    setImportStatus('Cleared Stage VMD motion/light track.');
  }, [updateLastResourcesSnapshot]);

  const handleStageMorphChange = useCallback((name: string, weight: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setImportedStageMorphWeight(name, weight);
    setImportedStageMorphs((prev) =>
      prev.map((m) => (m.name === name ? { ...m, weight } : m))
    );
  }, []);

  const handleResetStageMorphs = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.clearImportedStageMorphOverrides();
    setImportedStageMorphs(engine.getImportedStageMorphInfo());
  }, []);

  const handleApplyEditedVMD = useCallback(
    (vmd: ParsedVMD) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.setVMDMotion(vmd);
      engine.isPlaying = true;
      setIsPlaying(true);
      setActiveVMD(vmd);
      syncTimelineDOM(0, vmd.duration);
    },
    [syncTimelineDOM]
  );

  const activeSaveKey = activeSummary?.saveKey || '';
  const hasSavedForActive = Boolean(activeSaveKey && savedModels.some((s) => s.key === activeSaveKey));

  return (
    <div
      className="relative w-full h-full min-h-full max-h-full bg-[#050608] overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files?.length) {
          setActiveTab('import');
          setDockView('detail');
          setDockCollapsed(false);
          handleUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Isolated 3D WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Drag & Drop Overlay */}
      {dragActive && (
        <div className="fixed inset-0 z-40 bg-black/45 border-2 border-dashed border-white/80 flex flex-col items-center justify-center pointer-events-none neon-ui">
          <FolderOpen className="w-12 h-12 neon-cyan mb-3" />
          <div className="metallic-title-plate font-display text-lg font-semibold">
            Drop PMX / PMD, VMD Motion, Audio, or ZIP
          </div>
          <div className="text-sm neon-ui mt-1">Instant offline loading with motion-aware jiggle physics</div>
        </div>
      )}

      {/* WebGL Context Lost Banner */}
      {contextLost && (
        <div className="fixed inset-0 z-50 bg-black/60 flex flex-col items-center justify-center p-6 text-center neon-ui">
          <div className="metallic-title-plate font-display text-lg font-semibold">WebGL Context Paused</div>
          <p className="text-sm neon-ui mt-1.5">Restoring 3D viewport cleanly without reloading...</p>
        </div>
      )}

      {/* Free View Polygon Counter & Bones Quick HUD (bottom-left on mobile, top-left below Pause on md+) */}
      {!zenMode && cameraMode === 'free360' && showFreeViewHud && (
        <div
          style={{
            transform: `scale(${uiSettings.hudScale})`,
            bottom: 'max(8px, env(safe-area-inset-bottom, 8px))',
            left: 'max(6px, env(safe-area-inset-left, 6px))',
          }}
          className="fixed origin-bottom-left md:top-14 md:bottom-auto md:left-2 md:origin-top-left z-20 pointer-events-auto max-w-[calc(100vw-12px)] md:max-w-[calc(100vw-356px)] neon-ui flex items-stretch gap-1"
        >
          <button
            onClick={() => setDiagnosticsOpen(true)}
            title="Tap to open Polygon Count, Bones & Why It Sometimes Lags guide"
            className="relative overflow-hidden px-2 py-1 rounded-md ui-hud-surface neon-frame-anim border border-white/35 hover:border-white/80 text-left flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono-tabular leading-tight"
          >
            <NeonOutlineOrbit soft />
            <span className="relative z-10 font-bold neon-cyan whitespace-nowrap">FREE VIEW</span>
            <span className="relative z-10 neon-ui font-semibold whitespace-nowrap">
              {renderStats.sceneTriangles.toLocaleString()} tris
            </span>
            <span className="relative z-10 neon-pink whitespace-nowrap">
              {renderStats.renderedTriangles.toLocaleString()} drawn
            </span>
            <span className="relative z-10 neon-cyan whitespace-nowrap">
              {renderStats.activeBones}b ({renderStats.springBones} phys)
            </span>
            <span className="relative z-10 neon-ui/80 whitespace-nowrap">{renderStats.drawCalls} draws</span>
          </button>
          <button
            onClick={handleToggleFreeViewHud}
            title="Hide Free View polygon HUD"
            aria-label="Hide Free View polygon HUD"
            className="hud-neon-icon-btn px-1.5 flex items-center justify-center shrink-0 transition-transform active:scale-90"
          >
            <NeonOutlineIcon
              sizeClass="w-3.5 h-3.5"
              renderIcon={(cls, sw) => <X className={cls} strokeWidth={sw} />}
            />
          </button>
        </div>
      )}

      {/* Quick Actions Stack: Fullscreen + Bounce (Love) + Camera Mode (360 / M / C / V) + Reset Camera */}
      {!zenMode && uiSettings.quickHudVisible !== false && (
        <div
          style={{
            transform: `scale(${(uiSettings.hudScale ?? 1) * (uiSettings.quickHudIconScale ?? 1)})`,
            opacity: uiSettings.quickHudOpacity ?? 0.96,
            gap: `${uiSettings.quickHudButtonGap ?? 10}px`,
            ...(uiSettings.quickHudSide === 'right'
              ? { right: 'max(6px, env(safe-area-inset-right, 6px))' }
              : { left: 'max(6px, env(safe-area-inset-left, 6px))' }),
            bottom:
              uiSettings.quickHudSide !== 'right' && cameraMode === 'free360' && showFreeViewHud
                ? `calc(max(8px, env(safe-area-inset-bottom, 8px)) + ${44 + (uiSettings.quickHudBottomOffset ?? 0)}px)`
                : `calc(max(8px, env(safe-area-inset-bottom, 8px)) + ${uiSettings.quickHudBottomOffset ?? 0}px)`,
          }}
          className={`fixed md:!bottom-3 z-20 flex flex-col items-stretch pointer-events-none ${
            uiSettings.quickHudSide === 'right' ? 'md:right-2 origin-bottom-right' : 'md:left-2 origin-bottom-left'
          }`}
        >
          {/* Fullscreen Cinema View Button (Above Love) */}
          {uiSettings.quickFullscreenBtn !== false && (
            <button
              onClick={handleToggleFullscreen}
              className="hud-neon-icon-btn pointer-events-auto p-1.5 transition-transform active:scale-90"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen View'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen View'}
            >
              <NeonOutlineIcon
                renderIcon={(cls, sw) =>
                  isFullscreen ? (
                    <svg
                      className={cls}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={sw}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 9h4a1 1 0 0 0 1-1V4" />
                      <path d="M20 9h-4a1 1 0 0 1-1-1V4" />
                      <path d="M4 15h4a1 1 0 0 1 1 1v4" />
                      <path d="M20 15h-4a1 1 0 0 0-1 1v4" />
                      <circle cx="12" cy="12" r="1.6" />
                    </svg>
                  ) : (
                    <svg
                      className={cls}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={sw}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M8 3H4.5A1.5 1.5 0 0 0 3 4.5V8" />
                      <path d="M16 3h3.5A1.5 1.5 0 0 1 21 4.5V8" />
                      <path d="M8 21H4.5A1.5 1.5 0 0 1 3 19.5V16" />
                      <path d="M16 21h3.5a1.5 1.5 0 0 0 1.5-1.5V16" />
                      <path d="M3.5 3.5L8.5 8.5" />
                      <path d="M20.5 3.5L15.5 8.5" />
                      <path d="M3.5 20.5L8.5 15.5" />
                      <path d="M20.5 20.5L15.5 15.5" />
                      <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
                    </svg>
                  )
                }
              />
            </button>
          )}

          {/* Jiggle Bounce Love Heart Icon Button */}
          {uiSettings.quickBounceBtn !== false && (
            <button
              onClick={() => handleTriggerImpulse('all')}
              className="hud-neon-icon-btn hud-neon-pink pointer-events-auto p-1.5 transition-transform active:scale-90"
              title="Trigger Jiggle Physics Bounce"
            >
              <NeonOutlineIcon
                renderIcon={(cls, sw) => (
                  <svg
                    className={cls}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  </svg>
                )}
              />
            </button>
          )}

          {/* Camera Mode Quick Switcher (DSLR Icon) - Cycles: 360 -> M (Model) -> C (Center All) -> V (VMD) */}
          {uiSettings.quickCameraModeBtn !== false && (
            <button
              onClick={handleCycleQuickCameraMode}
              className={`hud-neon-icon-btn pointer-events-auto p-1.5 transition-transform active:scale-90 relative ${
                quickCamTag === 'V' ? '' : 'hud-neon-amber'
              }`}
              title={`Camera Mode: ${quickCamTag === '360' ? '360 Free Views' : quickCamTag === 'M' ? 'Center Model' : quickCamTag === 'C' ? 'Center All' : 'VMD Camera Motion'}`}
            >
              {/* Hollow Outline DSLR Camera Icon */}
              <NeonOutlineIcon
                renderIcon={(cls, sw) => (
                  <svg
                    className={cls}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={sw}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                    <circle cx="12" cy="13" r="3.2" />
                  </svg>
                )}
              />
              <span
                className={`absolute -top-1 -right-1.5 font-bold leading-none hud-neon-icon-tag ${
                  quickCamTag === '360' ? 'text-[7.5px] tracking-tighter' : 'text-[8.5px]'
                }`}
              >
                {quickCamTag}
              </span>
            </button>
          )}

          {/* Reset Camera Icon Button */}
          {uiSettings.quickResetCamBtn !== false && (
            <button
              onClick={handleResetCamera}
              className="hud-neon-icon-btn pointer-events-auto p-1.5 transition-transform active:scale-90"
              title="Reset Camera View"
            >
              <NeonOutlineIcon
                renderIcon={(cls, sw) => <RotateCcw className={cls} strokeWidth={sw} />}
              />
            </button>
          )}
        </div>
      )}

      {/* Small Moveable Floating FPS Counter */}
      {!zenMode && showFloatingFps && (
        <FloatingFpsBadge
          fpsTextRef={fpsTextRef}
          initialFps={renderStats.fps}
          hudScale={uiSettings.hudScale}
          resetTrigger={fpsResetTrigger}
        />
      )}

      {/* Collapsible Top-Right Studio Panel */}
      {!zenMode && (
        <StudioDock
          activeTab={activeTab}
          onTabChange={handleTabChange}
          dockView={dockView}
          onDockViewChange={setDockView}
          collapsed={dockCollapsed}
          onToggleCollapse={handleToggleCollapse}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          loopPlayback={loopPlayback}
          onToggleLoop={handleToggleLoop}
          onStepFrame={handleStepFrame}
          timeTextRef={timeTextRef}
          durationTextRef={durationTextRef}
          frameTextRef={frameTextRef}
          timeRangeRef={timeRangeRef}
          initialTime={engineRef.current?.currentTime ?? 0}
          initialDuration={
            Math.max(activeVMD?.duration || 0, activeCameraVMD?.duration || 0, audioTrack?.duration || 0) || 8
          }
          onSeek={handleSeek}
          playbackSpeed={playbackSpeed}
          onSpeedChange={handleSpeedChange}
          cameraMode={cameraMode}
          cameraFov={cameraFov}
          onCameraFovChange={handleCameraFovChange}
          followActiveChar={followActiveChar}
          onToggleFollowActiveChar={handleToggleFollowActiveChar}
          autoCenterMode={autoCenterMode}
          onCycleAutoCenterMode={handleCycleAutoCenterMode}
          cameraPresets={cameraPresets}
          onUpdateCameraPreset={handleUpdateCameraPreset}
          onCaptureCurrentAsPreset={handleCaptureCurrentAsPreset}
          onResetCameraPreset={handleResetCameraPreset}
          camCreatorEnabled={camCreatorEnabled}
          onToggleCamCreatorEnabled={handleToggleCamCreatorEnabled}
          camCreatorMode={camCreatorMode}
          onCamCreatorModeChange={setCamCreatorMode}
          camCreatorPlaying={camCreatorPlaying}
          onToggleCamCreatorPlaying={handleToggleCamCreatorPlaying}
          camKeyframes={camKeyframes}
          onApplySimpleCamRecipe={handleApplySimpleCamRecipe}
          onApplySimpleCamChain={handleApplySimpleCamChain}
          onAddCamKeyframeAtNow={handleAddCamKeyframeAtNow}
          onUpdateCamKeyframeFromNow={handleUpdateCamKeyframeFromNow}
          onUpdateCamKeyframeFields={handleUpdateCamKeyframeFields}
          onDuplicateCamKeyframe={handleDuplicateCamKeyframe}
          onDeleteCamKeyframe={handleDeleteCamKeyframe}
          onClearCamKeyframes={handleClearCamKeyframes}
          onPreviewCamKeyframe={handlePreviewCamKeyframe}
          onFocusFace={handleFocusFace}
          hasVMDCamera={Boolean(activeCameraVMD?.hasCamera || activeVMD?.hasCamera)}
          activeCameraVMD={activeCameraVMD}
          vmdCameraAdapt={vmdCameraAdapt}
          deviceOrientation={deviceOrientation}
          viewportAspect={viewportAspect}
          onCameraModeChange={handleCameraModeChange}
          autoOrbit360={autoOrbit360}
          onToggleAutoOrbit360={handleToggleAutoOrbit360}
          onSelectCameraPreset={handleSelectCameraPreset}
          onResetCamera={handleResetCamera}
          onUploadCameraVMD={handleUploadCameraVMD}
          onClearCameraVMD={handleClearCameraVMD}
          onVmdCameraAdaptChange={handleVmdCameraAdaptChange}
          onResetVmdCameraAdapt={handleResetVmdCameraAdapt}
          floorGrounding={floorGrounding}
          onFloorGroundingChange={handleFloorGroundingChange}
          onResetFloorGrounding={handleResetFloorGrounding}
          audioTrack={audioTrack}
          audioMuted={audioMuted}
          onToggleMute={handleToggleMute}
          audioVolume={audioVolume}
          onVolumeChange={handleVolumeChange}
          audioOffset={audioOffset}
          onAudioOffsetChange={handleAudioOffsetChange}
          lipSync={lipSync}
          onToggleLipSync={handleToggleLipSync}
          studioBeatEnabled={studioBeatEnabled}
          onRemoveAudio={handleRemoveAudio}
          onToggleStudioBeat={handleToggleStudioBeat}
          model={model}
          cast={cast}
          activeCharacterId={activeCharacterId}
          onSelectCharacter={handleSelectCharacter}
          onCloneCharacter={handleCloneCharacter}
          onToggleCharacterVisible={handleToggleCharacterVisible}
          onRemoveCharacter={handleRemoveCharacter}
          onApplyFormation={handleApplyFormation}
          importMode={importMode}
          onImportModeChange={setImportMode}
          onAddBuiltinModel={handleAddBuiltinModel}
          onUploadExtraModelFiles={handleUploadExtraModelFiles}
          stageInteractionMode={stageInteractionMode}
          onStageInteractionModeChange={handleStageInteractionModeChange}
          bodyProportions={activeBodyProportions}
          onBodyProportionsChange={handleBodyProportionsChange}
          characterTransform={activeCharacterTransform}
          onCharacterTransformChange={handleCharacterTransformChange}
          onResetCharacterTransform={handleResetCharacterTransform}
          parts={modelParts}
          onTogglePart={handleTogglePart}
          onTogglePartKeyword={handleTogglePartKeyword}
          onRestoreAllParts={handleRestoreAllParts}
          activeBuiltinModel={activeBuiltinModel}
          onSelectBuiltinModel={handleSelectBuiltinModel}
          activeVMD={activeVMD}
          onSelectBuiltinVMD={handleSelectBuiltinVMD}
          onClearVMD={handleClearVMD}
          onUploadFiles={handleUploadDefault}
          importStatus={importStatus}
          cachedAssets={cachedAssets}
          onLoadCachedAsset={handleLoadCachedAsset}
          onDeleteCachedAsset={handleDeleteCachedAsset}
          autoLoadSettings={autoLoadSettings}
          lastResourcesSnapshot={lastResourcesSnapshot}
          isAutoLoadingResources={isAutoLoadingResources}
          onAutoLoadSettingsChange={setAutoLoadSettings}
          onResetAutoLoadSettings={handleResetAutoLoadSettings}
          onRestorePreviousNow={handleRestorePreviousNow}
          savedModels={savedModels}
          hasSavedForActive={hasSavedForActive}
          activeSaveKey={activeSaveKey}
          saveStatus={saveStatus}
          onSaveModelChanges={handleSaveModelChanges}
          onApplySavedChanges={handleApplySavedChanges}
          onDeleteSavedChanges={handleDeleteSavedChanges}
          onExportPMX={handleExportPMX}
          physicsEngineMode={physicsEngineMode}
          onPhysicsEngineModeChange={handlePhysicsEngineModeChange}
          zzzPhysics={zzzPhysics}
          secondPhysics={secondPhysics}
          pmxBulletPhysics={pmxBulletPhysics}
          pmxBulletStats={renderStats.pmxBulletStats}
          zzzCustomPresets={zzzCustomPresets}
          secondCustomPresets={secondCustomPresets}
          onZzzCustomPresetsChange={handleZzzCustomPresetsChange}
          onSecondCustomPresetsChange={handleSecondCustomPresetsChange}
          physicsFrozen={physicsFrozen}
          onTogglePhysicsFrozen={handleTogglePhysicsFrozen}
          onZzzPhysicsChange={handleZzzPhysicsChange}
          onSecondPhysicsChange={handleSecondPhysicsChange}
          onPmxBulletPhysicsChange={handlePmxBulletPhysicsChange}
          onTriggerImpulse={handleTriggerImpulse}
          onExportVaultBackup={handleExportVaultBackup}
          onImportVaultBackup={handleImportVaultBackup}
          vaultUpdatedAt={vaultUpdatedAt}
          onOpenDiagnostics={() => setDiagnosticsOpen(true)}
          shaderId={shaderId}
          shaderParams={shaderSettings[shaderId]}
          onSelectShader={handleSelectShader}
          onShaderChange={handleShaderChange}
          onResetShader={handleResetShader}
          backdrop={backdrop}
          onBackdropChange={handleBackdropChange}
          showGrid={showGrid}
          onToggleGrid={handleToggleGrid}
          showAxes={showAxes}
          onToggleAxes={handleToggleAxes}
          shadowsEnabled={shadowsEnabled}
          onToggleShadows={handleToggleShadows}
          fogEnabled={fogEnabled}
          onToggleFog={handleToggleFog}
          showFreeViewHud={showFreeViewHud}
          onToggleFreeViewHud={handleToggleFreeViewHud}
          advancedRender={advancedRender}
          onAdvancedRenderChange={setAdvancedRender}
          materialSlots={materialSlots}
          onMaterialSlotOverride={handleMaterialSlotOverride}
          onResetMaterialOverrides={handleResetMaterialOverrides}
          onAutoDetectMaterialRoles={handleAutoDetectMaterialRoles}
          showSkeleton={showSkeleton}
          onToggleSkeleton={handleToggleSkeleton}
          eyeTracking={eyeTracking}
          onToggleEyeTracking={handleToggleEyeTracking}
          autoBlink={autoBlink}
          onToggleAutoBlink={handleToggleAutoBlink}
          selectedBone={selectedBone}
          onSelectBone={setSelectedBone}
          boneOffset={boneOffsets[selectedBone] || EMPTY_BONE_OFFSET}
          onBoneOffsetChange={handleBoneOffsetChange}
          onApplyPosePreset={handleApplyPosePreset}
          onMirrorPose={handleMirrorPose}
          onCopyPose={handleCopyPose}
          onPastePose={handlePastePose}
          hasCopiedPose={hasCopiedPose}
          onResetSingleBone={handleResetSingleBone}
          onResetPose={handleResetPose}
          morphValues={morphValues}
          onMorphChange={handleMorphChange}
          onApplyMorphPreset={handleApplyMorphPreset}
          exportQuality={exportQuality}
          onExportQualityChange={setExportQuality}
          isRecording={isRecording}
          recordingSeconds={recordingSeconds}
          onToggleRecording={handleToggleRecording}
          transparentSnapshot={transparentSnapshot}
          onToggleTransparentSnapshot={handleToggleTransparentSnapshot}
          onCapturePNG={handleCapturePNG}
          onDownloadAPKBundle={handleDownloadAPKBundle}
          onDownloadSourceZip={handleDownloadSourceZip}
          onDownloadShadersPack={handleDownloadShadersPack}
          onDownloadStagesPack={handleDownloadStagesPack}
          onSaveAllSettingsNow={handleSaveAllSettingsNow}
          onExportSettingsBackup={handleExportSettingsBackup}
          onImportSettingsBackup={handleImportSettingsBackup}
          exportStatus={exportStatus}
          uiSettings={uiSettings}
          onUiSettingsChange={setUiSettings}
          onResetUiSettings={handleResetUiSettings}
          showFloatingFps={showFloatingFps}
          onToggleFloatingFps={handleToggleFloatingFps}
          onResetFloatingFpsPos={handleResetFloatingFpsPos}
          zipExportConfig={zipExportConfig}
          onZipExportConfigChange={setZipExportConfig}
          onResetZipExportConfig={handleResetZipExportConfig}
          stageConfig={stageConfig}
          onStageConfigChange={setStageConfig}
          experimentalSettings={experimentalSettings}
          onExperimentalSettingsChange={setExperimentalSettings}
          resolutionPreset={resolutionPreset}
          onResolutionPresetChange={setResolutionPreset}
          customResolutionScale={customResolutionScale}
          customTargetFps={customTargetFps}
          onCustomResolutionChange={handleCustomResolutionChange}
          importedStageName={importedStageName}
          importedStageVMDName={importedStageVMDName}
          importedStageMorphs={importedStageMorphs}
          importedStageStats={importedStageStats}
          onUploadStageFiles={handleUploadStageFiles}
          onClearStageProp={handleClearStageProp}
          onUploadStageVMD={handleUploadStageVMD}
          onClearStageVMD={handleClearStageVMD}
          onStageMorphChange={handleStageMorphChange}
          onResetStageMorphs={handleResetStageMorphs}
          onApplyEditedVMD={handleApplyEditedVMD}
        />
      )}

      {/* Top-Left Compact Icon Trio: Pause, Hide, UI Settings */}
      {!zenMode && (
        <div
          style={{
            top: 'max(8px, env(safe-area-inset-top, 8px))',
            left: 'max(10px, env(safe-area-inset-left, 10px))',
          }}
          className="fixed z-30 flex items-center gap-2.5 pointer-events-none"
        >
          {/* Pause / Play */}
          <button
            onClick={handleTogglePlay}
            className="hud-neon-icon-btn pointer-events-auto p-1.5 transition-transform active:scale-90"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            <NeonOutlineIcon
              renderIcon={(cls, sw) =>
                isPlaying ? (
                  <Pause className={cls} strokeWidth={sw} />
                ) : (
                  <Play className={cls} strokeWidth={sw} />
                )
              }
            />
          </button>

          {/* Hide UI */}
          <button
            onClick={() => setZenMode(true)}
            className="hud-neon-icon-btn pointer-events-auto p-1.5 transition-transform active:scale-90"
            title="Hide entire UI (Tap top-left to unhide)"
          >
            <NeonOutlineIcon
              renderIcon={(cls, sw) => <EyeOff className={cls} strokeWidth={sw} />}
            />
          </button>

          {/* UI Settings */}
          <button
            onClick={() => {
              if (!dockCollapsed && dockView === 'menu') {
                setDockCollapsed(true);
              } else {
                setDockView('menu');
                setDockCollapsed(false);
              }
            }}
            className="hud-neon-icon-btn pointer-events-auto p-1.5 transition-transform active:scale-90"
            title="UI Settings"
          >
            <NeonOutlineIcon
              renderIcon={(cls, sw) => <Palette className={cls} strokeWidth={sw} />}
            />
          </button>
        </div>
      )}

      {/* Completely Invisible Top-Left Tap Zone to Restore UI from Screen Recording Hide Mode */}
      {zenMode && (
        <button
          onClick={() => {
            fullscreenZenRef.current = false;
            setZenMode(false);
          }}
          aria-label="Unhide UI"
          title="Tap top-left to unhide UI"
          style={{
            top: 'max(6px, env(safe-area-inset-top, 6px))',
            left: 'max(8px, env(safe-area-inset-left, 8px))',
          }}
          className="fixed z-40 w-28 h-12 opacity-0 cursor-pointer pointer-events-auto focus:outline-none"
        />
      )}

      {/* Polygon Count, Bones Breakdown & Why It Sometimes Lags Modal */}
      <BonesLagModal
        open={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
        stats={renderStats}
        onEnablePerfModeG96={() => {
          setPerfMode('helio_60fps');
          engineRef.current?.setPerformanceMode('helio_60fps');
        }}
        onToggleShadows={handleToggleShadows}
        onSwitchFastShader={handleSelectShader}
        onToggleSkeleton={handleToggleSkeleton}
        onTogglePhysicsFrozen={handleTogglePhysicsFrozen}
        showFreeViewHud={showFreeViewHud}
        onToggleFreeViewHud={handleToggleFreeViewHud}
      />
    </div>
  );
}
