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

export const SHADER_PRESETS: ShaderPresetInfo[] = [
  {
    id: 'ue5_pbr',
    name: 'UE5 PBR',
    badge: 'Realistic · BRDF',
    summary: 'Calibrated Cook-Torrance GGX, Smith visibility, studio dome IBL & crisp cavity AO.',
    swatch: '#e2e8f0',
    realistic: true,
  },
  {
    id: 'bodycam',
    name: 'Bodycam FPS',
    badge: 'Photoreal · CMOS',
    summary: 'Co-axial chest light beam, deep CMOS shadow toe, highlight clipping, micro-grit & ISO grain.',
    swatch: '#94a3b8',
    realistic: true,
  },
  {
    id: 'wet_clearcoat',
    name: 'Wet Clearcoat',
    badge: 'Realistic · Coat',
    summary: 'Deep wet-darkened undercoat under mirror IOR 1.5 dielectric clearcoat highlights.',
    swatch: '#38bdf8',
    realistic: true,
  },
  {
    id: 'rtx_studio',
    name: 'RTX GI Studio',
    badge: 'Realistic · GI',
    summary: 'Moody sky/stage GI bounce, crevice contact AO & sharp metallic reflections.',
    swatch: '#34d399',
    realistic: true,
  },
  {
    id: 'metallic',
    name: 'Metallic',
    badge: 'PBR · Chrome',
    summary: 'GGX metallic reflections, Schlick Fresnel sheen & studio IBL.',
    swatch: '#facc15',
  },
  {
    id: 'toon',
    name: 'Toon Cel',
    badge: 'Cel · Bands',
    summary: 'Bold multi-band cel steps, readable shadow contrast & crisp ink rim.',
    swatch: '#60a5fa',
  },
  {
    id: 'simple_anime',
    name: 'Simple Anime',
    badge: 'Anime · Clean',
    summary: 'Balanced idol anime shading, warm shadow terminator & crisp hair ribbon.',
    swatch: '#f472b6',
  },
  {
    id: 'dlss5',
    name: 'DLSS5',
    badge: 'Ultra · Crisp',
    summary: 'Razor-sharp edge clarity, deep micro-contrast & focused studio highlights.',
    swatch: '#22d3ee',
  },
];

export const DEFAULT_SHADER_PARAMS: ShaderParams = {
  saturation: 1.02,
  contrast: 1.10,
  lightAzimuth: 36,
  lightElevation: 44,
  keyLightTint: '#fff5ea',
  rimIntensity: 0.34,
  glossiness: 0.60,
  specularIntensity: 1.10,
  metallic: 0.14,
  toonSteps: 3,
  toonSoftness: 0.035,
  shadowDepth: 1.15,
  animeWarmth: 0.78,
  animeHairSpec: 0.90,
  dlssSharpness: 0.92,
  dlssClarity: 0.95,
  dlssSkinGlow: 0.55,
  sssStrength: 1.05,
  clearcoat: 1.15,
  aoStrength: 1.05,
  exposure: 0.88,
  bodycamBeam: 1.15,
  bodycamGrit: 0.90,
  bodycamGrain: 0.55,
};

export const DEFAULT_PER_SHADER_PARAMS: Record<ShaderId, ShaderParams> = {
  ue5_pbr: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.02,
    contrast: 1.10,
    glossiness: 0.60,
    specularIntensity: 1.12,
    metallic: 0.12,
    rimIntensity: 0.32,
    aoStrength: 1.05,
    exposure: 0.88,
    lightAzimuth: 36,
    lightElevation: 44,
  },
  bodycam: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 0.90,
    contrast: 1.15,
    glossiness: 0.66,
    specularIntensity: 1.25,
    metallic: 0.10,
    rimIntensity: 0.24,
    aoStrength: 1.08,
    exposure: 1.02,
    bodycamBeam: 1.05,
    bodycamGrit: 0.75,
    bodycamGrain: 0.28,
    lightAzimuth: -26,
    lightElevation: 52,
    keyLightTint: '#f7f9ff',
  },
  wet_clearcoat: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.06,
    contrast: 1.14,
    glossiness: 0.86,
    specularIntensity: 1.35,
    clearcoat: 1.15,
    aoStrength: 0.95,
    rimIntensity: 0.44,
    exposure: 0.88,
    lightAzimuth: 32,
    lightElevation: 50,
    keyLightTint: '#ffffff',
  },
  rtx_studio: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.04,
    contrast: 1.12,
    glossiness: 0.72,
    specularIntensity: 1.22,
    metallic: 0.22,
    sssStrength: 0.48,
    aoStrength: 1.12,
    rimIntensity: 0.40,
    exposure: 0.90,
    lightAzimuth: 40,
    lightElevation: 42,
    keyLightTint: '#f5f8ff',
  },
  metallic: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.12,
    contrast: 1.10,
    metallic: 0.78,
    glossiness: 0.72,
    specularIntensity: 1.20,
    rimIntensity: 0.60,
    lightAzimuth: 35,
  },
  toon: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.08,
    contrast: 1.10,
    toonSteps: 3,
    toonSoftness: 0.035,
    shadowDepth: 1.15,
    glossiness: 0.62,
    specularIntensity: 0.85,
    rimIntensity: 0.45,
    lightAzimuth: 34,
  },
  simple_anime: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.06,
    contrast: 1.08,
    animeWarmth: 0.78,
    animeHairSpec: 0.90,
    glossiness: 0.56,
    specularIntensity: 0.82,
    rimIntensity: 0.34,
    lightAzimuth: 30,
  },
  dlss5: {
    ...DEFAULT_SHADER_PARAMS,
    saturation: 1.06,
    contrast: 1.14,
    dlssSharpness: 0.92,
    dlssClarity: 0.95,
    dlssSkinGlow: 0.55,
    glossiness: 0.66,
    specularIntensity: 1.10,
    rimIntensity: 0.42,
    exposure: 0.90,
    lightAzimuth: 34,
  },
};

export function createDefaultShaderSettingsMap(): Record<ShaderId, ShaderParams> {
  return {
    ue5_pbr: { ...DEFAULT_PER_SHADER_PARAMS.ue5_pbr },
    bodycam: { ...DEFAULT_PER_SHADER_PARAMS.bodycam },
    wet_clearcoat: { ...DEFAULT_PER_SHADER_PARAMS.wet_clearcoat },
    rtx_studio: { ...DEFAULT_PER_SHADER_PARAMS.rtx_studio },
    metallic: { ...DEFAULT_PER_SHADER_PARAMS.metallic },
    toon: { ...DEFAULT_PER_SHADER_PARAMS.toon },
    simple_anime: { ...DEFAULT_PER_SHADER_PARAMS.simple_anime },
    dlss5: { ...DEFAULT_PER_SHADER_PARAMS.dlss5 },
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
  uJellyWaveA: { value: THREE.Vector4 };
  uJellyWaveB: { value: THREE.Vector4 };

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
  uMetallic: { value: number };
  uGlossiness: { value: number };
  uRimIntensity: { value: number };
  uShadowDepth: { value: number };
  uSpecularIntensity: { value: number };
  uToonSteps: { value: number };
  uToonSoftness: { value: number };
  uAnimeWarmth: { value: number };
  uAnimeHairSpec: { value: number };
  uDlssSharpness: { value: number };
  uDlssClarity: { value: number };
  uDlssSkinGlow: { value: number };
  uSssStrength: { value: number };
  uClearcoat: { value: number };
  uAoStrength: { value: number };
  uExposure: { value: number };
  uBodycamBeam: { value: number };
  uBodycamGrit: { value: number };
  uBodycamGrain: { value: number };
  uKeyLightColor: { value: THREE.Color };
  uLightDir: { value: THREE.Vector3 };
  uLightDirView: { value: THREE.Vector3 };
  uMaskOutputMode: { value: number };
  uMaskBodyParts: { value: THREE.Vector2 };
  uHasActiveMorphs: { value: number };
}

export function createGlobalShaderUniforms(): JiggleShaderUniforms {
  const azRad = (DEFAULT_PER_SHADER_PARAMS.ue5_pbr.lightAzimuth * Math.PI) / 180;
  const elRad = (DEFAULT_PER_SHADER_PARAMS.ue5_pbr.lightElevation * Math.PI) / 180;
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
    uJellyWaveA: { value: new THREE.Vector4(0.0, 0.0, 1.25, 0.0) },
    uJellyWaveB: { value: new THREE.Vector4(0.0, 0.0, 0.0, 0.0) },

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

    uShaderMode: { value: 4.0 },
    uTime: { value: 0.0 },
    uSaturation: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.saturation },
    uContrast: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.contrast },
    uMetallic: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.metallic },
    uGlossiness: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.glossiness },
    uRimIntensity: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.rimIntensity },
    uShadowDepth: { value: DEFAULT_PER_SHADER_PARAMS.toon.shadowDepth },
    uSpecularIntensity: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.specularIntensity },
    uToonSteps: { value: DEFAULT_PER_SHADER_PARAMS.toon.toonSteps },
    uToonSoftness: { value: DEFAULT_PER_SHADER_PARAMS.toon.toonSoftness },
    uAnimeWarmth: { value: DEFAULT_PER_SHADER_PARAMS.simple_anime.animeWarmth },
    uAnimeHairSpec: { value: DEFAULT_PER_SHADER_PARAMS.simple_anime.animeHairSpec },
    uDlssSharpness: { value: DEFAULT_PER_SHADER_PARAMS.dlss5.dlssSharpness },
    uDlssClarity: { value: DEFAULT_PER_SHADER_PARAMS.dlss5.dlssClarity },
    uDlssSkinGlow: { value: DEFAULT_PER_SHADER_PARAMS.dlss5.dlssSkinGlow },
    uSssStrength: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.sssStrength },
    uClearcoat: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.clearcoat },
    uAoStrength: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.aoStrength },
    uExposure: { value: DEFAULT_PER_SHADER_PARAMS.ue5_pbr.exposure },
    uBodycamBeam: { value: DEFAULT_PER_SHADER_PARAMS.bodycam.bodycamBeam },
    uBodycamGrit: { value: DEFAULT_PER_SHADER_PARAMS.bodycam.bodycamGrit },
    uBodycamGrain: { value: DEFAULT_PER_SHADER_PARAMS.bodycam.bodycamGrain },
    uKeyLightColor: { value: new THREE.Color(DEFAULT_PER_SHADER_PARAMS.ue5_pbr.keyLightTint) },
    uLightDir: { value: lDir },
    uLightDirView: { value: lDir.clone() },
    uMaskOutputMode: { value: 0.0 },
    uMaskBodyParts: { value: new THREE.Vector2(0.0, 0.0) },
    uHasActiveMorphs: { value: 0.0 },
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
  metallic: 0.0,
  toon: 1.0,
  simple_anime: 2.0,
  dlss5: 3.0,
  ue5_pbr: 4.0,
  bodycam: 6.0,
  wet_clearcoat: 7.0,
  rtx_studio: 8.0,
};

function buildFragmentKernel(shaderId: ShaderId): string {
  if (shaderId === 'ue5_pbr') {
    return `
      // Calibrated UE5 Cook-Torrance PBR in linear HDR (Mali-G57 FP16 fast path)
      mediump float clNdotL = max(NdotL, 0.0);
      mediump float VdotH = max(dot(V, H), 0.0);
      mediump float effRough = clamp(0.64 - uGlossiness * 0.54, 0.05, 0.85);
      mediump float metal = clamp(uMetallic, 0.0, 1.0);
      mediump vec3 F0 = mix(vec3(0.04), albedo, metal);
      mediump vec3 F = mmdFresnel(VdotH, F0);
      mediump float D = mmdGGX(NdotH, effRough);
      mediump float Vis = mmdVisSmith(clNdotL, NdotV, effRough);
      mediump vec3 directSpec = (D * Vis) * F * (1.20 * uSpecularIntensity) * clNdotL;

      mediump vec3 kD = (vec3(1.0) - F) * (1.0 - metal);
      mediump vec3 irradiance = mix(vec3(0.11, 0.13, 0.17), vec3(0.24, 0.27, 0.32), vHemiMix);
      mediump vec3 envRefl = mmdStudioEnv(reflect(-V, N), effRough);
      mediump vec3 fresnelIBL = mmdFresnel(NdotV, F0);
      mediump float cav = mmdCavityAO(N, NdotV, uAoStrength);

      mediump vec3 directDiff = kD * albedo * (clNdotL * 0.86) * uKeyLightColor;
      mediump vec3 backLightTint = mix(vec3(0.80, 0.89, 1.0), uKeyLightColor, 0.35);
      mediump vec3 backDiff = kD * albedo * (backNdotL * 0.44) * backLightTint;
      mediump vec3 backSpec = mmdGGX(backNdotH, max(0.18, effRough)) * F * (0.28 * uSpecularIntensity) * backNdotL * backLightTint;
      mediump vec3 indirectDiff = kD * albedo * irradiance * cav;
      mediump vec3 indirectSpec = envRefl * fresnelIBL * (0.34 + uGlossiness * 0.36) * cav;
      mediump float invNV = 1.0 - NdotV;
      mediump vec3 rim = uKeyLightColor * (invNV * invNV * invNV) * uRimIntensity * 0.30;

      mediump vec3 col = (directDiff + directSpec * uKeyLightColor + backDiff + backSpec + indirectDiff + indirectSpec + rim) * uExposure;
    `;
  }

  if (shaderId === 'bodycam') {
    return `
      // Crisp Bodycam Photorealism (NO fisheye, NO blur, NO dFdx quad stalls)
      mediump float clNdotL = max(NdotL, 0.0);
      mediump float gritAo = clamp(uAoStrength * (0.65 + 0.45 * uBodycamGrit), 0.0, 1.8);
      mediump float cav = mmdCavityAO(N, NdotV, gritAo);
      mediump float beamRough = clamp(0.48 - uGlossiness * 0.38, 0.045, 0.68);

      mediump float beamCone = (NdotV * NdotV) * uBodycamBeam;
      mediump float Fbeam = mmdFresnel(NdotV, vec3(0.042)).r;
      mediump float beamSpec = mmdGGX(NdotV, beamRough) * Fbeam * (0.24 * uSpecularIntensity * uBodycamBeam);

      mediump float VdotH = max(dot(V, H), 0.0);
      mediump float F = mmdFresnel(VdotH, vec3(0.045)).r;
      mediump float dirSpec = mmdGGX(NdotH, beamRough) * mmdVisSmith(clNdotL, NdotV, beamRough) * F * (1.18 * uSpecularIntensity) * clNdotL;
      mediump vec3 envSheen = mmdStudioEnv(reflect(-V, N), beamRough) * Fbeam * (0.22 + 0.22 * uBodycamGrit) * cav;

      mediump vec3 ambCol = mix(vec3(0.075, 0.085, 0.105), vec3(0.165, 0.180, 0.205), vHemiMix);
      mediump vec3 keyCol = uKeyLightColor * (clNdotL * 0.92);
      mediump vec3 backCol = vec3(0.78, 0.86, 0.98) * (backNdotL * 0.34);
      mediump vec3 beamCol = vec3(0.98, 0.99, 1.02) * (beamCone * 0.56);
      mediump float invNV = 1.0 - NdotV;
      mediump vec3 rim = vec3(0.76, 0.84, 0.94) * (invNV * invNV * invNV) * uRimIntensity * 0.28;

      mediump vec3 col = (albedo * (keyCol + backCol + beamCol + ambCol) * cav + uKeyLightColor * dirSpec + vec3(0.98, 0.99, 1.02) * beamSpec + envSheen + rim) * uExposure;

      mediump float colLum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col * vec3(0.95, 0.99, 1.04), col * vec3(1.02, 1.01, 0.99), smoothstep(0.04, 0.35, colLum));

      mediump float grit = fract(dot(gl_FragCoord.xy + vec2(uTime * 37.0, uTime * 53.0), vec2(0.1031, 0.11369)));
      mediump float isoNoise = fract(grit * (grit + 0.317)) - 0.5;
      mediump float darkMask = 1.0 - smoothstep(0.03, 0.30, colLum);
      col = max(vec3(0.0), col + vec3(isoNoise * (0.010 * darkMask + 0.002) * uBodycamGrain));
    `;
  }

  if (shaderId === 'wet_clearcoat') {
    return `
      // Dual-Layer Dielectric Clearcoat BRDF in linear HDR (Mali-G57 FP16 fast path)
      mediump float clNdotL = max(NdotL, 0.0);
      mediump float coatStrength = clamp(uClearcoat, 0.0, 1.5);
      mediump float cav = mmdCavityAO(N, NdotV, uAoStrength);

      mediump vec3 baseIrradiance = mix(vec3(0.095, 0.11, 0.145), vec3(0.21, 0.23, 0.28), vHemiMix);
      mediump vec3 backLightTint = vec3(0.80, 0.90, 1.0);
      mediump vec3 baseDiff = albedo * (clNdotL * 0.72 * uKeyLightColor + backNdotL * 0.40 * backLightTint + baseIrradiance) * cav;
      mediump float baseSpec = mmdGGX(NdotH, 0.42) * 0.032 * smoothstep(-0.1, 0.3, NdotL);

      mediump float coatRough = mix(0.14, 0.032, clamp(coatStrength * 0.75 + uGlossiness * 0.25, 0.0, 1.0));
      mediump float VdotH = max(dot(V, H), 0.0);
      mediump float Fcoat = mmdFresnel(VdotH, vec3(0.04)).r * clamp(coatStrength, 0.0, 1.2);
      mediump float Dcoat = mmdGGX(NdotH, coatRough);
      mediump float VisCoat = mmdVisSmith(clNdotL, NdotV, coatRough);
      mediump float coatDirect = Dcoat * VisCoat * Fcoat * (1.45 * uSpecularIntensity) * clNdotL;
      mediump float backCoatSpec = mmdGGX(backNdotH, max(0.08, coatRough)) * Fcoat * (0.42 * uSpecularIntensity) * backNdotL;

      mediump vec3 refl = reflect(-V, N);
      mediump vec3 coatEnv = mmdStudioEnv(refl, coatRough);
      mediump float Fview = mmdFresnel(NdotV, vec3(0.04)).r * coatStrength;
      mediump vec3 coatRefl = coatEnv * Fview * 0.72;
      mediump float invNV = 1.0 - NdotV;
      mediump vec3 rim = vec3(0.78, 0.94, 1.0) * (invNV * invNV * invNV) * uRimIntensity * 0.42 * coatStrength;

      mediump vec3 wetBase = baseDiff * (1.0 - Fview * 0.52) + baseDiff * albedo * 0.16 * coatStrength;
      mediump vec3 col = (wetBase + albedo * baseSpec + uKeyLightColor * coatDirect + backLightTint * backCoatSpec + coatRefl + rim) * uExposure;
    `;
  }

  if (shaderId === 'rtx_studio') {
    return `
      // RTX GI Studio in linear HDR (Mali-G57 FP16 fast path)
      mediump float clNdotL = max(NdotL, 0.0);
      mediump float cav = mmdCavityAO(N, NdotV, uAoStrength);
      mediump float effRough = clamp(0.54 - uGlossiness * 0.48, 0.04, 0.78);
      mediump float metal = clamp(uMetallic * 0.55, 0.0, 0.95);
      mediump vec3 F0 = mix(vec3(0.042), albedo, metal);
      mediump float VdotH = max(dot(V, H), 0.0);
      mediump vec3 F = mmdFresnel(VdotH, F0);
      mediump float D = mmdGGX(NdotH, effRough);
      mediump float Vis = mmdVisSmith(clNdotL, NdotV, effRough);

      mediump float upMix = vHemiMix;
      mediump float downBounce = clamp(1.0 - upMix * 1.45, 0.0, 1.0);
      mediump vec3 skyGI = mix(vec3(0.10, 0.125, 0.175), vec3(0.24, 0.27, 0.33), upMix);
      mediump vec3 floorGI = vec3(0.115, 0.08, 0.165) * downBounce * (0.45 + 0.55 * clamp(uSssStrength * 0.6, 0.2, 1.0));
      mediump vec3 totalGI = (skyGI + floorGI) * cav;

      mediump vec3 envRefl = mmdStudioEnv(reflect(-V, N), effRough);
      mediump vec3 fresnelIBL = mmdFresnel(NdotV, F0);
      mediump vec3 kD = (vec3(1.0) - F) * (1.0 - metal);

      mediump vec3 direct = kD * albedo * (clNdotL * 0.90) * uKeyLightColor + (D * Vis) * F * (1.3 * uSpecularIntensity) * uKeyLightColor * clNdotL;
      mediump vec3 backLightTint = mix(vec3(0.78, 0.88, 1.0), uKeyLightColor, 0.3);
      mediump vec3 backFill = kD * albedo * (backNdotL * 0.45) * backLightTint + mmdGGX(backNdotH, max(0.16, effRough)) * F * (0.30 * uSpecularIntensity) * backLightTint * backNdotL;
      mediump vec3 indirect = kD * albedo * totalGI + envRefl * fresnelIBL * (0.40 + uGlossiness * 0.42) * cav;
      mediump float invNV = 1.0 - NdotV;
      mediump vec3 rim = mix(vec3(0.55, 0.88, 1.0), uKeyLightColor, 0.35) * (invNV * invNV * invNV) * uRimIntensity * 0.34;

      mediump vec3 col = (direct + backFill + indirect + rim) * uExposure;
    `;
  }

  if (shaderId === 'metallic') {
    return `
      mediump float wrap = clamp((NdotL + 0.28) * 0.78125, 0.0, 1.0);
      mediump float studioWrap = max(wrap, backNdotL * 0.56);
      mediump float D = mmdGGX(NdotH, max(0.06, rough * 0.72));
      mediump float baseF0 = mix(0.04, 0.92, uMetallic);
      mediump float oneMinusVdotH = 1.0 - clamp(dot(V, H), 0.0, 1.0);
      mediump float v2 = oneMinusVdotH * oneMinusVdotH;
      mediump float v5 = v2 * v2 * oneMinusVdotH;
      mediump float F = baseF0 + (1.0 - baseF0) * v5;
      mediump float spec = min(2.8, D * F * 0.34) * uSpecularIntensity * smoothstep(-0.15, 0.3, NdotL);
      mediump float backSpec = min(1.6, mmdGGX(backNdotH, max(0.10, rough * 0.78)) * F * 0.24) * uSpecularIntensity * backNdotL;

      mediump vec3 refl = reflect(-V, N);
      mediump float horizon = smoothstep(-0.25, 0.80, refl.y);
      mediump float studioBand = smoothstep(0.15, 0.65, abs(refl.x));
      mediump vec3 studioEnv = mix(vec3(0.20, 0.24, 0.33), vec3(1.12, 1.04, 0.96), horizon) + vec3(0.16, 0.18, 0.22) * studioBand * horizon;
      mediump vec3 metalTint = mix(vec3(1.0), albedo * 1.16, uMetallic * 0.78);
      mediump vec3 pbrMix = albedo * (0.26 + 0.88 * studioWrap) * mix(vec3(1.0), studioEnv, 0.32 + uMetallic * 0.45);
      mediump float invNV = 1.0 - NdotV;
      mediump float fresnel = invNV * invNV * invNV;
      mediump vec3 rim = metalTint * fresnel * (0.24 + uRimIntensity * 0.78);
      mediump vec3 col = pbrMix + metalTint * (spec + backSpec) + rim;
    `;
  }

  if (shaderId === 'toon') {
    return `
      mediump float steps = max(2.0, floor(uToonSteps + 0.5));
      mediump float lit = clamp(max(NdotL * 0.5 + 0.5, 0.26 + backNdotL * 0.48), 0.0, 1.0);
      mediump float scaled = lit * steps;
      mediump float bandIdx = floor(scaled);
      mediump float frac = scaled - bandIdx;
      mediump float soft = clamp(uToonSoftness, 0.015, 0.25);
      mediump float celT = (bandIdx + smoothstep(0.5 - soft, 0.5 + soft, frac)) / steps;

      mediump vec3 shadowTint = mix(vec3(0.38, 0.36, 0.50), vec3(0.50, 0.35, 0.37), clamp(uShadowDepth - 0.7, 0.0, 1.0));
      mediump vec3 shadowCol = albedo * shadowTint * clamp(1.38 - uShadowDepth * 0.34, 0.58, 1.1);
      mediump vec3 litCol = albedo * 0.88 * uKeyLightColor;
      mediump vec3 col = mix(shadowCol, litCol, celT);

      mediump float specThresh = 0.88 - uGlossiness * 0.24;
      mediump float celSpec = smoothstep(specThresh - 0.04, specThresh + 0.04, NdotH) * smoothstep(0.05, 0.35, NdotL);
      mediump float celBackSpec = smoothstep(specThresh - 0.02, specThresh + 0.05, backNdotH) * smoothstep(0.2, 0.6, backNdotL) * 0.55;
      col += albedo * (celSpec + celBackSpec) * 0.26 * uSpecularIntensity;

      mediump float celRim = smoothstep(0.58, 0.68, 1.0 - NdotV) * smoothstep(-0.6, 0.4, max(NdotL, backNdotL * 0.85));
      col += albedo * 0.32 * celRim * uRimIntensity;
    `;
  }

  if (shaderId === 'simple_anime') {
    return `
      mediump float animeWrap = clamp(max((NdotL + 0.36) * 0.7353, backNdotL * 0.52), 0.0, 1.0);
      mediump float bandLift = smoothstep(0.22, 0.52, animeWrap);
      mediump vec3 warmShadow = mix(vec3(0.36, 0.34, 0.45), vec3(0.54, 0.42, 0.45), clamp(uAnimeWarmth * 0.65, 0.0, 1.0));
      mediump vec3 animeBase = mix(albedo * warmShadow, albedo * 0.86 * uKeyLightColor, bandLift);

      mediump vec3 hemiLift = mix(vec3(0.05, 0.048, 0.065), vec3(0.10, 0.09, 0.095), vHemiMix) * uAnimeWarmth;
      mediump vec3 rawT = cross(N, vec3(0.0, 1.0, 0.001));
      mediump vec3 T = length(rawT) > 1e-5 ? normalize(rawT) : vec3(1.0, 0.0, 0.0);
      mediump float TdotH = dot(T, H);
      mediump float sinTHSq = max(0.0, 1.0 - TdotH * TdotH);
      mediump float s4 = sinTHSq * sinTHSq;
      mediump float s8 = s4 * s4;
      mediump float aniso = mix(s8, s8 * s8, clamp(uGlossiness, 0.0, 1.0));
      mediump float ndh2 = NdotH * NdotH;
      mediump float bndh2 = backNdotH * backNdotH;
      mediump float softSpec = smoothstep(0.45, 0.85, aniso) * (ndh2 * ndh2 * ndh2 + bndh2 * bndh2 * bndh2 * 0.45) * 0.24 * uAnimeHairSpec * uSpecularIntensity;
      mediump float invNV = 1.0 - NdotV;
      mediump vec3 animeRim = vec3(1.0, 0.90, 0.92) * (invNV * invNV * invNV) * uRimIntensity * 0.34;

      mediump vec3 col = animeBase + albedo * hemiLift + vec3(1.0, 0.97, 0.95) * softSpec + animeRim;
    `;
  }

  // Default: DLSS5 Shader (FP16 fast clarity without dFdx/dFdy quad-thread stalls or pow)
  return `
    mediump float lumaAl = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
    mediump float edgePunch = clamp((1.0 - NdotV) * 0.32 * uDlssSharpness, 0.0, 0.26);
    mediump vec3 sharpAlbedo = max(vec3(0.0), albedo * (1.0 + edgePunch * 0.65) + (albedo - vec3(lumaAl)) * (0.20 * uDlssSharpness));

    mediump float wrapDiff = clamp(max((NdotL + 0.18) * 0.84745, backNdotL * 0.54), 0.0, 1.0);
    mediump float clarMix = clamp(uDlssClarity * 0.65, 0.0, 1.0);
    mediump float shadowCurve = mix(wrapDiff, wrapDiff * wrapDiff, 0.32 * clarMix);

    mediump float termArg = (NdotL + 0.04) * 2.8;
    mediump float termGlow = exp2(-termArg * termArg * 1.442695) * (1.0 - NdotV * 0.3);
    mediump vec3 sssTint = vec3(0.90, 0.26, 0.16) * termGlow * uDlssSkinGlow * 0.24;
    mediump vec3 studioFill = mix(vec3(0.10, 0.115, 0.145), vec3(0.20, 0.22, 0.26), vHemiMix);

    mediump float specSharp = mmdGGX(NdotH, max(0.065, rough * 0.60)) * 0.034;
    mediump float nh4 = NdotH * NdotH * NdotH * NdotH;
    mediump float nh16 = nh4 * nh4 * nh4 * nh4;
    mediump float specSheen = nh16 * (NdotH * NdotH) * 0.075;
    mediump float dlssSpec = (specSharp + specSheen) * uSpecularIntensity * smoothstep(-0.10, 0.3, NdotL);
    mediump float dlssBackSpec = mmdGGX(backNdotH, max(0.10, rough * 0.72)) * 0.024 * uSpecularIntensity * backNdotL;

    mediump float cav = mmdCavityAO(N, NdotV, 0.85 + 0.35 * clarMix);
    mediump float invNV = 1.0 - NdotV;
    mediump float fresnel = invNV * invNV * invNV;
    mediump vec3 dlssRim = vec3(0.72, 0.88, 1.0) * fresnel * uRimIntensity * (0.30 + 0.20 * uDlssClarity);

    mediump vec3 col = sharpAlbedo * (studioFill + uKeyLightColor * shadowCurve * 0.82 + sssTint) * cav;
    col += uKeyLightColor * dlssSpec + vec3(0.84, 0.92, 1.0) * dlssBackSpec + dlssRim;
    mediump float cl = mix(1.0, 1.18, clarMix);
    col = max(col * 0.45, (col - 0.12) * cl + 0.12) * uExposure;
  `;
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

  mat.userData.shaderId = 'ue5_pbr' as ShaderId;
  mat.userData.hasMorphTargets = true;
  mat.userData.inTorsoZone = true;
  mat.userData.sculptActive = false;
  mat.userData.scopeMaskVariant = false;
  mat.customProgramCacheKey = () => {
    const sid = (mat.userData.shaderId as ShaderId) || 'ue5_pbr';
    const m = mat.userData.hasMorphTargets !== false ? 1 : 0;
    const t = mat.userData.inTorsoZone !== false ? 1 : 0;
    const s = t && mat.userData.sculptActive === true ? 1 : 0;
    const k = mat.userData.scopeMaskVariant === true ? 1 : 0;
    return `mmd-opt-v21-${sid}-m${m}-t${t}-s${s}-k${k}`;
  };

  mat.onBeforeCompile = (shader) => {
    const activeShaderId: ShaderId = (mat.userData.shaderId as ShaderId) || 'ue5_pbr';
    const hasMorph = mat.userData.hasMorphTargets !== false;
    const inTorso = mat.userData.inTorsoZone !== false;
    const sculpt = mat.userData.sculptActive === true;
    const scopeMask = mat.userData.scopeMaskVariant === true;
    const emitSculpt = inTorso && (sculpt || scopeMask);

    shader.uniforms.uClothShell = { value: mat.userData.isCloth ? 1.0 : 0.0 };
    shader.uniforms.uOutfitClearance = uniforms.uOutfitClearance;
    shader.uniforms.uHideInnerBody = uniforms.uHideInnerBody;
    shader.uniforms.uClothesCoverActive = uniforms.uClothesCoverActive;
    shader.uniforms.uChestCenter = uniforms.uChestCenter;
    shader.uniforms.uChestOffset = uniforms.uChestOffset;
    shader.uniforms.uChestOffsetL = uniforms.uChestOffsetL;
    shader.uniforms.uChestOffsetR = uniforms.uChestOffsetR;
    shader.uniforms.uChestWaveL = uniforms.uChestWaveL;
    shader.uniforms.uChestWaveR = uniforms.uChestWaveR;
    shader.uniforms.uHipCenter = uniforms.uHipCenter;
    shader.uniforms.uHipOffset = uniforms.uHipOffset;
    shader.uniforms.uHipOffsetL = uniforms.uHipOffsetL;
    shader.uniforms.uHipOffsetR = uniforms.uHipOffsetR;
    shader.uniforms.uHipWaveL = uniforms.uHipWaveL;
    shader.uniforms.uHipWaveR = uniforms.uHipWaveR;
    shader.uniforms.uThighOffsetL = uniforms.uThighOffsetL;
    shader.uniforms.uThighOffsetR = uniforms.uThighOffsetR;
    shader.uniforms.uBellyOffset = uniforms.uBellyOffset;
    shader.uniforms.uJiggleRadius = uniforms.uJiggleRadius;
    shader.uniforms.uUseVertexChest = uniforms.uUseVertexChest;
    shader.uniforms.uUseVertexHip = uniforms.uUseVertexHip;
    shader.uniforms.uUseVertexThigh = uniforms.uUseVertexThigh;
    shader.uniforms.uUseVertexBelly = uniforms.uUseVertexBelly;
    shader.uniforms.uZZZSquashVolume = uniforms.uZZZSquashVolume;
    shader.uniforms.uJellyWaveA = uniforms.uJellyWaveA;
    shader.uniforms.uJellyWaveB = uniforms.uJellyWaveB;

    shader.uniforms.uModelHeight = uniforms.uModelHeight;
    shader.uniforms.uBoobCenter = uniforms.uBoobCenter;
    shader.uniforms.uChestMaxY = uniforms.uChestMaxY;
    shader.uniforms.uBoobSize = uniforms.uBoobSize;
    shader.uniforms.uBoobSculpt = uniforms.uBoobSculpt;
    shader.uniforms.uWaistY = uniforms.uWaistY;
    shader.uniforms.uWaistHipScale = uniforms.uWaistHipScale;
    shader.uniforms.uAssCenter = uniforms.uAssCenter;
    shader.uniforms.uAssSize = uniforms.uAssSize;
    shader.uniforms.uThighBounds = uniforms.uThighBounds;
    shader.uniforms.uThighSize = uniforms.uThighSize;

    shader.uniforms.uShaderMode = uniforms.uShaderMode;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSaturation = uniforms.uSaturation;
    shader.uniforms.uContrast = uniforms.uContrast;
    shader.uniforms.uMetallic = uniforms.uMetallic;
    shader.uniforms.uGlossiness = uniforms.uGlossiness;
    shader.uniforms.uRimIntensity = uniforms.uRimIntensity;
    shader.uniforms.uShadowDepth = uniforms.uShadowDepth;
    shader.uniforms.uSpecularIntensity = uniforms.uSpecularIntensity;
    shader.uniforms.uToonSteps = uniforms.uToonSteps;
    shader.uniforms.uToonSoftness = uniforms.uToonSoftness;
    shader.uniforms.uAnimeWarmth = uniforms.uAnimeWarmth;
    shader.uniforms.uAnimeHairSpec = uniforms.uAnimeHairSpec;
    shader.uniforms.uDlssSharpness = uniforms.uDlssSharpness;
    shader.uniforms.uDlssClarity = uniforms.uDlssClarity;
    shader.uniforms.uDlssSkinGlow = uniforms.uDlssSkinGlow;
    shader.uniforms.uSssStrength = uniforms.uSssStrength;
    shader.uniforms.uClearcoat = uniforms.uClearcoat;
    shader.uniforms.uAoStrength = uniforms.uAoStrength;
    shader.uniforms.uExposure = uniforms.uExposure;
    shader.uniforms.uBodycamBeam = uniforms.uBodycamBeam;
    shader.uniforms.uBodycamGrit = uniforms.uBodycamGrit;
    shader.uniforms.uBodycamGrain = uniforms.uBodycamGrain;
    shader.uniforms.uKeyLightColor = uniforms.uKeyLightColor;
    shader.uniforms.uLightDir = uniforms.uLightDir;
    shader.uniforms.uLightDirView = uniforms.uLightDirView;
    shader.uniforms.uMaskOutputMode = uniforms.uMaskOutputMode;
    shader.uniforms.uMaskBodyParts = uniforms.uMaskBodyParts;
    shader.uniforms.uHasActiveMorphs = uniforms.uHasActiveMorphs;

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
      uniform vec4 uJellyWaveA;
      uniform vec4 uJellyWaveB;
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
      // 2. ZZZ Hybrid Dual-Layer Deformation (Y-band + zero-offset early-outs skip ~85% of non-region vertices)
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

      // 3. Jelly Snake Physics: Smooth Slow Serpentine U-Wave & Cloth/Body Jelly Ripple
      if (uJellyWaveB.w > 0.5) {
        float jPhase = uJellyWaveA.x;
        float jClothAmp = uJellyWaveA.y;
        float jWaveLen = max(0.3, uJellyWaveA.z);
        float jSquishAmp = uJellyWaveA.w;
        float jClothRipple = uJellyWaveB.x;
        float jBend = uJellyWaveB.y;
        float jBodyRipple = uJellyWaveB.z;

        float relY = (uWaistY - transformed.y) / max(0.08, 0.36 * hScale);
        float lowerBodyT = clamp(relY, 0.0, 1.35);

        if (uClothShell > 0.5) {
          float radialDist = length(transformed.xz);
          float angleTheta = radialDist > 0.005 * hScale ? atan(transformed.x, transformed.z) : 0.0;
          float skirtEnv = smoothstep(-0.18, 0.72, lowerBodyT);
          float topEnv = smoothstep(uWaistY - 0.08 * hScale, uBoobCenter.y + 0.04 * hScale, transformed.y) * 0.42;
          float clothEnv = clamp(skirtEnv + topEnv, 0.0, 1.15);

          if (clothEnv > 0.005 && (jClothAmp > 1e-5 || jClothRipple > 1e-5)) {
            float uCurveA = sin(jPhase - relY * 2.4 * jWaveLen + angleTheta * 2.0);
            float uCurveB = cos(jPhase * 0.75 - relY * 1.9 * jWaveLen - angleTheta);
            float snakeSway = sin(jPhase - relY * 1.85 * jWaveLen);

            vec2 radialDir = radialDist > 0.012 * hScale ? transformed.xz / radialDist : vec2(0.0, 1.0);
            float radialWave = (uCurveA * 0.72 + 0.35) * (jClothAmp + jClothRipple * 0.55) * hScale * clothEnv;
            float sideSnake = (snakeSway * jBend + uCurveB * jClothRipple * 0.65) * hScale * clothEnv;
            float verticalJelly = (cos(jPhase * 1.1 - relY * 2.2 * jWaveLen) * jSquishAmp * 0.55) * hScale * clothEnv;

            transformed.x += clamp(radialDir.x * radialWave + sideSnake * 0.75, -0.085, 0.085);
            transformed.z += clamp(radialDir.y * radialWave + uCurveB * jClothAmp * 0.55 * hScale * clothEnv, -0.085, 0.085);
            transformed.y += clamp(verticalJelly, -0.045, 0.045);
          }
        } else if (jBodyRipple > 0.0002 && transformed.y > uThighBounds.z && transformed.y < uChestMaxY) {
          float softSine = sin(jPhase * 1.15 - transformed.y * (3.2 / max(0.25, hScale)));
          float softCos = cos(jPhase * 0.85 + transformed.x * (5.0 / max(0.25, hScale)));
          float torsoBand = smoothstep(uThighBounds.z, uAssCenter.y, transformed.y)
                          * (1.0 - smoothstep(uChestMaxY - 0.05 * hScale, uChestMaxY, transformed.y));
          if (torsoBand > 0.01) {
            transformed.xz += objectNormal.xz * (softSine * jBodyRipple * hScale * torsoBand);
            transformed.y += softCos * jBodyRipple * 0.45 * hScale * torsoBand;
          }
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
      uniform float uMetallic;
      uniform float uGlossiness;
      uniform float uRimIntensity;
      uniform float uShadowDepth;
      uniform float uSpecularIntensity;
      uniform float uToonSteps;
      uniform float uToonSoftness;
      uniform float uAnimeWarmth;
      uniform float uAnimeHairSpec;
      uniform float uDlssSharpness;
      uniform float uDlssClarity;
      uniform float uDlssSkinGlow;
      uniform float uSssStrength;
      uniform float uClearcoat;
      uniform float uAoStrength;
      uniform float uExposure;
      uniform float uBodycamBeam;
      uniform float uBodycamGrit;
      uniform float uBodycamGrain;
      uniform vec3 uKeyLightColor;
      uniform vec3 uLightDirView;
      uniform float uClothShell;
      uniform float uHideInnerBody;
      uniform float uMaskOutputMode;
      uniform vec2 uMaskBodyParts;
      varying float vHemiMix;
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
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      #include <opaque_fragment>
      ${maskFragBlock}
      mediump float nSq = dot(normal, normal);
      mediump vec3 N = nSq > 1e-6 ? normal * inversesqrt(nSq) : vec3(0.0, 0.0, 1.0);
      mediump float vSq = dot(vViewPosition, vViewPosition);
      mediump vec3 V = vSq > 1e-6 ? vViewPosition * inversesqrt(vSq) : vec3(0.0, 0.0, 1.0);
      // uLightDirView is already unit-normalized once per frame on CPU
      mediump vec3 L = uLightDirView;
      // Studio 3-point back/fill light opposite the key light so the back is also sculpted & well-lit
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
      mediump float rough = clamp(0.68 - uGlossiness * 0.58, 0.06, 0.88);
      ${kernelCode}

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
  const modeCode = SHADER_MODE_MAP[shaderId] ?? 4.0;

  const azRad = ((params.lightAzimuth ?? 32) * Math.PI) / 180;
  const elRad = ((params.lightElevation ?? 42) * Math.PI) / 180;
  const cosEl = Math.cos(elRad);
  uniforms.uLightDir.value.set(
    Math.sin(azRad) * cosEl,
    Math.sin(elRad),
    Math.cos(azRad) * cosEl
  ).normalize();

  uniforms.uShaderMode.value = modeCode;
  uniforms.uSaturation.value = params.saturation;
  uniforms.uContrast.value = params.contrast;
  uniforms.uMetallic.value = params.metallic;
  uniforms.uGlossiness.value = params.glossiness;
  uniforms.uRimIntensity.value = params.rimIntensity;
  uniforms.uShadowDepth.value = params.shadowDepth;
  uniforms.uSpecularIntensity.value = params.specularIntensity;
  uniforms.uToonSteps.value = params.toonSteps;
  uniforms.uToonSoftness.value = params.toonSoftness;
  uniforms.uAnimeWarmth.value = params.animeWarmth;
  uniforms.uAnimeHairSpec.value = params.animeHairSpec;
  uniforms.uDlssSharpness.value = params.dlssSharpness;
  uniforms.uDlssClarity.value = params.dlssClarity;
  uniforms.uDlssSkinGlow.value = params.dlssSkinGlow;
  uniforms.uSssStrength.value = params.sssStrength ?? DEFAULT_SHADER_PARAMS.sssStrength;
  uniforms.uClearcoat.value = params.clearcoat ?? DEFAULT_SHADER_PARAMS.clearcoat;
  uniforms.uAoStrength.value = params.aoStrength ?? DEFAULT_SHADER_PARAMS.aoStrength;
  uniforms.uExposure.value = params.exposure ?? DEFAULT_SHADER_PARAMS.exposure;
  uniforms.uBodycamBeam.value = params.bodycamBeam ?? DEFAULT_PER_SHADER_PARAMS.bodycam.bodycamBeam;
  uniforms.uBodycamGrit.value = params.bodycamGrit ?? DEFAULT_PER_SHADER_PARAMS.bodycam.bodycamGrit;
  uniforms.uBodycamGrain.value = params.bodycamGrain ?? DEFAULT_PER_SHADER_PARAMS.bodycam.bodycamGrain;
  uniforms.uKeyLightColor.value.set(params.keyLightTint || '#fff5ea');

  const useIBL = shaderId === 'metallic' || shaderId === 'ue5_pbr' || shaderId === 'rtx_studio';

  model.originalMaterials.forEach((orig, mat) => {
    const std = mat as THREE.MeshStandardMaterial;
    if (!std.isMeshStandardMaterial) return;

    if (std.userData.shaderId !== shaderId) {
      std.userData.shaderId = shaderId;
      std.needsUpdate = true;
    }

    if (useIBL) {
      std.metalness = Math.max(orig.metalness, params.metallic);
      std.roughness = Math.max(0.06, 0.50 - params.glossiness * 0.42);
      std.envMapIntensity = 0.0;
    } else {
      std.metalness = 0.0;
      std.roughness = Math.max(0.16, 0.64 - params.glossiness * 0.38);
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
    uStageLightDirView: { value: new THREE.Vector3(0.35, 0.72, 0.58).normalize() },
    uStageLightColor: { value: new THREE.Color(1.0, 0.96, 0.92) },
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
  mat.customProgramCacheKey = () => `mmd_stage_al_v1_${transparent ? 't' : 'o'}_${sphereMap ? 'sp' : 'no'}`;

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

      mediump vec3 directCol = baseAlbedo * (ambCol * 0.62 + uStageLightColor * lit * 0.88) + sphereAdd;

      // PC MMD AutoLuminous standard: specularPower > threshold emits HDR radiance
      mediump float alDelta = max(0.0, uMatSpecPower - uStageALPowerThreshold);
      mediump float alPowerWeight = (uMatSpecPower > (uStageALPowerThreshold + 0.05))
        ? clamp(pow(max(0.02, alDelta / 10.0), uStageALPowerCurve), 0.35, 4.0)
        : 0.0;
      mediump float fallbackAL = (uStageALFallbackNeon > 0.5 && uMatNeonHint > 0.5 && alPowerWeight < 0.01) ? 0.65 : 0.0;

      if (alPowerWeight < 0.01 && uMatSpecPower > 0.5) {
        mediump float specTerm = pow(max(dot(N, H), 0.0), clamp(uMatSpecPower, 1.0, 96.0));
        directCol += uMatSpecular * uStageLightColor * specTerm * 0.42;
      }

      mediump vec3 alEmission = vec3(0.0);
      if (uStageALEnabled > 0.5) {
        mediump vec3 glowBase = max(baseAlbedo + ambCol * 0.38, uMatEmissive * (uMatHasMap > 0.5 ? diffuseColor.rgb : vec3(1.0)));
        mediump float gLuma = dot(glowBase, vec3(0.2126, 0.7152, 0.0722));
        mediump vec3 satGlow = max(vec3(0.0), mix(vec3(gLuma), glowBase, uStageALSaturation));
        alEmission += satGlow * (alPowerWeight + fallbackAL) * uStageALIntensity;
        if (max(uMatEmissive.r, max(uMatEmissive.g, uMatEmissive.b)) > 0.005) {
          mediump vec3 eBase = uMatEmissive * (uMatHasMap > 0.5 ? max(diffuseColor.rgb, vec3(0.35)) : vec3(1.0));
          mediump float eLuma = dot(eBase, vec3(0.2126, 0.7152, 0.0722));
          mediump vec3 satEmissive = max(vec3(0.0), mix(vec3(eLuma), eBase, uStageALSaturation));
          alEmission += satEmissive * (0.45 + 0.85 * uStageALIntensity);
        }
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
      const neonHint = detectStageNeonHint(name) || Math.max(em.r, em.g, em.b) > 0.05;
      const specPower = Math.max(em.r, em.g, em.b) > 0.05 ? 110 : typeof std.shininess === 'number' ? std.shininess : 12;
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
        isAutoLuminous: specPower > 100 || Math.max(em.r, em.g, em.b) > 0.05,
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

