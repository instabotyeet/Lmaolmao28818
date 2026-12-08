import React, { useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  History,
  Layers,
  Music,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import {
  AutoLoadResourcesSettings,
  BuiltinMotionPreset,
  CachedAssetEntry,
  ImportedAudioTrack,
  LastUsedResourcesSnapshot,
  ParsedVMD,
  SceneCharacterSummary,
} from '../../types';
import { translateMMDName } from '../../mmd/AutoTranslator';
import { SliderRow } from './SliderRow';

export interface ImportTabProps {
  cast: SceneCharacterSummary[];
  activeCharacterId: string;
  importMode: 'replace' | 'add';
  activeBuiltinModel: 'aria_idol' | 'luna_cyber' | 'custom';
  activeVMD: ParsedVMD | null;
  activeCameraVMD: ParsedVMD | null;
  audioTrack: ImportedAudioTrack | null;
  audioVolume: number;
  audioOffset: number;
  lipSync: boolean;
  importStatus: string;
  cachedAssets: CachedAssetEntry[];
  importedStageName: string | null;
  autoLoadSettings: AutoLoadResourcesSettings;
  lastResourcesSnapshot: LastUsedResourcesSnapshot;
  isAutoLoadingResources: boolean;
  onAutoLoadSettingsChange: (next: AutoLoadResourcesSettings) => void;
  onResetAutoLoadSettings: () => void;
  onRestorePreviousNow: () => void;
  onImportModeChange: (mode: 'replace' | 'add') => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onUploadCameraVMD: (files: FileList | File[]) => void;
  onUploadStageFiles: (files: FileList | File[]) => void;
  onClearStageProp: () => void;
  onSelectBuiltinModel: (v: 'aria_idol' | 'luna_cyber') => void;
  onAddBuiltinModel: (v: 'aria_idol' | 'luna_cyber') => void;
  onSelectBuiltinVMD: (preset: BuiltinMotionPreset) => void;
  onClearVMD: () => void;
  onClearCameraVMD: () => void;
  onSelectCharacter: (id: string) => void;
  onCloneCharacter: (id: string) => void;
  onToggleCharacterVisible: (id: string, visible: boolean) => void;
  onRemoveCharacter: (id: string) => void;
  onVolumeChange: (v: number) => void;
  onAudioOffsetChange: (sec: number) => void;
  onToggleLipSync: () => void;
  studioBeatEnabled: boolean;
  onRemoveAudio: () => void;
  onToggleStudioBeat: () => void;
  onLoadCachedAsset: (entry: CachedAssetEntry) => void;
  onDeleteCachedAsset: (id: string) => void;
}

export const ImportTab: React.FC<ImportTabProps> = React.memo((props) => {
  const {
    cast,
    activeCharacterId,
    importMode,
    activeBuiltinModel,
    activeVMD,
    activeCameraVMD,
    audioTrack,
    audioVolume,
    audioOffset,
    lipSync,
    importStatus,
    cachedAssets,
    importedStageName,
    autoLoadSettings,
    lastResourcesSnapshot,
    isAutoLoadingResources,
    onAutoLoadSettingsChange,
    onResetAutoLoadSettings,
    onRestorePreviousNow,
    onImportModeChange,
    onUploadFiles,
    onUploadCameraVMD,
    onUploadStageFiles,
    onClearStageProp,
    onSelectBuiltinModel,
    onAddBuiltinModel,
    onSelectBuiltinVMD,
    onClearVMD,
    onClearCameraVMD,
    onSelectCharacter,
    onCloneCharacter,
    onToggleCharacterVisible,
    onRemoveCharacter,
    onVolumeChange,
    onAudioOffsetChange,
    onToggleLipSync,
    studioBeatEnabled,
    onRemoveAudio,
    onToggleStudioBeat,
    onLoadCachedAsset,
    onDeleteCachedAsset,
  } = props;

  const [autoLoadOpen, setAutoLoadOpen] = useState(false);

  const patchAuto = <K extends keyof AutoLoadResourcesSettings>(
    key: K,
    value: AutoLoadResourcesSettings[K]
  ) => {
    onAutoLoadSettingsChange({
      ...autoLoadSettings,
      [key]: value,
    });
  };

  const savedResourceCount =
    lastResourcesSnapshot.modelCacheIds.length +
    (lastResourcesSnapshot.danceVmdCacheId ? 1 : 0) +
    (lastResourcesSnapshot.cameraVmdCacheId ? 1 : 0) +
    (lastResourcesSnapshot.audioCacheId ? 1 : 0) +
    (lastResourcesSnapshot.stagePropCacheId ? 1 : 0) +
    (lastResourcesSnapshot.stageVmdCacheId ? 1 : 0);

  return (
    <div className="flex flex-col gap-2">
      {/* 00. AUTO-LOAD / AUTO-ADD PREVIOUS RESOURCES */}
      <div className="bg-[#090b0f]/85 p-2 rounded-lg border border-cyan-400/45 space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setAutoLoadOpen((o) => !o)}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left bg-transparent"
          >
            <History className="w-3.5 h-3.5 neon-cyan shrink-0" />
            <span className="metallic-title-plate text-[10.5px] font-bold neon-cyan truncate">
              Auto-Load Previous ({savedResourceCount})
            </span>
            {autoLoadOpen ? (
              <ChevronUp className="w-3.5 h-3.5 neon-cyan shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 neon-cyan shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={() => patchAuto('enabled', !autoLoadSettings.enabled)}
            className={`min-h-[24px] px-2 rounded text-[9.5px] font-bold border transition-colors shrink-0 ${
              autoLoadSettings.enabled
                ? 'border-cyan-300 bg-cyan-950/80 neon-cyan'
                : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
            }`}
          >
            {autoLoadSettings.enabled ? 'AUTO ON' : 'AUTO OFF'}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={isAutoLoadingResources || savedResourceCount === 0}
            onClick={onRestorePreviousNow}
            className={`flex-1 min-h-[28px] px-2 rounded-lg border text-[10px] font-bold flex items-center justify-center gap-1 transition-colors ${
              savedResourceCount === 0 || isAutoLoadingResources
                ? 'border-white/20 bg-[#0d1016] neon-ui opacity-50 cursor-not-allowed'
                : 'border-white/60 bg-[#0d1016] hover:border-white neon-cyan active:scale-[0.98]'
            }`}
          >
            <History className="w-3 h-3 shrink-0" />
            <span>
              {isAutoLoadingResources
                ? 'Restoring Previous Resources...'
                : savedResourceCount > 0
                  ? `Restore Previous (${savedResourceCount} saved)`
                  : 'No Previous Session Saved Yet'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAutoLoadOpen((o) => !o)}
            className="min-h-[28px] px-2 rounded-lg bg-[#0d1016] border border-white/35 hover:border-white text-[9.5px] font-semibold neon-ui shrink-0"
          >
            {autoLoadOpen ? 'Hide' : '14 Props'}
          </button>
        </div>

        {autoLoadOpen && (
          <div className="pt-1.5 border-t border-white/15 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-semibold neon-cyan opacity-90">
                14 Auto-Load / Auto-Add Controls
              </span>
              <button
                type="button"
                onClick={onResetAutoLoadSettings}
                className="min-h-[22px] px-1.5 rounded bg-[#0d1016] border border-white/30 text-[9px] neon-ui flex items-center gap-1"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Reset</span>
              </button>
            </div>

            {/* Mode selector: Replace vs Auto-Add (#3) */}
            <div className="flex items-center justify-between gap-2 bg-[#0d1016] px-2 py-1 rounded border border-white/20">
              <span className="text-[10px] neon-ui font-medium">Model Restore Mode</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => patchAuto('modelLoadMode', 'replace')}
                  className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold border ${
                    autoLoadSettings.modelLoadMode === 'replace'
                      ? 'border-white bg-zinc-800 neon-cyan'
                      : 'border-white/20 bg-black/40 neon-ui opacity-70'
                  }`}
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => patchAuto('modelLoadMode', 'add')}
                  className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold border ${
                    autoLoadSettings.modelLoadMode === 'add'
                      ? 'border-white bg-zinc-800 neon-cyan'
                      : 'border-white/20 bg-black/40 neon-ui opacity-70'
                  }`}
                >
                  Auto-Add
                </button>
              </div>
            </div>

            {/* Resource Inclusion Switches (#2, #5, #6, #7, #8, #9, #10, #11, #14) */}
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['autoLoadModels', 'Load Models'],
                  ['autoLoadDanceVmd', 'Load Dance VMD'],
                  ['autoLoadCameraVmd', 'Load Cam VMD'],
                  ['autoLoadAudio', 'Load Audio'],
                  ['autoLoadStageProp', 'Load 3D Stage'],
                  ['autoLoadStageVmd', 'Load Stage VMD'],
                  ['autoPlayOnRestore', 'Auto-Play'],
                  ['applySavedPoseOnRestore', 'Saved Pose/Shape'],
                  ['fastParallelLoad', 'Parallel Decode'],
                ] as const
              ).map(([key, label]) => {
                const active = Boolean(autoLoadSettings[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => patchAuto(key, !active)}
                    className={`min-h-[26px] px-2 rounded border text-[9.5px] font-semibold text-left truncate transition-colors flex items-center justify-between gap-1 ${
                      active
                        ? 'border-cyan-400/75 bg-zinc-800/90 neon-cyan'
                        : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    <span className="text-[8.5px] shrink-0">{active ? 'ON' : 'OFF'}</span>
                  </button>
                );
              })}
            </div>

            {/* Sliders (#4, #12, #13) */}
            <SliderRow
              label="Max Auto Models"
              description="Maximum number of previous character models restored on startup (keeps phone RAM safe)."
              value={autoLoadSettings.maxAutoModels}
              defaultValue={2}
              min={1}
              max={4}
              step={1}
              onChange={(v) => patchAuto('maxAutoModels', Math.round(v))}
            />
            <SliderRow
              label="Startup Delay"
              description="Wait before loading heavy cached files so the UI renders smoothly first."
              value={autoLoadSettings.startupDelayMs}
              defaultValue={150}
              min={0}
              max={2000}
              step={50}
              unit="ms"
              onChange={(v) => patchAuto('startupDelayMs', Math.round(v))}
            />
            <SliderRow
              label="Max Asset Size Cap"
              description="Skips oversized cached assets above this MB cap on startup to avoid phone crashes."
              value={autoLoadSettings.maxAssetSizeMb}
              defaultValue={120}
              min={10}
              max={300}
              step={10}
              unit="MB"
              rose
              onChange={(v) => patchAuto('maxAssetSizeMb', Math.round(v))}
            />
          </div>
        )}
      </div>

      {/* 01. CHARACTER MODELS */}
      <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/25 space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="metallic-title-plate text-[10.5px] neon-cyan font-bold">
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>01. Character Models ({cast.length})</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onImportModeChange('replace')}
              className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold border transition-colors ${
                importMode === 'replace'
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui'
              }`}
            >
              Replace
            </button>
            <button
              onClick={() => onImportModeChange('add')}
              className={`min-h-[22px] px-2 rounded text-[9.5px] font-semibold border flex items-center gap-0.5 transition-colors ${
                importMode === 'add'
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui'
              }`}
            >
              <Plus className="w-2.5 h-2.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <label className="w-full min-h-[30px] px-2.5 rounded-lg bg-[#0d1016] border border-white/50 hover:border-white flex items-center justify-between gap-2 cursor-pointer text-[11px] font-semibold neon-cyan transition-colors">
          <span className="flex items-center gap-1.5">
            <Box className="w-3.5 h-3.5 shrink-0" />
            <span>{importMode === 'add' ? 'Add Model (.pmx / .pmd / .zip)' : 'Import Model (.pmx / .pmd / .zip)'}</span>
          </span>
          <span className="text-[10px]">Browse</span>
          <input
            type="file"
            multiple
            accept=".pmx,.pmd,.zip,.png,.jpg,.jpeg,.webp,.bmp,.tga"
            onChange={(e) => {
              if (e.target.files?.length) onUploadFiles(e.target.files);
              e.target.value = '';
            }}
            className="sr-only"
          />
        </label>

        <div className="grid grid-cols-2 gap-1">
          <div className="flex gap-1">
            <button
              onClick={() => onSelectBuiltinModel('aria_idol')}
              className={`flex-1 min-h-[26px] px-2 rounded text-[10.5px] font-semibold text-left truncate border transition-colors ${
                activeBuiltinModel === 'aria_idol'
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui'
              }`}
            >
              Aria (Idol)
            </button>
            <button
              onClick={() => onAddBuiltinModel('aria_idol')}
              title="Add Aria to stage"
              className="min-h-[26px] px-1.5 rounded bg-[#0d1016] border border-white/40 hover:border-white neon-cyan text-[9.5px] font-semibold flex items-center shrink-0"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => onSelectBuiltinModel('luna_cyber')}
              className={`flex-1 min-h-[26px] px-2 rounded text-[10.5px] font-semibold text-left truncate border transition-colors ${
                activeBuiltinModel === 'luna_cyber'
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui'
              }`}
            >
              Luna (Cyber)
            </button>
            <button
              onClick={() => onAddBuiltinModel('luna_cyber')}
              title="Add Luna to stage"
              className="min-h-[26px] px-1.5 rounded bg-[#0d1016] border border-white/40 hover:border-white neon-cyan text-[9.5px] font-semibold flex items-center shrink-0"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* 02. DANCE MOTIONS (.VMD) */}
      <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/25 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-bold">
          <span className="metallic-title-plate truncate neon-cyan">
            <Video className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">02. Motion ({activeVMD ? translateMMDName(activeVMD.name, 'Motion') : 'None'})</span>
          </span>
          {activeVMD && (
            <button onClick={onClearVMD} className="neon-cyan underline shrink-0 ml-2 text-[10px] bg-transparent">
              Stop
            </button>
          )}
        </div>

        <label className="w-full min-h-[30px] px-2.5 rounded-lg bg-[#0d1016] border border-white/50 hover:border-white flex items-center justify-between gap-2 cursor-pointer text-[11px] font-semibold neon-cyan transition-colors">
          <span className="flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5 shrink-0" />
            <span>Import Dance Motion (.vmd / .zip)</span>
          </span>
          <span className="text-[10px]">Browse</span>
          <input
            type="file"
            multiple
            accept=".vmd,.zip"
            onChange={(e) => {
              if (e.target.files?.length) onUploadFiles(e.target.files);
              e.target.value = '';
            }}
            className="sr-only"
          />
        </label>

        <div className="flex items-center gap-1">
          <label className="flex-1 min-w-0 min-h-[30px] px-2.5 rounded-lg bg-[#0d1016] border border-white/50 hover:border-white flex items-center justify-between gap-2 cursor-pointer text-[11px] font-semibold neon-cyan transition-colors">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {activeCameraVMD
                  ? `Cam: ${translateMMDName(activeCameraVMD.name, 'Motion')}`
                  : 'Import Camera Motion (.vmd / .zip)'}
              </span>
            </span>
            <span className="text-[10px] shrink-0">Browse</span>
            <input
              type="file"
              multiple
              accept=".vmd,.zip"
              onChange={(e) => {
                if (e.target.files?.length) onUploadCameraVMD(e.target.files);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>
          {activeCameraVMD && (
            <button
              onClick={onClearCameraVMD}
              title="Unload standalone camera VMD track"
              className="min-h-[30px] px-2 rounded-lg bg-[#0d1016] border border-white/45 hover:border-white text-[10px] font-semibold neon-pink shrink-0"
            >
              Clear
            </button>
          )}
        </div>

        <button
          onClick={() => onSelectBuiltinVMD('model_walk')}
          className={`w-full min-h-[26px] px-2 rounded text-[10.5px] font-semibold truncate border transition-colors ${
            activeVMD?.id === 'builtin_model_walk'
              ? 'border-white bg-zinc-800/90 neon-cyan'
              : 'border-white/25 bg-[#0d1016] neon-ui'
          }`}
        >
          Built-In: Model Walk Loop
        </button>
      </div>

      {/* 03. STAGE 3D PROPS & ENVIRONMENTS */}
      <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/25 space-y-1.5">
        <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
          <span className="metallic-title-plate truncate neon-cyan">
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>03. 3D Stage Prop</span>
          </span>
          {importedStageName && (
            <button
              onClick={onClearStageProp}
              className="min-h-[20px] px-1.5 rounded text-[9.5px] border border-white/50 neon-cyan bg-[#0d1016] flex items-center gap-0.5 shrink-0"
            >
              <Trash2 className="w-2.5 h-2.5" /> Clear Stage
            </button>
          )}
        </div>
        <label className="w-full min-h-[30px] px-2.5 rounded-lg bg-[#0d1016] border border-white/50 hover:border-white flex items-center justify-between gap-2 cursor-pointer text-[11px] font-semibold neon-cyan transition-colors">
          <span className="flex items-center gap-1.5 truncate">
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {importedStageName ? `Stage: ${importedStageName}` : 'Import Stage (.glb / .obj / .pmx / .x / .zip)'}
            </span>
          </span>
          <span className="text-[10px] shrink-0">Browse</span>
          <input
            type="file"
            multiple
            accept=".glb,.gltf,.obj,.pmx,.pmd,.x,.zip,.png,.jpg,.jpeg,.webp,.bmp,.tga,.spa,.sph"
            onChange={(e) => {
              if (e.target.files?.length) onUploadStageFiles(e.target.files);
              e.target.value = '';
            }}
            className="sr-only"
          />
        </label>
      </div>

      {/* 04. AUDIO & LIP-SYNC */}
      <div className="flex flex-col gap-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
        <div className="flex items-center justify-between gap-1.5">
          <div className="metallic-title-plate min-w-0 flex-1">
            <Music className="w-3.5 h-3.5 neon-cyan shrink-0" />
            <span className="text-[10.5px] font-bold neon-cyan truncate">
              04. {audioTrack ? audioTrack.name : studioBeatEnabled ? 'Studio Beat' : 'No Audio'}
            </span>
          </div>
          {audioTrack ? (
            <button
              onClick={onRemoveAudio}
              title="Stop & remove loaded song"
              className="min-h-[20px] px-1.5 rounded text-[9.5px] font-semibold border border-white/50 neon-cyan bg-[#0d1016] flex items-center gap-0.5 shrink-0"
            >
              <Trash2 className="w-2.5 h-2.5" />
              <span>Remove</span>
            </button>
          ) : (
            <button
              onClick={onToggleStudioBeat}
              className={`min-h-[20px] px-1.5 rounded text-[9.5px] font-semibold border shrink-0 transition-colors ${
                studioBeatEnabled ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {studioBeatEnabled ? 'Beat ON' : 'Beat OFF'}
            </button>
          )}
          <button
            onClick={onToggleLipSync}
            className={`min-h-[20px] px-1.5 rounded text-[9.5px] font-semibold border shrink-0 transition-colors ${
              lipSync ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
            }`}
          >
            LipSync
          </button>
        </div>

        <label className="w-full min-h-[28px] px-2.5 rounded-lg bg-[#0d1016] border border-white/50 hover:border-white flex items-center justify-between gap-2 cursor-pointer text-[10.5px] font-semibold neon-cyan transition-colors">
          <span className="flex items-center gap-1.5">
            <Music className="w-3 h-3 shrink-0" />
            <span>Import Music (.mp3 / .wav / .m4a)</span>
          </span>
          <span className="text-[9.5px]">Browse</span>
          <input
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.opus"
            onChange={(e) => {
              if (e.target.files?.length) onUploadFiles(e.target.files);
              e.target.value = '';
            }}
            className="sr-only"
          />
        </label>

        <SliderRow
          label="Audio Volume"
          description="Metaphor: Like your phone speaker knob — sets music loudness during playback."
          value={Math.round(audioVolume * 100)}
          defaultValue={85}
          min={0}
          max={100}
          step={5}
          unit="%"
          onChange={(pct) => onVolumeChange(Number((pct / 100).toFixed(2)))}
        />
        <SliderRow
          label="Audio Sync Offset"
          description="Metaphor: Like nudging subtitles earlier or later so dance steps land cleanly on the beat."
          value={audioOffset}
          defaultValue={0}
          min={-0.5}
          max={0.5}
          step={0.05}
          unit="s"
          rose
          onChange={onAudioOffsetChange}
        />
      </div>

      {/* ON STAGE CAST QUICK LIST */}
      {cast.length > 0 && (
        <div className="bg-[#090b0f]/80 p-2 rounded-lg border border-white/25 space-y-1.5">
          <div className="metallic-title-plate text-[10px] font-semibold neon-cyan">Active Stage Cast</div>
          <div className="flex flex-col gap-1">
            {cast.map((c, idx) => {
              const isSelected = c.id === activeCharacterId;
              return (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-1.5 rounded border px-2 py-1 ${
                    isSelected ? 'border-white bg-zinc-800/80' : 'border-white/20 bg-[#0d1016]'
                  }`}
                >
                  <button
                    onClick={() => onSelectCharacter(c.id)}
                    className={`text-[10.5px] font-medium truncate text-left flex-1 min-w-0 bg-transparent ${
                      isSelected ? 'neon-cyan' : 'neon-ui'
                    } ${c.visible ? '' : 'opacity-50 line-through'}`}
                  >
                    #{idx + 1} {c.name}
                  </button>
                  <button
                    onClick={() => onToggleCharacterVisible(c.id, !c.visible)}
                    aria-label={c.visible ? `Hide ${c.name}` : `Show ${c.name}`}
                    className="p-0.5 neon-cyan shrink-0 bg-transparent"
                  >
                    {c.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 opacity-60" />}
                  </button>
                  <button
                    onClick={() => onCloneCharacter(c.id)}
                    aria-label={`Clone ${c.name}`}
                    className="p-0.5 neon-ui shrink-0 bg-transparent"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  {cast.length > 1 && (
                    <button
                      onClick={() => onRemoveCharacter(c.id)}
                      aria-label={`Remove ${c.name}`}
                      className="p-0.5 neon-ui shrink-0 bg-transparent opacity-80 hover:opacity-100"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {importStatus && (
        <div className="text-[10.5px] neon-cyan bg-[#090b0f]/90 border border-white/50 rounded px-2 py-1 break-words leading-snug">
          {importStatus}
        </div>
      )}

      {/* Cached Assets Library */}
      {cachedAssets.length > 0 && (
        <div className="space-y-1.5">
          <div className="metallic-title-plate text-[10px] font-medium neon-cyan">Saved Offline Library</div>
          <div className="flex flex-col gap-1">
            {cachedAssets.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-1.5 bg-[#090b0f]/80 px-2 py-1 rounded border border-white/25"
              >
                <button onClick={() => onLoadCachedAsset(item)} className="flex-1 text-left min-w-0 bg-transparent">
                  <div className="text-[10.5px] font-medium neon-ui truncate">
                    {translateMMDName(item.name, item.kind)}
                  </div>
                  <div className="text-[9.5px] neon-cyan font-mono-tabular opacity-80">
                    {item.kind === 'stage_vmd' ? 'STAGE VMD' : item.kind.toUpperCase()} · {(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                  </div>
                </button>
                <button
                  onClick={() => onDeleteCachedAsset(item.id)}
                  aria-label={`Delete ${item.name}`}
                  className="min-w-[26px] min-h-[26px] flex items-center justify-center neon-ui opacity-80 hover:opacity-100 shrink-0 bg-transparent"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
