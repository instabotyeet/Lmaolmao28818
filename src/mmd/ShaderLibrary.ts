import * as THREE from 'three';
import {
  BodyProportions,
  LoadedMMDModel,
  ModelAnatomyBounds,
  PMXMaterialMeta,
  ShaderId,
  ShaderParams,
  ShaderPresetInfo,
  StageAutoLuminousConfig,
} from '../types';
import {
  AdvancedRenderConfig,
  createDefaultAdvancedRenderConfig,
  createDefaultMaterialSlotOverride,
  MaterialRole,
  materialRoleToIndex,
  MaterialSlotOverride,
} from './AdvancedRenderConfig';

import wetSugarcoatDropletUrl from '../assets/images/wet_sugarcoat_droplets_4k_1796861594619.jpg';

export const SHADER_PRESETS: ShaderPresetInfo[] = [
  {
    id: 'matte',
    name: 'Matte',
    badge: 'UE5 · Velvet PBR',
    summary: 'UE5 soft Cook-Torrance velvet matte diffusion, Oren-Nayar wrap scatter, subsurface skin warmth & cavity AO.',
    swatch: '#e2e8f0',
    realistic: true,
  },
  {
    id: 'metallic',
    name: 'Metallic',
    badge: 'DLSS5 · Chrome BRDF',
    summary: 'DLSS5 ultra-crisp edge sharpness, anisotropic brushed chrome reflections & mirror studio Fresnel.',
    swatch: '#22d3ee',
    realistic: true,
  },
  {
    id: 'blender_wet_sugarcoat',
    name: 'Blender Wet & Sugarcoat',
    badge: '4K Rain · See-Through',
    summary: 'Blender wet clearcoat with 4K beaded water particles, sparkling micro-sugarcoat crystals & translucent see-through depth.',
    swatch: '#7dd3fc',
    realistic: true,
  },
];

export const DEFAULT_SHADER_PARAMS: ShaderParams = {
  saturation: 1.04,
  contrast: 1.10,
  lightAzimuth: 36,
  lightElevation: 44,
  keyLightTint: '#fff5ea',
  rimIntensity: 0.36,
  glossiness: 0.58,
  specularIntensity: 1.10,
  aoStrength: 1.05,
  exposure: 0.90,

  matteVelvet: 0.65,
  matteMicroGrain: 0.35,
  matteScatter: 0.72,
  sssStrength: 0.68,

  metallic: 0.78,
  dlssSharpness: 0.92,
  dlssClarity: 0.95,
  metalAnisotropy: 0.72,
  metalChromeDepth: 0.85,

  clearcoat: 1.25,
  wetSeeThrough: 0.88,
  rainDropletDensity: 1.15,
  rainDropletSize: 1.05,
  rainSlideSpeed: 0.32,
  sugarcoatSparkle: 1.10,
  sugarcoatRoughness: 0.08,
  wetEdgeFresnel: 0.92,
  wetRefractionIor: 1.42,
  wetAbsorption: 0.32,
};

export const DEFAULT_PER_SHADER_PARAMS: Record<ShaderId, ShaderParams> = {
  matte: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.02,
    contrast: 1.08,
    glossiness: 0.24,
    specularIntensity: 0.65,
    metallic: 0.02,
    rimIntensity: 0.32,
    aoStrength: 1.08,
    exposure: 0.92,
    matteVelvet: 0.75,
    matteMicroGrain: 0.42,
    matteScatter: 0.84,
    sssStrength: 0.72,
    lightAzimuth: 36,
    lightElevation: 44,
    keyLightTint: '#fff5ea',
  },
  metallic: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.08,
    contrast: 1.14,
    metallic: 0.82,
    glossiness: 0.76,
    specularIntensity: 1.26,
    dlssSharpness: 0.94,
    dlssClarity: 0.96,
    metalAnisotropy: 0.78,
    metalChromeDepth: 0.92,
    rimIntensity: 0.56,
    aoStrength: 1.02,
    exposure: 0.92,
    lightAzimuth: 34,
    lightElevation: 46,
    keyLightTint: '#f5f9ff',
  },
  blender_wet_sugarcoat: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.08,
    contrast: 1.12,
    glossiness: 0.86,
    specularIntensity: 1.38,
    clearcoat: 1.28,
    wetSeeThrough: 0.92,
    sssStrength: 0.88,
    rainDropletDensity: 1.15,
    rainDropletSize: 1.08,
    rainSlideSpeed: 0.32,
    sugarcoatSparkle: 1.15,
    sugarcoatRoughness: 0.075,
    wetEdgeFresnel: 0.96,
    wetRefractionIor: 1.44,
    wetAbsorption: 0.30,
    aoStrength: 0.96,
    rimIntensity: 0.52,
    exposure: 0.90,
    lightAzimuth: 32,
    lightElevation: 50,
    keyLightTint: '#ffffff',
  },
};

export function createDefaultShaderSettingsMap(): Record<ShaderId, ShaderParams> {
  return {
    matte: { ...DEFAULT_PER_SHADER_PARAMS.matte },
    metallic: { ...DEFAULT_PER_SHADER_PARAMS.metallic },
    blender_wet_sugarcoat: { ...DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat },
  };
}

export const DEFAULT_BODY_PROPORTIONS: BodyProportions = {
  boobSize: 1.0,
  boobProjection: 1.0,
  boobSpacing: 1.0,
  boobDrop: 0.0,
  chestUpperCutoff: 0.85,
  assSize: 1.0,
  assLift: 0.0,
  waistSize: 1.0,
  hipWidth: 1.0,
  thighSize: 1.0,
  outfitClearance: 1.0,
  hideInnerBody: false,
};

export interface JiggleShaderUniforms {
  uChestCenter: { value: THREE.Vector3 };
  uChestOffset: { value: THREE.Vector3 };
  uChestOffsetL: { value: THREE.Vector3 };
  uChestOffsetR: { value: THREE.Vector3 };
  uChestWaveL: { value: THREE.Vector3 };
  uChestWaveR: { value: THREE.Vector3 };
  uHipCenter: { value: THREE.Vector3 };
  uHipOffset: { value: THREE.Vector3 };
  uHipOffsetL: { value: THREE.Vector3 };
  uHipOffsetR: { value: THREE.Vector3 };
  uHipWaveL: { value: THREE.Vector3 };
  uHipWaveR: { value: THREE.Vector3 };
  uThighOffsetL: { value: THREE.Vector3 };
  uThighOffsetR: { value: THREE.Vector3 };
  uBellyOffset: { value: THREE.Vector3 };
  uJiggleRadius: { value: number };
  uUseVertexChest: { value: number };
  uUseVertexHip: { value: number };
  uUseVertexThigh: { value: number };
  uUseVertexBelly: { value: number };
  uZZZSquashVolume: { value: THREE.Vector4 };

  // Body Proportions (Boob / Waist / Ass / Thigh Sculpting & Clearance)
  uModelHeight: { value: number };
  uBoobCenter: { value: THREE.Vector3 };
  uChestMaxY: { value: number };
  uBoobSize: { value: number };
  uBoobSculpt: { value: THREE.Vector4 };
  uWaistY: { value: number };
  uWaistHipScale: { value: THREE.Vector4 };
  uAssCenter: { value: THREE.Vector3 };
  uAssSize: { value: number };
  uThighBounds: { value: THREE.Vector4 };
  uThighSize: { value: number };
  uOutfitClearance: { value: number };
  uHideInnerBody: { value: number };
  uClothesCoverActive: { value: number };

  // Shader Mode & Per-Shader Controls
  uShaderMode: { value: number };
  uTime: { value: number };
  uSaturation: { value: number };
  uContrast: { value: number };
  uRimIntensity: { value: number };
  uGlossiness: { value: number };
  uSpecularIntensity: { value: number };
  uAoStrength: { value: number };
  uExposure: { value: number };
  // Matte Shader
  uMatteVelvet: { value: number };
  uMatteMicroGrain: { value: number };
  uMatteScatter: { value: number };
  uSssStrength: { value: number };
  // Metallic Shader (DLSS5 + Chrome)
  uMetallic: { value: number };
  uDlssSharpness: { value: number };
  uDlssClarity: { value: number };
  uMetalAnisotropy: { value: number };
  uMetalChromeDepth: { value: number };
  // Blender Wet & Sugarcoat Shader
  uWetSugarTex: { value: THREE.Texture };
  uClearcoat: { value: number };
  uWetSeeThrough: { value: number };
  uRainDropletDensity: { value: number };
  uRainDropletSize: { value: number };
  uRainSlideSpeed: { value: number };
  uSugarcoatSparkle: { value: number };
  uSugarcoatRoughness: { value: number };
  uWetEdgeFresnel: { value: number };
  uWetRefractionIor: { value: number };
  uWetAbsorption: { value: number };
  uKeyLightColor: { value: THREE.Color };
  uLightDir: { value: THREE.Vector3 };
  uLightDirView: { value: THREE.Vector3 };
  uMaskOutputMode: { value: number };
  uMaskBodyParts: { value: THREE.Vector2 };
  uHasActiveMorphs: { value: number };

  // Advanced Multi-Light Rig & HDR Environment
  uFillLightDirView: { value: THREE.Vector3 };
  uFillLightColor: { value: THREE.Color };
  uRimLightColor: { value: THREE.Color };
  uRimLightWidth: { value: number };
  uPointLightPosView: { value: THREE.Vector3 };
  uPointLightColor: { value: THREE.Color };
  uPointLightRadius: { value: number };
  uSpotLightPosView: { value: THREE.Vector3 };
  uSpotLightDirView: { value: THREE.Vector3 };
  uSpotLightColor: { value: THREE.Color };
  uSpotLightParams: { value: THREE.Vector4 };
  uHdrEnvIntensity: { value: number };
  uAdvAoStrength: { value: number };
  uContactShadowStrength: { value: number };
  uSpecAntialias: { value: number };

  // Modular Rendering Layers (Packed vec4s for tiny WebGL uniform footprint)
  uMicroDetailTex: { value: THREE.DataTexture };
  uSkinParamsA: { value: THREE.Vector4 };
  uSkinParamsB: { value: THREE.Vector4 };
  uSkinParamsC: { value: THREE.Vector4 };
  uSkinParamsD: { value: THREE.Vector4 };
  uSkinSssTint: { value: THREE.Color };
  uWetParamsA: { value: THREE.Vector4 };
  uWetParamsB: { value: THREE.Vector4 };
  uWetParamsC: { value: THREE.Vector4 };
  uHairParamsA: { value: THREE.Vector4 };
  uHairParamsB: { value: THREE.Vector4 };
  uHairParamsC: { value: THREE.Vector4 };
  uHairStrandFreq: { value: number };
  uToonParamsA: { value: THREE.Vector4 };
  uToonParamsB: { value: THREE.Vector4 };
  uToonParamsC: { value: THREE.Vector4 };
  uToonShadowTint: { value: THREE.Color };
  uOutlineParams: { value: THREE.Vector4 }; // width, distFade, enabled, 0
  uOutlineColor: { value: THREE.Color };
}

export interface CharacterMaterialLocalUniforms {
  uMatRole: { value: number };
  uMatOverrideA: { value: THREE.Vector4 }; // overrideEnabled, roughnessOverride, specularOverride, clearcoatOverride
  uMatOverrideB: { value: THREE.Vector4 }; // sssWeight, hairAnisoWeight, wetnessWeight, toonWeight
  uMatOverrideC: { value: THREE.Vector4 }; // rimWeight, normalStrength, outlineWeight, specPowerNorm
  uMatSphereMap: { value: THREE.Texture };
  uMatSphereMode: { value: number };
  uMatDiffuseTint: { value: THREE.Vector4 };
}

let cachedMicroDetailTex: THREE.DataTexture | null = null;
let cachedDummyWhiteTex: THREE.DataTexture | null = null;

export function getSharedMicroDetailTexture(): THREE.DataTexture {
  if (cachedMicroDetailTex) return cachedMicroDetailTex;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const fract = (v: number) => v - Math.floor(v);
  const hash2 = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x / size;
      const ny = y / size;
      // Tileable trigonometric micro-pores (R), vertical strand noise (G), sweat droplets (B/A)
      const poreA = Math.sin(nx * Math.PI * 12) * Math.cos(ny * Math.PI * 12) * 0.5 + 0.5;
      const poreB = hash2(x, y);
      const skinPore = Math.max(0, Math.min(255, Math.round((poreA * 0.55 + poreB * 0.45) * 255)));

      const strandWave =
        Math.sin(nx * Math.PI * 22 + Math.sin(ny * Math.PI * 4) * 0.8) * 0.5 + 0.5;
      const strandGrain = Math.max(0, Math.min(255, Math.round((strandWave * 0.72 + poreB * 0.28) * 255)));

      const cellX = fract(nx * 6);
      const cellY = fract(ny * 4 + Math.floor(nx * 6) * 0.37);
      const dx = cellX - 0.5;
      const dy = (cellY - 0.5) * 1.4;
      const d2 = dx * dx + dy * dy;
      const dropMask = Math.max(0, 1 - d2 * 11.5);
      const dropVal = Math.max(0, Math.min(255, Math.round(dropMask * 255)));
      const dropSlope = Math.max(0, Math.min(255, Math.round((0.5 + dx * 2.2) * 255)));

      data[idx] = skinPore;
      data[idx + 1] = strandGrain;
      data[idx + 2] = dropVal;
      data[idx + 3] = dropSlope;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedMicroDetailTex = tex;
  return tex;
}

let cachedWetSugarcoatTex: THREE.Texture | null = null;

export function getSharedWetSugarcoatTexture(): THREE.Texture {
  if (cachedWetSugarcoatTex) return cachedWetSugarcoatTex;
  let fallbackCanvas: HTMLCanvasElement | null = null;
  if (typeof document !== 'undefined') {
    fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = 4;
    fallbackCanvas.height = 4;
    const ctx = fallbackCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#202226';
      ctx.fillRect(0, 0, 4, 4);
    }
  }
  const tex: THREE.Texture = fallbackCanvas
    ? new THREE.Texture(fallbackCanvas as TexImageSource)
    : new THREE.DataTexture(new Uint8Array([32, 34, 38, 255]), 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedWetSugarcoatTex = tex;

  if (typeof window !== 'undefined' && fallbackCanvas) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      tex.image = img;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 2;
      tex.colorSpace = THREE.NoColorSpace;
      tex.needsUpdate = true;
    };
    img.src = wetSugarcoatDropletUrl;
  }

  return tex;
}

export function getSharedDummyWhiteTexture(): THREE.DataTexture {
  if (cachedDummyWhiteTex) return cachedDummyWhiteTex;
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedDummyWhiteTex = tex;
  return tex;
}

export function createGlobalShaderUniforms(): JiggleShaderUniforms {
  const azRad = (DEFAULT_PER_SHADER_PARAMS.matte.lightAzimuth * Math.PI) / 180;
  const elRad = (DEFAULT_PER_SHADER_PARAMS.matte.lightElevation * Math.PI) / 180;
  const cosEl = Math.cos(elRad);
  const lDir = new THREE.Vector3(Math.sin(azRad) * cosEl, Math.sin(elRad), Math.cos(azRad) * cosEl).normalize();

  return {
    uChestCenter: { value: new THREE.Vector3(0, 1.18, 0.06) },
    uChestOffset: { value: new THREE.Vector3(0, 0, 0) },
    uChestOffsetL: { value: new THREE.Vector3(0, 0, 0) },
    uChestOffsetR: { value: new THREE.Vector3(0, 0, 0) },
    uChestWaveL: { value: new THREE.Vector3(0, 0, 0) },
    uChestWaveR: { value: new THREE.Vector3(0, 0, 0) },
    uHipCenter: { value: new THREE.Vector3(0, 0.84, -0.04) },
    uHipOffset: { value: new THREE.Vector3(0, 0, 0) },
    uHipOffsetL: { value: new THREE.Vector3(0, 0, 0) },
    uHipOffsetR: { value: new THREE.Vector3(0, 0, 0) },
    uHipWaveL: { value: new THREE.Vector3(0, 0, 0) },
    uHipWaveR: { value: new THREE.Vector3(0, 0, 0) },
    uThighOffsetL: { value: new THREE.Vector3(0, 0, 0) },
    uThighOffsetR: { value: new THREE.Vector3(0, 0, 0) },
    uBellyOffset: { value: new THREE.Vector3(0, 0, 0) },
    uJiggleRadius: { value: 0.24 },
    uUseVertexChest: { value: 0.0 },
    uUseVertexHip: { value: 0.0 },
    uUseVertexThigh: { value: 1.0 },
    uUseVertexBelly: { value: 1.0 },
    uZZZSquashVolume: { value: new THREE.Vector4(1.15, 1.05, 0.95, 0.78) },

    uModelHeight: { value: 1.66 },
    uBoobCenter: { value: new THREE.Vector3(0.070, 1.19, 0.072) },
    uChestMaxY: { value: 1.29 },
    uBoobSize: { value: 1.0 },
    uBoobSculpt: { value: new THREE.Vector4(1.0, 1.0, 0.0, 0.85) },
    uWaistY: { value: 1.00 },
    uWaistHipScale: { value: new THREE.Vector4(1.0, 1.0, 0.0, 0.0) },
    uAssCenter: { value: new THREE.Vector3(0.068, 0.83, -0.048) },
    uAssSize: { value: 1.0 },
    uThighBounds: { value: new THREE.Vector4(0.090, 0.81, 0.42, 0.0) },
    uThighSize: { value: 1.0 },
    uOutfitClearance: { value: 1.0 },
    uHideInnerBody: { value: 0.0 },
    uClothesCoverActive: { value: 1.0 },

    uShaderMode: { value: 0.0 },
    uTime: { value: 0.0 },
    uSaturation: { value: DEFAULT_PER_SHADER_PARAMS.matte.saturation },
    uContrast: { value: DEFAULT_PER_SHADER_PARAMS.matte.contrast },
    uRimIntensity: { value: DEFAULT_PER_SHADER_PARAMS.matte.rimIntensity },
    uGlossiness: { value: DEFAULT_PER_SHADER_PARAMS.matte.glossiness },
    uSpecularIntensity: { value: DEFAULT_PER_SHADER_PARAMS.matte.specularIntensity },
    uAoStrength: { value: DEFAULT_PER_SHADER_PARAMS.matte.aoStrength },
    uExposure: { value: DEFAULT_PER_SHADER_PARAMS.matte.exposure },

    uMatteVelvet: { value: DEFAULT_PER_SHADER_PARAMS.matte.matteVelvet },
    uMatteMicroGrain: { value: DEFAULT_PER_SHADER_PARAMS.matte.matteMicroGrain },
    uMatteScatter: { value: DEFAULT_PER_SHADER_PARAMS.matte.matteScatter },
    uSssStrength: { value: DEFAULT_PER_SHADER_PARAMS.matte.sssStrength },

    uMetallic: { value: DEFAULT_PER_SHADER_PARAMS.metallic.metallic },
    uDlssSharpness: { value: DEFAULT_PER_SHADER_PARAMS.metallic.dlssSharpness },
    uDlssClarity: { value: DEFAULT_PER_SHADER_PARAMS.metallic.dlssClarity },
    uMetalAnisotropy: { value: DEFAULT_PER_SHADER_PARAMS.metallic.metalAnisotropy },
    uMetalChromeDepth: { value: DEFAULT_PER_SHADER_PARAMS.metallic.metalChromeDepth },

    uWetSugarTex: { value: getSharedWetSugarcoatTexture() },
    uClearcoat: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.clearcoat },
    uWetSeeThrough: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.wetSeeThrough },
    uRainDropletDensity: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.rainDropletDensity },
    uRainDropletSize: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.rainDropletSize },
    uRainSlideSpeed: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.rainSlideSpeed },
    uSugarcoatSparkle: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.sugarcoatSparkle },
    uSugarcoatRoughness: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.sugarcoatRoughness },
    uWetEdgeFresnel: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.wetEdgeFresnel },
    uWetRefractionIor: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.wetRefractionIor },
    uWetAbsorption: { value: DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.wetAbsorption },

    uKeyLightColor: { value: new THREE.Color(DEFAULT_PER_SHADER_PARAMS.matte.keyLightTint) },
    uLightDir: { value: lDir },
    uLightDirView: { value: lDir.clone() },
    uMaskOutputMode: { value: 0.0 },
    uMaskBodyParts: { value: new THREE.Vector2(0.0, 0.0) },
    uHasActiveMorphs: { value: 0.0 },

    uFillLightDirView: { value: new THREE.Vector3(-0.7, 0.45, -0.55).normalize() },
    uFillLightColor: { value: new THREE.Color('#86aef0').multiplyScalar(0.45) },
    uRimLightColor: { value: new THREE.Color('#dff2ff').multiplyScalar(0.85) },
    uRimLightWidth: { value: 3.2 },
    uPointLightPosView: { value: new THREE.Vector3(1.3, 1.5, 1.5) },
    uPointLightColor: { value: new THREE.Color(0, 0, 0) },
    uPointLightRadius: { value: 5.5 },
    uSpotLightPosView: { value: new THREE.Vector3(0.0, 2.8, 2.5) },
    uSpotLightDirView: { value: new THREE.Vector3(0, -0.55, -0.83).normalize() },
    uSpotLightColor: { value: new THREE.Color(0, 0, 0) },
    uSpotLightParams: { value: new THREE.Vector4(0.82, 0.94, 0, 0) },
    uHdrEnvIntensity: { value: 0.0 },
    uAdvAoStrength: { value: 0.55 },
    uContactShadowStrength: { value: 0.5 },
    uSpecAntialias: { value: 0.65 },

    uMicroDetailTex: { value: getSharedMicroDetailTexture() },
    uSkinParamsA: { value: new THREE.Vector4(1, 0.68, 0.62, 0.72) },
    uSkinParamsB: { value: new THREE.Vector4(0.44, 0.56, 0.62, 0.52) },
    uSkinParamsC: { value: new THREE.Vector4(3.4, 0.58, 0.22, 24.0) },
    uSkinParamsD: { value: new THREE.Vector4(0.65, 0, 0, 0) },
    uSkinSssTint: { value: new THREE.Color('#ff7d6b') },
    uWetParamsA: { value: new THREE.Vector4(0, 0.62, 0.14, 0.75) },
    uWetParamsB: { value: new THREE.Vector4(0.68, 1, 0.32, 0.65) },
    uWetParamsC: { value: new THREE.Vector4(0.35, 0.94, 0.12, 0.15) },
    uHairParamsA: { value: new THREE.Vector4(1, 0.88, 0.24, 0.92) },
    uHairParamsB: { value: new THREE.Vector4(0.08, 0.64, -0.18, 0.78) },
    uHairParamsC: { value: new THREE.Vector4(0.66, 3.2, 0.52, 0.42) },
    uHairStrandFreq: { value: 28.0 },
    uToonParamsA: { value: new THREE.Vector4(0, 1, 3, 0.09) },
    uToonParamsB: { value: new THREE.Vector4(0.05, 0.34, 0.55, 0.78) },
    uToonParamsC: { value: new THREE.Vector4(3.2, 0.45, 0.38, 0) },
    uToonShadowTint: { value: new THREE.Color('#7a74a8') },
    uOutlineParams: { value: new THREE.Vector4(0.9, 15.0, 0.0, 0.0) },
    uOutlineColor: { value: new THREE.Color('#1f1624') },
  };
}

export function syncAnatomyUniforms(
  uniforms: JiggleShaderUniforms,
  anatomy: ModelAnatomyBounds,
  modelHeight: number,
  proportions: BodyProportions
) {
  uniforms.uModelHeight.value = Math.max(0.4, modelHeight);
  uniforms.uBoobCenter.value.set(anatomy.chestHalfX, anatomy.chestCenterY, anatomy.chestCenterZ);
  uniforms.uChestMaxY.value = anatomy.chestMaxY ?? (anatomy.chestCenterY + 0.075 * modelHeight);
  uniforms.uBoobSize.value = proportions.boobSize;
  uniforms.uBoobSculpt.value.set(
    proportions.boobProjection ?? 1.0,
    proportions.boobSpacing ?? 1.0,
    proportions.boobDrop ?? 0.0,
    proportions.chestUpperCutoff ?? 0.85
  );
  uniforms.uWaistY.value = anatomy.waistY ?? (anatomy.hipCenterY + (anatomy.chestCenterY - anatomy.hipCenterY) * 0.42);
  uniforms.uWaistHipScale.value.set(
    proportions.waistSize ?? 1.0,
    proportions.hipWidth ?? 1.0,
    proportions.assLift ?? 0.0,
    0.0
  );
  uniforms.uAssCenter.value.set(anatomy.hipHalfX, anatomy.hipCenterY, anatomy.hipCenterZ);
  uniforms.uAssSize.value = proportions.assSize;
  uniforms.uThighBounds.value.set(
    anatomy.thighHalfX,
    anatomy.thighTopY,
    anatomy.kneeY,
    anatomy.thighCenterZ
  );
  uniforms.uThighSize.value = proportions.thighSize;
  uniforms.uOutfitClearance.value = proportions.outfitClearance ?? 1.0;
  uniforms.uHideInnerBody.value = proportions.hideInnerBody ? 1.0 : 0.0;
}

const SHADER_MODE_MAP: Record<ShaderId, number> = {
  matte: 0.0,
  metallic: 1.0,
  blender_wet_sugarcoat: 2.0,
};

function buildFragmentKernel(shaderId: ShaderId): string {
  if (shaderId === 'matte') {
    return `
      // UE5 Velvet & Porcelain Matte PBR (Mali-G57 FP16 mobile fast path)
      mediump float matteGrain = 1.0;
      if (uMatteMicroGrain > 0.01) {
        mediump float grainSample = texture2D(uMicroDetailTex, vMmdUv * 18.0).r - 0.5;
        matteGrain = 1.0 + grainSample * 0.14 * uMatteMicroGrain;
      }

      mediump float wrapSpan = clamp(0.18 + uMatteScatter * 0.36, 0.08, 0.72);
      mediump float wrapNdL = clamp((NdotL + wrapSpan) / (1.0 + wrapSpan), 0.0, 1.0);
      mediump float backWrap = clamp((backNdotL + wrapSpan * 0.65) / (1.0 + wrapSpan * 0.65), 0.0, 1.0);
      mediump float effRough = clamp(0.88 - uGlossiness * 0.52, 0.24, 0.96);

      mediump float VdotH = max(dot(V, H), 0.0);
      mediump vec3 F = mmdFresnel(VdotH, vec3(0.026));
      mediump float D = mmdGGX(NdotH, effRough);
      mediump float Vis = mmdVisSmith(max(NdotL, 0.0), NdotV, effRough);
      mediump vec3 directSpec = (D * Vis) * F * (0.48 * uSpecularIntensity) * max(NdotL, 0.0);

      mediump float sssArg = (NdotL + 0.06) * (2.6 - clamp(uSssStrength, 0.0, 1.6) * 0.65);
      mediump float sssTerm = exp2(-sssArg * sssArg * 1.442695) * (1.0 - NdotV * 0.25);
      mediump vec3 sssGlow = vec3(0.95, 0.32, 0.22) * sssTerm * uSssStrength * 0.22;

      mediump float invNV = 1.0 - NdotV;
      mediump float velvetCurve = invNV * invNV;
      mediump vec3 velvetSheen = mix(albedo, vec3(1.0), 0.42) * velvetCurve * (0.20 * uMatteVelvet);

      mediump float cav = mmdCavityAO(N, NdotV, uAoStrength);
      mediump vec3 irradiance = mix(vec3(0.14, 0.155, 0.195), vec3(0.27, 0.29, 0.34), vHemiMix);
      mediump vec3 directDiff = albedo * matteGrain * (wrapNdL * 0.84 * uKeyLightColor + backWrap * 0.44 * mix(vec3(0.82, 0.90, 1.0), uKeyLightColor, 0.35) + sssGlow);
      mediump vec3 indirectDiff = albedo * irradiance * cav;
      mediump vec3 rim = uKeyLightColor * (invNV * invNV * invNV) * uRimIntensity * 0.26;

      mediump vec3 col = (directDiff * cav + indirectDiff + directSpec * uKeyLightColor + velvetSheen + rim) * uExposure;
    `;
  }

  if (shaderId === 'metallic') {
    return `
      // DLSS5 Ultra-Crisp Anisotropic Chrome & Metallic BRDF (Mali-G57 FP16 fast path)
      mediump float lumaAl = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
      mediump float edgePunch = clamp((1.0 - NdotV) * 0.32 * uDlssSharpness, 0.0, 0.28);
      mediump vec3 sharpAlbedo = max(vec3(0.0), albedo * (1.0 + edgePunch * 0.65) + (albedo - vec3(lumaAl)) * (0.22 * uDlssSharpness));

      mediump float metal = clamp(uMetallic, 0.0, 1.0);
      mediump float effRough = clamp(0.56 - uGlossiness * 0.50, 0.04, 0.76);
      mediump float clNdotL = max(NdotL, 0.0);
      mediump float wrapDiff = clamp(max((NdotL + 0.18) * 0.84745, backNdotL * 0.54), 0.0, 1.0);
      mediump float clarMix = clamp(uDlssClarity * 0.68, 0.0, 1.0);
      mediump float shadowCurve = mix(wrapDiff, wrapDiff * wrapDiff, 0.34 * clarMix);

      mediump vec3 F0 = mix(vec3(0.045), max(sharpAlbedo, vec3(0.18)), metal);
      mediump float VdotH = max(dot(V, H), 0.0);
      mediump vec3 F = mmdFresnel(VdotH, F0);
      mediump float D = mmdGGX(NdotH, effRough);
      mediump float Vis = mmdVisSmith(clNdotL, NdotV, effRough);

      mediump vec3 refAxisM = abs(N.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
      mediump vec3 Tmet = normalize(cross(refAxisM, N));
      mediump float TdH = dot(Tmet, H);
      mediump float anisoStreak = exp2(-(TdH * TdH) * mix(10.0, 42.0, uGlossiness)) * uMetalAnisotropy * 0.42;

      mediump vec3 directSpec = ((D * Vis) + anisoStreak) * F * (1.32 * uSpecularIntensity) * clNdotL;
      mediump vec3 backSpec = mmdGGX(backNdotH, max(0.09, effRough * 1.15)) * F * (0.34 * uSpecularIntensity) * backNdotL;

      mediump vec3 refl = reflect(-V, N);
      mediump vec3 rawStudioEnv = mmdStudioEnv(refl, effRough);
      mediump vec3 chromeEnv = mix(rawStudioEnv * 0.85, max(vec3(0.02), (rawStudioEnv - 0.16) * (1.0 + uMetalChromeDepth * 0.75) + 0.16), 0.68);
      mediump vec3 fresnelIBL = mmdFresnel(NdotV, F0);
      mediump float cav = mmdCavityAO(N, NdotV, uAoStrength * (0.75 + 0.35 * clarMix));

      mediump vec3 kD = (vec3(1.0) - F) * (1.0 - metal * 0.78);
      mediump vec3 studioFill = mix(vec3(0.09, 0.11, 0.145), vec3(0.20, 0.225, 0.27), vHemiMix);
      mediump vec3 baseLit = kD * sharpAlbedo * (studioFill + uKeyLightColor * shadowCurve * 0.86) * cav;
      mediump vec3 metalEnvTerm = chromeEnv * fresnelIBL * (0.38 + uGlossiness * 0.46 + metal * 0.36) * cav;

      mediump float invNV = 1.0 - NdotV;
      mediump vec3 crispRim = mix(vec3(0.76, 0.90, 1.0), sharpAlbedo, metal * 0.5) * (invNV * invNV * invNV) * uRimIntensity * (0.32 + 0.22 * uDlssClarity);

      mediump vec3 col = baseLit + uKeyLightColor * directSpec + vec3(0.84, 0.92, 1.0) * backSpec + metalEnvTerm + crispRim;
      mediump float cl = mix(1.0, 1.18, clarMix);
      col = max(col * 0.45, (col - 0.12) * cl + 0.12) * uExposure;
    `;
  }

  // Blender Wet & Sugarcoat Shader (4K Droplets + Crystal Sugarcoat Sparkle + Translucent See-Through Depth)
  return `
    mediump float clNdotL = max(NdotL, 0.0);
    mediump float coatStrength = clamp(uClearcoat, 0.0, 1.8);
    mediump float cav = mmdCavityAO(N, NdotV, uAoStrength);

    // Tangent-space frame built without dFdx/dFdy quad stalls (mobile GPU safe)
    mediump vec3 refAxisW = abs(N.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
    mediump vec3 Tdrop = normalize(cross(refAxisW, N));
    mediump vec3 Bdrop = normalize(cross(N, Tdrop));

    // Sample 4K Seamless Droplet & Crystal Sugarcoat Map (3 mipmapped lookups total)
    mediump vec2 dropUv = vMmdUv * (4.2 * max(0.25, uRainDropletDensity)) + vec2(0.0, uTime * 0.042 * uRainSlideSpeed);
    mediump vec3 dropTexC = texture2D(uWetSugarTex, dropUv).rgb;
    mediump float dropTexU = texture2D(uWetSugarTex, dropUv + vec2(0.0075, 0.0)).r;
    mediump float dropTexV = texture2D(uWetSugarTex, dropUv + vec2(0.0, 0.0075)).r;

    mediump float dropMask = smoothstep(0.22, 0.64, dropTexC.r);
    mediump float crystalMask = smoothstep(0.54, 0.92, dropTexC.g);
    mediump float dropBumpScale = 3.8 * uRainDropletSize * (0.35 + 0.65 * clamp(coatStrength, 0.0, 1.2));
    mediump vec3 Ndrop = normalize(
      N +
      Tdrop * ((dropTexC.r - dropTexU) * dropBumpScale) +
      Bdrop * ((dropTexC.r - dropTexV) * dropBumpScale)
    );

    // Wet optical absorption (darkens dry cloth/skin subtly while keeping rich hue saturation)
    mediump float albLuma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
    mediump vec3 richWetAlbedo = max(vec3(0.0), mix(vec3(albLuma), albedo, 1.0 + 0.16 * clamp(coatStrength, 0.0, 1.2)));
    mediump float absFactor = 1.0 - clamp(uWetAbsorption, 0.0, 0.85) * 0.42 * (0.45 + 0.55 * dropMask);
    mediump vec3 underAlbedo = richWetAlbedo * absFactor;

    // Translucent see-through depth & inner subsurface light glow beneath the water film
    mediump float wrapSee = clamp((dot(Ndrop, L) + 0.42) / 1.42, 0.0, 1.0);
    mediump float btDot = clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0);
    mediump float backTrans = (btDot * btDot) * (1.0 - NdotV * 0.45);
    mediump float invNV = 1.0 - NdotV;
    mediump float glassDepthGlow = (invNV * invNV) * 0.55 + backTrans * 0.72;
    mediump vec3 seeThroughTint = mix(underAlbedo, vec3(0.84, 0.96, 1.0), 0.28);
    mediump vec3 sssWarmTint = mix(vec3(1.0, 0.48, 0.42), vec3(0.68, 0.94, 1.0), 0.35);
    mediump vec3 translucentLayer =
      seeThroughTint * glassDepthGlow * (0.44 * uWetSeeThrough) +
      underAlbedo * sssWarmTint * (wrapSee * 0.34 + backTrans * 0.42) * uSssStrength;

    mediump vec3 baseIrradiance = mix(vec3(0.11, 0.125, 0.165), vec3(0.24, 0.26, 0.31), vHemiMix);
    mediump vec3 backLightTint = vec3(0.80, 0.92, 1.0);
    mediump vec3 baseDiff = underAlbedo * (clNdotL * 0.78 * uKeyLightColor + backNdotL * 0.42 * backLightTint + baseIrradiance) * cav + translucentLayer;

    // Optical IOR (1.33 water -> 1.55 crystal sugar) dielectric clearcoat layer + water droplet refraction glints
    mediump float iorTerm = (uWetRefractionIor - 1.0) / (uWetRefractionIor + 1.0);
    mediump float coatF0 = clamp(iorTerm * iorTerm * 1.4, 0.015, 0.095);
    mediump float dropNdV = clamp(dot(Ndrop, V), 0.001, 1.0);
    mediump float dropNdH = max(dot(Ndrop, H), 0.0);
    mediump float dropNdL = max(dot(Ndrop, L), 0.0);
    mediump float coatRough = clamp(uSugarcoatRoughness + (1.0 - uGlossiness) * 0.04, 0.02, 0.48);

    mediump float Fcoat = mmdFresnel(max(dot(V, H), 0.0), vec3(coatF0)).r * coatStrength;
    mediump float Dcoat = mmdGGX(dropNdH, coatRough);
    mediump float VisCoat = mmdVisSmith(dropNdL, dropNdV, coatRough);
    mediump float liquidSheetSpec = Dcoat * VisCoat * Fcoat * (1.36 * uSpecularIntensity) * smoothstep(-0.1, 0.25, dot(Ndrop, L));

    // Individual beaded rain particle sparkle + diamond micro-sugarcoat iridescence
    mediump float beadCoreSpec = mmdGGX(dropNdH, max(0.018, coatRough * 0.42)) * (0.28 + dropMask * 0.95) * (0.45 * uSpecularIntensity * max(0.3, uRainDropletSize));
    mediump float sugarSparkleLobe = mmdGGX(dropNdH, 0.028) * crystalMask * uSugarcoatSparkle * 0.24;
    mediump vec3 prismIridescence = mix(vec3(0.82, 0.96, 1.0), vec3(1.0, 0.88, 0.98), fract(dropTexC.b * 3.7 + dropNdV * 2.0));
    mediump vec3 sugarSpecCol = prismIridescence * sugarSparkleLobe * (0.45 + 0.55 * dropNdL + backNdotL * 0.35);

    mediump float backCoatSpec = mmdGGX(max(dot(Ndrop, Hback), 0.0), max(0.06, coatRough * 1.35)) * Fcoat * (0.42 * uSpecularIntensity) * backNdotL;
    mediump vec3 refl = reflect(-V, Ndrop);
    mediump vec3 coatEnv = mmdStudioEnv(refl, coatRough);
    mediump float Fview = mmdFresnel(dropNdV, vec3(coatF0)).r * coatStrength;
    mediump vec3 coatRefl = coatEnv * Fview * (0.58 + 0.36 * uWetSeeThrough);

    mediump float glassRimCurve = invNV * invNV * invNV;
    mediump vec3 wetGlassRim = mix(vec3(0.76, 0.94, 1.0), uKeyLightColor, 0.32) * glassRimCurve * (uRimIntensity * 0.36 + uWetEdgeFresnel * 0.32) * (0.55 + 0.45 * coatStrength);

    mediump vec3 wetTransBase = baseDiff * (1.0 - Fview * 0.46) + baseDiff * underAlbedo * (0.14 * uWetSeeThrough);
    mediump vec3 col = (wetTransBase + uKeyLightColor * (liquidSheetSpec + beadCoreSpec) + backLightTint * backCoatSpec + sugarSpecCol + coatRefl + wetGlassRim) * uExposure;
  `;
}

function buildAdvancedLayersCode(
  complexity: 'minimal' | 'standard' | 'full',
  skinOn: boolean,
  wetOn: boolean,
  hairOn: boolean,
  toonOn: boolean,
  pointOn: boolean,
  spotOn: boolean,
  hdrOn: boolean,
  rimOn: boolean
): string {
  const isMinimal = complexity === 'minimal';
  const isFull = complexity === 'full';
  const needTangentFrame = hairOn || wetOn || (skinOn && isFull);

  return `
    // --- Role & Per-Material Override Resolution ---
    mediump float mRole = uMatRole; // 0=cloth, 1=skin, 2=face, 3=hair, 4=eye, 5=metal, 6=accessory
    mediump float isSkinRole = (mRole > 0.5 && mRole < 2.5) ? 1.0 : 0.0;
    mediump float isFaceRole = (mRole > 1.5 && mRole < 2.5) ? 1.0 : 0.0;
    mediump float isHairRole = (mRole > 2.5 && mRole < 3.5) ? 1.0 : 0.0;
    mediump float isEyeRole  = (mRole > 3.5 && mRole < 4.5) ? 1.0 : 0.0;
    mediump float isMetalRole = (mRole > 4.5 && mRole < 5.5) ? 1.0 : 0.0;

    mediump float ovEn = step(0.5, uMatOverrideA.x);
    mediump float ovRough = (ovEn > 0.5 && uMatOverrideA.y >= 0.0) ? uMatOverrideA.y : -1.0;
    mediump float ovSpec = mix(1.0, uMatOverrideA.z, ovEn);
    mediump float ovCoat = mix(1.0, uMatOverrideA.w, ovEn);
    mediump float ovSss = mix(1.0, uMatOverrideB.x, ovEn);
    mediump float ovHair = mix(1.0, uMatOverrideB.y, ovEn);
    mediump float ovWet = mix(1.0, uMatOverrideB.z, ovEn);
    mediump float ovToon = mix(1.0, uMatOverrideB.w, ovEn);
    mediump float ovRim = mix(1.0, uMatOverrideC.x, ovEn);
    mediump float ovNormal = mix(1.0, uMatOverrideC.y, ovEn);

    ${needTangentFrame ? `
    mediump vec3 refAxis = abs(N.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
    mediump vec3 Tbase = normalize(cross(refAxis, N));
    mediump vec3 Bbase = normalize(cross(N, Tbase));
    ` : ''}
    mediump float specAA = clamp(uSpecAntialias, 0.0, 1.5) * 0.04 * (1.0 - NdotV);

    // Contact shadow & crevice AO
    mediump float footProximity = 1.0 - smoothstep(0.0, 0.36, max(0.0, vWorldY));
    mediump float contactAO = 1.0 - footProximity * clamp(uContactShadowStrength, 0.0, 1.5) * 0.24 * (1.0 - vHemiMix * 0.5);
    mediump float advCav = mmdCavityAO(N, NdotV, uAdvAoStrength) * contactAO;

    // Multi-Light Rig Contribution (only active lights are compiled into the variant!)
    mediump vec3 extraLights = albedo * uFillLightColor * max(dot(N, uFillLightDirView), 0.0) * 0.42;
    mediump float hdrEnvGain = ${hdrOn ? '1.0 + clamp(uHdrEnvIntensity, 0.0, 2.5) * 0.48' : '1.0'};

    ${pointOn && !isMinimal ? `
    mediump vec3 toPt = uPointLightPosView - vViewPosition;
    mediump float ptDist = length(toPt);
    mediump vec3 Lpt = toPt / max(0.001, ptDist);
    mediump float ptAtt = clamp(1.0 - ptDist / max(0.5, uPointLightRadius), 0.0, 1.0);
    ptAtt *= ptAtt;
    mediump float ptNdL = max(dot(N, Lpt), 0.0);
    mediump vec3 Hpt = normalize(Lpt + V);
    mediump float ptSpec = mmdGGX(max(dot(N, Hpt), 0.0), max(0.12, rough)) * 0.14 * ptNdL * ovSpec;
    extraLights += (albedo * ptNdL * 0.55 + vec3(ptSpec)) * uPointLightColor * ptAtt;
    ` : ''}

    ${spotOn && !isMinimal ? `
    mediump vec3 toSp = uSpotLightPosView - vViewPosition;
    mediump float spDist = length(toSp);
    mediump vec3 Lsp = toSp / max(0.001, spDist);
    mediump float theta = dot(-Lsp, uSpotLightDirView);
    mediump float cone = clamp((theta - uSpotLightParams.x) / max(0.001, uSpotLightParams.y - uSpotLightParams.x), 0.0, 1.0);
    mediump float spNdL = max(dot(N, Lsp), 0.0);
    mediump vec3 Hsp = normalize(Lsp + V);
    mediump float spSpec = mmdGGX(max(dot(N, Hsp), 0.0), max(0.12, rough)) * 0.16 * spNdL * ovSpec;
    mediump float spAtt = 1.0 / (1.0 + 0.09 * spDist * spDist);
    extraLights += (albedo * spNdL * 0.60 + vec3(spSpec)) * uSpotLightColor * cone * spAtt;
    ` : ''}

    col = col * advCav + extraLights * advCav;
    ${hdrOn ? `
    if (uHdrEnvIntensity > 0.01) {
      mediump vec3 hdrEnvSample = mmdStudioEnv(reflect(-V, N), max(0.08, rough));
      mediump float envFres = mmdFresnel(NdotV, vec3(isMetalRole > 0.5 ? 0.45 : 0.04)).r;
      col += hdrEnvSample * envFres * (0.14 * uHdrEnvIntensity * (0.6 + isMetalRole * 0.8)) * advCav;
    }
    ` : ''}

    ${rimOn ? `
    mediump float rimMask = exp2(log2(max(0.001, 1.0 - NdotV)) * clamp(uRimLightWidth, 1.2, 6.0));
    col += uRimLightColor * rimMask * (0.28 * ovRim * (1.0 - isEyeRole * 0.75));
    ` : ''}

    // --- 1. ADVANCED SKIN SHADER (Compiled ONLY for skin/face or overridden slots) ---
    ${skinOn && !isMinimal ? `
    mediump float skinWeight = clamp(isSkinRole * ovSss + (ovEn > 0.5 && isSkinRole < 0.5 ? (ovSss - 1.0) * 0.5 : 0.0), 0.0, 2.0);
    if (skinWeight > 0.01) {
      mediump vec3 Nskin = N;
      ${isFull ? `
      mediump float microDet = uSkinParamsC.z * ovNormal;
      if (microDet > 0.01) {
        mediump vec2 poreUv = vMmdUv * uSkinParamsC.w;
        mediump float pC = texture2D(uMicroDetailTex, poreUv).r;
        mediump float pU = texture2D(uMicroDetailTex, poreUv + vec2(0.06, 0.0)).r;
        mediump float pV = texture2D(uMicroDetailTex, poreUv + vec2(0.0, 0.06)).r;
        mediump vec3 porePerturb = (Tbase * (pC - pU) + Bbase * (pC - pV)) * (microDet * 0.45);
        Nskin = normalize(N + porePerturb);
      }
      ` : ''}
      mediump float skinNdL = dot(Nskin, L);
      mediump float wrapAmt = clamp(uSkinParamsA.w * 0.45, 0.05, 0.75);
      mediump float wrapNdL = clamp((skinNdL + wrapAmt) / (1.0 + wrapAmt), 0.0, 1.0);
      mediump float backWrap = clamp((dot(Nskin, Lback) + wrapAmt * 0.7) / (1.0 + wrapAmt * 0.7), 0.0, 1.0);
      mediump float softLit = max(wrapNdL, backWrap * 0.52);

      mediump float sssWidth = max(0.08, uSkinParamsA.z * 0.55);
      mediump float sssArg = (skinNdL + 0.08) / sssWidth;
      mediump float sssBand = exp2(-(sssArg * sssArg) * 1.442695);
      mediump float btRaw = clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0);
      mediump float backTranslucency = (btRaw * btRaw) * (1.0 - NdotV * 0.65);
      mediump vec3 sssGlow = albedo * uSkinSssTint * (sssBand * 0.48 + backTranslucency * 0.28) * uSkinParamsA.y * (1.0 + isFaceRole * uSkinParamsD.x * 0.35);

      mediump float skinRough = clamp((ovRough >= 0.0 ? ovRough : uSkinParamsB.x) + specAA, 0.08, 0.95);
      mediump float skinNdH = max(dot(Nskin, H), 0.0);
      mediump float Fskin = mmdFresnel(max(dot(V, H), 0.0), vec3(0.028)).r;
      mediump float Dskin = mmdGGX(skinNdH, skinRough);
      mediump float visSkin = ${isFull ? 'mmdVisSmith(max(skinNdL, 0.0), NdotV, skinRough)' : '0.32'};
      mediump float skinSpec = Dskin * visSkin * Fskin * uSkinParamsB.y * uSkinParamsB.z * ovSpec * smoothstep(-0.15, 0.35, skinNdL);
      mediump float snh2 = skinNdH * skinNdH;
      mediump float snh4 = snh2 * snh2;
      mediump float softSheen = (snh4 * snh4 * snh2) * 0.045 * uSkinParamsC.y * ovSpec * wrapNdL;
      mediump float skinFres = exp2(log2(max(0.001, 1.0 - NdotV)) * uSkinParamsC.x) * uSkinParamsB.w * 0.24 * ovRim;

      mediump vec3 skinAmbient = mix(vec3(0.18, 0.14, 0.16), vec3(0.28, 0.24, 0.25), vHemiMix);
      mediump vec3 skinShaded = albedo * (skinAmbient + uKeyLightColor * softLit * 0.86) * advCav + sssGlow;
      skinShaded += uKeyLightColor * (skinSpec + softSheen) + mix(albedo, uSkinSssTint, 0.45) * skinFres + extraLights * 0.65;
      col = mix(col, skinShaded * mix(1.0, hdrEnvGain, 0.25), clamp(skinWeight, 0.0, 1.0) * (isFaceRole > 0.5 ? 0.72 : 0.86));
    }
    ` : ''}

    // --- 2. ADVANCED HAIR SHADER (Compiled ONLY for hair or overridden slots; zero sqrt/pow!) ---
    ${hairOn && !isMinimal ? `
    mediump float hairWeight = clamp(isHairRole * ovHair + (ovEn > 0.5 && isHairRole < 0.5 ? (ovHair - 1.0) * 0.5 : 0.0), 0.0, 2.0);
    if (hairWeight > 0.01) {
      mediump vec3 Nstrand = N;
      mediump float strandJitter = 0.0;
      if (uHairParamsC.w * ovNormal > 0.01) {
        mediump vec2 strandUv = vec2(vMmdUv.x * uHairStrandFreq, vMmdUv.y * 4.0);
        mediump float strandSample = texture2D(uMicroDetailTex, strandUv).g - 0.5;
        strandJitter = strandSample * 0.26 * uHairParamsC.w * ovNormal;
        Nstrand = normalize(N + Tbase * (strandSample * 0.34 * uHairParamsC.w * ovNormal));
      }

      mediump float pRough = clamp((ovRough >= 0.0 ? ovRough : uHairParamsA.z) + specAA, 0.05, 0.85);
      mediump float pExp = mix(96.0, 10.0, pRough);

      mediump vec3 T1 = normalize(Bbase + Nstrand * (uHairParamsB.x + strandJitter));
      mediump float TdH1 = dot(T1, H);
      mediump float primaryLobe = exp2(-(TdH1 * TdH1) * (pExp * 0.7213475)) * uHairParamsA.w * uHairParamsA.y * ovSpec;

      mediump vec3 T2 = normalize(Bbase + Nstrand * (uHairParamsB.z - strandJitter * 0.7));
      mediump float TdH2 = dot(T2, H);
      mediump float secondaryLobe = exp2(-(TdH2 * TdH2) * max(4.5, pExp * 0.303)) * uHairParamsB.y * uHairParamsA.y * ovSpec;
      mediump vec3 secTint = mix(vec3(1.0), normalize(max(albedo, vec3(0.08))) * 1.35, uHairParamsB.w);

      mediump float hairShadowMask = smoothstep(-0.25, 0.35, dot(Nstrand, L));
      mediump float hairBack = smoothstep(0.15, 0.75, backNdotL) * 0.35;
      mediump float trBase = clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0);
      mediump float trans = (trBase * trBase) * (1.0 - NdotV * 0.45) * uHairParamsC.z;
      mediump float hairRim = exp2(log2(max(0.001, 1.0 - NdotV)) * uHairParamsC.y) * uHairParamsC.x * 0.34 * ovRim;

      mediump vec3 hairSpecCol = (uKeyLightColor * primaryLobe * (hairShadowMask + hairBack) + secTint * secondaryLobe * 0.65) * 0.42;
      mediump vec3 hairAdd = hairSpecCol + albedo * uKeyLightColor * trans * 0.38 + mix(uKeyLightColor, albedo, 0.35) * hairRim;
      col += hairAdd * hairWeight;
    }
    ` : ''}

    // --- 3. ADVANCED ANIME TOON & HYBRID RENDERING ---
    ${toonOn && !isMinimal ? `
    mediump float toonWeight = clamp(ovToon * (1.0 - isEyeRole * 0.55), 0.0, 1.5);
    if (toonWeight > 0.01) {
      mediump float rawLit = max(dot(N, L), dot(N, Lback) * 0.45) * 0.5 + 0.5 + uToonParamsB.x;
      mediump float tLit = clamp(rawLit, 0.0, 1.0);
      mediump float bands = max(2.0, floor(uToonParamsA.z + 0.5));
      mediump float feather = clamp(uToonParamsA.w, 0.01, 0.45);

      mediump float toonFactor = tLit;
      if (uToonParamsA.y > 0.5 && uToonParamsA.y < 1.5) {
        mediump float sc = tLit * bands;
        mediump float bi = floor(sc);
        toonFactor = (bi + smoothstep(0.5 - feather, 0.5 + feather, sc - bi)) / bands;
      } else if (uToonParamsA.y >= 1.5) {
        mediump float sc = tLit * bands;
        mediump float bi = floor(sc);
        mediump float wCel = (bi + smoothstep(0.25, 0.85, sc - bi)) / bands;
        toonFactor = mix(smoothstep(0.18, 0.82, tLit), wCel, 0.65);
      } else {
        toonFactor = smoothstep(0.32 - feather, 0.68 + feather, tLit);
      }

      mediump vec3 tShadowBase = mix(uToonShadowTint, uToonShadowTint * vec3(1.12, 0.96, 0.92), clamp(uToonParamsB.z * 0.5, 0.0, 1.0));
      mediump vec3 toonShadowCol = albedo * mix(vec3(1.0), tShadowBase, clamp(uToonParamsB.y * 1.45, 0.08, 0.92));
      mediump vec3 toonLitCol = albedo * uKeyLightColor * (0.94 + 0.10 * uToonParamsB.z);
      mediump vec3 toonCol = mix(toonShadowCol, toonLitCol, toonFactor);

      mediump float celRimCurve = exp2(log2(max(0.001, 1.0 - NdotV)) * (uToonParamsC.x * 0.5));
      mediump float celRimMask = smoothstep(uToonParamsC.y - 0.08, uToonParamsC.y + 0.10, celRimCurve);
      toonCol += mix(albedo, uKeyLightColor, 0.55) * celRimMask * (uToonParamsB.w * 0.28 * ovRim) * smoothstep(-0.35, 0.45, NdotL);
      toonCol += extraLights * 0.45;

      mediump float pbrBlend = clamp(uToonParamsC.z, 0.0, 1.0);
      mediump vec3 hybridOut = mix(toonCol, mix(toonCol, col, 0.58), pbrBlend);
      col = mix(col, hybridOut, clamp(toonWeight, 0.0, 1.0));
    }
    ` : ''}

    // --- 4. WET SKIN & DIELECTRIC CLEARCOAT LAYER ---
    ${wetOn ? `
    mediump float wetBaseWeight = isSkinRole > 0.5 ? 1.0 : (isEyeRole > 0.5 ? 0.08 : clamp(uWetParamsC.w, 0.0, 1.0));
    mediump float wetWeight = wetBaseWeight * ovWet * ovCoat;
    if (wetWeight > 0.01) {
      mediump float maskVal = 1.0;
      mediump float maskMode = uWetParamsB.y;
      mediump bool needMicroSample = (maskMode >= 1.5 && maskMode < 2.5) || (uWetParamsC.x * ovNormal > 0.01);
      mediump vec4 microTex = needMicroSample ? texture2D(uMicroDetailTex, vec2(vMmdUv.x * 10.0, vMmdUv.y * 14.0)) : vec4(0.5);
      if (maskMode > 0.5 && maskMode < 1.5) {
        maskVal = smoothstep(0.32, 0.84, vNormHeight);
      } else if (maskMode >= 1.5 && maskMode < 2.5) {
        mediump float streakNoise = microTex.b * 0.72 + microTex.g * 0.28;
        maskVal = smoothstep(0.28, 0.80, vNormHeight * 0.55 + streakNoise * 0.65);
      } else if (maskMode >= 2.5) {
        mediump float cArg = (vNormHeight - 0.78) * 4.5;
        mediump float collarBand = exp2(-(cArg * cArg) * 1.442695);
        maskVal = clamp(collarBand + smoothstep(0.84, 0.96, vNormHeight) * 0.5, 0.0, 1.0);
      }
      mediump float maskCont = max(0.1, uWetParamsB.w);
      mediump float wetMask = clamp((maskVal - uWetParamsB.z) * (1.0 + maskCont * 1.4), 0.0, 1.0) * wetWeight;

      if (wetMask > 0.01) {
        mediump vec3 Nwet = N;
        if (uWetParamsC.x * ovNormal > 0.01) {
          mediump float dSlope = (microTex.a - 0.5) * microTex.b;
          Nwet = normalize(N + Tbase * (dSlope * 0.42 * uWetParamsC.x * ovNormal) + Bbase * ((microTex.b - 0.25) * 0.22 * uWetParamsC.x));
        }

        mediump float wLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        mediump vec3 satRestored = max(vec3(0.0), mix(vec3(wLuma), col, uWetParamsC.y));
        mediump float dampFactor = 1.0 - clamp(uWetParamsC.z, 0.0, 0.35) * wetMask * 0.55;
        col = satRestored * dampFactor;

        mediump float coatRough = clamp(uWetParamsA.z + specAA, 0.02, 0.65);
        mediump float wetNdV = clamp(dot(Nwet, V), 0.001, 1.0);
        mediump float wetNdH = max(dot(Nwet, H), 0.0);
        mediump float Fwet = mmdFresnel(max(dot(V, H), 0.0), vec3(0.036)).r * uWetParamsA.y;
        mediump float Dwet = mmdGGX(wetNdH, coatRough);
        mediump float coatVis = ${isFull ? 'mmdVisSmith(max(dot(Nwet, L), 0.0), wetNdV, coatRough)' : '0.32'};
        mediump float coatDirect = Dwet * coatVis * Fwet * (1.15 * uWetParamsA.w * ovSpec) * smoothstep(-0.08, 0.32, dot(Nwet, L));
        mediump float coatBack = mmdGGX(max(dot(Nwet, Hback), 0.0), max(0.07, coatRough * 1.4)) * Fwet * (0.28 * uWetParamsA.w * ovSpec) * backNdotL;

        mediump vec3 wetEnv = mmdStudioEnv(reflect(-V, Nwet), coatRough);
        mediump float viewFres = mmdFresnel(wetNdV, vec3(0.032)).r * uWetParamsB.x * uWetParamsA.y;
        col += (uKeyLightColor * coatDirect + vec3(0.86, 0.94, 1.0) * coatBack + wetEnv * viewFres * 0.42) * wetMask;
      }
    }
    ` : ''}
  `;
}

export function createCharacterMaterialLocalUniforms(
  role: MaterialRole = 'cloth',
  meta?: PMXMaterialMeta,
  sphereMap?: THREE.Texture | null
): CharacterMaterialLocalUniforms {
  const spMode = sphereMap && meta && (meta.sphereMode === 1 || meta.sphereMode === 2) ? meta.sphereMode : 0;
  return {
    uMatRole: { value: materialRoleToIndex(role) },
    uMatOverrideA: { value: new THREE.Vector4(0, -1, 1, 1) },
    uMatOverrideB: { value: new THREE.Vector4(1, 1, 1, 1) },
    uMatOverrideC: {
      value: new THREE.Vector4(
        1,
        1,
        1,
        meta ? Math.min(1.0, Math.max(0.0, meta.specularPower / 100)) : 0.0
      ),
    },
    uMatSphereMap: { value: sphereMap || getSharedDummyWhiteTexture() },
    uMatSphereMode: { value: spMode },
    uMatDiffuseTint: {
      value: meta
        ? new THREE.Vector4(meta.diffuse[0], meta.diffuse[1], meta.diffuse[2], meta.diffuse[3])
        : new THREE.Vector4(1, 1, 1, 1),
    },
  };
}

export function resolveAdvRoleKey(role: MaterialRole, overrideEnabled: boolean): 'sk' | 'hr' | 'ot' | 'custom' {
  if (overrideEnabled) return 'custom';
  if (role === 'skin' || role === 'face') return 'sk';
  if (role === 'hair') return 'hr';
  return 'ot';
}

export function configureCharacterMaterialMeta(
  mat: THREE.Material,
  role: MaterialRole,
  meta?: PMXMaterialMeta,
  sphereMap?: THREE.Texture | null
): void {
  mat.userData.materialRole = role;
  const ovEn = Boolean((mat.userData.localUniforms as CharacterMaterialLocalUniforms | undefined)?.uMatOverrideA.value.x);
  const nextRk = resolveAdvRoleKey(role, ovEn);
  if (mat.userData.advRoleKey !== nextRk) {
    mat.userData.advRoleKey = nextRk;
    mat.needsUpdate = true;
  }
  if (meta) mat.userData.materialMeta = meta;
  if (role === 'skin' || role === 'face') {
    mat.userData.isBodySkin = true;
  }
  const existing = mat.userData.localUniforms as CharacterMaterialLocalUniforms | undefined;
  const spMode = sphereMap && meta && (meta.sphereMode === 1 || meta.sphereMode === 2) ? meta.sphereMode : 0;
  if (existing) {
    existing.uMatRole.value = materialRoleToIndex(role);
    existing.uMatSphereMap.value = sphereMap || getSharedDummyWhiteTexture();
    existing.uMatSphereMode.value = spMode;
    if (meta) {
      existing.uMatDiffuseTint.value.set(meta.diffuse[0], meta.diffuse[1], meta.diffuse[2], meta.diffuse[3]);
      existing.uMatOverrideC.value.w = Math.min(1.0, Math.max(0.0, meta.specularPower / 100));
    }
  } else {
    mat.userData.localUniforms = createCharacterMaterialLocalUniforms(role, meta, sphereMap);
  }
}

export function applyMaterialSlotOverrideToMaterial(
  mat: THREE.Material,
  override: MaterialSlotOverride
): void {
  mat.userData.materialRole = override.role;
  const nextRk = resolveAdvRoleKey(override.role, override.overrideEnabled);
  if (mat.userData.advRoleKey !== nextRk) {
    mat.userData.advRoleKey = nextRk;
    mat.needsUpdate = true;
  }
  let local = mat.userData.localUniforms as CharacterMaterialLocalUniforms | undefined;
  if (!local) {
    local = createCharacterMaterialLocalUniforms(override.role, mat.userData.materialMeta);
    mat.userData.localUniforms = local;
  }
  local.uMatRole.value = materialRoleToIndex(override.role);
  local.uMatOverrideA.value.set(
    override.overrideEnabled ? 1.0 : 0.0,
    override.roughnessOverride,
    override.specularOverride,
    override.clearcoatOverride
  );
  local.uMatOverrideB.value.set(
    override.sssWeight,
    override.hairAnisoWeight,
    override.wetnessWeight,
    override.toonWeight
  );
  local.uMatOverrideC.value.set(
    override.rimWeight,
    override.normalStrength,
    override.outlineWeight,
    local.uMatOverrideC.value.w
  );
}

export function syncAdvancedShaderUniforms(
  uniforms: JiggleShaderUniforms,
  cfg: AdvancedRenderConfig
): void {
  const { skin, wetCoat, hair, toon, lighting, quality } = cfg;

  uniforms.uSkinParamsA.value.set(
    skin.enabled ? 1.0 : 0.0,
    skin.sssStrength,
    skin.sssRadius,
    skin.softLightingWrap
  );
  uniforms.uSkinParamsB.value.set(
    skin.skinRoughness,
    skin.specularResponse,
    skin.microfacetBrdfBoost,
    skin.fresnelIntensity
  );
  uniforms.uSkinParamsC.value.set(
    skin.fresnelPower,
    skin.softHighlightGain,
    skin.microdetailStrength,
    skin.microdetailScale
  );
  uniforms.uSkinParamsD.value.set(skin.faceSoftnessBias, 0, 0, 0);
  uniforms.uSkinSssTint.value.set(skin.sssTint);

  const wetModeIdx =
    wetCoat.wetnessMaskMode === 'upper_glow'
      ? 1.0
      : wetCoat.wetnessMaskMode === 'sweat_streaks'
        ? 2.0
        : wetCoat.wetnessMaskMode === 'collar_shoulders'
          ? 3.0
          : 0.0;
  uniforms.uWetParamsA.value.set(
    wetCoat.enabled ? 1.0 : 0.0,
    wetCoat.clearcoatStrength,
    wetCoat.clearcoatRoughness,
    wetCoat.specularIntensity
  );
  uniforms.uWetParamsB.value.set(
    wetCoat.fresnelReflections,
    wetModeIdx,
    wetCoat.wetMaskThreshold,
    wetCoat.wetMaskContrast
  );
  uniforms.uWetParamsC.value.set(
    wetCoat.dropletMicroRelief,
    wetCoat.saturationPreserve,
    wetCoat.albedoDarkenLimit,
    wetCoat.wetClothingBleed
  );

  uniforms.uHairParamsA.value.set(
    hair.enabled ? 1.0 : 0.0,
    hair.anisotropyStrength,
    hair.primaryRoughness,
    hair.primarySpecular
  );
  uniforms.uHairParamsB.value.set(
    hair.primaryHighlightShift,
    hair.secondaryLobeIntensity,
    hair.secondaryLobeShift,
    hair.secondaryLobeTintMix
  );
  uniforms.uHairParamsC.value.set(
    hair.fresnelRimIntensity,
    hair.fresnelRimWidth,
    hair.translucencyStrength,
    hair.normalDetailStrength
  );
  uniforms.uHairStrandFreq.value = hair.strandFrequency;

  const rampModeIdx =
    toon.rampMode === 'pmx_sharp_cel' ? 1.0 : toon.rampMode === 'soft_watercolor' ? 2.0 : 0.0;
  uniforms.uToonParamsA.value.set(
    toon.enabled ? 1.0 : 0.0,
    rampModeIdx,
    toon.celBands,
    toon.shadowTransitionSoftness
  );
  uniforms.uToonParamsB.value.set(
    toon.shadowShiftBias,
    toon.shadowDarkness,
    toon.toonWarmth,
    toon.rimIntensity
  );
  uniforms.uToonParamsC.value.set(
    toon.rimWidth,
    toon.rimThreshold,
    toon.hybridPbrMix,
    0.0
  );
  uniforms.uToonShadowTint.value.set(toon.shadowTint);

  uniforms.uHdrEnvIntensity.value = lighting.hdrEnvEnabled ? lighting.hdrEnvIntensity : 0.0;
  uniforms.uAdvAoStrength.value = lighting.ambientOcclusionStrength;
  uniforms.uContactShadowStrength.value = lighting.contactShadowStrength;
  uniforms.uSpecAntialias.value = quality.specularAntialiasing;
  uniforms.uRimLightWidth.value = lighting.rimWidth;
  uniforms.uRimLightColor.value
    .set(lighting.rimColor)
    .multiplyScalar(lighting.rimEnabled ? lighting.rimIntensity : 0.0);

  uniforms.uOutlineParams.value.set(
    toon.outlineWidth,
    toon.outlineDistanceFade,
    toon.outlineEnabled && quality.outlinePassEnabled ? 1.0 : 0.0,
    0.0
  );
  uniforms.uOutlineColor.value.set(toon.outlineColor);
}

export function syncAdvancedMaterialVariants(
  model: LoadedMMDModel,
  cfg: AdvancedRenderConfig
): void {
  const cTier = cfg.quality.shaderComplexity;
  const sk = cfg.skin.enabled && cTier !== 'minimal';
  const wt = cfg.wetCoat.enabled;
  const hr = cfg.hair.enabled && cTier !== 'minimal';
  const tn = cfg.toon.enabled && cTier !== 'minimal';
  const pt = cfg.lighting.pointEnabled && cfg.lighting.pointIntensity > 0.005 && cTier !== 'minimal';
  const sp = cfg.lighting.spotEnabled && cfg.lighting.spotIntensity > 0.005 && cTier !== 'minimal';
  const hd = cfg.lighting.hdrEnvEnabled && cfg.lighting.hdrEnvIntensity > 0.005;
  const rm = cfg.lighting.rimEnabled && cfg.lighting.rimIntensity > 0.005;

  model.originalMaterials.forEach((_, mat) => {
    const std = mat as THREE.MeshStandardMaterial;
    if (!std.isMeshStandardMaterial) return;
    const role = (std.userData.materialRole as MaterialRole | undefined) ?? 'cloth';
    const ovEn = Boolean((std.userData.localUniforms as CharacterMaterialLocalUniforms | undefined)?.uMatOverrideA.value.x);
    const rk = resolveAdvRoleKey(role, ovEn);
    const changed =
      std.userData.advComplexity !== cTier ||
      std.userData.advRoleKey !== rk ||
      std.userData.advSkinOn !== sk ||
      std.userData.advWetOn !== wt ||
      std.userData.advHairOn !== hr ||
      std.userData.advToonOn !== tn ||
      std.userData.advPointOn !== pt ||
      std.userData.advSpotOn !== sp ||
      std.userData.advHdrOn !== hd ||
      std.userData.advRimOn !== rm;
    std.userData.advComplexity = cTier;
    std.userData.advRoleKey = rk;
    std.userData.advSkinOn = sk;
    std.userData.advWetOn = wt;
    std.userData.advHairOn = hr;
    std.userData.advToonOn = tn;
    std.userData.advPointOn = pt;
    std.userData.advSpotOn = sp;
    std.userData.advHdrOn = hd;
    std.userData.advRimOn = rm;
    if (changed) {
      std.needsUpdate = true;
    }
  });
}

export function createMMDShaderMaterial(
  baseColor: THREE.Color,
  map: THREE.Texture | null,
  transparent: boolean,
  opacity: number,
  alphaTest: number,
  side: THREE.Side,
  baseRoughness: number,
  baseMetalness: number,
  uniforms: JiggleShaderUniforms
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor.clone(),
    map: map || null,
    transparent,
    opacity,
    alphaTest,
    side,
    roughness: baseRoughness,
    metalness: baseMetalness,
    envMapIntensity: 0.0,
  });

  if (transparent) {
    // Identical RGB NormalBlending, while pulling baseRt.a from 1.0 (stage) toward 0.0 (model) for zero-pass scope masking
    mat.blending = THREE.CustomBlending;
    mat.blendEquation = THREE.AddEquation;
    mat.blendSrc = THREE.SrcAlphaFactor;
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.ZeroFactor;
    mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  }

  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
  }

  const defAdv = createDefaultAdvancedRenderConfig();
  mat.userData.shaderId = 'matte' as ShaderId;
  mat.userData.hasMorphTargets = true;
  mat.userData.inTorsoZone = true;
  mat.userData.sculptActive = false;
  mat.userData.scopeMaskVariant = false;
  mat.userData.advComplexity = defAdv.quality.shaderComplexity;
  mat.userData.advRoleKey = 'ot';
  mat.userData.advSkinOn = defAdv.skin.enabled;
  mat.userData.advWetOn = defAdv.wetCoat.enabled;
  mat.userData.advHairOn = defAdv.hair.enabled;
  mat.userData.advToonOn = defAdv.toon.enabled;
  mat.userData.advPointOn = defAdv.lighting.pointEnabled && defAdv.lighting.pointIntensity > 0.005;
  mat.userData.advSpotOn = defAdv.lighting.spotEnabled && defAdv.lighting.spotIntensity > 0.005;
  mat.userData.advHdrOn = defAdv.lighting.hdrEnvEnabled && defAdv.lighting.hdrEnvIntensity > 0.005;
  mat.userData.advRimOn = defAdv.lighting.rimEnabled && defAdv.lighting.rimIntensity > 0.005;
  mat.userData.materialRole = 'cloth' as MaterialRole;
  mat.userData.localUniforms = createCharacterMaterialLocalUniforms('cloth');

  mat.customProgramCacheKey = () => {
    const sid = (mat.userData.shaderId as ShaderId) || 'matte';
    const m = mat.userData.hasMorphTargets !== false ? 1 : 0;
    const t = mat.userData.inTorsoZone !== false ? 1 : 0;
    const s = t && mat.userData.sculptActive === true ? 1 : 0;
    const k = mat.userData.scopeMaskVariant === true ? 1 : 0;
    const c = (mat.userData.advComplexity as string) || 'standard';
    const rk = (mat.userData.advRoleKey as string) || 'ot';
    const sk = mat.userData.advSkinOn && (rk === 'sk' || rk === 'custom') ? 1 : 0;
    const wt = mat.userData.advWetOn ? 1 : 0;
    const hr = mat.userData.advHairOn && (rk === 'hr' || rk === 'custom') ? 1 : 0;
    const tn = mat.userData.advToonOn ? 1 : 0;
    const pt = mat.userData.advPointOn ? 1 : 0;
    const sp = mat.userData.advSpotOn ? 1 : 0;
    const hd = mat.userData.advHdrOn ? 1 : 0;
    const rm = mat.userData.advRimOn ? 1 : 0;
    return `mmd-opt-v24-${sid}-m${m}-t${t}-s${s}-k${k}-c${c}-${sk}${wt}${hr}${tn}${pt}${sp}${hd}${rm}`;
  };

  mat.onBeforeCompile = (shader) => {
    const activeShaderId: ShaderId = (mat.userData.shaderId as ShaderId) || 'matte';
    const hasMorph = mat.userData.hasMorphTargets !== false;
    const inTorso = mat.userData.inTorsoZone !== false;
    const sculpt = mat.userData.sculptActive === true;
    const scopeMask = mat.userData.scopeMaskVariant === true;
    const emitSculpt = inTorso && (sculpt || scopeMask);
    const advComplexity: 'minimal' | 'standard' | 'full' =
      mat.userData.advComplexity === 'minimal' || mat.userData.advComplexity === 'full'
        ? mat.userData.advComplexity
        : 'standard';
    const advRoleKey = (mat.userData.advRoleKey as string) || 'ot';
    const advSkinOn = Boolean(mat.userData.advSkinOn) && (advRoleKey === 'sk' || advRoleKey === 'custom');
    const advWetOn = Boolean(mat.userData.advWetOn);
    const advHairOn = Boolean(mat.userData.advHairOn) && (advRoleKey === 'hr' || advRoleKey === 'custom');
    const advToonOn = Boolean(mat.userData.advToonOn);
    const advPointOn = Boolean(mat.userData.advPointOn);
    const advSpotOn = Boolean(mat.userData.advSpotOn);
    const advHdrOn = Boolean(mat.userData.advHdrOn);
    const advRimOn = Boolean(mat.userData.advRimOn);
    const localUniforms =
      (mat.userData.localUniforms as CharacterMaterialLocalUniforms | undefined) ??
      createCharacterMaterialLocalUniforms((mat.userData.materialRole as MaterialRole) || 'cloth');
    mat.userData.localUniforms = localUniforms;

    shader.uniforms.uClothShell = { value: mat.userData.isCloth ? 1.0 : 0.0 };
    Object.assign(shader.uniforms, uniforms, localUniforms);

    shader.vertexShader = `
      uniform float uClothShell;
      uniform float uOutfitClearance;
      uniform float uHideInnerBody;
      uniform float uClothesCoverActive;
      uniform float uMaskOutputMode;
      uniform float uHasActiveMorphs;
      uniform vec3 uChestOffsetL;
      uniform vec3 uChestOffsetR;
      uniform vec3 uChestWaveL;
      uniform vec3 uChestWaveR;
      uniform vec3 uHipOffsetL;
      uniform vec3 uHipOffsetR;
      uniform vec3 uHipWaveL;
      uniform vec3 uHipWaveR;
      uniform vec3 uThighOffsetL;
      uniform vec3 uThighOffsetR;
      uniform vec3 uBellyOffset;
      uniform float uUseVertexChest;
      uniform float uUseVertexHip;
      uniform float uUseVertexThigh;
      uniform float uUseVertexBelly;
      uniform vec4 uZZZSquashVolume;
      uniform float uModelHeight;
      uniform vec3 uBoobCenter;
      uniform float uChestMaxY;
      uniform float uBoobSize;
      uniform vec4 uBoobSculpt;
      uniform float uWaistY;
      uniform vec4 uWaistHipScale;
      uniform vec3 uAssCenter;
      uniform float uAssSize;
      uniform vec4 uThighBounds;
      uniform float uThighSize;
      varying float vHemiMix;
      varying vec2 vMmdUv;
      varying float vNormHeight;
      varying float vWorldY;
      ${scopeMask ? 'varying vec4 vBodyZoneMask;' : ''}
    ` + shader.vertexShader;

    if (hasMorph) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <morphnormal_vertex>',
          `if (uHasActiveMorphs > 0.5) {\n#include <morphnormal_vertex>\n}`
        )
        .replace(
          '#include <morphtarget_vertex>',
          `if (uHasActiveMorphs > 0.5) {\n#include <morphtarget_vertex>\n}`
        );
    } else {
      shader.vertexShader = shader.vertexShader
        .replace('#include <morphnormal_vertex>', '')
        .replace('#include <morphtarget_vertex>', '');
    }

    const sculptVertexCode = emitSculpt
      ? `
      float coverB = 0.0;
      float coverA = 0.0;
      float zoneChestMask = 0.0;
      float zoneAssMask = 0.0;
      float zoneThighMask = 0.0;

      bool innerCullActive = uHideInnerBody > 0.5 && uClothesCoverActive > 0.5 && uClothShell < 0.5;
      bool needBoobSculpt = abs(uBoobSize - 1.0) > 0.005 || abs(uBoobSculpt.x - 1.0) > 0.003 || abs(uBoobSculpt.y - 1.0) > 0.003 || abs(uBoobSculpt.z) > 0.003 || (uClothShell > 0.5 && abs(uOutfitClearance - 1.0) > 0.005) || innerCullActive;
      bool needAssSculpt = abs(uAssSize - 1.0) > 0.005 || abs(uWaistHipScale.z) > 0.003 || (uClothShell > 0.5 && abs(uOutfitClearance - 1.0) > 0.005) || innerCullActive;
      bool needThighSculpt = abs(uThighSize - 1.0) > 0.005 || (uClothShell > 0.5 && abs(uOutfitClearance - 1.0) > 0.005);
      ${scopeMask ? 'bool needMaskZones = uMaskOutputMode > 0.5;' : 'const bool needMaskZones = false;'}

      // --- BOOB PROPORTIONS (strictly locked below clavicle/neck) ---
      float cutoffSpan = clamp(uBoobSculpt.w, 0.45, 1.15);
      float ceilingY = min(uBoobCenter.y + 0.068 * hScale * cutoffSpan, uChestMaxY);
      if ((needBoobSculpt || needMaskZones) && transformed.y > uBoobCenter.y - 0.185 * hScale && transformed.y < ceilingY) {
        float sideSignB = transformed.x >= 0.0 ? 1.0 : -1.0;
        float spacingShift = (uBoobSculpt.y - 1.0) * 0.025 * hScale;
        vec3 bCenter = vec3(sideSignB * max(0.015 * hScale, uBoobCenter.x + spacingShift), uBoobCenter.y, uBoobCenter.z);
        vec3 toVertB = transformed - bCenter;
        float distB = length(toVertB);

        float rMaxB = 0.138 * hScale;
        float radialB = 1.0 - smoothstep(0.012 * hScale, rMaxB, distB);
        float frontMaskB = smoothstep(-0.025 * hScale, 0.032 * hScale, toVertB.z);

        float vertMaskB = smoothstep(uBoobCenter.y - 0.18 * hScale, uBoobCenter.y - 0.075 * hScale, transformed.y)
                        * (1.0 - smoothstep(ceilingY - 0.042 * hScale, ceilingY, transformed.y));

        float weightB = radialB * frontMaskB * vertMaskB;
        if (needMaskZones) {
          zoneChestMask = smoothstep(0.05, 0.45, weightB);
        }

        if (innerCullActive) {
          float cupInnerY = smoothstep(uBoobCenter.y - 0.16 * hScale, uBoobCenter.y - 0.08 * hScale, transformed.y)
                          * (1.0 - smoothstep(uBoobCenter.y - 0.025 * hScale, uBoobCenter.y + 0.005 * hScale, transformed.y));
          float cupDepth = smoothstep(0.012 * hScale, 0.038 * hScale, toVertB.z);
          coverB = radialB * cupInnerY * cupDepth;
        }

        float deltaB = uBoobSize - 1.0;
        float projBias = (uBoobSculpt.x - 1.0) * 0.055;
        if (abs(deltaB) > 0.005 || abs(projBias) > 0.003 || abs(uBoobSculpt.z) > 0.003) {
          vec3 sculptedDir = vec3(
            toVertB.x * 0.72,
            min(toVertB.y * 0.14, 0.0015 * hScale) - max(0.0, deltaB) * 0.014 * hScale,
            max(0.0, toVertB.z) + 0.036 * hScale
          );
          vec3 pushDirB = length(sculptedDir) > 1e-5 ? normalize(sculptedDir) : vec3(0.0, 0.0, 1.0);
          float scaleMultB = (uClothShell > 0.5 && deltaB > 0.0) ? 0.138 : 0.115;
          transformed += pushDirB * ((deltaB * scaleMultB + projBias) * hScale * weightB);
          transformed.y -= uBoobSculpt.z * hScale * weightB;
          transformed.x += sideSignB * spacingShift * 0.65 * weightB;
        }

        if (uClothShell > 0.5 && weightB > 0.01) {
          float clearMult = max(0.0, uOutfitClearance);
          float normalPushB = (max(0.0, deltaB) * 0.016 + (clearMult - 1.0) * 0.012) * hScale * weightB;
          transformed += vec3(objectNormal.x, min(objectNormal.y, 0.05), max(0.0, objectNormal.z)) * normalPushB;
        }
      }

      // --- WAIST & HIP WIDTH SCULPT ---
      {
        float waistDelta = uWaistHipScale.x - 1.0;
        if (abs(waistDelta) > 0.005 && abs(transformed.y - uWaistY) < 0.34 * hScale) {
          float wSpan = 0.13 * hScale;
          float wDiff = (transformed.y - uWaistY) / max(0.03, wSpan);
          float wMask = exp2(-wDiff * wDiff * 1.442695);
          float rXZ = length(transformed.xz);
          if (rXZ > 0.02 * hScale && rXZ < 0.24 * hScale) {
            transformed.x += (transformed.x / rXZ) * waistDelta * 0.055 * hScale * wMask;
            transformed.z += (transformed.z / rXZ) * waistDelta * 0.038 * hScale * wMask;
          }
        }
        float hipWDelta = uWaistHipScale.y - 1.0;
        if (abs(hipWDelta) > 0.005 && transformed.y > uAssCenter.y - 0.145 * hScale && transformed.y < uAssCenter.y + 0.145 * hScale) {
          float hMask = smoothstep(uAssCenter.y - 0.14 * hScale, uAssCenter.y - 0.02 * hScale, transformed.y)
                      * (1.0 - smoothstep(uAssCenter.y + 0.04 * hScale, uAssCenter.y + 0.14 * hScale, transformed.y));
          transformed.x *= 1.0 + hipWDelta * 0.22 * hMask;
        }
      }

      // --- ASS PROPORTIONS ---
      if ((needAssSculpt || needMaskZones) && transformed.y > uAssCenter.y - 0.175 * hScale && transformed.y < uAssCenter.y + 0.145 * hScale) {
        float sideSignA = transformed.x >= 0.0 ? 1.0 : -1.0;
        vec3 aCenter = vec3(sideSignA * uAssCenter.x, uAssCenter.y, uAssCenter.z);
        vec3 toVertA = transformed - aCenter;
        float distA = length(toVertA);

        float rMaxA = 0.155 * hScale;
        float radialA = 1.0 - smoothstep(0.015 * hScale, rMaxA, distA);
        float backMaskA = smoothstep(0.025 * hScale, -0.022 * hScale, toVertA.z);
        float vertMaskA = smoothstep(uAssCenter.y - 0.17 * hScale, uAssCenter.y - 0.075 * hScale, transformed.y)
                        * (1.0 - smoothstep(uAssCenter.y + 0.02 * hScale, uAssCenter.y + 0.14 * hScale, transformed.y));

        float weightA = radialA * backMaskA * vertMaskA;
        if (needMaskZones) {
          zoneAssMask = smoothstep(0.05, 0.45, weightA);
        }

        if (innerCullActive) {
          float gluteInnerY = smoothstep(uAssCenter.y - 0.14 * hScale, uAssCenter.y - 0.06 * hScale, transformed.y)
                            * (1.0 - smoothstep(uAssCenter.y + 0.02 * hScale, uAssCenter.y + 0.05 * hScale, transformed.y));
          float gluteDepth = smoothstep(-0.010 * hScale, -0.035 * hScale, toVertA.z);
          coverA = radialA * gluteInnerY * gluteDepth;
        }

        if (abs(uAssSize - 1.0) > 0.005 || abs(uWaistHipScale.z) > 0.003) {
          float deltaA = uAssSize - 1.0;
          vec3 rawPushA = vec3(toVertA.x * 0.85, toVertA.y * 0.45, toVertA.z - 0.032 * hScale);
          vec3 pushDirA = length(rawPushA) > 1e-5 ? normalize(rawPushA) : vec3(0.0, 0.0, -1.0);
          float scaleMultA = (uClothShell > 0.5 && deltaA > 0.0) ? 0.15 : 0.118;
          transformed += pushDirA * (deltaA * scaleMultA * hScale * weightA);
          transformed.y += uWaistHipScale.z * hScale * weightA;
        }

        if (uClothShell > 0.5 && weightA > 0.01) {
          float deltaA = max(0.0, uAssSize - 1.0);
          float clearMult = max(0.0, uOutfitClearance);
          float normalPushA = (deltaA * 0.018 + (clearMult - 1.0) * 0.012) * hScale * weightA;
          transformed += objectNormal * normalPushA;
        }
      }

      float bodyCover = max(coverB, coverA);
      if (innerCullActive && bodyCover > 0.01) {
        transformed -= objectNormal * (bodyCover * 0.022 * hScale);
        if (bodyCover > 0.88) {
          mmdClipHiddenInner = 1.0;
        }
      }

      // --- THIGH PROPORTIONS ---
      if ((needThighSculpt || needMaskZones) && transformed.y > uThighBounds.z && transformed.y < uThighBounds.y + 0.042 * hScale) {
        float sideSignT = transformed.x >= 0.0 ? 1.0 : -1.0;
        float legAxisX = sideSignT * uThighBounds.x;
        float hipTopY = uThighBounds.y;
        float kneeY = uThighBounds.z;

        float vertMaskT = smoothstep(kneeY, kneeY + 0.05 * hScale, transformed.y)
                        * (1.0 - smoothstep(hipTopY - 0.05 * hScale, hipTopY + 0.04 * hScale, transformed.y));

        vec2 toThigh = vec2(transformed.x - legAxisX, transformed.z - uThighBounds.w);
        float distT = length(toThigh);
        float rMaxT = 0.118 * hScale;
        float radialT = 1.0 - smoothstep(0.02 * hScale, rMaxT, distT);

        float weightT = vertMaskT * radialT;
        if (needMaskZones) {
          zoneThighMask = smoothstep(0.05, 0.45, weightT);
        }

        if (abs(uThighSize - 1.0) > 0.005) {
          float deltaT = uThighSize - 1.0;
          vec2 rawPushT = toThigh + vec2(0.01 * sideSignT, 0.0);
          vec2 pushDirT = length(rawPushT) > 1e-5 ? normalize(rawPushT) : vec2(sideSignT, 0.0);
          float scaleMultT = (uClothShell > 0.5 && deltaT > 0.0) ? 0.125 : 0.09;
          transformed.x += pushDirT.x * deltaT * scaleMultT * hScale * weightT;
          transformed.z += pushDirT.y * deltaT * scaleMultT * hScale * weightT;
        }

        if (uClothShell > 0.5 && weightT > 0.01) {
          float deltaT = max(0.0, uThighSize - 1.0);
          float clearMult = max(0.0, uOutfitClearance);
          float normalPushT = (deltaT * 0.015 + (clearMult - 1.0) * 0.010) * hScale * weightT;
          transformed += objectNormal * normalPushT;
        }
      }
      `
      : '';

    const zzzVertexCode = inTorso
      ? `
      float zzzCollider = uZZZSquashVolume.z;

      if (
        uUseVertexChest > 0.02 &&
        transformed.y > uBoobCenter.y - 0.34 * hScale &&
        transformed.y < uChestMaxY &&
        abs(transformed.x) < uBoobCenter.x + 0.34 * hScale &&
        (dot(uChestOffsetL, uChestOffsetL) + dot(uChestOffsetR, uChestOffsetR) + dot(uChestWaveL, uChestWaveL) + dot(uChestWaveR, uChestWaveR)) > 1e-9
      ) {
        float isPosX = step(0.0, transformed.x);
        float sideSignC = isPosX > 0.5 ? 1.0 : -1.0;
        vec3 bJ = vec3(sideSignC * uBoobCenter.x, uBoobCenter.y, uBoobCenter.z);
        vec3 dC = transformed - bJ;
        float rC = 0.132 * hScale * (uClothShell > 0.5 ? 1.05 : 1.0);
        float frontBias = smoothstep(-0.028 * hScale, 0.030 * hScale, dC.z);
        float chestYLimit = 1.0 - smoothstep(uChestMaxY - 0.04 * hScale, uChestMaxY, transformed.y);
        float wC = exp2(-dot(dC, dC) * (1.442695 / max(0.0004, rC * rC))) * frontBias * chestYLimit;

        vec3 chestOff = mix(uChestOffsetR, uChestOffsetL, isPosX) * uUseVertexChest;
        vec3 chestWave = mix(uChestWaveR, uChestWaveL, isPosX) * uUseVertexChest;

        float wallMinZ = -0.012 * hScale * max(0.25, zzzCollider);
        chestOff.z = max(wallMinZ, chestOff.z);

        float apexWeightC = smoothstep(-0.01 * hScale, 0.06 * hScale, dC.z);
        vec3 totalChest = chestOff + chestWave * apexWeightC;
        transformed += clamp(totalChest * wC, -0.065, 0.065);
        if (uClothShell > 0.5 && wC > 0.01) {
          float dynGainC = clamp(length(totalChest) * 14.0, 0.0, 1.0);
          vec3 safeDynC = dC + vec3(0.0, 0.0, 0.022 * hScale);
          float safeLenC = length(safeDynC);
          if (safeLenC > 1e-5) {
            transformed += (safeDynC / safeLenC) * (0.0022 * hScale * wC * dynGainC);
          }
        }
      }

      if (
        uUseVertexHip > 0.02 &&
        abs(transformed.y - uAssCenter.y) < 0.36 * hScale &&
        (dot(uHipOffsetL, uHipOffsetL) + dot(uHipOffsetR, uHipOffsetR) + dot(uHipWaveL, uHipWaveL) + dot(uHipWaveR, uHipWaveR)) > 1e-9
      ) {
        float isPosX = step(0.0, transformed.x);
        float sideSignH = isPosX > 0.5 ? 1.0 : -1.0;
        vec3 aJ = vec3(sideSignH * uAssCenter.x, uAssCenter.y, uAssCenter.z);
        vec3 dH = transformed - aJ;
        float rH = 0.148 * hScale * (uClothShell > 0.5 ? 1.05 : 1.0);
        float backBias = smoothstep(0.04 * hScale, -0.015 * hScale, dH.z);
        float wH = exp2(-dot(dH, dH) * (1.442695 / max(0.0004, rH * rH))) * backBias;

        vec3 hipOff = mix(uHipOffsetR, uHipOffsetL, isPosX) * uUseVertexHip;
        vec3 hipWave = mix(uHipWaveR, uHipWaveL, isPosX) * uUseVertexHip;

        float pelvisMaxZ = 0.013 * hScale * max(0.25, zzzCollider);
        hipOff.z = min(pelvisMaxZ, hipOff.z);

        float apexWeightH = smoothstep(0.01 * hScale, -0.065 * hScale, dH.z);
        vec3 totalHip = hipOff + hipWave * apexWeightH;
        transformed += clamp(totalHip * wH, -0.072, 0.072);
        if (uClothShell > 0.5 && wH > 0.01) {
          float dynGainH = clamp(length(totalHip) * 14.0, 0.0, 1.0);
          vec3 safeDynH = dH + vec3(0.0, 0.0, -0.022 * hScale);
          float safeLenH = length(safeDynH);
          if (safeLenH > 1e-5) {
            transformed += (safeDynH / safeLenH) * (0.0020 * hScale * wH * dynGainH);
          }
        }
      }

      if (
        uUseVertexThigh > 0.02 &&
        transformed.y > uThighBounds.z &&
        transformed.y < uThighBounds.y + 0.035 * hScale &&
        (dot(uThighOffsetL, uThighOffsetL) + dot(uThighOffsetR, uThighOffsetR)) > 1e-9
      ) {
        float isPosX = step(0.0, transformed.x);
        float sideSign = isPosX > 0.5 ? 1.0 : -1.0;
        float legAxisX = sideSign * uThighBounds.x;
        float hipTopY = uThighBounds.y;
        float kneeY = uThighBounds.z;
        float thighSpan = max(0.08 * hScale, hipTopY - kneeY);
        float vMask = smoothstep(kneeY + thighSpan * 0.08, kneeY + thighSpan * 0.40, transformed.y)
                    * (1.0 - smoothstep(hipTopY - thighSpan * 0.12, hipTopY + 0.03 * hScale, transformed.y));
        vec2 dT = vec2(transformed.x - legAxisX, transformed.z - uThighBounds.w);
        float rT = 0.115 * hScale;
        float wT = vMask * exp2(-dot(dT, dT) * (1.442695 / max(0.0004, rT * rT)));
        vec3 tOff = mix(uThighOffsetR, uThighOffsetL, isPosX) * uUseVertexThigh;
        transformed += clamp(tOff * wT, -0.044, 0.044);
      }

      if (uUseVertexBelly > 0.02 && dot(uBellyOffset, uBellyOffset) > 1e-9) {
        float bellyY = mix(uAssCenter.y, uBoobCenter.y, 0.42);
        if (abs(transformed.y - bellyY) < 0.34 * hScale) {
          vec3 bellyCenter = vec3(0.0, bellyY, 0.045 * hScale);
          vec3 dBelly = transformed - bellyCenter;
          float rBelly = 0.132 * hScale;
          float frontBelly = smoothstep(-0.02 * hScale, 0.035 * hScale, dBelly.z);
          float wBelly = exp2(-dot(dBelly, dBelly) * (1.442695 / max(0.0004, rBelly * rBelly))) * frontBelly;
          vec3 bOff = uBellyOffset * uUseVertexBelly;
          transformed += clamp(bOff * wBelly, -0.038, 0.038);
        }
      }
      `
      : '';

    const maskWriteCode = scopeMask
      ? emitSculpt
        ? `
      float zoneHeadMask = needMaskZones ? smoothstep(uChestMaxY + 0.03 * hScale, uChestMaxY + 0.14 * hScale, transformed.y) : 0.0;
      vBodyZoneMask = vec4(zoneChestMask, zoneAssMask, zoneThighMask, zoneHeadMask);
      `
        : `
      float zoneHeadMask = uMaskOutputMode > 0.5 ? smoothstep(uChestMaxY + 0.03 * hScale, uChestMaxY + 0.14 * hScale, transformed.y) : 0.0;
      vBodyZoneMask = vec4(0.0, 0.0, 0.0, zoneHeadMask);
      `
      : '';

    if (inTorso || scopeMask) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float hScale = max(0.25, uModelHeight * 0.60241);
      float mmdClipHiddenInner = 0.0;
      ${sculptVertexCode}
      ${zzzVertexCode}
      ${maskWriteCode}
      `
      );
    }

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      scopeMask
        ? `
      #ifdef USE_UV
        vMmdUv = uv;
      #else
        vMmdUv = vec2(0.5);
      #endif
      vNormHeight = clamp(transformed.y / max(0.4, uModelHeight), 0.0, 1.25);
      vWorldY = (modelMatrix * vec4(transformed, 1.0)).y;
      #include <project_vertex>
      if (uMaskOutputMode < 0.5) {
        ${emitSculpt ? 'if (mmdClipHiddenInner > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }' : ''}
        vec3 upRow = vec3(modelMatrix[0][1], modelMatrix[1][1], modelMatrix[2][1]);
        vHemiMix = clamp(dot(upRow, objectNormal) * inversesqrt(max(1e-8, dot(upRow, upRow))) * 0.5 + 0.5, 0.0, 1.0);
      } else {
        vHemiMix = 0.5;
      }
      `
        : `
      #ifdef USE_UV
        vMmdUv = uv;
      #else
        vMmdUv = vec2(0.5);
      #endif
      vNormHeight = clamp(transformed.y / max(0.4, uModelHeight), 0.0, 1.25);
      vWorldY = (modelMatrix * vec4(transformed, 1.0)).y;
      #include <project_vertex>
      ${emitSculpt ? 'if (mmdClipHiddenInner > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }' : ''}
      vec3 upRow = vec3(modelMatrix[0][1], modelMatrix[1][1], modelMatrix[2][1]);
      vHemiMix = clamp(dot(upRow, objectNormal) * inversesqrt(max(1e-8, dot(upRow, upRow))) * 0.5 + 0.5, 0.0, 1.0);
      `
    );

    shader.fragmentShader = `
      uniform float uTime;
      uniform float uSaturation;
      uniform float uContrast;
      uniform float uRimIntensity;
      uniform float uGlossiness;
      uniform float uSpecularIntensity;
      uniform float uAoStrength;
      uniform float uExposure;
      uniform float uMatteVelvet;
      uniform float uMatteMicroGrain;
      uniform float uMatteScatter;
      uniform float uSssStrength;
      uniform float uMetallic;
      uniform float uDlssSharpness;
      uniform float uDlssClarity;
      uniform float uMetalAnisotropy;
      uniform float uMetalChromeDepth;
      uniform sampler2D uWetSugarTex;
      uniform float uClearcoat;
      uniform float uWetSeeThrough;
      uniform float uRainDropletDensity;
      uniform float uRainDropletSize;
      uniform float uRainSlideSpeed;
      uniform float uSugarcoatSparkle;
      uniform float uSugarcoatRoughness;
      uniform float uWetEdgeFresnel;
      uniform float uWetRefractionIor;
      uniform float uWetAbsorption;
      uniform vec3 uKeyLightColor;
      uniform vec3 uLightDirView;
      uniform float uClothShell;
      uniform float uHideInnerBody;
      uniform float uMaskOutputMode;
      uniform vec2 uMaskBodyParts;

      uniform vec3 uFillLightDirView;
      uniform vec3 uFillLightColor;
      uniform vec3 uRimLightColor;
      uniform float uRimLightWidth;
      uniform vec3 uPointLightPosView;
      uniform vec3 uPointLightColor;
      uniform float uPointLightRadius;
      uniform vec3 uSpotLightPosView;
      uniform vec3 uSpotLightDirView;
      uniform vec3 uSpotLightColor;
      uniform vec4 uSpotLightParams;
      uniform float uHdrEnvIntensity;
      uniform float uAdvAoStrength;
      uniform float uContactShadowStrength;
      uniform float uSpecAntialias;

      uniform sampler2D uMicroDetailTex;
      uniform vec4 uSkinParamsA;
      uniform vec4 uSkinParamsB;
      uniform vec4 uSkinParamsC;
      uniform vec4 uSkinParamsD;
      uniform vec3 uSkinSssTint;
      uniform vec4 uWetParamsA;
      uniform vec4 uWetParamsB;
      uniform vec4 uWetParamsC;
      uniform vec4 uHairParamsA;
      uniform vec4 uHairParamsB;
      uniform vec4 uHairParamsC;
      uniform float uHairStrandFreq;
      uniform vec4 uToonParamsA;
      uniform vec4 uToonParamsB;
      uniform vec4 uToonParamsC;
      uniform vec3 uToonShadowTint;

      uniform float uMatRole;
      uniform vec4 uMatOverrideA;
      uniform vec4 uMatOverrideB;
      uniform vec4 uMatOverrideC;
      uniform sampler2D uMatSphereMap;
      uniform float uMatSphereMode;
      uniform vec4 uMatDiffuseTint;

      varying float vHemiMix;
      varying vec2 vMmdUv;
      varying float vNormHeight;
      varying float vWorldY;
      ${scopeMask ? 'varying vec4 vBodyZoneMask;' : ''}

      mediump float mmdGGX(mediump float NdotH, mediump float rough) {
        mediump float a = rough * rough;
        mediump float a2 = a * a;
        mediump float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
        return a2 / max(0.001, 3.14159265 * d * d);
      }

      mediump float mmdVisSmith(mediump float NdotL, mediump float NdotV, mediump float rough) {
        mediump float a = rough * rough;
        mediump float ggxV = NdotL * (NdotV * (1.0 - a) + a);
        mediump float ggxL = NdotV * (NdotL * (1.0 - a) + a);
        return 0.5 / max(0.001, ggxV + ggxL);
      }

      mediump vec3 mmdFresnel(mediump float cosTheta, mediump vec3 F0) {
        mediump float m = 1.0 - clamp(cosTheta, 0.0, 1.0);
        mediump float m2 = m * m;
        return F0 + (1.0 - F0) * (m2 * m2 * m);
      }

      mediump vec3 mmdACES(mediump vec3 x) {
        mediump vec3 c = max(x, vec3(0.0));
        return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
      }

      mediump float mmdCavityAO(mediump vec3 N, mediump float NdotV, mediump float aoStrength) {
        mediump float grazingOcc = NdotV / (NdotV + 0.16);
        mediump float crease = (1.0 - abs(N.y)) * (1.0 - NdotV);
        mediump float ao = mix(1.0, 0.74 + 0.26 * grazingOcc, clamp(aoStrength, 0.0, 1.5));
        return clamp(ao * (1.0 - crease * 0.22 * aoStrength), 0.48, 1.0);
      }

      mediump vec3 mmdStudioEnv(mediump vec3 refl, mediump float rough) {
        mediump float horizon = smoothstep(-0.32, 0.72, refl.y);
        mediump vec3 floorSky = mix(vec3(0.14, 0.17, 0.25), vec3(0.60, 0.70, 0.86), horizon);
        mediump float softbox = smoothstep(0.55 - rough * 0.25, 0.92, refl.y) * smoothstep(0.65, 0.12, abs(refl.x));
        mediump float sidePanel = smoothstep(0.35, 0.85, abs(refl.x)) * smoothstep(-0.2, 0.5, refl.y) * (1.0 - rough * 0.6);
        return floorSky + vec3(1.15, 1.08, 0.98) * softbox + vec3(0.28, 0.42, 0.62) * sidePanel;
      }
    ` + shader.fragmentShader;

    // Bypass Three.js multi-light PBR, CubeUV IBL, PCF shadow sampling, and unused standard map chunks (massive Mali-G57 speedup!)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', '')
      .replace('#include <metalnessmap_fragment>', '')
      .replace('#include <envmap_fragment>', '')
      .replace('#include <iridescence_fragment>', '')
      .replace('#include <clearcoat_normal_fragment>', '')
      .replace('#include <lights_physical_fragment>', '')
      .replace('#include <lights_fragment_begin>', '')
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <lights_fragment_end>', '')
      .replace('#include <aomap_fragment>', '')
      .replace('#include <transmission_fragment>', '')
      .replace('#include <dithering_fragment>', '');

    const maskFragBlock = scopeMask
      ? `
      if (uMaskOutputMode > 0.5) {
        if (diffuseColor.a < 0.08) discard;
        float pBloom = 0.0;
        float bCode = uMaskBodyParts.x;
        if (bCode > 0.5 && bCode < 1.5) pBloom = vBodyZoneMask.x;
        else if (bCode >= 1.5 && bCode < 2.5) pBloom = vBodyZoneMask.y;
        else if (bCode >= 2.5 && bCode < 3.5) pBloom = vBodyZoneMask.z;
        else if (bCode >= 3.5) pBloom = vBodyZoneMask.w;
        else pBloom = max(max(vBodyZoneMask.x, vBodyZoneMask.y), vBodyZoneMask.z);

        float pBlur = 0.0;
        float mCode = uMaskBodyParts.y;
        if (mCode > 0.5 && mCode < 1.5) pBlur = vBodyZoneMask.x;
        else if (mCode >= 1.5 && mCode < 2.5) pBlur = vBodyZoneMask.y;
        else if (mCode >= 2.5 && mCode < 3.5) pBlur = vBodyZoneMask.z;
        else if (mCode >= 3.5) pBlur = vBodyZoneMask.w;
        else pBlur = max(max(vBodyZoneMask.x, vBodyZoneMask.y), vBodyZoneMask.z);

        gl_FragColor = vec4(1.0, clamp(pBloom, 0.0, 1.0), clamp(pBlur, 0.0, 1.0), 1.0);
        return;
      }
      `
      : '';

    const kernelCode = buildFragmentKernel(activeShaderId);
    const layersCode = buildAdvancedLayersCode(
      advComplexity,
      advSkinOn,
      advWetOn,
      advHairOn,
      advToonOn,
      advPointOn,
      advSpotOn,
      advHdrOn,
      advRimOn
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      #include <opaque_fragment>
      ${maskFragBlock}
      mediump float nSq = dot(normal, normal);
      mediump vec3 N = nSq > 1e-6 ? normal * inversesqrt(nSq) : vec3(0.0, 0.0, 1.0);
      mediump float vSq = dot(vViewPosition, vViewPosition);
      mediump vec3 V = vSq > 1e-6 ? vViewPosition * inversesqrt(vSq) : vec3(0.0, 0.0, 1.0);
      mediump vec3 L = uLightDirView;
      mediump vec3 Lback = normalize(vec3(-L.x * 0.85, max(0.32, L.y * 0.65), -L.z));
      mediump vec3 rawH = L + V;
      mediump float hSq = dot(rawH, rawH);
      mediump vec3 H = hSq > 1e-6 ? rawH * inversesqrt(hSq) : V;

      mediump vec3 rawHback = Lback + V;
      mediump float hbSq = dot(rawHback, rawHback);
      mediump vec3 Hback = hbSq > 1e-6 ? rawHback * inversesqrt(hbSq) : V;

      mediump float NdotV = clamp(dot(N, V), 0.001, 1.0);
      mediump float NdotL = dot(N, L);
      mediump float NdotH = max(dot(N, H), 0.0);
      mediump float backNdotL = max(dot(N, Lback), 0.0);
      mediump float backNdotH = max(dot(N, Hback), 0.0);

      mediump vec3 albedo = diffuseColor.rgb;
      mediump vec3 sphereAdditive = vec3(0.0);
      if (uMatSphereMode > 0.5) {
        mediump vec2 spUv = clamp(vec2(N.x * 0.5 + 0.5, 0.5 - N.y * 0.5), 0.002, 0.998);
        mediump vec3 spCol = texture2D(uMatSphereMap, spUv).rgb;
        if (uMatSphereMode < 1.5) {
          albedo *= mix(vec3(1.0), spCol, 0.72);
        } else {
          sphereAdditive = spCol * 0.42;
        }
      }

      mediump float rough = clamp(0.68 - uGlossiness * 0.58, 0.06, 0.88);
      if (uMatOverrideA.x > 0.5 && uMatOverrideA.y >= 0.0) {
        rough = clamp(uMatOverrideA.y, 0.04, 0.98);
      }
      ${kernelCode}
      col += sphereAdditive;
      ${layersCode}

      // Linear Saturation & Filmic Contrast (with soft shadow toe so back areas never crush to pure black)
      mediump float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = max(col * 0.45, (col - 0.14) * uContrast + 0.14);
      gl_FragColor.rgb = col;
      ${transparent ? '' : 'gl_FragColor.a = 0.0;'}
      `
    );
  };

  return mat;
}

export function createOutlineShaderMaterial(
  uniforms: JiggleShaderUniforms,
  inTorsoZone: boolean,
  hasMorphTargets: boolean,
  isCloth: boolean,
  edgeSize: number,
  edgeColor?: THREE.Color
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: edgeColor ? edgeColor.clone() : new THREE.Color('#1f1624'),
    side: THREE.BackSide,
    depthWrite: true,
    transparent: false,
  });

  mat.userData.isOutlineMaterial = true;
  mat.userData.inTorsoZone = inTorsoZone;
  mat.userData.hasMorphTargets = hasMorphTargets;
  mat.userData.isCloth = isCloth;
  mat.userData.sculptActive = false;
  mat.userData.edgeScale = new THREE.Vector4(Math.max(0.15, edgeSize), 1.0, 0, 0);

  mat.customProgramCacheKey = () => {
    const m = mat.userData.hasMorphTargets !== false ? 1 : 0;
    const t = mat.userData.inTorsoZone !== false ? 1 : 0;
    const s = t && mat.userData.sculptActive === true ? 1 : 0;
    return `mmd-outline-v1-m${m}-t${t}-s${s}`;
  };

  mat.onBeforeCompile = (shader) => {
    const hasMorph = mat.userData.hasMorphTargets !== false;
    const inTorso = mat.userData.inTorsoZone !== false;
    const sculpt = mat.userData.sculptActive === true;
    const emitSculpt = inTorso && sculpt;

    shader.uniforms.uClothShell = { value: mat.userData.isCloth ? 1.0 : 0.0 };
    shader.uniforms.uEdgeScale = { value: mat.userData.edgeScale as THREE.Vector4 };
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = `
      uniform float uClothShell;
      uniform vec4 uEdgeScale;
      uniform float uOutfitClearance;
      uniform float uHideInnerBody;
      uniform float uClothesCoverActive;
      uniform float uHasActiveMorphs;
      uniform vec3 uChestOffsetL;
      uniform vec3 uChestOffsetR;
      uniform vec3 uChestWaveL;
      uniform vec3 uChestWaveR;
      uniform vec3 uHipOffsetL;
      uniform vec3 uHipOffsetR;
      uniform vec3 uHipWaveL;
      uniform vec3 uHipWaveR;
      uniform vec3 uThighOffsetL;
      uniform vec3 uThighOffsetR;
      uniform vec3 uBellyOffset;
      uniform float uUseVertexChest;
      uniform float uUseVertexHip;
      uniform float uUseVertexThigh;
      uniform float uUseVertexBelly;
      uniform vec4 uZZZSquashVolume;
      uniform float uModelHeight;
      uniform vec3 uBoobCenter;
      uniform float uChestMaxY;
      uniform float uBoobSize;
      uniform vec4 uBoobSculpt;
      uniform float uWaistY;
      uniform vec4 uWaistHipScale;
      uniform vec3 uAssCenter;
      uniform float uAssSize;
      uniform vec4 uThighBounds;
      uniform float uThighSize;
      uniform vec4 uOutlineParams;
      varying float vOutlineFade;
    ` + shader.vertexShader;

    if (hasMorph) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <morphnormal_vertex>', `if (uHasActiveMorphs > 0.5) {\n#include <morphnormal_vertex>\n}`)
        .replace('#include <morphtarget_vertex>', `if (uHasActiveMorphs > 0.5) {\n#include <morphtarget_vertex>\n}`);
    } else {
      shader.vertexShader = shader.vertexShader
        .replace('#include <morphnormal_vertex>', '')
        .replace('#include <morphtarget_vertex>', '');
    }

    const sculptOut = emitSculpt
      ? `
      float cutoffSpan = clamp(uBoobSculpt.w, 0.45, 1.15);
      float ceilingY = min(uBoobCenter.y + 0.068 * hScale * cutoffSpan, uChestMaxY);
      if ((abs(uBoobSize - 1.0) > 0.005 || abs(uBoobSculpt.x - 1.0) > 0.003 || abs(uBoobSculpt.z) > 0.003) && transformed.y > uBoobCenter.y - 0.185 * hScale && transformed.y < ceilingY) {
        float sideSignB = transformed.x >= 0.0 ? 1.0 : -1.0;
        float spacingShift = (uBoobSculpt.y - 1.0) * 0.025 * hScale;
        vec3 bCenter = vec3(sideSignB * max(0.015 * hScale, uBoobCenter.x + spacingShift), uBoobCenter.y, uBoobCenter.z);
        vec3 toVertB = transformed - bCenter;
        float radialB = 1.0 - smoothstep(0.012 * hScale, 0.138 * hScale, length(toVertB));
        float frontMaskB = smoothstep(-0.025 * hScale, 0.032 * hScale, toVertB.z);
        float vertMaskB = smoothstep(uBoobCenter.y - 0.18 * hScale, uBoobCenter.y - 0.075 * hScale, transformed.y)
                        * (1.0 - smoothstep(ceilingY - 0.042 * hScale, ceilingY, transformed.y));
        float weightB = radialB * frontMaskB * vertMaskB;
        float deltaB = uBoobSize - 1.0;
        float projBias = (uBoobSculpt.x - 1.0) * 0.055;
        vec3 sculptedDir = vec3(toVertB.x * 0.72, min(toVertB.y * 0.14, 0.0015 * hScale) - max(0.0, deltaB) * 0.014 * hScale, max(0.0, toVertB.z) + 0.036 * hScale);
        vec3 pushDirB = length(sculptedDir) > 1e-5 ? normalize(sculptedDir) : vec3(0.0, 0.0, 1.0);
        transformed += pushDirB * ((deltaB * ((uClothShell > 0.5 && deltaB > 0.0) ? 0.138 : 0.115) + projBias) * hScale * weightB);
        transformed.y -= uBoobSculpt.z * hScale * weightB;
      }
      if (abs(uAssSize - 1.0) > 0.005 && transformed.y > uAssCenter.y - 0.175 * hScale && transformed.y < uAssCenter.y + 0.145 * hScale) {
        float sideSignA = transformed.x >= 0.0 ? 1.0 : -1.0;
        vec3 toVertA = transformed - vec3(sideSignA * uAssCenter.x, uAssCenter.y, uAssCenter.z);
        float weightA = (1.0 - smoothstep(0.015 * hScale, 0.155 * hScale, length(toVertA))) * smoothstep(0.025 * hScale, -0.022 * hScale, toVertA.z);
        vec3 rawPushA = vec3(toVertA.x * 0.85, toVertA.y * 0.45, toVertA.z - 0.032 * hScale);
        vec3 pushDirA = length(rawPushA) > 1e-5 ? normalize(rawPushA) : vec3(0.0, 0.0, -1.0);
        transformed += pushDirA * ((uAssSize - 1.0) * 0.118 * hScale * weightA);
      }
      `
      : '';

    const zzzOut = inTorso
      ? `
      if (uUseVertexChest > 0.02 && transformed.y > uBoobCenter.y - 0.34 * hScale && transformed.y < uChestMaxY && abs(transformed.x) < uBoobCenter.x + 0.34 * hScale) {
        float isPosX = step(0.0, transformed.x);
        float sideSignC = isPosX > 0.5 ? 1.0 : -1.0;
        vec3 dC = transformed - vec3(sideSignC * uBoobCenter.x, uBoobCenter.y, uBoobCenter.z);
        float rC = 0.132 * hScale;
        float wC = exp2(-dot(dC, dC) * (1.442695 / max(0.0004, rC * rC))) * smoothstep(-0.028 * hScale, 0.030 * hScale, dC.z);
        transformed += clamp((mix(uChestOffsetR, uChestOffsetL, isPosX) + mix(uChestWaveR, uChestWaveL, isPosX)) * uUseVertexChest * wC, -0.065, 0.065);
      }
      if (uUseVertexHip > 0.02 && abs(transformed.y - uAssCenter.y) < 0.36 * hScale) {
        float isPosX = step(0.0, transformed.x);
        float sideSignH = isPosX > 0.5 ? 1.0 : -1.0;
        vec3 dH = transformed - vec3(sideSignH * uAssCenter.x, uAssCenter.y, uAssCenter.z);
        float rH = 0.148 * hScale;
        float wH = exp2(-dot(dH, dH) * (1.442695 / max(0.0004, rH * rH))) * smoothstep(0.04 * hScale, -0.015 * hScale, dH.z);
        transformed += clamp((mix(uHipOffsetR, uHipOffsetL, isPosX) + mix(uHipWaveR, uHipWaveL, isPosX)) * uUseVertexHip * wH, -0.072, 0.072);
      }
      `
      : '';

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hScale = max(0.25, uModelHeight * 0.60241);
      ${sculptOut}
      ${zzzOut}
      float outlineThickness = uOutlineParams.x * uEdgeScale.x * uEdgeScale.y * 0.0022 * hScale;
      transformed += normalize(objectNormal) * outlineThickness;
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      float camDist = max(0.5, -mvPosition.z);
      vOutlineFade = 1.0 - smoothstep(max(2.0, uOutlineParams.y * 0.55), max(3.0, uOutlineParams.y), camDist);
      if (uOutlineParams.z < 0.5 || uEdgeScale.y < 0.02 || vOutlineFade < 0.02) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }
      `
    );

    shader.fragmentShader = `
      uniform vec3 uOutlineColor;
      varying float vOutlineFade;
    ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      if (vOutlineFade < 0.02) discard;
      gl_FragColor = vec4(uOutlineColor, 0.0);
      `
    );
  };

  return mat;
}

export function hasDefaultBodyProportions(p: BodyProportions): boolean {
  return (
    Math.abs((p.boobSize ?? 1.0) - 1.0) <= 0.005 &&
    Math.abs((p.boobProjection ?? 1.0) - 1.0) <= 0.003 &&
    Math.abs((p.boobSpacing ?? 1.0) - 1.0) <= 0.003 &&
    Math.abs(p.boobDrop ?? 0.0) <= 0.003 &&
    Math.abs((p.waistSize ?? 1.0) - 1.0) <= 0.005 &&
    Math.abs((p.hipWidth ?? 1.0) - 1.0) <= 0.005 &&
    Math.abs((p.assSize ?? 1.0) - 1.0) <= 0.005 &&
    Math.abs(p.assLift ?? 0.0) <= 0.003 &&
    Math.abs((p.thighSize ?? 1.0) - 1.0) <= 0.005 &&
    Math.abs((p.outfitClearance ?? 1.0) - 1.0) <= 0.005 &&
    !p.hideInnerBody
  );
}

export function syncMaterialShaderVariants(
  model: LoadedMMDModel,
  proportions: BodyProportions,
  scopeMaskActive: boolean
): void {
  const nextSculpt = !hasDefaultBodyProportions(proportions);
  model.originalMaterials.forEach((_, mat) => {
    const std = mat as THREE.MeshStandardMaterial;
    if (!std.isMeshStandardMaterial) return;
    const inTorso = std.userData.inTorsoZone !== false;
    const prevSculpt = std.userData.sculptActive === true;
    const prevMask = std.userData.scopeMaskVariant === true;
    const sculptChanged = inTorso && prevSculpt !== nextSculpt;
    const maskChanged = prevMask !== scopeMaskActive;
    std.userData.sculptActive = nextSculpt;
    std.userData.scopeMaskVariant = scopeMaskActive;
    if (sculptChanged || maskChanged) {
      std.needsUpdate = true;
    }
  });
}

export function applyShaderPresetToModel(
  model: LoadedMMDModel,
  shaderId: ShaderId,
  params: ShaderParams,
  uniforms: JiggleShaderUniforms
) {
  const modeCode = SHADER_MODE_MAP[shaderId] ?? 0.0;

  const azRad = ((params.lightAzimuth ?? 36) * Math.PI) / 180;
  const elRad = ((params.lightElevation ?? 44) * Math.PI) / 180;
  const cosEl = Math.cos(elRad);
  uniforms.uLightDir.value.set(
    Math.sin(azRad) * cosEl,
    Math.sin(elRad),
    Math.cos(azRad) * cosEl
  ).normalize();

  uniforms.uShaderMode.value = modeCode;
  uniforms.uSaturation.value = params.saturation;
  uniforms.uContrast.value = params.contrast;
  uniforms.uRimIntensity.value = params.rimIntensity;
  uniforms.uGlossiness.value = params.glossiness;
  uniforms.uSpecularIntensity.value = params.specularIntensity;
  uniforms.uAoStrength.value = params.aoStrength ?? DEFAULT_SHADER_PARAMS.aoStrength;
  uniforms.uExposure.value = params.exposure ?? DEFAULT_SHADER_PARAMS.exposure;

  uniforms.uMatteVelvet.value = params.matteVelvet ?? DEFAULT_PER_SHADER_PARAMS.matte.matteVelvet;
  uniforms.uMatteMicroGrain.value = params.matteMicroGrain ?? DEFAULT_PER_SHADER_PARAMS.matte.matteMicroGrain;
  uniforms.uMatteScatter.value = params.matteScatter ?? DEFAULT_PER_SHADER_PARAMS.matte.matteScatter;
  uniforms.uSssStrength.value = params.sssStrength ?? DEFAULT_SHADER_PARAMS.sssStrength;

  uniforms.uMetallic.value = params.metallic ?? DEFAULT_PER_SHADER_PARAMS.metallic.metallic;
  uniforms.uDlssSharpness.value = params.dlssSharpness ?? DEFAULT_PER_SHADER_PARAMS.metallic.dlssSharpness;
  uniforms.uDlssClarity.value = params.dlssClarity ?? DEFAULT_PER_SHADER_PARAMS.metallic.dlssClarity;
  uniforms.uMetalAnisotropy.value = params.metalAnisotropy ?? DEFAULT_PER_SHADER_PARAMS.metallic.metalAnisotropy;
  uniforms.uMetalChromeDepth.value = params.metalChromeDepth ?? DEFAULT_PER_SHADER_PARAMS.metallic.metalChromeDepth;

  uniforms.uWetSugarTex.value = getSharedWetSugarcoatTexture();
  uniforms.uClearcoat.value = params.clearcoat ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.clearcoat;
  uniforms.uWetSeeThrough.value = params.wetSeeThrough ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.wetSeeThrough;
  uniforms.uRainDropletDensity.value = params.rainDropletDensity ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.rainDropletDensity;
  uniforms.uRainDropletSize.value = params.rainDropletSize ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.rainDropletSize;
  uniforms.uRainSlideSpeed.value = params.rainSlideSpeed ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.rainSlideSpeed;
  uniforms.uSugarcoatSparkle.value = params.sugarcoatSparkle ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.sugarcoatSparkle;
  uniforms.uSugarcoatRoughness.value = params.sugarcoatRoughness ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.sugarcoatRoughness;
  uniforms.uWetEdgeFresnel.value = params.wetEdgeFresnel ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.wetEdgeFresnel;
  uniforms.uWetRefractionIor.value = params.wetRefractionIor ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.wetRefractionIor;
  uniforms.uWetAbsorption.value = params.wetAbsorption ?? DEFAULT_PER_SHADER_PARAMS.blender_wet_sugarcoat.wetAbsorption;

  uniforms.uKeyLightColor.value.set(params.keyLightTint || '#fff5ea');

  const isMetal = shaderId === 'metallic';

  model.originalMaterials.forEach((orig, mat) => {
    const std = mat as THREE.MeshStandardMaterial;
    if (!std.isMeshStandardMaterial) return;

    if (std.userData.shaderId !== shaderId) {
      std.userData.shaderId = shaderId;
      std.needsUpdate = true;
    }

    if (isMetal) {
      std.metalness = Math.max(orig.metalness, params.metallic);
      std.roughness = Math.max(0.06, 0.50 - params.glossiness * 0.42);
      std.envMapIntensity = 0.0;
    } else {
      std.metalness = 0.0;
      std.roughness = shaderId === 'matte'
        ? Math.max(0.28, 0.88 - params.glossiness * 0.45)
        : Math.max(0.12, 0.62 - params.glossiness * 0.42);
      std.envMapIntensity = 0.0;
    }
  });
}

// =============================================================================
// PC MMD STAGE SHADER + AUTOLUMINOUS (SpecularPower > 100 HDR Glow + SphereMap)
// =============================================================================

export interface StageShaderUniforms {
  uStageALEnabled: { value: number };
  uStageALIntensity: { value: number };
  uStageALPowerThreshold: { value: number };
  uStageALPowerCurve: { value: number };
  uStageALSaturation: { value: number };
  uStageALAmbientBoost: { value: number };
  uStageALDiffuseMix: { value: number };
  uStageALSphereStrength: { value: number };
  uStageALToonLift: { value: number };
  uStageALExposure: { value: number };
  uStageALFallbackNeon: { value: number };
  uStagePreserveColor: { value: number };
  uStageNeutralBalance: { value: number };
  uStageXEmissiveFidelity: { value: number };
  uStageLightDirView: { value: THREE.Vector3 };
  uStageLightColor: { value: THREE.Color };
}

export interface StageMaterialLocalUniforms {
  uMatDiffuse: { value: THREE.Vector4 };
  uMatAmbient: { value: THREE.Vector3 };
  uMatSpecular: { value: THREE.Vector3 };
  uMatSpecPower: { value: number };
  uMatEmissive: { value: THREE.Vector3 };
  uMatTexCoef: { value: THREE.Vector4 };
  uMatSphereCoef: { value: THREE.Vector4 };
  uMatSphereMap: { value: THREE.Texture | null };
  uMatSphereMode: { value: number };
  uMatHasMap: { value: number };
  uMatNeonHint: { value: number };
}

export function createStageShaderUniforms(): StageShaderUniforms {
  return {
    uStageALEnabled: { value: 1.0 },
    uStageALIntensity: { value: 1.85 },
    uStageALPowerThreshold: { value: 100.0 },
    uStageALPowerCurve: { value: 1.0 },
    uStageALSaturation: { value: 1.18 },
    uStageALAmbientBoost: { value: 1.0 },
    uStageALDiffuseMix: { value: 1.0 },
    uStageALSphereStrength: { value: 1.0 },
    uStageALToonLift: { value: 0.38 },
    uStageALExposure: { value: 1.10 },
    uStageALFallbackNeon: { value: 1.0 },
    uStagePreserveColor: { value: 1.0 },
    uStageNeutralBalance: { value: 1.0 },
    uStageXEmissiveFidelity: { value: 1.0 },
    uStageLightDirView: { value: new THREE.Vector3(0.35, 0.72, 0.58).normalize() },
    uStageLightColor: { value: new THREE.Color(1.0, 1.0, 1.0) },
  };
}

export function syncStageShaderUniforms(
  u: StageShaderUniforms,
  cfg: StageAutoLuminousConfig,
  lightDirView: THREE.Vector3,
  lightColor: THREE.Color
): void {
  u.uStageALEnabled.value = cfg.enabled ? 1.0 : 0.0;
  u.uStageALIntensity.value = cfg.intensity;
  u.uStageALPowerThreshold.value = cfg.powerThreshold;
  u.uStageALPowerCurve.value = cfg.powerCurve;
  u.uStageALSaturation.value = cfg.saturation;
  u.uStageALAmbientBoost.value = cfg.ambientBoost;
  u.uStageALDiffuseMix.value = cfg.diffuseTintMix;
  u.uStageALSphereStrength.value = cfg.sphereMapStrength;
  u.uStageALToonLift.value = cfg.toonShadowLift;
  u.uStageALExposure.value = cfg.stageExposure;
  u.uStageALFallbackNeon.value = cfg.fallbackNeonDetect ? 1.0 : 0.0;
  u.uStagePreserveColor.value = cfg.preserveOriginalColors !== false ? 1.0 : 0.0;
  u.uStageNeutralBalance.value = cfg.neutralLightBalance ?? 1.0;
  u.uStageXEmissiveFidelity.value = cfg.xEmissiveFidelity ?? 1.0;
  u.uStageLightDirView.value.copy(lightDirView).normalize();
  u.uStageLightColor.value.copy(lightColor);
}

const NEON_STAGE_NAME_RE =
  /neon|glow|lumi|emissive|emit|light|lamp|laser|led|monitor|screen|bulb|sign|cyber|ring|halo|crystal|prism|star|spark|aura|panel|beam|strip|発光|蛍光|ネオン|ライト|照明|電飾|モニター|画面|輝|光/i;

export function detectStageNeonHint(matName: string): boolean {
  return NEON_STAGE_NAME_RE.test(matName || '');
}

export function createStageShaderMaterial(
  meta: PMXMaterialMeta,
  map: THREE.Texture | null,
  sphereMap: THREE.Texture | null,
  transparent: boolean,
  alphaTest: number,
  side: THREE.Side,
  stageUniforms: StageShaderUniforms
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    transparent,
    opacity: meta.diffuse[3],
    alphaTest: !transparent && alphaTest > 0 ? alphaTest : 0.0,
    side,
    roughness: 0.65,
    metalness: 0.0,
    depthWrite: !transparent,
  });

  const localUniforms: StageMaterialLocalUniforms = {
    uMatDiffuse: {
      value: new THREE.Vector4(meta.diffuse[0], meta.diffuse[1], meta.diffuse[2], meta.diffuse[3]),
    },
    uMatAmbient: {
      value: new THREE.Vector3(meta.ambient[0], meta.ambient[1], meta.ambient[2]),
    },
    uMatSpecular: {
      value: new THREE.Vector3(meta.specular[0], meta.specular[1], meta.specular[2]),
    },
    uMatSpecPower: { value: meta.specularPower },
    uMatEmissive: {
      value: new THREE.Vector3(meta.emissive[0], meta.emissive[1], meta.emissive[2]),
    },
    uMatTexCoef: { value: new THREE.Vector4(1, 1, 1, 1) },
    uMatSphereCoef: { value: new THREE.Vector4(1, 1, 1, 1) },
    uMatSphereMap: { value: sphereMap },
    uMatSphereMode: { value: sphereMap && (meta.sphereMode === 1 || meta.sphereMode === 2) ? meta.sphereMode : 0 },
    uMatHasMap: { value: map ? 1.0 : 0.0 },
    uMatNeonHint: { value: meta.hasNeonHint ? 1.0 : 0.0 },
  };

  mat.userData.stageMatUniforms = localUniforms;
  mat.userData.baseMaterialMeta = meta;
  mat.userData.isStageMaterial = true;
  mat.userData.defaultSide = side;
  mat.customProgramCacheKey = () => `mmd_stage_al_v2_${transparent ? 't' : 'o'}_${sphereMap ? 'sp' : 'no'}`;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, stageUniforms, localUniforms);

    shader.fragmentShader = `
      uniform float uStageALEnabled;
      uniform float uStageALIntensity;
      uniform float uStageALPowerThreshold;
      uniform float uStageALPowerCurve;
      uniform float uStageALSaturation;
      uniform float uStageALAmbientBoost;
      uniform float uStageALDiffuseMix;
      uniform float uStageALSphereStrength;
      uniform float uStageALToonLift;
      uniform float uStageALExposure;
      uniform float uStageALFallbackNeon;
      uniform float uStagePreserveColor;
      uniform float uStageNeutralBalance;
      uniform float uStageXEmissiveFidelity;
      uniform vec3 uStageLightDirView;
      uniform vec3 uStageLightColor;
      uniform vec4 uMatDiffuse;
      uniform vec3 uMatAmbient;
      uniform vec3 uMatSpecular;
      uniform float uMatSpecPower;
      uniform vec3 uMatEmissive;
      uniform vec4 uMatTexCoef;
      uniform vec4 uMatSphereCoef;
      uniform sampler2D uMatSphereMap;
      uniform float uMatSphereMode;
      uniform float uMatHasMap;
      uniform float uMatNeonHint;
    ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', '')
      .replace('#include <metalnessmap_fragment>', '')
      .replace('#include <envmap_fragment>', '')
      .replace('#include <iridescence_fragment>', '')
      .replace('#include <clearcoat_normal_fragment>', '')
      .replace('#include <lights_physical_fragment>', '')
      .replace('#include <lights_fragment_begin>', '')
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <lights_fragment_end>', '')
      .replace('#include <aomap_fragment>', '')
      .replace('#include <transmission_fragment>', '')
      .replace('#include <dithering_fragment>', '');

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      #include <opaque_fragment>
      mediump float outAlpha = clamp(uMatDiffuse.a * diffuseColor.a * uMatTexCoef.a, 0.0, 1.0);
      ${transparent ? 'if (outAlpha < 0.01) discard;' : 'if (outAlpha < 0.02) discard;'}

      mediump vec3 diffTint = mix(
        uMatHasMap > 0.5 ? vec3(1.0) : uMatDiffuse.rgb,
        uMatDiffuse.rgb,
        clamp(uStageALDiffuseMix, 0.0, 1.5)
      );
      mediump vec3 baseAlbedo = diffuseColor.rgb * diffTint * uMatTexCoef.rgb;

      mediump float nSq = dot(normal, normal);
      mediump vec3 N = nSq > 1e-6 ? normal * inversesqrt(nSq) : vec3(0.0, 0.0, 1.0);
      mediump float vSq = dot(vViewPosition, vViewPosition);
      mediump vec3 V = vSq > 1e-6 ? vViewPosition * inversesqrt(vSq) : vec3(0.0, 0.0, 1.0);
      mediump vec3 L = uStageLightDirView;
      mediump vec3 rawH = L + V;
      mediump float hSq = dot(rawH, rawH);
      mediump vec3 H = hSq > 1e-6 ? rawH * inversesqrt(hSq) : V;

      mediump vec3 sphereAdd = vec3(0.0);
      if (uMatSphereMode > 0.5 && uStageALSphereStrength > 0.001) {
        mediump vec2 spUv = clamp(vec2(N.x * 0.5 + 0.5, 0.5 - N.y * 0.5), 0.002, 0.998);
        mediump vec3 spCol = texture2D(uMatSphereMap, spUv).rgb * uMatSphereCoef.rgb;
        if (uMatSphereMode < 1.5) {
          baseAlbedo = mix(baseAlbedo, baseAlbedo * spCol, clamp(uStageALSphereStrength, 0.0, 1.5));
        } else {
          sphereAdd = spCol * uStageALSphereStrength;
        }
      }

      mediump float NdotL = dot(N, L);
      mediump float shadowCurve = clamp(NdotL * 0.5 + 0.5, 0.0, 1.0);
      mediump float lit = mix(shadowCurve, 1.0, clamp(uStageALToonLift, 0.0, 1.0));
      mediump vec3 ambCol = uMatAmbient * uStageALAmbientBoost;

      mediump float preserveMix = clamp(uStagePreserveColor * uStageNeutralBalance, 0.0, 1.0);
      mediump vec3 keyCol = mix(uStageLightColor, vec3(1.0), preserveMix);
      mediump vec3 ambFill = mix(ambCol * 0.62, max(ambCol * 0.72, vec3(0.24 * clamp(uStageNeutralBalance, 0.0, 1.5))), uStagePreserveColor);

      mediump vec3 directCol = baseAlbedo * (ambFill + keyCol * mix(0.62, 1.0, lit) * 0.86) + sphereAdd;

      // PC MMD AutoLuminous standard: specularPower > threshold emits HDR radiance
      mediump float alDelta = max(0.0, uMatSpecPower - uStageALPowerThreshold);
      mediump float alPowerWeight = (uMatSpecPower > (uStageALPowerThreshold + 0.05))
        ? clamp(pow(max(0.02, alDelta / 10.0), uStageALPowerCurve), 0.35, 4.0)
        : 0.0;
      mediump float fallbackAL = (uStageALFallbackNeon > 0.5 && uMatNeonHint > 0.5 && alPowerWeight < 0.01) ? 0.65 : 0.0;

      if (alPowerWeight < 0.01 && uMatSpecPower > 0.5) {
        mediump float specTerm = pow(max(dot(N, H), 0.0), clamp(uMatSpecPower, 1.0, 96.0));
        directCol += uMatSpecular * keyCol * specTerm * 0.42;
      }

      // Soft standard .x / .pmx self-illumination preserves authored colors without HDR bloom blowout
      mediump float emMax = max(uMatEmissive.r, max(uMatEmissive.g, uMatEmissive.b));
      if (emMax > 0.005) {
        mediump vec3 softEmBase = uMatEmissive * (uMatHasMap > 0.5 ? max(diffuseColor.rgb, vec3(0.45)) : vec3(1.0));
        directCol += softEmBase * clamp(uStageXEmissiveFidelity, 0.0, 1.5) * 0.68;
      }

      mediump vec3 alEmission = vec3(0.0);
      if (uStageALEnabled > 0.5 && (alPowerWeight > 0.005 || fallbackAL > 0.005)) {
        mediump vec3 glowBase = max(baseAlbedo + ambCol * 0.38, uMatEmissive * (uMatHasMap > 0.5 ? diffuseColor.rgb : vec3(1.0)));
        mediump float gLuma = dot(glowBase, vec3(0.2126, 0.7152, 0.0722));
        mediump vec3 satGlow = max(vec3(0.0), mix(vec3(gLuma), glowBase, uStageALSaturation));
        alEmission += satGlow * (alPowerWeight + fallbackAL) * uStageALIntensity;
      }

      gl_FragColor.rgb = directCol * uStageALExposure + alEmission;
      ${transparent ? 'gl_FragColor.a = outAlpha;' : 'gl_FragColor.a = 1.0;'}
      `
    );
  };

  return mat;
}

export function upgradeObjectForStageAutoLuminous(
  root: THREE.Object3D,
  stageUniforms: StageShaderUniforms
): PMXMaterialMeta[] {
  const metas: PMXMaterialMeta[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const oldMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = oldMats.map((srcMat, idx) => {
      if (srcMat.userData?.isStageMaterial) {
        const exMeta = srcMat.userData.baseMaterialMeta as PMXMaterialMeta | undefined;
        if (exMeta) metas.push(exMeta);
        return srcMat;
      }
      const std = srcMat as THREE.MeshStandardMaterial & { specular?: THREE.Color; shininess?: number };
      const col = std.color ? std.color.clone() : new THREE.Color(1, 1, 1);
      const em = std.emissive ? std.emissive.clone() : new THREE.Color(0, 0, 0);
      const emInt = typeof std.emissiveIntensity === 'number' ? std.emissiveIntensity : 1.0;
      em.multiplyScalar(emInt);
      const name = std.name || mesh.name || `StagePart_${metas.length + idx + 1}`;
      const neonHint = detectStageNeonHint(name) || Math.max(em.r, em.g, em.b) > 0.15;
      const specPower = Math.max(em.r, em.g, em.b) > 0.15 ? 110 : typeof std.shininess === 'number' ? std.shininess : 12;
      const meta: PMXMaterialMeta = {
        index: metas.length,
        name,
        diffuse: [col.r, col.g, col.b, typeof std.opacity === 'number' ? std.opacity : 1.0],
        specular: std.specular ? [std.specular.r, std.specular.g, std.specular.b] : [0.25, 0.25, 0.25],
        specularPower: specPower,
        ambient: [col.r * 0.45, col.g * 0.45, col.b * 0.45],
        edgeColor: [0, 0, 0, 0],
        edgeSize: 0,
        sphereMode: 0,
        hasTexture: Boolean(std.map),
        hasSphereMap: false,
        isAutoLuminous: specPower > 100,
        hasNeonHint: neonHint,
        emissive: [em.r, em.g, em.b],
      };
      metas.push(meta);
      const upgraded = createStageShaderMaterial(
        meta,
        std.map || null,
        null,
        Boolean(std.transparent) || meta.diffuse[3] < 0.99,
        typeof std.alphaTest === 'number' ? std.alphaTest : 0.0,
        std.side ?? THREE.FrontSide,
        stageUniforms
      );
      srcMat.dispose();
      return upgraded;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
  });
  return metas;
}

