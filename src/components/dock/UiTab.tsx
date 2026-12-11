import React, { useCallback, useRef, useState } from 'react';
import {
  Activity,
  Flame,
  Layers,
  Lock,
  Move,
  Palette,
  Radio,
  RotateCcw,
  Smartphone,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react';
import { NeonAnimStyle, UiHudSettings, WindowSnapMode } from '../../types';
import {
  DEFAULT_UI_HUD_SETTINGS,
  UI_ACCENT_SWATCHES,
  UI_GLOW_SWATCHES,
  UI_PANEL_BG_SWATCHES,
  UI_SECONDARY_SWATCHES,
  UI_TEXT_COLOR_SWATCHES,
  UI_THEME_PRESETS,
} from '../../mmd/UiTheme';
import { SliderRow } from './SliderRow';

export interface UiTabProps {
  uiSettings: UiHudSettings;
  showFreeViewHud: boolean;
  showFloatingFps: boolean;
  locked: boolean;
  onToggleLock: () => void;
  onUiSettingsChange: (next: UiHudSettings) => void;
  onResetUiSettings: () => void;
  onToggleFreeViewHud: () => void;
  onToggleFloatingFps: () => void;
  onResetFloatingFpsPos: () => void;
}

type UiSubSection = 'colors' | 'lines' | 'window' | 'phone';

const WINDOW_SNAP_PRESETS: readonly { id: WindowSnapMode; label: string }[] = [
  { id: 'top_right', label: 'Top-R' },
  { id: 'top_left', label: 'Top-L' },
  { id: 'bottom_right', label: 'Bot-R' },
  { id: 'bottom_left', label: 'Bot-L' },
  { id: 'bottom_sheet', label: 'Bottom' },
  { id: 'free', label: 'Free' },
];

const ANIMATION_STYLES: readonly { id: NeonAnimStyle; label: string; desc: string }[] = [
  { id: 'laser_orbit', label: 'Laser Orbit', desc: 'Dual photon tracer orbiting panel borders' },
  { id: 'electric_sweep', label: 'Laser Sweep', desc: 'Laser beam scanning along divider lines' },
  { id: 'breathe_pulse', label: 'Pulse Breathe', desc: 'Smooth harmonic luminous respiration' },
  { id: 'cyber_strobe', label: 'Cyber Strobe', desc: 'Sci-fi rhythmic energy pulse' },
  { id: 'chroma_cycle', label: 'Rainbow Flow', desc: 'Continuous chromatic spectrum hue flow' },
  { id: 'solid_radiant', label: 'Solid Radiant', desc: 'Steady ultra-bright neon core tube' },
];

/**
 * Mobile-first 60 FPS UI Customisation & Neon Glowing Lines Suite.
 * Segmented into 3 zero-lag sub-tabs (Colors, Neon Lines, HUD & Phone) so mobile GPUs
 * render only active controls without frame drops while exposing 18+ properties.
 */
export const UiTab: React.FC<UiTabProps> = React.memo((props) => {
  const {
    uiSettings,
    showFreeViewHud,
    showFloatingFps,
    locked,
    onToggleLock,
    onUiSettingsChange,
    onResetUiSettings,
    onToggleFreeViewHud,
    onToggleFloatingFps,
    onResetFloatingFpsPos,
  } = props;

  const [subSection, setSubSection] = useState<UiSubSection>('colors');

  const settingsRef = useRef(uiSettings);
  settingsRef.current = uiSettings;

  const updateField = useCallback(
    <K extends keyof UiHudSettings>(key: K, val: UiHudSettings[K]) => {
      onUiSettingsChange({ ...settingsRef.current, [key]: val });
    },
    [onUiSettingsChange]
  );

  // Neon Glowing Lines Callbacks
  const onNeonStrength = useCallback((v: number) => updateField('neonStrength', v), [updateField]);
  const onNeonLineSpread = useCallback((v: number) => updateField('neonLineSpread', v), [updateField]);
  const onNeonBorderWidth = useCallback((v: number) => updateField('neonBorderWidth', v), [updateField]);
  const onBorderOpacity = useCallback((v: number) => updateField('borderOpacity', v), [updateField]);
  const onPulseSpeed = useCallback((v: number) => updateField('neonPulseSpeed', v), [updateField]);
  const onPulseDepth = useCallback((v: number) => updateField('neonPulseDepth', v), [updateField]);
  const onCornerGlow = useCallback((v: number) => updateField('neonCornerGlow', v), [updateField]);
  const onLaserBarHeight = useCallback((v: number) => updateField('neonLaserBarHeight', v), [updateField]);
  const onOrbitIntensity = useCallback((v: number) => updateField('neonOrbitIntensity', v), [updateField]);
  const onChromaSpeed = useCallback((v: number) => updateField('neonChromaSpeed', v), [updateField]);

  // Typography & Backdrop Callbacks
  const onTextGlow = useCallback((v: number) => updateField('textGlow', v), [updateField]);
  const onTextShadow = useCallback((v: number) => updateField('textShadowDepth', v), [updateField]);
  const onBgOpacityPct = useCallback(
    (pct: number) => updateField('panelBgOpacity', Number((pct / 100).toFixed(2))),
    [updateField]
  );
  const onPanelRadius = useCallback((v: number) => updateField('panelRadius', v), [updateField]);
  const onHudScale = useCallback((v: number) => updateField('hudScale', v), [updateField]);

  // Moveable UI Settings Window Callbacks (12 adjustable properties)
  const onWindowScale = useCallback((v: number) => updateField('windowScale', v), [updateField]);
  const onWindowWidthPx = useCallback((v: number) => updateField('windowWidthPx', v), [updateField]);
  const onWindowMaxHeightPct = useCallback(
    (v: number) => updateField('windowMaxHeightPct', v),
    [updateField]
  );
  const onWindowDragOpacity = useCallback(
    (v: number) => updateField('windowDragOpacity', v),
    [updateField]
  );
  const onWindowEdgeSnapMargin = useCallback(
    (v: number) => updateField('windowEdgeSnapMargin', v),
    [updateField]
  );
  const onWindowPosX = useCallback(
    (v: number) =>
      onUiSettingsChange({
        ...settingsRef.current,
        windowSnapMode: 'free',
        windowPosX: Math.round(v),
      }),
    [onUiSettingsChange]
  );
  const onWindowPosY = useCallback(
    (v: number) =>
      onUiSettingsChange({
        ...settingsRef.current,
        windowSnapMode: 'free',
        windowPosY: Math.round(v),
      }),
    [onUiSettingsChange]
  );
  const onResetWindowPosition = useCallback(
    () =>
      onUiSettingsChange({
        ...settingsRef.current,
        windowSnapMode: 'top_right',
        windowPosX: -1,
        windowPosY: -1,
        windowScale: DEFAULT_UI_HUD_SETTINGS.windowScale,
        windowWidthPx: DEFAULT_UI_HUD_SETTINGS.windowWidthPx,
        windowMaxHeightPct: DEFAULT_UI_HUD_SETTINGS.windowMaxHeightPct,
      }),
    [onUiSettingsChange]
  );

  // Quick Action HUD & Fullscreen Callbacks (12 adjustable properties)
  const onQuickIconScale = useCallback((v: number) => updateField('quickHudIconScale', v), [updateField]);
  const onQuickButtonGap = useCallback((v: number) => updateField('quickHudButtonGap', v), [updateField]);
  const onQuickBottomOffset = useCallback((v: number) => updateField('quickHudBottomOffset', v), [updateField]);
  const onQuickOpacity = useCallback((v: number) => updateField('quickHudOpacity', v), [updateField]);
  const onResetQuickHud = useCallback(
    () =>
      onUiSettingsChange({
        ...settingsRef.current,
        quickHudVisible: DEFAULT_UI_HUD_SETTINGS.quickHudVisible,
        quickFullscreenBtn: DEFAULT_UI_HUD_SETTINGS.quickFullscreenBtn,
        quickBounceBtn: DEFAULT_UI_HUD_SETTINGS.quickBounceBtn,
        quickCameraModeBtn: DEFAULT_UI_HUD_SETTINGS.quickCameraModeBtn,
        quickResetCamBtn: DEFAULT_UI_HUD_SETTINGS.quickResetCamBtn,
        quickFullscreenHideUi: DEFAULT_UI_HUD_SETTINGS.quickFullscreenHideUi,
        quickFullscreenAutoZen: DEFAULT_UI_HUD_SETTINGS.quickFullscreenAutoZen,
        quickHudSide: DEFAULT_UI_HUD_SETTINGS.quickHudSide,
        quickHudIconScale: DEFAULT_UI_HUD_SETTINGS.quickHudIconScale,
        quickHudButtonGap: DEFAULT_UI_HUD_SETTINGS.quickHudButtonGap,
        quickHudBottomOffset: DEFAULT_UI_HUD_SETTINGS.quickHudBottomOffset,
        quickHudOpacity: DEFAULT_UI_HUD_SETTINGS.quickHudOpacity,
      }),
    [onUiSettingsChange]
  );

  return (
    <div className="space-y-2 pb-2">
      {/* Compact Header Toolbar */}
      <div className="flex items-center justify-between gap-1.5 bg-[#080a0e] p-1.5 rounded-lg border border-white/25">
        <div className="flex items-center gap-1.5 min-w-0">
          <Palette className="w-3.5 h-3.5 neon-cyan shrink-0" />
          <span className="text-[10.5px] font-bold neon-ui truncate">UI Customisation</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onToggleLock}
            className={`min-h-[26px] px-2 rounded text-[10px] font-semibold border flex items-center gap-1 ${
              locked ? 'border-amber-400/80 bg-[#161208] text-amber-300' : 'border-white bg-zinc-800/85 neon-cyan'
            }`}
          >
            {locked ? <Lock className="w-3 h-3 text-amber-300" /> : <Unlock className="w-3 h-3" />}
            <span>{locked ? 'Locked' : 'Unlocked'}</span>
          </button>
          <button
            onClick={onResetUiSettings}
            title="Reset all UI & neon line customisations to default"
            className="min-h-[26px] px-2 rounded bg-[#0d1016] border border-white/45 text-[10px] font-semibold neon-cyan flex items-center gap-1 hover:border-white"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Zero-Lag Sub-Section Switcher (keeps DOM tiny & 60 FPS on phones) */}
      <div className="grid grid-cols-4 gap-1 bg-[#080a0e] p-1 rounded-lg border border-white/20">
        <button
          onClick={() => setSubSection('colors')}
          className={`min-h-[28px] px-1 rounded text-[9.5px] font-semibold border flex items-center justify-center gap-1 whitespace-nowrap ${
            subSection === 'colors'
              ? 'border-white bg-zinc-800/95 neon-cyan neon-btn-active'
              : 'border-transparent bg-transparent neon-ui opacity-75'
          }`}
        >
          <Flame className="w-3 h-3 shrink-0" />
          <span className="truncate">Colors</span>
        </button>
        <button
          onClick={() => setSubSection('lines')}
          className={`min-h-[28px] px-1 rounded text-[9.5px] font-semibold border flex items-center justify-center gap-1 whitespace-nowrap ${
            subSection === 'lines'
              ? 'border-white bg-zinc-800/95 neon-cyan neon-btn-active'
              : 'border-transparent bg-transparent neon-ui opacity-75'
          }`}
        >
          <Zap className="w-3 h-3 shrink-0" />
          <span className="truncate">Lines</span>
        </button>
        <button
          onClick={() => setSubSection('window')}
          className={`min-h-[28px] px-1 rounded text-[9.5px] font-semibold border flex items-center justify-center gap-1 whitespace-nowrap ${
            subSection === 'window'
              ? 'border-white bg-zinc-800/95 neon-cyan neon-btn-active'
              : 'border-transparent bg-transparent neon-ui opacity-75'
          }`}
        >
          <Move className="w-3 h-3 shrink-0" />
          <span className="truncate">Window</span>
        </button>
        <button
          onClick={() => setSubSection('phone')}
          className={`min-h-[28px] px-1 rounded text-[9.5px] font-semibold border flex items-center justify-center gap-1 whitespace-nowrap ${
            subSection === 'phone'
              ? 'border-white bg-zinc-800/95 neon-cyan neon-btn-active'
              : 'border-transparent bg-transparent neon-ui opacity-75'
          }`}
        >
          <Smartphone className="w-3 h-3 shrink-0" />
          <span className="truncate">Phone</span>
        </button>
      </div>

      {/* SUB-TAB 1: THEME PRESETS & COLOR CHANGER */}
      {subSection === 'colors' && (
        <div className="space-y-2">
          {/* Curated Theme Presets Strip */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] px-0.5">
              <span className="font-bold neon-ui uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 neon-cyan" />
                <span>Theme Presets</span>
              </span>
              <span className="text-[9px] neon-ui/65 font-mono-tabular">12 Presets</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto studio-hscroll bg-[#080a0e] p-1.5 rounded-lg border border-white/25">
              {UI_THEME_PRESETS.map((preset) => {
                const active = uiSettings.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() =>
                      onUiSettingsChange({
                        ...settingsRef.current,
                        ...preset.patch,
                        presetId: preset.id,
                      })
                    }
                    className={`shrink-0 whitespace-nowrap min-h-[28px] px-2.5 rounded-md border flex items-center gap-1.5 text-[10px] font-semibold ${
                      active
                        ? 'border-white bg-zinc-800/95 neon-cyan neon-btn-active'
                        : 'border-white/20 bg-[#0d1016] neon-ui hover:border-white/60'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Changer Box */}
          <div className="bg-[#090b0f]/85 p-2 rounded-lg border border-white/25 space-y-2">
            {/* Primary Neon Line Color */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="neon-ui font-semibold">Primary Neon Line</span>
                <label className="flex items-center gap-1.5 cursor-pointer bg-[#0d1016] px-1.5 py-0.5 rounded border border-white/35">
                  <span className="font-mono-tabular text-[9.5px] neon-cyan uppercase">{uiSettings.accentColor}</span>
                  <input
                    type="color"
                    value={uiSettings.accentColor}
                    onChange={(e) => updateField('accentColor', e.target.value)}
                    aria-label="Pick primary neon line color"
                    className="w-5 h-4 p-0 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                {UI_ACCENT_SWATCHES.map((sw) => {
                  const active = uiSettings.accentColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={`pri-${sw.hex}`}
                      onClick={() => updateField('accentColor', sw.hex)}
                      className={`shrink-0 min-h-[24px] px-2 rounded border flex items-center gap-1 text-[9px] font-semibold ${
                        active ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active' : 'border-white/20 bg-[#0d1016] neon-ui'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full border border-white/40 shrink-0" style={{ backgroundColor: sw.hex }} />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Secondary Gradient Flow Color */}
            <div className="space-y-1 pt-1.5 border-t border-white/15">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="neon-ui font-semibold">Secondary Laser Color</span>
                <label className="flex items-center gap-1.5 cursor-pointer bg-[#0d1016] px-1.5 py-0.5 rounded border border-white/35">
                  <span className="font-mono-tabular text-[9.5px] neon-pink uppercase">{uiSettings.secondaryColor}</span>
                  <input
                    type="color"
                    value={uiSettings.secondaryColor}
                    onChange={(e) => updateField('secondaryColor', e.target.value)}
                    aria-label="Pick secondary laser color"
                    className="w-5 h-4 p-0 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                {UI_SECONDARY_SWATCHES.map((sw) => {
                  const active = uiSettings.secondaryColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={`sec-${sw.hex}`}
                      onClick={() => updateField('secondaryColor', sw.hex)}
                      className={`shrink-0 min-h-[24px] px-2 rounded border flex items-center gap-1 text-[9px] font-semibold ${
                        active ? 'border-white bg-zinc-800/90 neon-pink neon-btn-active' : 'border-white/20 bg-[#0d1016] neon-ui'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full border border-white/40 shrink-0" style={{ backgroundColor: sw.hex }} />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Outer Bloom Halo Color */}
            <div className="space-y-1 pt-1.5 border-t border-white/15">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="neon-ui font-semibold">Outer Glow Halo</span>
                <label className="flex items-center gap-1.5 cursor-pointer bg-[#0d1016] px-1.5 py-0.5 rounded border border-white/35">
                  <span className="font-mono-tabular text-[9.5px] neon-cyan uppercase">
                    {uiSettings.neonGlowColor ?? uiSettings.accentColor}
                  </span>
                  <input
                    type="color"
                    value={uiSettings.neonGlowColor ?? uiSettings.accentColor}
                    onChange={(e) => updateField('neonGlowColor', e.target.value)}
                    aria-label="Pick outer bloom color"
                    className="w-5 h-4 p-0 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                {UI_GLOW_SWATCHES.map((sw) => {
                  const active = (uiSettings.neonGlowColor ?? uiSettings.accentColor).toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={`glow-${sw.hex}`}
                      onClick={() => updateField('neonGlowColor', sw.hex)}
                      className={`shrink-0 min-h-[24px] px-2 rounded border flex items-center gap-1 text-[9px] font-semibold ${
                        active ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active' : 'border-white/20 bg-[#0d1016] neon-ui'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full border border-white/40 shrink-0" style={{ backgroundColor: sw.hex }} />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text Color */}
            <div className="space-y-1 pt-1.5 border-t border-white/15">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="neon-ui font-semibold">Text Typography Color</span>
                <label className="flex items-center gap-1.5 cursor-pointer bg-[#0d1016] px-1.5 py-0.5 rounded border border-white/35">
                  <span className="font-mono-tabular text-[9.5px] neon-cyan uppercase">{uiSettings.textColor}</span>
                  <input
                    type="color"
                    value={uiSettings.textColor}
                    onChange={(e) => updateField('textColor', e.target.value)}
                    aria-label="Pick text color"
                    className="w-5 h-4 p-0 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                {UI_TEXT_COLOR_SWATCHES.map((sw) => {
                  const active = uiSettings.textColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={`text-${sw.hex}`}
                      onClick={() => updateField('textColor', sw.hex)}
                      className={`shrink-0 min-h-[24px] px-2 rounded border flex items-center gap-1 text-[9px] font-semibold ${
                        active ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/20 bg-[#0d1016] neon-ui'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full border border-white/40 shrink-0" style={{ backgroundColor: sw.hex }} />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Panel Backdrop Tint */}
            <div className="space-y-1 pt-1.5 border-t border-white/15">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="neon-ui font-semibold">Backdrop Plate Tint</span>
                <label className="flex items-center gap-1.5 cursor-pointer bg-[#0d1016] px-1.5 py-0.5 rounded border border-white/35">
                  <span className="font-mono-tabular text-[9.5px] neon-cyan uppercase">{uiSettings.panelBgColor}</span>
                  <input
                    type="color"
                    value={uiSettings.panelBgColor}
                    onChange={(e) => updateField('panelBgColor', e.target.value)}
                    aria-label="Pick backdrop tint"
                    className="w-5 h-4 p-0 rounded border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto studio-hscroll">
                {UI_PANEL_BG_SWATCHES.map((sw) => {
                  const active = uiSettings.panelBgColor.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={`bg-${sw.hex}`}
                      onClick={() => updateField('panelBgColor', sw.hex)}
                      className={`shrink-0 min-h-[24px] px-2 rounded border flex items-center gap-1 text-[9px] font-semibold ${
                        active ? 'border-white bg-zinc-800/90 neon-cyan' : 'border-white/20 bg-[#0d1016] neon-ui'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full border border-white/40 shrink-0" style={{ backgroundColor: sw.hex }} />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ANIMATED NEON GLOWING LINES ENGINE (10+ Properties) */}
      {subSection === 'lines' && (
        <div className="bg-[#090b0f]/85 p-2 rounded-lg border border-white/30 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="metallic-title-plate text-[10px] font-bold flex items-center gap-1">
              <Zap className="w-3 h-3 text-cyan-400" />
              <span>Animated Neon Lines</span>
            </span>
            <button
              onClick={() => updateField('neonPulseEnabled', !uiSettings.neonPulseEnabled)}
              className={`min-h-[24px] px-2 rounded text-[10px] font-semibold border flex items-center gap-1 ${
                uiSettings.neonPulseEnabled
                  ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{uiSettings.neonPulseEnabled ? 'ANIM ON' : 'PAUSED'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1">
            {ANIMATION_STYLES.map((style) => {
              const active = (uiSettings.neonAnimStyle || 'laser_orbit') === style.id;
              return (
                <button
                  key={style.id}
                  onClick={() => updateField('neonAnimStyle', style.id)}
                  title={style.desc}
                  className={`p-1.5 rounded border text-left ${
                    active
                      ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                      : 'border-white/20 bg-[#0d1016] neon-ui hover:border-white/50'
                  }`}
                >
                  <div className="text-[10px] font-bold truncate">{style.label}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-1 pt-1 border-t border-white/15">
            <button
              onClick={() => updateField('neonDualColorMix', !uiSettings.neonDualColorMix)}
              className={`min-h-[26px] px-2 rounded border text-[9.5px] font-semibold flex items-center justify-center gap-1 ${
                uiSettings.neonDualColorMix
                  ? 'border-white bg-zinc-800/90 neon-pink neon-btn-active'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
              }`}
            >
              <Radio className="w-3 h-3" />
              <span>Dual Tone: {uiSettings.neonDualColorMix ? 'ON' : 'OFF'}</span>
            </button>
            <button
              onClick={() => updateField('neonLineCornerAccent', !uiSettings.neonLineCornerAccent)}
              className={`min-h-[26px] px-2 rounded border text-[9.5px] font-semibold flex items-center justify-center gap-1 ${
                uiSettings.neonLineCornerAccent
                  ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>Corners: {uiSettings.neonLineCornerAccent ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <div className={`flex flex-col gap-1.5 pt-1 border-t border-white/15 ${locked ? 'pointer-events-none opacity-70' : ''}`}>
            <SliderRow
              label="Neon Glow Intensity"
              value={uiSettings.neonStrength}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonStrength}
              min={0}
              max={4.0}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onNeonStrength}
            />
            <SliderRow
              label="Glow Diffusion Spread"
              value={uiSettings.neonLineSpread ?? 14}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonLineSpread}
              min={2}
              max={36}
              step={1}
              unit="px"
              locked={locked}
              onChange={onNeonLineSpread}
            />
            <SliderRow
              label="Neon Line Thickness"
              value={uiSettings.neonBorderWidth ?? 1.5}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonBorderWidth}
              min={0.5}
              max={5.0}
              step={0.25}
              unit="px"
              locked={locked}
              onChange={onNeonBorderWidth}
            />
            <SliderRow
              label="Line Border Opacity"
              value={uiSettings.borderOpacity}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.borderOpacity}
              min={0.1}
              max={1.0}
              step={0.05}
              locked={locked}
              onChange={onBorderOpacity}
            />
            <SliderRow
              label="Animation Cycle Speed"
              value={uiSettings.neonPulseSpeed}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonPulseSpeed}
              min={0.2}
              max={3.5}
              step={0.05}
              unit="x"
              rose
              locked={locked}
              onChange={onPulseSpeed}
            />
            <SliderRow
              label="Breathing Pulse Depth"
              value={uiSettings.neonPulseDepth ?? 0.65}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonPulseDepth}
              min={0.1}
              max={1.0}
              step={0.05}
              rose
              locked={locked}
              onChange={onPulseDepth}
            />
            <SliderRow
              label="Orbiting Laser Brightness"
              value={uiSettings.neonOrbitIntensity ?? 1.35}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonOrbitIntensity}
              min={0.0}
              max={2.5}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onOrbitIntensity}
            />
            <SliderRow
              label="Corner Brackets Size"
              value={uiSettings.neonCornerGlow ?? 12}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonCornerGlow}
              min={0}
              max={24}
              step={1}
              unit="px"
              locked={locked}
              onChange={onCornerGlow}
            />
            <SliderRow
              label="Divider Laser Line Height"
              value={uiSettings.neonLaserBarHeight ?? 2.5}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.neonLaserBarHeight}
              min={1.0}
              max={8.0}
              step={0.5}
              unit="px"
              locked={locked}
              onChange={onLaserBarHeight}
            />
            {uiSettings.neonAnimStyle === 'chroma_cycle' && (
              <SliderRow
                label="Rainbow Cycle Speed"
                value={uiSettings.neonChromaSpeed ?? 1.0}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.neonChromaSpeed}
                min={0.2}
                max={3.0}
                step={0.05}
                unit="x"
                rose
                locked={locked}
                onChange={onChromaSpeed}
              />
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: GLASS BACKDROP, TYPOGRAPHY & PHONE ERGONOMICS */}
      {subSection === 'phone' && (
        <div className="space-y-2">
          <div className="bg-[#090b0f]/85 p-2 rounded-lg border border-white/25 space-y-1.5">
            <span className="metallic-title-plate text-[10px] font-bold">Glass &amp; Typography</span>
            <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none opacity-70' : ''}`}>
              <SliderRow
                label="Panel Background Opacity"
                value={Math.round(uiSettings.panelBgOpacity * 100)}
                defaultValue={Math.round(DEFAULT_UI_HUD_SETTINGS.panelBgOpacity * 100)}
                min={0}
                max={95}
                step={2}
                unit="%"
                locked={locked}
                onChange={onBgOpacityPct}
              />
              <SliderRow
                label="Panel Corner Radius"
                value={uiSettings.panelRadius}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.panelRadius}
                min={0}
                max={24}
                step={1}
                unit="px"
                locked={locked}
                onChange={onPanelRadius}
              />
              <SliderRow
                label="Text Typography Glow"
                value={uiSettings.textGlow}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.textGlow}
                min={0}
                max={3.0}
                step={0.05}
                unit="x"
                locked={locked}
                onChange={onTextGlow}
              />
              <SliderRow
                label="Text Readability Shadow"
                value={uiSettings.textShadowDepth}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.textShadowDepth}
                min={0}
                max={2.0}
                step={0.05}
                unit="x"
                locked={locked}
                onChange={onTextShadow}
              />
            </div>
          </div>

          <div className="bg-[#090b0f]/85 p-2 rounded-lg border border-white/25 space-y-2">
            <div className="flex items-center justify-between">
              <span className="metallic-title-plate text-[10px] font-bold flex items-center gap-1">
                <Smartphone className="w-3 h-3 text-emerald-400" />
                <span>Phone GPU Mode</span>
              </span>
              <span className="text-[9px] font-bold text-emerald-400 px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40">
                60 FPS Ready
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => updateField('neonPerformanceMode', 'turbo_gpu')}
                className={`p-1.5 rounded border text-left ${
                  uiSettings.neonPerformanceMode === 'turbo_gpu'
                    ? 'border-white bg-zinc-800/95 neon-cyan neon-btn-active'
                    : 'border-white/20 bg-[#0d1016] neon-ui opacity-75'
                }`}
              >
                <div className="text-[10px] font-bold">Turbo 60FPS</div>
                <div className="text-[8.5px] opacity-75">Zero shadow blur lag</div>
              </button>
              <button
                onClick={() => updateField('neonPerformanceMode', 'ultra_fx')}
                className={`p-1.5 rounded border text-left ${
                  uiSettings.neonPerformanceMode === 'ultra_fx'
                    ? 'border-white bg-zinc-800/95 neon-pink neon-btn-active'
                    : 'border-white/20 bg-[#0d1016] neon-ui opacity-75'
                }`}
              >
                <div className="text-[10px] font-bold">Ultra FX</div>
                <div className="text-[8.5px] opacity-75">Outer bloom halo glow</div>
              </button>
            </div>

            <div className={`pt-1 border-t border-white/15 ${locked ? 'pointer-events-none opacity-70' : ''}`}>
              <SliderRow
                label="Mobile HUD Size Scale"
                value={uiSettings.hudScale}
                defaultValue={DEFAULT_UI_HUD_SETTINGS.hudScale}
                min={0.70}
                max={1.30}
                step={0.05}
                unit="x"
                locked={locked}
                onChange={onHudScale}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/15">
              <button
                onClick={onToggleFloatingFps}
                className={`min-h-[26px] px-2 rounded text-[9.5px] font-semibold border flex items-center gap-1 ${
                  showFloatingFps ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active' : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
                }`}
              >
                <Activity className="w-3 h-3" />
                <span>FPS {showFloatingFps ? 'ON' : 'OFF'}</span>
              </button>
              <button
                onClick={onResetFloatingFpsPos}
                className="min-h-[26px] px-2 rounded text-[9.5px] font-semibold border border-white/40 bg-[#0d1016] neon-ui flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset FPS Pos</span>
              </button>
              <button
                onClick={onToggleFreeViewHud}
                className={`min-h-[26px] px-2 rounded text-[9.5px] font-semibold border flex items-center gap-1 ${
                  showFreeViewHud ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active' : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
                }`}
              >
                <Activity className="w-3 h-3" />
                <span>Poly HUD {showFreeViewHud ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {/* Quick Action HUD & Fullscreen Bar (12 Adjustable Properties) */}
            <div className="pt-2 mt-1 border-t border-white/20 space-y-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="metallic-title-plate text-[10px] font-bold">
                  Quick HUD &amp; Fullscreen (12)
                </span>
                <button
                  onClick={onResetQuickHud}
                  className="min-h-[22px] px-1.5 rounded border border-white/35 bg-[#0d1016] neon-ui text-[9px] flex items-center gap-1"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => updateField('quickHudVisible', !(uiSettings.quickHudVisible !== false))}
                  className={`min-h-[24px] px-1.5 rounded border text-[9.5px] font-semibold ${
                    uiSettings.quickHudVisible !== false
                      ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                  }`}
                >
                  Quick Bar: {uiSettings.quickHudVisible !== false ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => updateField('quickHudSide', uiSettings.quickHudSide === 'right' ? 'left' : 'right')}
                  className="min-h-[24px] px-1.5 rounded border border-white/35 bg-[#0d1016] neon-cyan text-[9.5px] font-semibold"
                >
                  Edge Side: {uiSettings.quickHudSide === 'right' ? 'Right' : 'Left'}
                </button>
                <button
                  onClick={() => updateField('quickFullscreenBtn', !(uiSettings.quickFullscreenBtn !== false))}
                  className={`min-h-[24px] px-1.5 rounded border text-[9.5px] font-semibold ${
                    uiSettings.quickFullscreenBtn !== false
                      ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                  }`}
                >
                  Fullscreen Icon: {uiSettings.quickFullscreenBtn !== false ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => updateField('quickBounceBtn', !(uiSettings.quickBounceBtn !== false))}
                  className={`min-h-[24px] px-1.5 rounded border text-[9.5px] font-semibold ${
                    uiSettings.quickBounceBtn !== false
                      ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                  }`}
                >
                  Love Icon: {uiSettings.quickBounceBtn !== false ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => updateField('quickCameraModeBtn', !(uiSettings.quickCameraModeBtn !== false))}
                  className={`min-h-[24px] px-1.5 rounded border text-[9.5px] font-semibold ${
                    uiSettings.quickCameraModeBtn !== false
                      ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                  }`}
                >
                  Cam 360/M/C/V: {uiSettings.quickCameraModeBtn !== false ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => updateField('quickResetCamBtn', !(uiSettings.quickResetCamBtn !== false))}
                  className={`min-h-[24px] px-1.5 rounded border text-[9.5px] font-semibold ${
                    uiSettings.quickResetCamBtn !== false
                      ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                  }`}
                >
                  Reset Icon: {uiSettings.quickResetCamBtn !== false ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => updateField('quickFullscreenHideUi', !uiSettings.quickFullscreenHideUi)}
                  className={`min-h-[24px] px-1.5 rounded border text-[9.5px] font-semibold ${
                    uiSettings.quickFullscreenHideUi
                      ? 'border-white bg-zinc-800/90 neon-pink neon-btn-active'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-70'
                  }`}
                >
                  FS Auto-Hide UI: {uiSettings.quickFullscreenHideUi ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => updateField('quickFullscreenAutoZen', !(uiSettings.quickFullscreenAutoZen !== false))}
                  className={`min-h-[24px] px-1.5 rounded border text-[9.5px] font-semibold ${
                    uiSettings.quickFullscreenAutoZen !== false
                      ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-65'
                  }`}
                >
                  FS Fallback Zen: {uiSettings.quickFullscreenAutoZen !== false ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className={`flex flex-col gap-1.5 ${locked || uiSettings.quickHudVisible === false ? 'pointer-events-none opacity-65' : ''}`}>
                <SliderRow
                  label="Quick Icon Size"
                  value={uiSettings.quickHudIconScale ?? DEFAULT_UI_HUD_SETTINGS.quickHudIconScale ?? 1.0}
                  defaultValue={DEFAULT_UI_HUD_SETTINGS.quickHudIconScale ?? 1.0}
                  min={0.75}
                  max={1.45}
                  step={0.05}
                  unit="x"
                  locked={locked || uiSettings.quickHudVisible === false}
                  onChange={onQuickIconScale}
                />
                <SliderRow
                  label="Quick Button Gap"
                  value={uiSettings.quickHudButtonGap ?? DEFAULT_UI_HUD_SETTINGS.quickHudButtonGap ?? 10}
                  defaultValue={DEFAULT_UI_HUD_SETTINGS.quickHudButtonGap ?? 10}
                  min={4}
                  max={20}
                  step={1}
                  unit="px"
                  locked={locked || uiSettings.quickHudVisible === false}
                  onChange={onQuickButtonGap}
                />
                <SliderRow
                  label="Bottom Clearance"
                  value={uiSettings.quickHudBottomOffset ?? DEFAULT_UI_HUD_SETTINGS.quickHudBottomOffset ?? 0}
                  defaultValue={DEFAULT_UI_HUD_SETTINGS.quickHudBottomOffset ?? 0}
                  min={0}
                  max={120}
                  step={2}
                  unit="px"
                  locked={locked || uiSettings.quickHudVisible === false}
                  onChange={onQuickBottomOffset}
                />
                <SliderRow
                  label="Quick Stack Opacity"
                  value={uiSettings.quickHudOpacity ?? DEFAULT_UI_HUD_SETTINGS.quickHudOpacity ?? 0.96}
                  defaultValue={DEFAULT_UI_HUD_SETTINGS.quickHudOpacity ?? 0.96}
                  min={0.35}
                  max={1.0}
                  step={0.05}
                  rose
                  locked={locked || uiSettings.quickHudVisible === false}
                  onChange={onQuickOpacity}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: MOVEABLE UI SETTINGS WINDOW (12 Adjustable Properties) */}
      {subSection === 'window' && (
        <div className="bg-[#090b0f]/85 p-2 rounded-lg border border-white/30 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="metallic-title-plate text-[10px] font-bold flex items-center gap-1">
              <Move className="w-3 h-3 text-cyan-400" />
              <span>Moveable Window (12)</span>
            </span>
            <button
              onClick={onResetWindowPosition}
              className="min-h-[24px] px-2 rounded bg-[#0d1016] border border-white/40 text-[9.5px] font-semibold neon-cyan flex items-center gap-1 hover:border-white whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Pos</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => updateField('windowDraggable', !(uiSettings.windowDraggable !== false))}
              className={`min-h-[26px] px-2 rounded border text-[9.5px] font-semibold flex items-center justify-center whitespace-nowrap ${
                uiSettings.windowDraggable !== false
                  ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              Drag: {uiSettings.windowDraggable !== false ? 'ON' : 'LOCKED'}
            </button>
            <button
              onClick={() => updateField('windowDragHeaderOnly', !(uiSettings.windowDragHeaderOnly !== false))}
              className={`min-h-[26px] px-2 rounded border text-[9.5px] font-semibold flex items-center justify-center whitespace-nowrap ${
                uiSettings.windowDragHeaderOnly !== false
                  ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                  : 'border-white/40 bg-[#0d1016] neon-pink'
              }`}
            >
              {uiSettings.windowDragHeaderOnly !== false ? 'Handle: Header Only' : 'Handle: Whole Frame'}
            </button>
            <button
              onClick={() => updateField('windowEdgeSnap', !(uiSettings.windowEdgeSnap !== false))}
              className={`min-h-[26px] px-2 rounded border text-[9.5px] font-semibold flex items-center justify-center whitespace-nowrap ${
                uiSettings.windowEdgeSnap !== false
                  ? 'border-white bg-zinc-800/90 neon-cyan neon-btn-active'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              Edge Snap: {uiSettings.windowEdgeSnap !== false ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => updateField('windowCompactMode', !uiSettings.windowCompactMode)}
              className={`min-h-[26px] px-2 rounded border text-[9.5px] font-semibold flex items-center justify-center whitespace-nowrap ${
                uiSettings.windowCompactMode
                  ? 'border-white bg-zinc-800/90 neon-pink neon-btn-active'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
              }`}
            >
              Compact: {uiSettings.windowCompactMode ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="space-y-1 pt-1 border-t border-white/15">
            <div className="text-[9.5px] font-semibold neon-ui opacity-85">
              Quick Position Snap (clear viewport view)
            </div>
            <div className="grid grid-cols-3 gap-1">
              {WINDOW_SNAP_PRESETS.map((preset) => {
                const active = (uiSettings.windowSnapMode ?? 'top_right') === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() =>
                      onUiSettingsChange({
                        ...settingsRef.current,
                        windowSnapMode: preset.id,
                        ...(preset.id !== 'free' ? { windowPosX: -1, windowPosY: -1 } : {}),
                      })
                    }
                    className={`min-h-[26px] px-1.5 rounded border text-[9.5px] font-semibold whitespace-nowrap ${
                      active
                        ? 'border-white bg-zinc-800/95 neon-cyan neon-btn-active'
                        : 'border-white/20 bg-[#0d1016] neon-ui hover:border-white/50'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`flex flex-col gap-1.5 pt-1 border-t border-white/15 ${locked ? 'pointer-events-none opacity-70' : ''}`}>
            <SliderRow
              label="Window Scale"
              value={uiSettings.windowScale ?? DEFAULT_UI_HUD_SETTINGS.windowScale ?? 0.75}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowScale ?? 0.75}
              min={0.5}
              max={1.1}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onWindowScale}
            />
            <SliderRow
              label="Window Width"
              value={uiSettings.windowWidthPx ?? DEFAULT_UI_HUD_SETTINGS.windowWidthPx ?? 328}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowWidthPx ?? 328}
              min={250}
              max={400}
              step={4}
              unit="px"
              locked={locked}
              onChange={onWindowWidthPx}
            />
            <SliderRow
              label="Window Max Height"
              value={uiSettings.windowMaxHeightPct ?? DEFAULT_UI_HUD_SETTINGS.windowMaxHeightPct ?? 78}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowMaxHeightPct ?? 78}
              min={28}
              max={90}
              step={2}
              unit="%"
              locked={locked}
              onChange={onWindowMaxHeightPct}
            />
            <SliderRow
              label="Opacity While Dragging"
              value={uiSettings.windowDragOpacity ?? DEFAULT_UI_HUD_SETTINGS.windowDragOpacity ?? 0.72}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowDragOpacity ?? 0.72}
              min={0.35}
              max={1.0}
              step={0.05}
              unit="x"
              locked={locked}
              onChange={onWindowDragOpacity}
            />
            <SliderRow
              label="Edge Snap Distance"
              value={uiSettings.windowEdgeSnapMargin ?? DEFAULT_UI_HUD_SETTINGS.windowEdgeSnapMargin ?? 14}
              defaultValue={DEFAULT_UI_HUD_SETTINGS.windowEdgeSnapMargin ?? 14}
              min={4}
              max={32}
              step={2}
              unit="px"
              locked={locked}
              onChange={onWindowEdgeSnapMargin}
            />
            <SliderRow
              label="Manual Pos X (Free)"
              value={Math.max(0, uiSettings.windowPosX ?? 0)}
              defaultValue={0}
              min={0}
              max={typeof window !== 'undefined' ? Math.max(120, window.innerWidth - 160) : 600}
              step={4}
              unit="px"
              rose
              locked={locked}
              onChange={onWindowPosX}
            />
            <SliderRow
              label="Manual Pos Y (Free)"
              value={Math.max(0, uiSettings.windowPosY ?? 48)}
              defaultValue={48}
              min={0}
              max={typeof window !== 'undefined' ? Math.max(160, window.innerHeight - 140) : 700}
              step={4}
              unit="px"
              rose
              locked={locked}
              onChange={onWindowPosY}
            />
          </div>
        </div>
      )}
    </div>
  );
});
