export const SHADER_PACK_TYPES_TS = `import * as THREE from 'three';

export type ShaderId =
  | 'metallic'
  | 'toon'
  | 'simple_anime'
  | 'dlss5'
  | 'ue5_pbr'
  | 'bodycam'
  | 'wet_clearcoat'
  | 'rtx_studio';

export interface ShaderPresetInfo {
  id: ShaderId;
  name: string;
  badge: string;
  summary: string;
  swatch: string;
  realistic?: boolean;
}

export interface ShaderParams {
  saturation: number;
  contrast: number;
  lightAzimuth: number;
  lightElevation: number;     // 10 to 85 degrees light height
  keyLightTint: string;       // Hex tint for key studio light
  rimIntensity: number;
  glossiness: number;
  specularIntensity: number;
  // Metallic Shader settings
  metallic: number;
  // Toon Shader settings
  toonSteps: number;          // 2 to 5 cel bands
  toonSoftness: number;       // 0.01 to 0.25 band edge feather
  shadowDepth: number;        // shadow tint / darkness
  // Simple Anime Shader settings
  animeWarmth: number;        // 0.0 to 1.5 warm skin/fill lift
  animeHairSpec: number;      // 0.0 to 1.8 anime specular ribbon
  // DLSS5 Shader settings
  dlssSharpness: number;      // 0.0 to 1.5 micro-detail clarity
  dlssClarity: number;        // 0.0 to 1.5 local contrast & crispness
  dlssSkinGlow: number;       // 0.0 to 1.5 subtle SSS & polish
  // Realistic PBR / Ray / Skin / Bodycam Shader settings
  sssStrength: number;        // 0.0 to 1.8 subsurface scatter bleed
  clearcoat: number;          // 0.0 to 1.5 dual-layer clearcoat / wet sheen
  aoStrength: number;         // 0.0 to 1.5 micro-cavity ambient occlusion
  exposure: number;           // 0.55 to 1.65 linear HDR exposure
  bodycamBeam: number;        // 0.0 to 2.0 co-axial chest-mounted light beam
  bodycamGrit: number;        // 0.0 to 1.5 micro-surface grit & edge relief
  bodycamGrain: number;       // 0.0 to 1.5 shadow-weighted CMOS ISO sensor grain
}

export type LightPresetTint = 'warm' | 'daylight' | 'cyan' | 'magenta' | 'sunset';

export type StageBackdrop =
  | 'idol_concert'
  | 'cyberpunk_arena'
  | 'sakura_shrine'
  | 'obsidian'
  | 'studio_grid'
  | 'midnight_cyclorama'
  | 'transparent_dark';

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
  boobSize: number;
  boobProjection?: number;
  boobSpacing?: number;
  boobDrop?: number;
  chestUpperCutoff?: number;
  assSize: number;
  assLift?: number;
  waistSize?: number;
  hipWidth?: number;
  thighSize: number;
  outfitClearance?: number;
  hideInnerBody?: boolean;
}

export interface ModelPartInfo {
  id: string;
  materialIndex: number;
  meshIndex: number;
  rawName: string;
  name: string;
  category: 'clothing' | 'hair' | 'accessory' | 'body' | 'face';
  visible: boolean;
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

export interface LoadedMMDModel {
  id: string;
  name: string;
  source: 'builtin' | 'pmx' | 'pmd';
  builtinVariant?: 'aria_idol' | 'luna_cyber';
  cacheId?: string;
  root: THREE.Group;
  skinnedMeshes: THREE.SkinnedMesh[];
  bones: THREE.Bone[];
  boneNames: string[];
  morphNames: string[];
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
  originalMaterials: Map<
    THREE.Material,
    {
      color: THREE.Color;
      map: THREE.Texture | null;
      emissive: THREE.Color;
      transparent: boolean;
      opacity: number;
      alphaTest: number;
      side: THREE.Side;
      roughness: number;
      metalness: number;
    }
  >;
}

export type UiThemePresetId =
  | 'cyber_neon'
  | 'crystal_clear'
  | 'obsidian_glass'
  | 'sakura_glow'
  | 'stealth_minimal';

export interface UiHudSettings {
  presetId: UiThemePresetId;
  textColor: string;
  accentColor: string;
  secondaryColor: string;
  textGlow: number;
  textShadowDepth: number;
  neonStrength: number;
  panelBgOpacity: number;
  panelBgColor: string;
  panelBlur: number;
  borderOpacity: number;
  panelRadius: number;
  hudScale: number;
  floatingPauseOpacity: number;
  neonPulseEnabled: boolean;
  neonPulseSpeed: number;
  showTopStats: boolean;
}
`;

export const SHADER_PACK_ENGINE_HOOK_TS = `import * as THREE from 'three';
import { LoadedMMDModel, ShaderId, ShaderParams } from '../types';
import {
  applyShaderPresetToModel,
  createGlobalShaderUniforms,
  DEFAULT_PER_SHADER_PARAMS,
  JiggleShaderUniforms,
} from './ShaderLibrary';

export interface ShaderBoundSlot {
  model: LoadedMMDModel;
  uniforms: JiggleShaderUniforms;
}

/**
 * Minimal standalone 3D Engine hook for the MMD Studio Shaders pack.
 * Drop into any Three.js render loop to bind materials, update presets,
 * position the studio key light, and sync per-frame view-space light direction.
 */
export class ShaderEngineController {
  shaderId: ShaderId = 'ue5_pbr';
  shaderParams: ShaderParams = { ...DEFAULT_PER_SHADER_PARAMS.ue5_pbr };

  createUniforms(): JiggleShaderUniforms {
    return createGlobalShaderUniforms();
  }

  applyShader(
    slots: ShaderBoundSlot[],
    keyLight: THREE.DirectionalLight,
    camera: THREE.Camera,
    id: ShaderId,
    params: ShaderParams
  ): void {
    this.shaderId = id;
    this.shaderParams = params;

    const azRad = THREE.MathUtils.degToRad(params.lightAzimuth);
    const elRad = THREE.MathUtils.degToRad(params.lightElevation ?? 42);
    const rHoriz = Math.cos(elRad) * 5.2;
    keyLight.position.set(
      Math.sin(azRad) * rHoriz,
      Math.max(0.6, Math.sin(elRad) * 5.8),
      Math.cos(azRad) * rHoriz
    );
    keyLight.color.set(params.keyLightTint || '#fff5ea');

    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      applyShaderPresetToModel(slot.model, id, params, slot.uniforms);
      slot.uniforms.uLightDirView.value
        .copy(slot.uniforms.uLightDir.value)
        .transformDirection(camera.matrixWorldInverse)
        .normalize();
    }
  }

  /**
   * Call once per animation frame before renderer.render(scene, camera)
   * so camera-space BRDF/SSS/toon lighting and animated CMOS noise stay in sync.
   */
  syncPerFrame(
    slots: ShaderBoundSlot[],
    camera: THREE.Camera,
    elapsedSeconds: number
  ): void {
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

    for (let i = 0; i < slots.length; i++) {
      const u = slots[i].uniforms;
      u.uTime.value = elapsedSeconds;
      u.uLightDirView.value
        .copy(u.uLightDir.value)
        .transformDirection(camera.matrixWorldInverse);
      if (u.uLightDirView.value.lengthSq() > 1e-6) {
        u.uLightDirView.value.normalize();
      } else {
        u.uLightDirView.value.set(0.4, 0.7, 0.6).normalize();
      }
    }
  }
}
`;

export const SHADER_PACK_CSS = `:root {
  --ui-text-color: #f4feff;
  --ui-accent-color: #18ffff;
  --ui-accent-rgb: 24, 255, 255;
  --ui-secondary-color: #ff4fd8;
  --ui-secondary-rgb: 255, 79, 216;
  --ui-text-shadow: 1;
}

.font-mono-tabular {
  font-variant-numeric: tabular-nums;
}

.neon-ui {
  color: var(--ui-text-color);
  text-shadow: 0 1px 0 rgba(0, 0, 0, calc(0.95 * min(1, var(--ui-text-shadow))));
}

.neon-cyan {
  color: var(--ui-accent-color);
  text-shadow: 0 1px 0 rgba(0, 0, 0, calc(0.95 * min(1, var(--ui-text-shadow))));
}

.neon-pink {
  color: var(--ui-secondary-color);
  text-shadow: 0 1px 0 rgba(0, 0, 0, calc(0.95 * min(1, var(--ui-text-shadow))));
}

.neon-amber {
  color: #ffe135;
  text-shadow: 0 1px 0 rgba(0, 0, 0, calc(0.95 * min(1, var(--ui-text-shadow))));
}

.neon-green {
  color: #00ffaa;
  text-shadow: 0 1px 0 rgba(0, 0, 0, calc(0.95 * min(1, var(--ui-text-shadow))));
}

.studio-hscroll {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.studio-hscroll::-webkit-scrollbar {
  display: none;
}
`;

export const SHADER_PACK_ASSETS_README = `Assets Note — [SHADERS] Feature Pack
====================================
All 8 shaders (UE5 PBR, Bodycam FPS, Wet Clearcoat, RTX GI Studio, Metallic,
Toon Cel, Simple Anime, DLSS5) synthesize lighting, micro-cavity AO, dome IBL
softboxes, clearcoat, subsurface scatter, and CMOS sensor grit/grain purely in
GLSL fragment/vertex code.

Zero external image, LUT, or environment HDR texture files are required.
Model diffuse maps passed into createMMDShaderMaterial(..., map, ...) are
read dynamically from your loaded 3D model materials.
`;

export const SHADER_PACK_FEATURE_MANIFEST_MD = `# Feature Manifest — [SHADERS] Standalone Feature Pack

This package contains **only** the Shader Pipeline & Shaders UI from MMD Studio, extracted as a clean, drop-in TypeScript/React/Three.js feature module.

---

## 1. Exact Dependencies & NPM Packages

| Package | Version | Purpose |
| --- | --- | --- |
| \`three\` | \`^0.187.0\` | WebGL renderer, \`MeshStandardMaterial\`, \`onBeforeCompile\` shader hooks, light & vector math |
| \`@types/three\` | \`^0.187.0\` | TypeScript definitions for Three.js |
| \`react\` | \`^19.0.1\` | UI state & memoized shader editor panel |
| \`react-dom\` | \`^19.0.1\` | React DOM bindings |
| \`lucide-react\` | \`^0.546.0\` | Icons used in \`ShadersTab\` and \`SliderRow\` |
| \`tailwindcss\` | \`^4.3.3\` | Utility classes used by \`ShadersTab\` and \`SliderRow\` |

---

## 2. Exported Files & Roles

- \`src/mmd/ShaderLibrary.ts\`
  Core shader engine: defines the 8 shader presets (\`ue5_pbr\`, \`bodycam\`, \`wet_clearcoat\`, \`rtx_studio\`, \`metallic\`, \`toon\`, \`simple_anime\`, \`dlss5\`), \`DEFAULT_PER_SHADER_PARAMS\`, \`createDefaultShaderSettingsMap()\`, \`createGlobalShaderUniforms()\`, \`createMMDShaderMaterial()\`, \`applyShaderPresetToModel()\`, \`syncAnatomyUniforms()\`, and Mali-G57 / FP16-optimized vertex & fragment GLSL kernels.
- \`src/mmd/ShaderEngineHook.ts\`
  Lightweight standalone Three.js controller (\`ShaderEngineController\`) extracted from the main stage engine. Shows how to apply shader presets, orient the directional key light from \`lightAzimuth\`/\`lightElevation\`, and update \`uTime\` + view-space \`uLightDirView\` each frame.
- \`src/components/dock/ShadersTab.tsx\`
  React UI panel displaying the horizontal shader preset selector, stage backdrop/grid/axes/shadow/fog toggles, studio key light tint swatches, slider lock toggle, reset button, and per-shader parameter sliders.
- \`src/components/dock/SliderRow.tsx\`
  Touch-safe custom range slider with reset button and drag guard used by \`ShadersTab\`.
- \`src/mmd/UiTheme.ts\`
  Provides \`setUiSliderDragging\` required by \`SliderRow.tsx\` plus optional CSS variable theme syncing (\`syncUiThemeEffects\`).
- \`src/types.ts\`
  Strictly scoped TypeScript interfaces and union types used by the shader system (\`ShaderId\`, \`ShaderParams\`, \`ShaderPresetInfo\`, \`LightPresetTint\`, \`StageBackdrop\`, \`LoadedMMDModel\`, \`UiHudSettings\`).
- \`src/styles/shader-ui.css\`
  Minimal CSS utility classes (\`.neon-ui\`, \`.neon-cyan\`, \`.neon-pink\`, \`.neon-green\`, \`.neon-amber\`, \`.studio-hscroll\`, \`.font-mono-tabular\`) and CSS custom properties styled by \`ShadersTab\` and \`SliderRow\`.
- \`assets/README.md\`
  Confirms all shaders are 100% procedural GLSL with no external PNG/HDR texture assets required.

---

## 3. State & Props Expected

### App / Engine State
\`\`\`ts
const [shaderId, setShaderId] = useState<ShaderId>('ue5_pbr');
const [shaderSettings, setShaderSettings] = useState<Record<ShaderId, ShaderParams>>(
  () => createDefaultShaderSettingsMap()
);
\`\`\`

### \`<ShadersTab />\` Props (\`ShadersTabProps\`)
- \`shaderId: ShaderId\` — Currently active preset ID.
- \`shaderParams: ShaderParams\` — Active parameters for \`shaderId\` (\`shaderSettings[shaderId]\`).
- \`backdrop: StageBackdrop\` — Current scene backdrop selector state.
- \`showGrid\`, \`showAxes\`, \`shadowsEnabled\`, \`fogEnabled: boolean\` — Scene toggle flags.
- \`locked: boolean\` & \`onToggleLock: () => void\` — Prevents accidental mobile scroll-drags on sliders.
- \`onSelectShader: (id: ShaderId) => void\`
- \`onShaderChange: (id: ShaderId, params: ShaderParams) => void\`
- \`onResetShader: (id: ShaderId) => void\`
- \`onBackdropChange\`, \`onToggleGrid\`, \`onToggleAxes\`, \`onToggleShadows\`, \`onToggleFog\`

---

## 4. Hooking Into Your 3D Engine & UI

1. **Create Shared Uniforms & Materials when Loading a Mesh/Model**:
   \`\`\`ts
   const uniforms = createGlobalShaderUniforms();
   const mat = createMMDShaderMaterial(
     baseColor,
     diffuseMap,
     transparent,
     opacity,
     alphaTest,
     THREE.FrontSide,
     roughness,
     metalness,
     uniforms
   );
   \`\`\`
   Assign those materials to your model meshes and store originals in \`model.originalMaterials\`.

2. **Apply Preset / Slider Updates**:
   Call \`shaderController.applyShader(slots, keyLight, camera, shaderId, params)\` (or call \`applyShaderPresetToModel(model, shaderId, params, uniforms)\` directly) whenever \`onSelectShader\`, \`onShaderChange\`, or \`onResetShader\` fires. Switching between \`ShaderId\` modes sets \`mat.userData.shaderId\` and \`mat.needsUpdate = true\` with cached GLSL program keys (\`mmd-opt-v19-<shaderId>\`).

3. **Sync Per-Frame Camera-Space Lighting**:
   Inside your \`requestAnimationFrame\` loop before \`renderer.render(scene, camera)\`, call:
   \`\`\`ts
   shaderController.syncPerFrame(slots, camera, elapsedSeconds);
   \`\`\`
   This transforms \`uLightDir\` into \`uLightDirView\` once per frame on CPU so fragment shaders skip expensive matrix inversions per pixel.

4. **Mount the UI Panel**:
   Import \`./styles/shader-ui.css\` alongside Tailwind CSS and render \`<ShadersTab ... />\` bound to your \`shaderId\` and \`shaderSettings[shaderId]\` state.
`;
