import {
  CrowdSilhouetteConfig,
  DEFAULT_STAGE_PROPERTIES,
  ExperimentalSettings,
  FloorGroundingConfig,
  ModularStageVariant,
  StageAdvancedConfig,
  StageAutoLuminousConfig,
  StageFloorReflectionConfig,
  StageParticleType,
  StageThemeConfig,
} from '../types';

const PARTICLE_TYPES: StageParticleType[] = [
  'love',
  'sakura',
  'ice',
  'fire',
  'star',
  'ember',
  'bubble',
];

const STAGE_ADJECTIVES = [
  'Cyber',
  'Sakura',
  'Crystal',
  'Inferno',
  'Starlight',
  'Velvet',
  'Aurora',
  'Midnight',
  'Prism',
  'Sapphire',
  'Ruby',
  'Emerald',
  'Solar',
  'Arctic',
  'Amethyst',
  'Platinum',
  'Crimson',
  'Cobalt',
  'Neon',
  'Lunar',
];

const STAGE_PLACES = [
  'Dome',
  'Runway',
  'Pavilion',
  'Sanctuary',
  'Arena',
  'Lounge',
  'Atrium',
  'Gallery',
  'Horizon',
  'Club',
];

function hslToHex(hDeg: number, sPct: number, lPct: number): string {
  const h = ((hDeg % 360) + 360) % 360 / 360;
  const s = Math.max(0, Math.min(100, sPct)) / 100;
  const l = Math.max(0, Math.min(100, lPct)) / 100;
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r: number;
  let g: number;
  let b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (x: number) =>
    Math.round(Math.max(0, Math.min(1, x)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Golden-angle hue distribution so every one of the 100 stage themes has a distinct color pair,
// floor undertone, groove-fog tint, particle type, size, speed, and neon glow intensity.
export function generate100StageThemes(): StageThemeConfig[] {
  const themes: StageThemeConfig[] = [];
  const splitOffsets = [137.5, 48, 175, 88, 212];

  for (let i = 0; i < 100; i++) {
    const id = i + 1;
    const baseHue = (i * 137.508 + (i % 5) * 19.3) % 360;
    const secHue = (baseHue + splitOffsets[i % splitOffsets.length]) % 360;
    const fogHue = (baseHue + 28) % 360;

    const satPrimary = 78 + ((i * 7) % 20);
    const lumPrimary = 54 + ((i * 5) % 14);
    const satSec = 74 + ((i * 11) % 22);
    const lumSec = 56 + ((i * 3) % 14);

    const primaryColor = hslToHex(baseHue, satPrimary, lumPrimary);
    const secondaryColor = hslToHex(secHue, satSec, lumSec);
    const floorColor = hslToHex((baseHue + 8) % 360, 32 + (i % 24), 10 + (i % 9));
    const fogColor = hslToHex(fogHue, 68 + (i % 22), 38 + (i % 16));

    // Mix particle shapes cleanly while aligning fire/ice/sakura/love aesthetically when hue matches
    let particleType = PARTICLE_TYPES[(i + Math.floor(i / 7)) % PARTICLE_TYPES.length];
    if (i % 7 === 1 && baseHue > 305 && baseHue < 355) particleType = 'sakura';
    else if (i % 7 === 2 && baseHue >= 185 && baseHue <= 225) particleType = 'ice';
    else if (i % 7 === 3 && baseHue >= 10 && baseHue <= 42) particleType = 'fire';

    const adj = STAGE_ADJECTIVES[i % STAGE_ADJECTIVES.length];
    const place = STAGE_PLACES[Math.floor(i / 10) % STAGE_PLACES.length];
    const seriesNum = Math.floor(i / 20) + 1;
    const name = `${String(id).padStart(2, '0')} · ${adj} ${place}${seriesNum > 1 ? ` ${seriesNum}` : ''}`;

    const particleSize = Number((0.75 + ((i * 17) % 11) * 0.08).toFixed(2));
    const particleSpeed = Number((0.65 + ((i * 13) % 10) * 0.11).toFixed(2));
    const particleGlow = Number((0.95 + ((i * 19) % 11) * 0.11).toFixed(2));

    themes.push({
      themeId: id,
      name,
      primaryColor,
      secondaryColor,
      floorColor,
      fogColor,
      particleType,
      particleSize,
      particleSpeed,
      particleGlow,
    });
  }
  return themes;
}

export const ALL_STAGE_THEMES: StageThemeConfig[] = generate100StageThemes();

export interface ModularStageVariantInfo {
  id: ModularStageVariant;
  label: string;
  tag: string;
  summary: string;
}

export const MODULAR_STAGE_VARIANTS: readonly ModularStageVariantInfo[] = [
  {
    id: 'classic_room',
    label: 'Classic Chamber',
    tag: 'BASE',
    summary: 'Pure polygon floor, walls & ceiling',
  },
  {
    id: 'neon_catwalk',
    label: 'Runway Catwalk',
    tag: 'ALT 1',
    summary: 'Luminous runway strip & twin gantry arches',
  },
  {
    id: 'halo_arena',
    label: 'Orbit Halo Arena',
    tag: 'ALT 2',
    summary: 'Center plinth, orbiting neon halos & 4 trusses',
  },
  {
    id: 'prism_shrine',
    label: 'Prism Sanctuary',
    tag: 'ALT 3',
    summary: 'Floating diamond monoliths & idol portal arch',
  },
  {
    id: 'skydeck_monolith',
    label: 'Skydeck Colonnade',
    tag: 'ALT 4',
    summary: 'Perimeter colonnade pillars & ceiling ribs',
  },
];

export const DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG: StageAutoLuminousConfig = {
  enabled: true,
  intensity: 1.85,
  powerThreshold: 100,
  powerCurve: 1.0,
  saturation: 1.18,
  ambientBoost: 1.0,
  diffuseTintMix: 1.0,
  sphereMapStrength: 1.0,
  toonShadowLift: 0.38,
  stageExposure: 1.10,
  stageMorphSpeed: 1.0,
  vmdLightStrength: 1.0,
  stageShadowReceive: true,
  fallbackNeonDetect: true,
  stageScale: 1.0,
  stageOffsetY: 0.0,
  preserveOriginalColors: true,
  neutralLightBalance: 1.0,
  xEmissiveFidelity: 1.0,
  doubleSidedStage: true,
};

export const DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG: StageFloorReflectionConfig = {
  enabled: true,
  opacity: 0.36,
  fresnelPower: 1.35,
  heightFade: 1.65,
  blurRadius: 0.65,
  tintColor: '#ffffff',
  brightness: 1.05,
  saturation: 1.05,
  floorOffsetY: 0.003,
  autoMatchStageFloor: true,
  reflectionRadius: 12.0,
  edgeFeather: 0.24,
  resolutionScale: 0.45,
  halfRateMobile: true,
  hideMirrorProxyQuads: true,
};

export const DEFAULT_STAGE_ADVANCED_CONFIG: StageAdvancedConfig = {
  stageMode: 'kawaii360',
  modularVariant: 'classic_room',
  kawaiiBackdrop: 'vanilla_normal',
  kawaiiFloorFog: true,
  kawaiiProperties: { ...DEFAULT_STAGE_PROPERTIES },
  stageAutoLuminous: { ...DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG },
  floorReflection: { ...DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG },
  floorEnabled: true,
  ceilingEnabled: false,
  wallEnabled: false,
  floorShape: 'square',
  floorType: 'grid',
  floorSize: 9.0,
  wallHeight: 4.5,
  ceilingHeight: 4.8,
  wallOpacity: 0.72,
  ceilingOpacity: 0.78,
  reflectiveReflection: 0.0,
  neonOutlines: true,
  outlineIntensity: 1.15,
  grooveFog: true,
  fogDensity: 0.65,
  themeIndex: 0,
  customColorsEnabled: false,
  primaryColor: ALL_STAGE_THEMES[0].primaryColor,
  secondaryColor: ALL_STAGE_THEMES[0].secondaryColor,
  floorColor: ALL_STAGE_THEMES[0].floorColor,
  fogColor: ALL_STAGE_THEMES[0].fogColor,
  particleTypeOverride: 'auto',
  particleSize: 1.0,
  particleSpeed: 1.0,
  particleGlow: 1.25,
  particleCount: 96,
};

export const DEFAULT_CROWD_CONFIG: CrowdSilhouetteConfig = {
  enabled: false,
  outlineNeonOnly: false,
  backgroundOpacity: 0.85,
  count: 24,
  cheerSpeed: 1.0,
};

export const DEFAULT_EXPERIMENTAL_SETTINGS: ExperimentalSettings = {
  autoOptimizeHighPoly: false,
  bloomEnabled: false,
  bloomIntensity: 0.68,
  bloomRadius: 0.52,
  bloomThreshold: 0.56,
  bloomSoftKnee: 0.52,
  bloomClamp: 2.20,
  bloomSaturation: 1.25,
  bloomScatterMix: 0.38,
  bloomFloorReaction: 1.20,
  bloomModelPreserve: 0.48,
  bloomTintMix: 0.22,
  bloomTint: '#66f7ff',
  bloomTarget: 'scene',
  bloomBodyPart: 'all',
  motionBlurEnabled: false,
  motionBlurStrength: 0.25,
  motionBlurTarget: 'scene',
  motionBlurBodyPart: 'all',
  stageShaderApplier: false,
};

export const DEFAULT_FLOOR_GROUNDING_CONFIG: FloorGroundingConfig = {
  enabled: true,
  autoFloorY: true,
  manualFloorY: 0.0,
  footMargin: 0.006,
  pelvisSitMargin: 0.055,
  kneeMargin: 0.045,
  handMargin: 0.025,
  preventHandsClip: true,
  preventHeadClip: true,
  sinkTolerance: 0.008,
  riseSmoothness: 14,
  maxAutoLift: 0.85,
};

function clampFg(v: unknown, min: number, max: number, fb: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fb;
}

export function sanitizeFloorGroundingConfig(
  raw?: Partial<FloorGroundingConfig> | null,
  fallback: FloorGroundingConfig = DEFAULT_FLOOR_GROUNDING_CONFIG
): FloorGroundingConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    autoFloorY: typeof raw.autoFloorY === 'boolean' ? raw.autoFloorY : fallback.autoFloorY,
    manualFloorY: clampFg(raw.manualFloorY, -1.0, 1.5, fallback.manualFloorY),
    footMargin: clampFg(raw.footMargin, -0.05, 0.15, fallback.footMargin),
    pelvisSitMargin: clampFg(raw.pelvisSitMargin, 0.0, 0.25, fallback.pelvisSitMargin),
    kneeMargin: clampFg(raw.kneeMargin, 0.0, 0.18, fallback.kneeMargin),
    handMargin: clampFg(raw.handMargin, 0.0, 0.15, fallback.handMargin),
    preventHandsClip:
      typeof raw.preventHandsClip === 'boolean' ? raw.preventHandsClip : fallback.preventHandsClip,
    preventHeadClip:
      typeof raw.preventHeadClip === 'boolean' ? raw.preventHeadClip : fallback.preventHeadClip,
    sinkTolerance: clampFg(raw.sinkTolerance, 0.0, 0.06, fallback.sinkTolerance),
    riseSmoothness: clampFg(raw.riseSmoothness, 4, 40, fallback.riseSmoothness),
    maxAutoLift: clampFg(raw.maxAutoLift, 0.15, 1.5, fallback.maxAutoLift),
  };
}

