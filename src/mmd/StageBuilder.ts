import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import {
  CrowdSilhouetteConfig,
  LoadedMMDModel,
  ModularStageVariant,
  ParsedVMD,
  PMXMaterialMeta,
  PMXMorphDef,
  PMXUVMorphOffset,
  StageAdvancedConfig,
  StageAutoLuminousConfig,
  StageFloorReflectionConfig,
  StageFloorShape,
  StageFloorType,
  StageParticleType,
} from '../types';
import {
  ALL_STAGE_THEMES,
  DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG,
  DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG,
} from './StageThemes';
import { parsePMXOrPMD } from './PMXParser';
import { parseDirectXStage } from './DirectXLoader';
import { evalMmdBezier } from './VMDParser';
import {
  createGlobalShaderUniforms,
  createStageShaderUniforms,
  StageMaterialLocalUniforms,
  StageShaderUniforms,
  syncStageShaderUniforms,
  upgradeObjectForStageAutoLuminous,
} from './ShaderLibrary';
import type { ImportedStageAsset } from './AssetImporter';

const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpFloorColor = new THREE.Color();
const _tmpFogColor = new THREE.Color();
const _stgPosA = new THREE.Vector3();
const _stgPosB = new THREE.Vector3();
const _stgQuatA = new THREE.Quaternion();
const _stgQuatB = new THREE.Quaternion();
const _stgMorphQuat = new THREE.Quaternion();
const _proxyBoxTmp = new THREE.Box3();
const _proxyPosTmp = new THREE.Vector3();

const STAGE_PROXY_MIRROR_FILE_RE =
  /^(?:working[_ -]?floor.*|mirror(?:[_ -]?(?:al|x|dx|s|m|0?\d+|plane|quad|panel))?|reflect[_ -]?floor.*|floor[_ -]?mirror.*|床鏡.*|鏡面.*|反射床.*|作業床.*)$/i;
const STAGE_PROXY_MME_FILE_RE =
  /^(?:autoluminous.*|al\d+|al_.*|diffusion.*|excellentshadow.*|svssao.*|hgsao.*|xdof.*|powerdof.*|ikbokeh.*|iksunshaft.*|iklensghost.*|ikpolish.*|o_ssao.*|o_selfoverlay.*|o_diffusion.*|o_likehdr.*|o_bleachbypass.*|o_tonemap.*|cheaplens.*|postmovie.*|postrimlighting.*|posthatching.*|motionblur.*|kirakira.*|worldsnow.*|snowcovor.*|lightbloom.*|objectluminous.*|screentex.*|ray[-_ ]?controller.*|ray[-_ ]?mmd.*|shadowdummy.*|cameraframe.*|(?:.*[_-])?dummy(?:[_-]?(?:\d+|box|plane|mesh|floor|pos|bone))?|(?:.*[_-])?controller(?:[_-]?\d+)?|ダミー.*|カメラ枠.*|影ダミー.*|コントローラ.*)$/i;
const STAGE_MIRROR_MAT_NAME_RE =
  /working[_ -]?floor|reflect[_ -]?floor|floor[_ -]?mirror|\bmirror\b|鏡面|床鏡|作業床|反射床/i;
const STAGE_DUMMY_MAT_NAME_RE =
  /(?:^|[_-])dummy(?:[_-]?(?:\d+|box|plane|mesh|floor|pos|bone))?$|shadowdummy|cameraframe|effectbox|guideline|collision|collider|ダミー|当たり判定|カメラ枠|影ダミー|非表示/i;
const STAGE_KEEP_FLOOR_MAT_RE =
  /floor|stage|ground|tile|rug|carpet|platform|床|ステージ|地面|舞台/i;

function stripStem(name: string): string {
  const base = (name.replace(/\\+/g, '/').split('/').pop() || '').normalize('NFKC');
  return base.replace(/\.[^.]+$/, '').trim();
}

const WORKING_FLOOR_REFLECTOR_SHADER = {
  name: 'WorkingFloorReflectorShader',
  uniforms: {
    color: { value: new THREE.Color(0xffffff) },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: new THREE.Matrix4() },
    uOpacity: { value: 0.36 },
    uFresnelPower: { value: 1.35 },
    uHeightFade: { value: 1.65 },
    uBlurRadius: { value: 0.65 },
    uBrightness: { value: 1.05 },
    uSaturation: { value: 1.05 },
    uRadius: { value: 12.0 },
    uEdgeFeather: { value: 0.24 },
    uTexelSize: { value: new THREE.Vector2(1 / 256, 1 / 256) },
    uFocusXZ: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorldPos;
    varying vec2 vLocalPos;

    #include <common>
    #include <logdepthbuf_pars_vertex>

    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vLocalPos = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    precision mediump float;
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uOpacity;
    uniform float uFresnelPower;
    uniform float uHeightFade;
    uniform float uBlurRadius;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uRadius;
    uniform float uEdgeFeather;
    uniform vec2 uTexelSize;
    uniform vec2 uFocusXZ;

    varying vec4 vUv;
    varying vec3 vWorldPos;
    varying vec2 vLocalPos;

    #include <logdepthbuf_pars_fragment>

    void main() {
      #include <logdepthbuf_fragment>
      if (vUv.w <= 0.0001) discard;

      float radial = length(vLocalPos);
      float featherStart = max(0.0, 1.0 - clamp(uEdgeFeather, 0.02, 0.95));
      float edgeMask = 1.0 - smoothstep(featherStart, 1.0, radial);
      if (edgeMask <= 0.002) discard;

      vec2 projUv = vUv.xy / max(0.0001, vUv.w);
      vec4 refl;
      if (uBlurRadius > 0.02) {
        vec2 off = uTexelSize * (uBlurRadius * 1.65);
        vec4 s0 = texture2D(tDiffuse, clamp(projUv + vec2(-off.x, -off.y), 0.001, 0.999));
        vec4 s1 = texture2D(tDiffuse, clamp(projUv + vec2( off.x, -off.y), 0.001, 0.999));
        vec4 s2 = texture2D(tDiffuse, clamp(projUv + vec2(-off.x,  off.y), 0.001, 0.999));
        vec4 s3 = texture2D(tDiffuse, clamp(projUv + vec2( off.x,  off.y), 0.001, 0.999));
        refl = (s0 + s1 + s2 + s3) * 0.25;
      } else {
        refl = texture2D(tDiffuse, clamp(projUv, 0.001, 0.999));
      }

      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float ndotv = clamp(abs(viewDir.y), 0.0, 1.0);
      float fresnel = uFresnelPower > 0.01
        ? mix(0.38, 1.0, pow(1.0 - ndotv, uFresnelPower))
        : 1.0;

      float distFocus = length(vWorldPos.xz - uFocusXZ);
      float heightAtten = mix(0.28, 1.0, exp(-distFocus / max(0.4, uHeightFade * 2.4)));

      float luma = dot(refl.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 satCol = max(vec3(0.0), mix(vec3(luma), refl.rgb, uSaturation));
      vec3 outRgb = satCol * color * uBrightness;

      float outAlpha = clamp(uOpacity * edgeMask * fresnel * heightAtten * clamp(refl.a, 0.0, 1.0), 0.0, 0.96);
      if (outAlpha <= 0.003) discard;

      gl_FragColor = vec4(outRgb, outAlpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

function createFloorTypeTexture(type: StageFloorType): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  if (type === 'office') {
    ctx.fillStyle = '#3c424d';
    ctx.fillRect(0, 0, size, size);
    // Subtle woven office carpet tiles
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < size; y += 8) {
      for (let x = (y % 16 === 0 ? 0 : 4); x < size; x += 8) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  } else if (type === 'mosaic') {
    const tile = 32;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const idx = ((x / tile) + (y / tile)) % 4;
        ctx.fillStyle =
          idx === 0 ? '#dbe4f0' : idx === 1 ? '#94a3b8' : idx === 2 ? '#64748b' : '#cbd5e1';
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      }
    }
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  } else if (type === 'white') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  } else if (type === 'mirror') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.5, '#334155');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else {
    // 'grid'
    ctx.fillStyle = '#182032';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(24,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.strokeStyle = 'rgba(24,255,255,0.10)';
    ctx.lineWidth = 1;
    for (let i = 32; i < size; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createParticleTexture(type: StageParticleType): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);
  ctx.translate(s / 2, s / 2);

  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 0.48);
  glow.addColorStop(0, 'rgba(255,255,255,0.95)');
  glow.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');

  if (type === 'love') {
    ctx.fillStyle = glow;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.bezierCurveTo(-42, -2, -38, -38, -14, -34);
    ctx.bezierCurveTo(-4, -32, 0, -20, 0, -14);
    ctx.bezierCurveTo(0, -20, 4, -32, 14, -34);
    ctx.bezierCurveTo(38, -38, 42, -2, 0, 26);
    ctx.fill();
  } else if (type === 'sakura') {
    ctx.fillStyle = glow;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 5; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-14, -18, -12, -38, 0, -40);
      ctx.bezierCurveTo(12, -38, 14, -18, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  } else if (type === 'ice') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    for (let k = 0; k < 6; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -42);
      ctx.moveTo(0, -24);
      ctx.lineTo(-10, -32);
      ctx.moveTo(0, -24);
      ctx.lineTo(10, -32);
      ctx.stroke();
      ctx.restore();
    }
  } else if (type === 'fire') {
    const flame = ctx.createRadialGradient(0, 10, 4, 0, 0, 44);
    flame.addColorStop(0, 'rgba(255,255,255,1)');
    flame.addColorStop(0.5, 'rgba(255,230,190,0.78)');
    flame.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.bezierCurveTo(26, -12, 28, 22, 0, 38);
    ctx.bezierCurveTo(-28, 22, -26, -12, 0, -44);
    ctx.fill();
  } else if (type === 'star') {
    ctx.fillStyle = glow;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const r = k % 2 === 0 ? 42 : 13;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (type === 'bubble') {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(-12, -12, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 'ember'
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getPolygonSides(shape: StageFloorShape): number {
  if (shape === 'triangle') return 3;
  if (shape === 'square') return 4;
  if (shape === 'hexagon') return 6;
  if (shape === 'octagon') return 8;
  return 48; // circle
}

function buildFloorGeometry(shape: StageFloorShape, radius: number): THREE.BufferGeometry {
  const sides = getPolygonSides(shape);
  const geo = new THREE.CircleGeometry(radius, sides);
  if (shape === 'square') {
    geo.rotateZ(Math.PI / 4);
  }
  return geo;
}

export interface StageWorldBounds {
  min: THREE.Vector3;
  max: THREE.Vector3;
  center: THREE.Vector3;
  horizRadius: number;
}

export class StageBuilder {
  stageGroup = new THREE.Group();
  floorGroup = new THREE.Group();
  wallsGroup = new THREE.Group();
  ceilingGroup = new THREE.Group();
  variantDecorGroup = new THREE.Group();
  importedStageGroup = new THREE.Group();
  stageReflectorGroup = new THREE.Group();

  floorMesh: THREE.Mesh;
  private stageReflector: Reflector | null = null;
  private stageReflectorUniforms: typeof WORKING_FLOOR_REFLECTOR_SHADER.uniforms | null = null;
  private lastReflTexRes = 0;
  private reflHalfRate = true;
  private reflFrameCounter = 0;
  private reflBeforeRenderHook: (() => void) | null = null;
  private reflAfterRenderHook: (() => void) | null = null;
  private grooveFogMesh: THREE.Mesh;
  private grooveFogUniforms: {
    uTime: { value: number };
    uDensity: { value: number };
    uColorA: { value: THREE.Color };
    uColorB: { value: THREE.Color };
  };
  private outlineLines: THREE.LineSegments[] = [];
  private haloLines: THREE.LineSegments[] = [];
  private outlineMaterial: THREE.LineBasicMaterial;
  private haloMaterial: THREE.LineBasicMaterial;

  private variantPrimaryMats: THREE.MeshBasicMaterial[] = [];
  private variantSecondaryMats: THREE.MeshBasicMaterial[] = [];
  private variantBodyMats: THREE.MeshLambertMaterial[] = [];
  private variantAnimatedItems: {
    obj: THREE.Object3D;
    kind: 'spin_y' | 'halo_a' | 'halo_b' | 'crystal';
    baseY: number;
    phase: number;
  }[] = [];

  private floorTextures = new Map<StageFloorType, THREE.CanvasTexture>();
  private particleTextures = new Map<StageParticleType, THREE.CanvasTexture>();
  private particlePoints: THREE.Points;
  private particleGeometry: THREE.BufferGeometry;
  private particleMaterial: THREE.PointsMaterial;
  private particlePositions = new Float32Array(240 * 3);
  private particleSpeeds = new Float32Array(240);
  private particlePhases = new Float32Array(240);
  private particleColors = new Float32Array(240 * 3);
  private activeParticleCount = 96;
  private frameParity = 0;

  private currentVariant: ModularStageVariant = 'classic_room';
  private currentShape: StageFloorShape = 'square';
  private currentSize = 9.0;
  private currentWallHeight = 4.5;
  private currentCeilingHeight = 4.8;
  private currentReflective = 0;
  private currentFloorType: StageFloorType = 'grid';

  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;
  private stageShaderApplier = false;

  readonly stageUniforms: StageShaderUniforms = createStageShaderUniforms();
  private importedStageObj: THREE.Object3D | null = null;
  private importedStageModel: LoadedMMDModel | null = null;
  private importedStageExtraModels: LoadedMMDModel[] = [];
  private importedStageVMD: ParsedVMD | null = null;
  private importedStageBaseScale = 1.0;
  private lastAppliedStageScale = 1.0;
  private importedStageBasePos = new THREE.Vector3();
  private importedStageLocalBox = new THREE.Box3();
  private importedStageWorldBounds: StageWorldBounds = {
    min: new THREE.Vector3(),
    max: new THREE.Vector3(),
    center: new THREE.Vector3(),
    horizRadius: 5,
  };
  private importedStageKind: ImportedStageAsset['kind'] | null = null;
  private importedStageMorphOverrides = new Map<string, number>();
  private importedStageMorphWeights = new Float32Array(256);
  private importedStageBoneRestPos: THREE.Vector3[] = [];
  private importedStageBoneRestQuat: THREE.Quaternion[] = [];
  private importedStageMaterialList: THREE.Material[] = [];
  private importedStageBaseUV: Float32Array | null = null;
  private importedStageUVDirty = false;
  private importedHasALMaterials = false;
  private importedDetectedMirrorProxy = false;
  private importedMirrorLocalY: number | null = null;
  private hideMirrorProxyQuads = true;
  private lastHideMirrorProxyQuads: boolean | null = null;
  private lastStageDoubleSided: boolean | null = null;
  private importedPartCount = 0;

  constructor(isSoftwareGl: boolean, isMobileDevice = false) {
    this.isSoftwareGl = isSoftwareGl;
    this.isMobileDevice = isMobileDevice;
    this.stageGroup.name = 'AdvancedStageRoot';

    this.outlineMaterial = new THREE.LineBasicMaterial({
      color: 0x18ffff,
      transparent: true,
      opacity: 0.95,
    });

    this.haloMaterial = new THREE.LineBasicMaterial({
      color: 0x18ffff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const floorGeo = buildFloorGeometry('square', 4.5);
    const floorMat = new THREE.MeshLambertMaterial({
      color: 0x131826,
      transparent: false,
      depthWrite: true,
      opacity: 1.0,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.receiveShadow = false;
    this.floorGroup.add(this.floorMesh);

    this.grooveFogUniforms = {
      uTime: { value: 0 },
      uDensity: { value: 0.65 },
      uColorA: { value: new THREE.Color(0x18ffff) },
      uColorB: { value: new THREE.Color(0xff4fd8) },
    };

    const fogMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.grooveFogUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform float uTime;
        uniform float uDensity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r2 = dot(p, p);
          float edge = 1.0 - smoothstep(0.14, 0.96, r2);
          float w1 = sin(p.x * 3.2 + uTime * 0.55 + p.y * 1.4);
          float w2 = cos(p.y * 3.6 - uTime * 0.45 - p.x * 1.3);
          float groove = clamp(0.5 + 0.25 * (w1 + w2), 0.0, 1.0);
          float mist = (groove * groove * 0.72 + groove * 0.28) * edge;
          vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(uTime * 0.35 + p.x * 2.0 - p.y * 1.5));
          float alpha = clamp(mist * 0.42 * uDensity, 0.0, 0.68);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.grooveFogMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 9.0), fogMat);
    this.grooveFogMesh.rotation.x = -Math.PI / 2;
    this.grooveFogMesh.position.y = 0.014;
    this.stageGroup.add(this.grooveFogMesh);

    // Pooled rising twinkling particle system (up to 240 particles)
    this.particleGeometry = new THREE.BufferGeometry();
    for (let i = 0; i < 240; i++) {
      this.particlePositions[i * 3] = (Math.random() - 0.5) * 8.0;
      this.particlePositions[i * 3 + 1] = Math.random() * 4.2;
      this.particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 8.0;
      this.particleSpeeds[i] = 0.65 + Math.random() * 0.75;
      this.particlePhases[i] = Math.random() * Math.PI * 2;
      this.particleColors[i * 3] = 1;
      this.particleColors[i * 3 + 1] = 1;
      this.particleColors[i * 3 + 2] = 1;
    }
    this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeometry.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    this.particleGeometry.setDrawRange(0, 96);

    const initTex = this.getParticleTexture('love');
    this.particleMaterial = new THREE.PointsMaterial({
      size: 0.24,
      map: initTex,
      transparent: true,
      alphaTest: 0.04,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });
    this.particlePoints = new THREE.Points(this.particleGeometry, this.particleMaterial);
    this.particlePoints.frustumCulled = false;

    this.stageGroup.add(this.floorGroup);
    this.stageGroup.add(this.wallsGroup);
    this.stageGroup.add(this.ceilingGroup);
    this.stageGroup.add(this.variantDecorGroup);
    this.stageGroup.add(this.particlePoints);
    // NOTE: importedStageGroup and stageReflectorGroup are mounted directly in scene by MMDStageEngine so Kawaii360 mode cannot hide them.
    this.importedStageGroup.name = 'ImportedStageRoot';
    this.stageReflectorGroup.name = 'StageReflectorRoot';

    this.rebuildStageMeshes('square', 9.0, 4.5, 4.8, 'grid', 0, 'classic_room');
  }

  private getFloorTexture(type: StageFloorType): THREE.CanvasTexture {
    let tex = this.floorTextures.get(type);
    if (!tex) {
      tex = createFloorTypeTexture(type);
      this.floorTextures.set(type, tex);
    }
    return tex;
  }

  private getParticleTexture(type: StageParticleType): THREE.CanvasTexture {
    let tex = this.particleTextures.get(type);
    if (!tex) {
      tex = createParticleTexture(type);
      this.particleTextures.set(type, tex);
    }
    return tex;
  }

  private disposeVariantDecor() {
    while (this.variantDecorGroup.children.length > 0) {
      const ch = this.variantDecorGroup.children[0];
      this.variantDecorGroup.remove(ch);
      ch.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (m !== this.outlineMaterial && m !== this.haloMaterial) {
              m.dispose();
            }
          });
        }
      });
    }
    this.variantPrimaryMats = [];
    this.variantSecondaryMats = [];
    this.variantBodyMats = [];
    this.variantAnimatedItems = [];
  }

  private rebuildVariantDecor(
    variant: ModularStageVariant,
    shape: StageFloorShape,
    radius: number,
    wallHeight: number,
    ceilingHeight: number
  ) {
    this.disposeVariantDecor();
    this.currentVariant = variant;
    if (variant === 'classic_room') return;

    const bodyMat = new THREE.MeshLambertMaterial({
      color: 0x10141c,
    });
    const priGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
    });
    const secGlowMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.76,
    });
    this.variantBodyMats.push(bodyMat);
    this.variantPrimaryMats.push(priGlowMat);
    this.variantSecondaryMats.push(secGlowMat);

    const addEdge = (parent: THREE.Object3D, geo: THREE.BufferGeometry, meshRef?: THREE.Object3D) => {
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), this.outlineMaterial);
      if (meshRef) {
        line.position.copy(meshRef.position);
        line.rotation.copy(meshRef.rotation);
        line.scale.copy(meshRef.scale);
      }
      parent.add(line);
      this.outlineLines.push(line);
    };

    const archH = THREE.MathUtils.clamp(Math.min(ceilingHeight - 0.15, wallHeight * 0.92), 2.4, 8.2);

    if (variant === 'neon_catwalk') {
      // Alt 1: Raised flush runway strip + dual illuminated gantry archways
      const catW = Math.max(1.35, radius * 0.36);
      const catL = radius * 1.65;
      const deckGeo = new THREE.BoxGeometry(catW, 0.012, catL);
      const deck = new THREE.Mesh(deckGeo, bodyMat);
      deck.position.set(0, 0.004, 0);
      this.variantDecorGroup.add(deck);
      addEdge(this.variantDecorGroup, deckGeo, deck);

      // Flush twin runway edge light strips
      const stripGeo = new THREE.BoxGeometry(0.045, 0.014, catL * 0.96);
      for (const side of [-1, 1]) {
        const strip = new THREE.Mesh(stripGeo, priGlowMat);
        strip.position.set(side * (catW * 0.5 - 0.03), 0.006, 0);
        this.variantDecorGroup.add(strip);
      }

      // Twin catwalk gantry arches along Z
      const archSpan = catW * 1.45;
      const pillarGeo = new THREE.BoxGeometry(0.14, archH, 0.14);
      const beamGeo = new THREE.BoxGeometry(archSpan + 0.28, 0.14, 0.16);
      const trimGeo = new THREE.BoxGeometry(archSpan * 0.88, 0.04, 0.04);

      for (const [idx, zPos] of [-radius * 0.52, radius * 0.42].entries()) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(pillarGeo, bodyMat);
          post.position.set(side * (archSpan * 0.5), archH * 0.5, zPos);
          this.variantDecorGroup.add(post);
          addEdge(this.variantDecorGroup, pillarGeo, post);
        }
        const beam = new THREE.Mesh(beamGeo, bodyMat);
        beam.position.set(0, archH + 0.05, zPos);
        this.variantDecorGroup.add(beam);
        addEdge(this.variantDecorGroup, beamGeo, beam);

        const neonBar = new THREE.Mesh(trimGeo, idx === 0 ? priGlowMat : secGlowMat);
        neonBar.position.set(0, archH - 0.04, zPos + (idx === 0 ? 0.07 : -0.07));
        this.variantDecorGroup.add(neonBar);
      }
    } else if (variant === 'halo_arena') {
      // Alt 2: Concentric floor light rings + dual orbiting overhead halo rings + 4 spotlight trusses
      const innerRingGeo = new THREE.RingGeometry(1.15, 1.24, 48);
      const innerRing = new THREE.Mesh(innerRingGeo, priGlowMat);
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.009;
      this.variantDecorGroup.add(innerRing);

      const outerRingGeo = new THREE.RingGeometry(radius * 0.68, radius * 0.72, 48);
      const outerRing = new THREE.Mesh(outerRingGeo, secGlowMat);
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 0.009;
      this.variantDecorGroup.add(outerRing);

      const haloH = THREE.MathUtils.clamp(ceilingHeight * 0.76, 2.3, 7.2);
      const haloAGeo = new THREE.TorusGeometry(radius * 0.48, 0.04, 8, 40);
      const haloA = new THREE.Mesh(haloAGeo, priGlowMat);
      haloA.position.set(0, haloH, 0);
      haloA.rotation.x = Math.PI * 0.5 + 0.16;
      this.variantDecorGroup.add(haloA);
      this.variantAnimatedItems.push({ obj: haloA, kind: 'halo_a', baseY: haloH, phase: 0 });

      const haloBGeo = new THREE.TorusGeometry(radius * 0.34, 0.032, 8, 36);
      const haloB = new THREE.Mesh(haloBGeo, secGlowMat);
      haloB.position.set(0, haloH + 0.35, 0);
      haloB.rotation.x = Math.PI * 0.5 - 0.2;
      this.variantDecorGroup.add(haloB);
      this.variantAnimatedItems.push({ obj: haloB, kind: 'halo_b', baseY: haloH + 0.35, phase: 1.2 });

      // 4 diagonal corner truss columns
      const trussH = Math.max(2.4, archH);
      const trussGeo = new THREE.CylinderGeometry(0.08, 0.11, trussH, 6);
      const capGeo = new THREE.OctahedronGeometry(0.16, 0);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const tx = Math.cos(ang) * radius * 0.74;
        const tz = Math.sin(ang) * radius * 0.74;
        const col = new THREE.Mesh(trussGeo, bodyMat);
        col.position.set(tx, trussH * 0.5, tz);
        this.variantDecorGroup.add(col);
        addEdge(this.variantDecorGroup, trussGeo, col);

        const cap = new THREE.Mesh(capGeo, i % 2 === 0 ? priGlowMat : secGlowMat);
        cap.position.set(tx, trussH + 0.18, tz);
        this.variantDecorGroup.add(cap);
        this.variantAnimatedItems.push({ obj: cap, kind: 'spin_y', baseY: trussH + 0.18, phase: i * 0.9 });
      }
    } else if (variant === 'prism_shrine') {
      // Alt 3: Perimeter floating diamond crystals + sculpted idol shrine portal arch behind dancer
      const portalR = THREE.MathUtils.clamp(radius * 0.44, 1.55, 3.6);
      const portalZ = -radius * 0.58;
      const portalGeo = new THREE.TorusGeometry(portalR, 0.065, 8, 32, Math.PI);
      const portal = new THREE.Mesh(portalGeo, bodyMat);
      portal.position.set(0, 1.05, portalZ);
      this.variantDecorGroup.add(portal);
      addEdge(this.variantDecorGroup, portalGeo, portal);

      const portalGlowGeo = new THREE.TorusGeometry(portalR * 0.92, 0.025, 6, 32, Math.PI);
      const portalGlow = new THREE.Mesh(portalGlowGeo, priGlowMat);
      portalGlow.position.set(0, 1.05, portalZ + 0.05);
      this.variantDecorGroup.add(portalGlow);

      const shrinePostGeo = new THREE.BoxGeometry(0.16, 1.05, 0.16);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(shrinePostGeo, bodyMat);
        post.position.set(side * portalR, 0.525, portalZ);
        this.variantDecorGroup.add(post);
        addEdge(this.variantDecorGroup, shrinePostGeo, post);
      }

      const numCrystals = Math.min(8, Math.max(4, getPolygonSides(shape)));
      const crystalGeo = new THREE.OctahedronGeometry(0.24, 0);
      for (let i = 0; i < numCrystals; i++) {
        const ang = (i / numCrystals) * Math.PI * 2 + Math.PI / numCrystals;
        const dist = radius * 0.76;
        const baseY = 1.15 + (i % 3) * 0.42;
        const crystal = new THREE.Mesh(crystalGeo, bodyMat);
        crystal.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist);
        crystal.scale.set(0.75, 1.55, 0.75);
        this.variantDecorGroup.add(crystal);

        const edge = new THREE.LineSegments(new THREE.EdgesGeometry(crystalGeo, 1), this.outlineMaterial);
        crystal.add(edge);
        this.outlineLines.push(edge);

        const core = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.10, 0),
          i % 2 === 0 ? priGlowMat : secGlowMat
        );
        crystal.add(core);
        this.variantAnimatedItems.push({ obj: crystal, kind: 'crystal', baseY, phase: i * 1.1 });
      }
    } else if (variant === 'skydeck_monolith') {
      // Alt 4: Architectural perimeter colonnade pillars connecting floor to ceilingHeight + ceiling ribs
      const sides = Math.min(8, Math.max(3, getPolygonSides(shape)));
      const rotOffset = shape === 'square' ? Math.PI / 4 : 0;
      const deckH = Math.max(wallHeight, ceilingHeight);
      const pillarGeo = new THREE.BoxGeometry(0.18, deckH, 0.18);
      const spineGeo = new THREE.BoxGeometry(0.045, deckH * 0.92, 0.045);
      const ribLen = radius * 0.86;
      const ribGeo = new THREE.BoxGeometry(0.08, 0.08, ribLen);

      const crownGeo = new THREE.TorusGeometry(radius * 0.24, 0.036, 6, 24);
      const crown = new THREE.Mesh(crownGeo, priGlowMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.set(0, deckH - 0.1, 0);
      this.variantDecorGroup.add(crown);

      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2 + rotOffset;
        const px = Math.sin(ang) * (radius * 0.88);
        const pz = Math.cos(ang) * (radius * 0.88);

        const pillar = new THREE.Mesh(pillarGeo, bodyMat);
        pillar.position.set(px, deckH * 0.5, pz);
        pillar.lookAt(0, deckH * 0.5, 0);
        this.variantDecorGroup.add(pillar);
        addEdge(this.variantDecorGroup, pillarGeo, pillar);

        const spine = new THREE.Mesh(spineGeo, i % 2 === 0 ? priGlowMat : secGlowMat);
        spine.position.set(Math.sin(ang) * (radius * 0.84), deckH * 0.5, Math.cos(ang) * (radius * 0.84));
        spine.lookAt(0, deckH * 0.5, 0);
        this.variantDecorGroup.add(spine);

        const rib = new THREE.Mesh(ribGeo, bodyMat);
        rib.position.set(Math.sin(ang) * (radius * 0.45), deckH - 0.06, Math.cos(ang) * (radius * 0.45));
        rib.rotation.y = ang;
        this.variantDecorGroup.add(rib);
        addEdge(this.variantDecorGroup, ribGeo, rib);
      }
    }
  }

  private clearOutlineLines() {
    this.outlineLines.forEach((l) => {
      l.parent?.remove(l);
      l.geometry.dispose();
    });
    this.outlineLines = [];
    this.haloLines.forEach((l) => {
      l.parent?.remove(l);
      l.geometry.dispose();
    });
    this.haloLines = [];
  }

  private rebuildStageMeshes(
    shape: StageFloorShape,
    size: number,
    wallHeight: number,
    ceilingHeight: number,
    floorType: StageFloorType,
    reflection: number,
    variant: ModularStageVariant = this.currentVariant
  ) {
    this.currentShape = shape;
    this.currentSize = size;
    this.currentWallHeight = wallHeight;
    this.currentCeilingHeight = ceilingHeight;
    this.currentFloorType = floorType;
    this.currentReflective = reflection;
    this.currentVariant = variant;

    const radius = Math.max(2.0, size * 0.55);
    const sides = getPolygonSides(shape);

    this.clearOutlineLines();

    // 1. Floor mesh (lightweight Lambert avoids 150-instruction PBR per stage background pixel on Mali-G57)
    const oldFloorGeo = this.floorMesh.geometry;
    const newFloorGeo = buildFloorGeometry(shape, radius);
    this.floorMesh.geometry = newFloorGeo;
    oldFloorGeo.dispose();

    const effectiveReflection = this.isSoftwareGl
      ? 0
      : floorType === 'mirror'
        ? Math.max(0.45, reflection)
        : reflection;
    const hasRefl = effectiveReflection > 0.03;

    const floorMat = this.floorMesh.material as THREE.MeshLambertMaterial;
    floorMat.map = this.getFloorTexture(floorType);
    floorMat.transparent = false;
    floorMat.depthWrite = true;
    floorMat.opacity = 1.0;
    floorMat.needsUpdate = true;

    const floorEdgeGeo = new THREE.EdgesGeometry(newFloorGeo, 15);
    const floorEdge = new THREE.LineSegments(floorEdgeGeo, this.outlineMaterial);
    floorEdge.rotation.x = -Math.PI / 2;
    floorEdge.position.y = 0.008;
    this.floorGroup.add(floorEdge);
    this.outlineLines.push(floorEdge);

    // Lightweight additive neon floor halo (zero bloom pass required for crisp stage glow!)
    const floorHalo = new THREE.LineSegments(floorEdgeGeo.clone(), this.haloMaterial);
    floorHalo.rotation.x = -Math.PI / 2;
    floorHalo.position.y = 0.011;
    floorHalo.scale.setScalar(1.012);
    this.floorGroup.add(floorHalo);
    this.haloLines.push(floorHalo);

    // Planar reflection in modular mode is handled by unified WorkingFloor stageReflectorGroup
    this.floorMesh.position.y = 0;

    // 3. Groove Fog Plane sizing
    const fogGeo = this.grooveFogMesh.geometry;
    this.grooveFogMesh.geometry = new THREE.PlaneGeometry(radius * 2.1, radius * 2.1);
    fogGeo.dispose();

    // 4. Walls (cylindrical polygon prism matching floor shape)
    while (this.wallsGroup.children.length > 0) {
      const ch = this.wallsGroup.children[0] as THREE.Mesh;
      this.wallsGroup.remove(ch);
      ch.geometry.dispose();
      (ch.material as THREE.Material).dispose();
    }
    const wallGeo = new THREE.CylinderGeometry(radius, radius, wallHeight, sides, 1, true);
    if (shape === 'square') wallGeo.rotateY(Math.PI / 4);
    const wallMat = new THREE.MeshLambertMaterial({
      color: 0x0e1320,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.y = wallHeight * 0.5;
    this.wallsGroup.add(wallMesh);

    const wallEdges = new THREE.LineSegments(new THREE.EdgesGeometry(wallGeo, 20), this.outlineMaterial);
    wallEdges.position.y = wallHeight * 0.5;
    this.wallsGroup.add(wallEdges);
    this.outlineLines.push(wallEdges);

    // 5. Ceiling (matching polygon cap)
    while (this.ceilingGroup.children.length > 0) {
      const ch = this.ceilingGroup.children[0] as THREE.Mesh;
      this.ceilingGroup.remove(ch);
      ch.geometry.dispose();
      (ch.material as THREE.Material).dispose();
    }
    const ceilGeo = buildFloorGeometry(shape, radius);
    const ceilMat = new THREE.MeshLambertMaterial({
      color: 0x0a0d16,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
    ceilMesh.rotation.x = Math.PI / 2;
    ceilMesh.position.y = ceilingHeight;
    this.ceilingGroup.add(ceilMesh);

    const ceilEdges = new THREE.LineSegments(new THREE.EdgesGeometry(ceilGeo, 15), this.outlineMaterial);
    ceilEdges.rotation.x = Math.PI / 2;
    ceilEdges.position.y = ceilingHeight - 0.01;
    this.ceilingGroup.add(ceilEdges);
    this.outlineLines.push(ceilEdges);

    // 6. Variant Architectural Decor (Classic + 4 Alternative 3D Modular Stages)
    this.rebuildVariantDecor(variant, shape, radius, wallHeight, ceilingHeight);
  }

  applyConfig(
    cfg: StageAdvancedConfig,
    _crowd: CrowdSilhouetteConfig,
    stageShaderApplier: boolean,
    helioPerfMode = false,
    modelCount = 1
  ) {
    const theme = ALL_STAGE_THEMES[THREE.MathUtils.clamp(cfg.themeIndex, 0, ALL_STAGE_THEMES.length - 1)];
    const primaryHex = cfg.customColorsEnabled ? cfg.primaryColor : theme.primaryColor;
    const secondaryHex = cfg.customColorsEnabled ? cfg.secondaryColor : theme.secondaryColor;
    const floorHex = cfg.customColorsEnabled ? cfg.floorColor : theme.floorColor;
    const fogHex = cfg.customColorsEnabled ? cfg.fogColor : theme.fogColor;

    this.stageShaderApplier = stageShaderApplier;

    const nextVariant = cfg.modularVariant ?? 'classic_room';
    if (
      this.currentVariant !== nextVariant ||
      this.currentShape !== cfg.floorShape ||
      Math.abs(this.currentSize - cfg.floorSize) > 0.05 ||
      Math.abs(this.currentWallHeight - cfg.wallHeight) > 0.05 ||
      Math.abs(this.currentCeilingHeight - cfg.ceilingHeight) > 0.05 ||
      this.currentFloorType !== cfg.floorType ||
      Math.abs(this.currentReflective - cfg.reflectiveReflection) > 0.02
    ) {
      this.rebuildStageMeshes(
        cfg.floorShape,
        cfg.floorSize,
        cfg.wallHeight,
        cfg.ceilingHeight,
        cfg.floorType,
        cfg.reflectiveReflection,
        nextVariant
      );
    }

    const hasImported = this.hasImportedStage();
    this.floorGroup.visible = !hasImported && cfg.floorEnabled;
    this.wallsGroup.visible = !hasImported && cfg.wallEnabled;
    this.ceilingGroup.visible = !hasImported && cfg.ceilingEnabled;
    this.variantDecorGroup.visible = !hasImported && (cfg.floorEnabled || cfg.wallEnabled || cfg.ceilingEnabled);

    const floorMat = this.floorMesh.material as THREE.MeshLambertMaterial;
    _tmpFloorColor.set(floorHex);
    if (cfg.floorType === 'white') {
      floorMat.color.set(0xffffff);
    } else if (cfg.floorType === 'office' || cfg.floorType === 'mosaic') {
      floorMat.color.set(0xcbd5e1).lerp(_tmpFloorColor, 0.35);
    } else {
      floorMat.color.copy(_tmpFloorColor).multiplyScalar(1.35);
    }
    if (stageShaderApplier) {
      _tmpColorA.set(primaryHex);
      floorMat.emissive.copy(_tmpColorA).multiplyScalar(0.16);
    } else {
      floorMat.emissive.setHex(0x000000);
    }

    this.wallsGroup.children.forEach((ch) => {
      if ((ch as THREE.Mesh).isMesh) {
        const m = (ch as THREE.Mesh).material as THREE.MeshLambertMaterial;
        m.opacity = cfg.wallOpacity;
        m.transparent = cfg.wallOpacity < 0.99;
        m.depthWrite = cfg.wallOpacity >= 0.99;
        m.color.copy(_tmpFloorColor).multiplyScalar(0.95);
        m.emissive.copy(_tmpColorA.set(secondaryHex)).multiplyScalar(stageShaderApplier ? 0.12 : 0.03);
      }
    });
    this.ceilingGroup.children.forEach((ch) => {
      if ((ch as THREE.Mesh).isMesh) {
        const m = (ch as THREE.Mesh).material as THREE.MeshLambertMaterial;
        m.opacity = cfg.ceilingOpacity;
        m.transparent = cfg.ceilingOpacity < 0.99;
        m.depthWrite = cfg.ceilingOpacity >= 0.99;
        m.color.copy(_tmpFloorColor).multiplyScalar(0.8);
      }
    });

    _tmpColorA.set(primaryHex);
    _tmpColorB.set(secondaryHex);
    this.variantBodyMats.forEach((m) => {
      m.color.copy(_tmpFloorColor).multiplyScalar(0.85);
      m.emissive.copy(_tmpColorA).multiplyScalar(stageShaderApplier ? 0.12 : 0.03);
    });
    this.variantPrimaryMats.forEach((m) => {
      m.color.copy(_tmpColorA);
    });
    this.variantSecondaryMats.forEach((m) => {
      m.color.copy(_tmpColorB);
    });

    this.outlineLines.forEach((l) => {
      l.visible = cfg.neonOutlines;
    });
    this.haloLines.forEach((l) => {
      l.visible = cfg.neonOutlines;
    });

    // Groove fog
    this.grooveFogMesh.visible = cfg.grooveFog && cfg.floorEnabled;
    this.grooveFogUniforms.uDensity.value = cfg.fogDensity;
    this.grooveFogUniforms.uColorA.value.set(fogHex);
    this.grooveFogUniforms.uColorB.value.set(secondaryHex);

    // Rising Twinkle Particles (tighter sprite quad + capped count on Helio G96 preserves visual energy with <40% overdraw)
    const pType = cfg.particleTypeOverride === 'auto' ? theme.particleType : cfg.particleTypeOverride;
    const pSize = cfg.particleSize * theme.particleSize * (helioPerfMode ? 0.20 : 0.24);
    const pGlow = cfg.particleGlow * theme.particleGlow;
    const requestedCount = THREE.MathUtils.clamp(Math.round(cfg.particleCount), 8, 240);
    const mobileCap = this.isMobileDevice && modelCount >= 3 ? 42 : 56;
    this.activeParticleCount =
      helioPerfMode || (this.isMobileDevice && modelCount >= 2)
        ? Math.min(requestedCount, mobileCap)
        : requestedCount;
    this.particleGeometry.setDrawRange(0, this.activeParticleCount);
    this.particleMaterial.map = this.getParticleTexture(pType);
    this.particleMaterial.size = Math.max(0.08, pSize);
    this.particleMaterial.opacity = THREE.MathUtils.clamp(0.45 + pGlow * 0.32, 0.25, 1.0);
    this.particleMaterial.needsUpdate = true;

    _tmpColorA.set(primaryHex);
    _tmpColorB.set(secondaryHex);
    for (let i = 0; i < 240; i++) {
      const mix = (i % 5) / 4;
      this.particleColors[i * 3] = THREE.MathUtils.lerp(_tmpColorA.r, _tmpColorB.r, mix);
      this.particleColors[i * 3 + 1] = THREE.MathUtils.lerp(_tmpColorA.g, _tmpColorB.g, mix);
      this.particleColors[i * 3 + 2] = THREE.MathUtils.lerp(_tmpColorA.b, _tmpColorB.b, mix);
    }
    this.particleGeometry.getAttribute('color').needsUpdate = true;
  }

  updateFrame(
    dt: number,
    nowSec: number,
    cfg: StageAdvancedConfig,
    _crowd: CrowdSilhouetteConfig,
    audioEnergy: { bass: number; mid: number },
    isPlaying: boolean,
    helioPerfMode = false,
    modelCount = 1
  ) {
    const theme = ALL_STAGE_THEMES[THREE.MathUtils.clamp(cfg.themeIndex, 0, ALL_STAGE_THEMES.length - 1)];
    const primaryHex = cfg.customColorsEnabled ? cfg.primaryColor : theme.primaryColor;
    const secondaryHex = cfg.customColorsEnabled ? cfg.secondaryColor : theme.secondaryColor;
    this.frameParity = (this.frameParity + 1) & 1;

    this.grooveFogUniforms.uTime.value = nowSec;

    // Parse palette hex colors ONCE outside loop (zero per-particle CSS color parsing!)
    _tmpColorA.set(primaryHex);
    _tmpColorB.set(secondaryHex);

    const halfSpan = Math.max(2.2, this.currentSize * 0.45);
    const maxY = Math.max(3.2, this.currentCeilingHeight - 0.25);
    const speed = cfg.particleSpeed * theme.particleSpeed * 0.85;
    let twinkleAccum = 0;
    const isHeavyMobile = helioPerfMode || (this.isMobileDevice && modelCount >= 2);
    const updateColorsThisFrame = !isHeavyMobile || this.frameParity === 0;
    const bassBoost = 1 + audioEnergy.bass * 0.35;
    const glowScale = 0.65 + cfg.particleGlow * 0.35;

    for (let i = 0; i < this.activeParticleCount; i++) {
      const idx = i * 3;
      let y = this.particlePositions[idx + 1] + this.particleSpeeds[i] * speed * dt;
      if (y > maxY) {
        y = 0.04;
        this.particlePositions[idx] = (Math.random() - 0.5) * halfSpan * 2;
        this.particlePositions[idx + 2] = (Math.random() - 0.5) * halfSpan * 2;
      }
      const phase = this.particlePhases[i] + nowSec * 2.2;
      this.particlePositions[idx] += Math.sin(phase * 0.6) * 0.14 * dt;
      this.particlePositions[idx + 1] = y;
      this.particlePositions[idx + 2] += Math.cos(phase * 0.5) * 0.14 * dt;

      const twinkle = 0.5 + 0.5 * Math.sin(nowSec * 3.8 + this.particlePhases[i] * 2.1);
      twinkleAccum += twinkle;
      if (updateColorsThisFrame) {
        const baseMix = (i % 5) * 0.25;
        const gain = (0.45 + twinkle * glowScale) * bassBoost;
        this.particleColors[idx] = Math.min(2.2, (_tmpColorA.r + (_tmpColorB.r - _tmpColorA.r) * baseMix) * gain);
        this.particleColors[idx + 1] = Math.min(2.2, (_tmpColorA.g + (_tmpColorB.g - _tmpColorA.g) * baseMix) * gain);
        this.particleColors[idx + 2] = Math.min(2.2, (_tmpColorA.b + (_tmpColorB.b - _tmpColorA.b) * baseMix) * gain);
      }
    }
    this.particleGeometry.getAttribute('position').needsUpdate = true;
    if (updateColorsThisFrame) {
      this.particleGeometry.getAttribute('color').needsUpdate = true;
    }

    // Pulse neon outlines & additive floor halo stronger as particles brighten/twinkle
    if (cfg.neonOutlines) {
      const avgTwinkle = twinkleAccum / Math.max(1, this.activeParticleCount);
      const pulseRatio = 0.5 + 0.5 * Math.sin(nowSec * 2.6);
      const boost = (0.72 + avgTwinkle * 0.78 + pulseRatio * 0.28 + audioEnergy.bass * 0.35) * cfg.outlineIntensity;
      this.outlineMaterial.color.copy(_tmpColorA).lerp(_tmpColorB, pulseRatio * 0.45).multiplyScalar(Math.max(0.65, boost));
      this.outlineMaterial.opacity = THREE.MathUtils.clamp(0.55 + avgTwinkle * 0.42, 0.35, 1.0);
      this.haloMaterial.color.copy(this.outlineMaterial.color);
      this.haloMaterial.opacity = THREE.MathUtils.clamp(0.24 + avgTwinkle * 0.32 + audioEnergy.bass * 0.15, 0.15, 0.72);
    }

    // Animate modular stage alternative architectures (halos, floating crystals, audio-reactive glow)
    if (this.variantAnimatedItems.length > 0) {
      const audioPulse = 1 + audioEnergy.bass * 0.12;
      for (let i = 0; i < this.variantAnimatedItems.length; i++) {
        const item = this.variantAnimatedItems[i];
        if (item.kind === 'halo_a') {
          item.obj.rotation.z = nowSec * 0.45;
          item.obj.rotation.y = Math.sin(nowSec * 0.65) * 0.22;
          item.obj.position.y = item.baseY + Math.sin(nowSec * 1.4) * 0.08;
          item.obj.scale.setScalar(audioPulse);
        } else if (item.kind === 'halo_b') {
          item.obj.rotation.z = -nowSec * 0.62;
          item.obj.rotation.y = Math.cos(nowSec * 0.55) * 0.24;
          item.obj.position.y = item.baseY + Math.cos(nowSec * 1.6) * 0.08;
        } else if (item.kind === 'crystal') {
          item.obj.rotation.y = nowSec * 0.85 + item.phase;
          item.obj.position.y = item.baseY + Math.sin(nowSec * 1.9 + item.phase) * 0.16;
        } else {
          item.obj.rotation.y = nowSec * 1.15 + item.phase;
        }
      }
    }
  }

  hasImportedStage(): boolean {
    return this.importedStageGroup.children.length > 0;
  }

  hasAutoLuminousStage(): boolean {
    return this.hasImportedStage() && this.importedHasALMaterials;
  }

  getImportedStageVMD(): ParsedVMD | null {
    return this.importedStageVMD;
  }

  setImportedStageVMD(vmd: ParsedVMD | null) {
    this.importedStageVMD = vmd;
  }

  setImportedStageMorphWeight(name: string, weight: number) {
    const w = THREE.MathUtils.clamp(weight, 0, 1.5);
    if (Math.abs(w) < 0.001) {
      this.importedStageMorphOverrides.delete(name);
    } else {
      this.importedStageMorphOverrides.set(name, w);
    }
  }

  clearImportedStageMorphOverrides() {
    this.importedStageMorphOverrides.clear();
  }

  getImportedStageMorphInfo(): { name: string; typeLabel: string; weight: number }[] {
    if (!this.importedStageModel) return [];
    const pmxMorphs = this.importedStageModel.pmxMorphs;
    const out: { name: string; typeLabel: string; weight: number }[] = [];
    const typeLabelMap: Record<number, string> = {
      0: 'Group',
      1: 'Vertex',
      2: 'Bone',
      3: 'UV',
      4: 'UV',
      5: 'UV',
      6: 'UV',
      7: 'UV',
      8: 'Mat/Light',
    };
    if (pmxMorphs && pmxMorphs.length > 0) {
      for (let i = 0; i < pmxMorphs.length; i++) {
        const pm = pmxMorphs[i];
        if (pm.type === 1 && pm.vertexMorphIndex === undefined) continue;
        const w = this.importedStageMorphOverrides.get(pm.name) ?? 0;
        out.push({
          name: pm.name,
          typeLabel: typeLabelMap[pm.type] ?? 'Morph',
          weight: w,
        });
      }
      return out;
    }
    for (let i = 0; i < this.importedStageModel.morphNames.length; i++) {
      const n = this.importedStageModel.morphNames[i];
      out.push({
        name: n,
        typeLabel: 'Vertex',
        weight: this.importedStageMorphOverrides.get(n) ?? 0,
      });
    }
    return out;
  }

  getImportedStageWorldBounds(): StageWorldBounds | null {
    if (!this.importedStageObj || this.importedStageLocalBox.isEmpty()) return null;
    const totalScale = this.importedStageBaseScale * this.lastAppliedStageScale;
    const pos = this.importedStageObj.position;
    const lMin = this.importedStageLocalBox.min;
    const lMax = this.importedStageLocalBox.max;
    const wb = this.importedStageWorldBounds;
    wb.min.set(
      lMin.x * totalScale + pos.x,
      lMin.y * totalScale + pos.y,
      lMin.z * totalScale + pos.z
    );
    wb.max.set(
      lMax.x * totalScale + pos.x,
      lMax.y * totalScale + pos.y,
      lMax.z * totalScale + pos.z
    );
    wb.center.addVectors(wb.min, wb.max).multiplyScalar(0.5);
    wb.horizRadius = Math.max(0.75, 0.5 * Math.max(wb.max.x - wb.min.x, wb.max.z - wb.min.z));
    return wb;
  }

  getImportedStageMaterialStats(): {
    total: number;
    autoLuminousCount: number;
    morphCount: number;
    source: string;
  } {
    let total = 0;
    let al = 0;
    const allModels: LoadedMMDModel[] = [];
    if (this.importedStageModel) allModels.push(this.importedStageModel);
    for (let i = 0; i < this.importedStageExtraModels.length; i++) {
      allModels.push(this.importedStageExtraModels[i]);
    }
    if (allModels.length > 0) {
      for (const sm of allModels) {
        const metas = sm.materialMetas ?? [];
        total += metas.length;
        for (let i = 0; i < metas.length; i++) {
          if (metas[i].isAutoLuminous || metas[i].hasNeonHint) al++;
        }
      }
    } else {
      total = this.importedStageMaterialList.length;
    }
    return {
      total,
      autoLuminousCount: al,
      morphCount: this.getImportedStageMorphInfo().length,
      source: this.importedStageKind
        ? this.importedPartCount > 1
          ? `${this.importedStageKind.toUpperCase()} x${this.importedPartCount}`
          : this.importedStageKind.toUpperCase()
        : 'NONE',
    };
  }

  async loadImportedStage(
    asset: ImportedStageAsset,
    _pmxStageParser?: (asset: ImportedStageAsset) => THREE.Object3D
  ): Promise<string> {
    this.clearImportedStage();

    const rawParts: { name: string; kind: 'glb' | 'obj' | 'pmx' | 'x'; buffer: ArrayBuffer }[] = [
      { name: asset.name, kind: asset.kind, buffer: asset.buffer },
      ...(asset.extraParts ?? []),
    ];

    let detectedMirrorProxy = Boolean(asset.hasWorkingFloorProxy);
    const filteredParts =
      rawParts.length > 1
        ? rawParts.filter((p) => {
            const stem = stripStem(p.name);
            if (STAGE_PROXY_MIRROR_FILE_RE.test(stem)) {
              detectedMirrorProxy = true;
              return false;
            }
            if (STAGE_PROXY_MME_FILE_RE.test(stem)) {
              return false;
            }
            return true;
          })
        : rawParts;
    const partsToLoad = filteredParts.length > 0 ? filteredParts : rawParts;

    const rootContainer = new THREE.Group();
    rootContainer.name = asset.name.replace(/\.(pmx|pmd|x|glb|gltf|obj)$/i, '') || 'CustomStage';

    let primaryRigModel: LoadedMMDModel | null = null;
    const extraRigModels: LoadedMMDModel[] = [];
    let anyAL = false;
    let totalAlCount = 0;
    let loadedPartCount = 0;
    const gltfLoader = new GLTFLoader();
    const objLoader = new OBJLoader();

    for (let pIdx = 0; pIdx < partsToLoad.length; pIdx++) {
      const part = partsToLoad[pIdx];
      let partObj: THREE.Object3D | null = null;
      let partModel: LoadedMMDModel | null = null;

      if (part.kind === 'glb') {
        const gltf = await gltfLoader.parseAsync(part.buffer, '');
        partObj = gltf.scene;
        const metas = upgradeObjectForStageAutoLuminous(partObj, this.stageUniforms);
        const alHits = metas.filter((m) => m.isAutoLuminous || m.hasNeonHint).length;
        totalAlCount += alHits;
        if (alHits > 0) anyAL = true;
      } else if (part.kind === 'obj') {
        const text = new TextDecoder('utf-8').decode(part.buffer);
        partObj = objLoader.parse(text);
        const metas = upgradeObjectForStageAutoLuminous(partObj, this.stageUniforms);
        const alHits = metas.filter((m) => m.isAutoLuminous || m.hasNeonHint).length;
        totalAlCount += alHits;
        if (alHits > 0) anyAL = true;
      } else if (part.kind === 'x') {
        partModel = parseDirectXStage(part.buffer, part.name, asset.textures, this.stageUniforms);
        partObj = partModel.root;
        const metas = partModel.materialMetas ?? [];
        const alHits = metas.filter((m) => m.isAutoLuminous || m.hasNeonHint).length;
        totalAlCount += alHits;
        if (alHits > 0) anyAL = true;
      } else {
        const u = createGlobalShaderUniforms();
        partModel = parsePMXOrPMD(part.buffer, part.name, asset.textures, u, {
          isStage: true,
          stageUniforms: this.stageUniforms,
        });
        partModel.root.position.y = 0;
        partObj = partModel.root;
        const metas = partModel.materialMetas ?? [];
        const alHits = metas.filter((m) => m.isAutoLuminous || m.hasNeonHint).length;
        totalAlCount += alHits;
        if (alHits > 0) anyAL = true;
      }

      if (partObj) {
        rootContainer.add(partObj);
        loadedPartCount++;
        if (partModel) {
          if (!primaryRigModel) {
            primaryRigModel = partModel;
          } else {
            extraRigModels.push(partModel);
          }
        }
      }
    }

    if (loadedPartCount === 0) {
      throw new Error('Stage file contained no renderable geometry.');
    }

    this.importedStageKind = asset.kind;
    this.importedStageModel = primaryRigModel;
    this.importedStageExtraModels = extraRigModels;
    this.importedStageObj = rootContainer;
    this.importedHasALMaterials = anyAL;
    this.importedPartCount = loadedPartCount;
    this.importedDetectedMirrorProxy = detectedMirrorProxy;
    this.importedMirrorLocalY = null;
    this.lastStageDoubleSided = null;
    this.lastHideMirrorProxyQuads = null;

    // Collect materials across all loaded stage parts & suppress WorkingFloor / Mirror / Dummy white proxy quads
    const matList: THREE.Material[] = [];
    rootContainer.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      if (!mesh.material) return;

      const arr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const posAttr = mesh.geometry?.getAttribute('position') as THREE.BufferAttribute | undefined;
      const indexAttr = mesh.geometry?.getIndex() ?? null;
      const groups = mesh.geometry?.groups ?? [];

      for (let i = 0; i < arr.length; i++) {
        const mat = arr[i];
        if (!matList.includes(mat)) matList.push(mat);

        const meta = mat.userData?.baseMaterialMeta as PMXMaterialMeta | undefined;
        const matName = (meta?.name || mat.name || mesh.name || '').normalize('NFKC').trim();
        const isMirrorName = STAGE_MIRROR_MAT_NAME_RE.test(matName);
        const isDummyName = STAGE_DUMMY_MAT_NAME_RE.test(matName);
        const isZeroAlpha = meta ? meta.diffuse[3] <= 0.015 : (mat.transparent && mat.opacity <= 0.015);

        // Compute bounding box of this material slot's triangles
        let gVertCount = 0;
        _proxyBoxTmp.makeEmpty();
        if (posAttr) {
          if (groups.length > 0 && arr.length > 1) {
            for (let g = 0; g < groups.length; g++) {
              if ((groups[g].materialIndex ?? 0) !== i) continue;
              const end = groups[g].start + groups[g].count;
              gVertCount += groups[g].count;
              for (let k = groups[g].start; k < end; k++) {
                const vi = indexAttr ? indexAttr.getX(k) : k;
                if (vi < posAttr.count) {
                  _proxyPosTmp.fromBufferAttribute(posAttr, vi);
                  _proxyBoxTmp.expandByPoint(_proxyPosTmp);
                }
              }
            }
          } else {
            gVertCount = indexAttr ? indexAttr.count : posAttr.count;
            for (let k = 0; k < posAttr.count; k++) {
              _proxyPosTmp.fromBufferAttribute(posAttr, k);
              _proxyBoxTmp.expandByPoint(_proxyPosTmp);
            }
          }
        }

        const triCount = Math.floor(gVertCount / 3);
        const xSpan = _proxyBoxTmp.isEmpty() ? 0 : _proxyBoxTmp.max.x - _proxyBoxTmp.min.x;
        const ySpan = _proxyBoxTmp.isEmpty() ? 0 : _proxyBoxTmp.max.y - _proxyBoxTmp.min.y;
        const zSpan = _proxyBoxTmp.isEmpty() ? 0 : _proxyBoxTmp.max.z - _proxyBoxTmp.min.z;
        const midY = _proxyBoxTmp.isEmpty() ? 0 : (_proxyBoxTmp.min.y + _proxyBoxTmp.max.y) * 0.5;
        const isUntexturedWhiteSmallQuad =
          arr.length > 1 &&
          meta &&
          !meta.hasTexture &&
          !meta.hasNeonHint &&
          !meta.isAutoLuminous &&
          !STAGE_KEEP_FLOOR_MAT_RE.test(matName) &&
          triCount > 0 &&
          triCount <= 6 &&
          ySpan < 0.015 &&
          Math.abs(midY) < 0.08 &&
          xSpan > 0.3 &&
          zSpan > 0.3 &&
          Math.max(xSpan, zSpan) < 5.0 &&
          meta.diffuse[0] > 0.92 &&
          meta.diffuse[1] > 0.92 &&
          meta.diffuse[2] > 0.92;

        if (isMirrorName) {
          mat.userData.isProxyQuad = true;
          mat.userData.proxyKind = 'mirror';
          this.importedDetectedMirrorProxy = true;
          if (!_proxyBoxTmp.isEmpty() && this.importedMirrorLocalY === null) {
            this.importedMirrorLocalY = midY;
          }
        } else if (isDummyName || isZeroAlpha || isUntexturedWhiteSmallQuad) {
          mat.userData.isProxyQuad = true;
          mat.userData.proxyKind = 'dummy';
        }
        if (mat.userData?.isProxyQuad) {
          mat.visible = !this.hideMirrorProxyQuads;
        }
      }
    });
    this.importedStageMaterialList = matList;

    if (primaryRigModel) {
      this.importedStageBoneRestPos = primaryRigModel.bones.map((b) => b.position.clone());
      this.importedStageBoneRestQuat = primaryRigModel.bones.map((b) => b.quaternion.clone());
      const nMorphs = Math.max(256, primaryRigModel.pmxMorphs?.length ?? primaryRigModel.morphNames.length);
      if (this.importedStageMorphWeights.length < nMorphs) {
        this.importedStageMorphWeights = new Float32Array(nMorphs);
      }
      const sm = primaryRigModel.skinnedMeshes[0];
      const uvAttr = sm?.geometry?.getAttribute('uv') as THREE.BufferAttribute | undefined;
      const hasUvMorph = primaryRigModel.pmxMorphs?.some((pm) => pm.uvOffsets && pm.uvOffsets.length > 0);
      if (uvAttr && hasUvMorph) {
        this.importedStageBaseUV = new Float32Array(uvAttr.array as ArrayLike<number>);
      }
    }

    // Faithful PC MMD stage grounding, scale & local bounding box capture
    const box = new THREE.Box3().setFromObject(rootContainer);
    this.importedStageLocalBox.copy(box);

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxHoriz = Math.max(size.x, size.z, 1);
    let baseScale = 1.0;
    const isMmdNativeStage = asset.kind === 'pmx' || asset.kind === 'x';
    if (!isMmdNativeStage && maxHoriz > 32) {
      baseScale = 22 / maxHoriz;
    } else if (isMmdNativeStage && maxHoriz > 160) {
      baseScale = 64 / maxHoriz;
    }
    if (Math.abs(baseScale - 1.0) > 1e-4) {
      rootContainer.scale.multiplyScalar(baseScale);
      box.setFromObject(rootContainer);
      box.getCenter(center);
    }
    this.importedStageBaseScale = baseScale;
    this.lastAppliedStageScale = 1.0;

    if (!isMmdNativeStage) {
      rootContainer.position.x -= center.x;
      rootContainer.position.z -= center.z;
      rootContainer.position.y -= box.min.y;
    } else {
      if (box.min.x > 1.5 || box.max.x < -1.5) rootContainer.position.x -= center.x;
      if (box.min.z > 1.5 || box.max.z < -1.5) rootContainer.position.z -= center.z;
      if (box.min.y > 0.12) {
        rootContainer.position.y -= box.min.y;
      } else if (box.max.y < -0.15) {
        rootContainer.position.y -= box.max.y;
      }
    }
    this.importedStageBasePos.copy(rootContainer.position);
    this.importedStageGroup.add(rootContainer);

    // Hide default procedural stage floor/walls/ceiling so imported custom stage is cleanly framed
    this.floorGroup.visible = false;
    this.wallsGroup.visible = false;
    this.ceilingGroup.visible = false;
    this.variantDecorGroup.visible = false;

    const partsTag = loadedPartCount > 1 ? ` (${loadedPartCount} parts)` : '';
    return `Imported 3D stage "${asset.name}"${partsTag}${totalAlCount > 0 ? ` · AutoLuminous (${totalAlCount} neon mats)` : ''}`;
  }

  updateImportedStageFrame(
    timeSec: number,
    alCfg: StageAutoLuminousConfig | undefined,
    lightDirView: THREE.Vector3,
    lightColor: THREE.Color
  ) {
    const cfg = alCfg ?? DEFAULT_STAGE_AUTO_LUMINOUS_CONFIG;
    syncStageShaderUniforms(this.stageUniforms, cfg, lightDirView, lightColor);

    if (!this.importedStageObj) return;
    this.lastAppliedStageScale = cfg.stageScale;
    this.importedStageObj.scale.setScalar(this.importedStageBaseScale * cfg.stageScale);
    this.importedStageObj.position.y = this.importedStageBasePos.y + cfg.stageOffsetY;

    const wantDouble = cfg.doubleSidedStage !== false;
    const sideChanged = this.lastStageDoubleSided !== wantDouble;
    this.lastStageDoubleSided = wantDouble;

    // Sync shadow receiving flag & double-sided rendering cleanly
    const receiveShadow = Boolean(cfg.stageShadowReceive);
    for (let i = 0; i < this.importedStageMaterialList.length; i++) {
      const m = this.importedStageMaterialList[i];
      if (sideChanged) {
        const nextSide = wantDouble ? THREE.DoubleSide : ((m.userData?.defaultSide as THREE.Side | undefined) ?? THREE.FrontSide);
        if (m.side !== nextSide) {
          m.side = nextSide;
          m.needsUpdate = true;
        }
      }
      if (m.userData?.stageMatUniforms) {
        const lu = m.userData.stageMatUniforms as StageMaterialLocalUniforms;
        const base = m.userData.baseMaterialMeta as PMXMaterialMeta | undefined;
        if (base) {
          lu.uMatDiffuse.value.set(base.diffuse[0], base.diffuse[1], base.diffuse[2], base.diffuse[3]);
          lu.uMatAmbient.value.set(base.ambient[0], base.ambient[1], base.ambient[2]);
          lu.uMatSpecular.value.set(base.specular[0], base.specular[1], base.specular[2]);
          lu.uMatSpecPower.value = base.specularPower;
          lu.uMatTexCoef.value.set(1, 1, 1, 1);
          lu.uMatSphereCoef.value.set(1, 1, 1, 1);
        }
      }
    }

    const stageModel = this.importedStageModel;
    if (!stageModel) return;

    const mesh = stageModel.skinnedMeshes[0];
    if (mesh) mesh.receiveShadow = receiveShadow;

    // 1. Reset stage bones to rest pose
    const bones = stageModel.bones;
    for (let i = 0; i < bones.length; i++) {
      if (this.importedStageBoneRestPos[i]) bones[i].position.copy(this.importedStageBoneRestPos[i]);
      if (this.importedStageBoneRestQuat[i]) bones[i].quaternion.copy(this.importedStageBoneRestQuat[i]);
    }

    // 2. Reset vertex morph influences
    if (mesh?.morphTargetInfluences) {
      mesh.morphTargetInfluences.fill(0);
    }

    // 3. Reset UV buffer if previously modified by UV morph
    if (this.importedStageUVDirty && this.importedStageBaseUV && mesh) {
      const uvAttr = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
      if (uvAttr) {
        (uvAttr.array as Float32Array).set(this.importedStageBaseUV);
        uvAttr.needsUpdate = true;
      }
      this.importedStageUVDirty = false;
    }

    // 4. Evaluate Stage VMD (bones + morphs) & manual morph overrides
    const pmxMorphs = stageModel.pmxMorphs ?? [];
    const totalMorphs = pmxMorphs.length;
    const weights = this.importedStageMorphWeights;
    weights.fill(0, 0, Math.min(weights.length, totalMorphs));

    const vmd = this.importedStageVMD;
    const vmdFrame = vmd ? ((timeSec * cfg.stageMorphSpeed) % Math.max(0.04, vmd.duration)) * 30 : 0;

    if (vmd && bones.length > 0) {
      for (let b = 0; b < bones.length; b++) {
        const bone = bones[b];
        const kfs = vmd.boneFrames.get(bone.name);
        if (!kfs || kfs.length === 0) continue;
        if (vmdFrame <= kfs[0].frame || kfs.length === 1) {
          _stgPosA.set(kfs[0].position[0], kfs[0].position[1], kfs[0].position[2]);
          _stgQuatA.set(kfs[0].quaternion[0], kfs[0].quaternion[1], kfs[0].quaternion[2], kfs[0].quaternion[3]);
        } else if (vmdFrame >= kfs[kfs.length - 1].frame) {
          const last = kfs[kfs.length - 1];
          _stgPosA.set(last.position[0], last.position[1], last.position[2]);
          _stgQuatA.set(last.quaternion[0], last.quaternion[1], last.quaternion[2], last.quaternion[3]);
        } else {
          let lo = 0;
          let hi = kfs.length - 1;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            if (kfs[mid].frame <= vmdFrame) lo = mid + 1;
            else hi = mid - 1;
          }
          const k0 = kfs[Math.max(0, lo - 1)];
          const k1 = kfs[Math.min(kfs.length - 1, lo)];
          const span = Math.max(1e-5, k1.frame - k0.frame);
          const rawT = THREE.MathUtils.clamp((vmdFrame - k0.frame) / span, 0, 1);
          const ip = k1.interp;
          const tx = ip ? evalMmdBezier(ip[0], ip[4], ip[8], ip[12], rawT) : rawT;
          const ty = ip ? evalMmdBezier(ip[1], ip[5], ip[9], ip[13], rawT) : rawT;
          const tz = ip ? evalMmdBezier(ip[2], ip[6], ip[10], ip[14], rawT) : rawT;
          const tr = ip ? evalMmdBezier(ip[3], ip[7], ip[11], ip[15], rawT) : rawT;
          _stgPosA.set(
            THREE.MathUtils.lerp(k0.position[0], k1.position[0], tx),
            THREE.MathUtils.lerp(k0.position[1], k1.position[1], ty),
            THREE.MathUtils.lerp(k0.position[2], k1.position[2], tz)
          );
          _stgQuatA.set(k0.quaternion[0], k0.quaternion[1], k0.quaternion[2], k0.quaternion[3]);
          _stgQuatB.set(k1.quaternion[0], k1.quaternion[1], k1.quaternion[2], k1.quaternion[3]);
          if (_stgQuatA.dot(_stgQuatB) < 0) _stgQuatB.set(-_stgQuatB.x, -_stgQuatB.y, -_stgQuatB.z, -_stgQuatB.w);
          _stgQuatA.slerp(_stgQuatB, tr);
        }
        bone.position.add(_stgPosA);
        bone.quaternion.multiply(_stgQuatA);
      }
    }

    // Collect morph weights from VMD + manual overrides
    for (let i = 0; i < totalMorphs; i++) {
      const pm = pmxMorphs[i];
      let w = 0;
      if (vmd) {
        const mkfs = vmd.morphFrames.get(pm.name);
        if (mkfs && mkfs.length > 0) {
          if (vmdFrame <= mkfs[0].frame || mkfs.length === 1) {
            w = mkfs[0].weight;
          } else if (vmdFrame >= mkfs[mkfs.length - 1].frame) {
            w = mkfs[mkfs.length - 1].weight;
          } else {
            let lo = 0;
            let hi = mkfs.length - 1;
            while (lo <= hi) {
              const mid = (lo + hi) >> 1;
              if (mkfs[mid].frame <= vmdFrame) lo = mid + 1;
              else hi = mid - 1;
            }
            const k0 = mkfs[Math.max(0, lo - 1)];
            const k1 = mkfs[Math.min(mkfs.length - 1, lo)];
            const t = THREE.MathUtils.clamp((vmdFrame - k0.frame) / Math.max(1e-5, k1.frame - k0.frame), 0, 1);
            w = THREE.MathUtils.lerp(k0.weight, k1.weight, t);
          }
        }
      }
      const ov = this.importedStageMorphOverrides.get(pm.name);
      if (ov !== undefined) w = ov;
      weights[i] = w;
    }

    // Expand Group morphs (type 0) -> accumulate child weights
    for (let i = 0; i < totalMorphs; i++) {
      const pm = pmxMorphs[i];
      const w = weights[i];
      if (pm.type !== 0 || Math.abs(w) < 1e-4 || !pm.groupOffsets) continue;
      for (let k = 0; k < pm.groupOffsets.length; k++) {
        const g = pm.groupOffsets[k];
        if (g.morphIndex >= 0 && g.morphIndex < totalMorphs && g.morphIndex !== i) {
          weights[g.morphIndex] += w * g.ratio;
        }
      }
    }

    // Apply Vertex, Bone, UV morphs + Material Multiply pass, then Material Additive pass
    let uvModified = false;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < totalMorphs; i++) {
        const w = weights[i];
        if (Math.abs(w) < 1e-4) continue;
        const pm = pmxMorphs[i];

        if (pass === 0) {
          if (pm.type === 1 && pm.vertexMorphIndex !== undefined && mesh?.morphTargetInfluences) {
            mesh.morphTargetInfluences[pm.vertexMorphIndex] = THREE.MathUtils.clamp(w, 0, 1.5);
          } else if (pm.type === 2 && pm.boneOffsets) {
            for (let k = 0; k < pm.boneOffsets.length; k++) {
              const bo = pm.boneOffsets[k];
              if (bo.boneIndex < 0 || bo.boneIndex >= bones.length) continue;
              const bone = bones[bo.boneIndex];
              bone.position.x += bo.translation[0] * w;
              bone.position.y += bo.translation[1] * w;
              bone.position.z += bo.translation[2] * w;
              _stgMorphQuat.set(bo.rotation[0], bo.rotation[1], bo.rotation[2], bo.rotation[3]);
              _stgQuatB.set(0, 0, 0, 1).slerp(_stgMorphQuat, THREE.MathUtils.clamp(w, 0, 1.5));
              bone.quaternion.multiply(_stgQuatB);
            }
          } else if (pm.type === 3 && pm.uvOffsets && this.importedStageBaseUV && mesh) {
            const uvAttr = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
            const uvOffsets: PMXUVMorphOffset[] = pm.uvOffsets;
            if (uvAttr) {
              const arr = uvAttr.array as Float32Array;
              for (let k = 0; k < uvOffsets.length; k++) {
                const uo: PMXUVMorphOffset = uvOffsets[k];
                const idx = uo.vertexIndex * 2;
                if (idx + 1 < arr.length) {
                  arr[idx] += uo.uvDelta[0] * w;
                  arr[idx + 1] += uo.uvDelta[1] * w;
                  uvModified = true;
                }
              }
            }
          } else if (pm.type === 8 && pm.materialOffsets) {
            this.applyMaterialMorphPass(pm, w, 0);
          }
        } else if (pm.type === 8 && pm.materialOffsets) {
          this.applyMaterialMorphPass(pm, w, 1);
        }
      }
    }

    if (uvModified && mesh) {
      const uvAttr = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
      if (uvAttr) uvAttr.needsUpdate = true;
      this.importedStageUVDirty = true;
    }

    if (bones.length > 0) {
      for (let i = 0; i < bones.length; i++) bones[i].updateMatrix();
      stageModel.root.updateMatrixWorld(true);
    }
  }

  private applyMaterialMorphPass(pm: PMXMorphDef, w: number, targetOp: 0 | 1) {
    if (!pm.materialOffsets) return;
    const mats = this.importedStageMaterialList;
    for (let k = 0; k < pm.materialOffsets.length; k++) {
      const mo = pm.materialOffsets[k];
      if (mo.op !== targetOp) continue;
      const start = mo.materialIndex === -1 ? 0 : mo.materialIndex;
      const end = mo.materialIndex === -1 ? mats.length : mo.materialIndex + 1;
      for (let mIdx = start; mIdx < end && mIdx < mats.length; mIdx++) {
        if (mIdx < 0) continue;
        const lu = mats[mIdx].userData?.stageMatUniforms as StageMaterialLocalUniforms | undefined;
        if (!lu) continue;
        if (targetOp === 0) {
          lu.uMatDiffuse.value.x *= THREE.MathUtils.lerp(1, mo.diffuse[0], w);
          lu.uMatDiffuse.value.y *= THREE.MathUtils.lerp(1, mo.diffuse[1], w);
          lu.uMatDiffuse.value.z *= THREE.MathUtils.lerp(1, mo.diffuse[2], w);
          lu.uMatDiffuse.value.w *= THREE.MathUtils.lerp(1, mo.diffuse[3], w);
          lu.uMatSpecular.value.x *= THREE.MathUtils.lerp(1, mo.specular[0], w);
          lu.uMatSpecular.value.y *= THREE.MathUtils.lerp(1, mo.specular[1], w);
          lu.uMatSpecular.value.z *= THREE.MathUtils.lerp(1, mo.specular[2], w);
          lu.uMatSpecPower.value *= THREE.MathUtils.lerp(1, mo.specularPower, w);
          lu.uMatAmbient.value.x *= THREE.MathUtils.lerp(1, mo.ambient[0], w);
          lu.uMatAmbient.value.y *= THREE.MathUtils.lerp(1, mo.ambient[1], w);
          lu.uMatAmbient.value.z *= THREE.MathUtils.lerp(1, mo.ambient[2], w);
          lu.uMatTexCoef.value.x *= THREE.MathUtils.lerp(1, mo.texCoef[0], w);
          lu.uMatTexCoef.value.y *= THREE.MathUtils.lerp(1, mo.texCoef[1], w);
          lu.uMatTexCoef.value.z *= THREE.MathUtils.lerp(1, mo.texCoef[2], w);
          lu.uMatTexCoef.value.w *= THREE.MathUtils.lerp(1, mo.texCoef[3], w);
          lu.uMatSphereCoef.value.x *= THREE.MathUtils.lerp(1, mo.sphereCoef[0], w);
          lu.uMatSphereCoef.value.y *= THREE.MathUtils.lerp(1, mo.sphereCoef[1], w);
          lu.uMatSphereCoef.value.z *= THREE.MathUtils.lerp(1, mo.sphereCoef[2], w);
          lu.uMatSphereCoef.value.w *= THREE.MathUtils.lerp(1, mo.sphereCoef[3], w);
        } else {
          lu.uMatDiffuse.value.x = Math.max(0, lu.uMatDiffuse.value.x + mo.diffuse[0] * w);
          lu.uMatDiffuse.value.y = Math.max(0, lu.uMatDiffuse.value.y + mo.diffuse[1] * w);
          lu.uMatDiffuse.value.z = Math.max(0, lu.uMatDiffuse.value.z + mo.diffuse[2] * w);
          lu.uMatDiffuse.value.w = THREE.MathUtils.clamp(lu.uMatDiffuse.value.w + mo.diffuse[3] * w, 0, 1);
          lu.uMatSpecular.value.x = Math.max(0, lu.uMatSpecular.value.x + mo.specular[0] * w);
          lu.uMatSpecular.value.y = Math.max(0, lu.uMatSpecular.value.y + mo.specular[1] * w);
          lu.uMatSpecular.value.z = Math.max(0, lu.uMatSpecular.value.z + mo.specular[2] * w);
          lu.uMatSpecPower.value = Math.max(0, lu.uMatSpecPower.value + mo.specularPower * w);
          lu.uMatAmbient.value.x = Math.max(0, lu.uMatAmbient.value.x + mo.ambient[0] * w);
          lu.uMatAmbient.value.y = Math.max(0, lu.uMatAmbient.value.y + mo.ambient[1] * w);
          lu.uMatAmbient.value.z = Math.max(0, lu.uMatAmbient.value.z + mo.ambient[2] * w);
          lu.uMatTexCoef.value.x = Math.max(0, lu.uMatTexCoef.value.x + mo.texCoef[0] * w);
          lu.uMatTexCoef.value.y = Math.max(0, lu.uMatTexCoef.value.y + mo.texCoef[1] * w);
          lu.uMatTexCoef.value.z = Math.max(0, lu.uMatTexCoef.value.z + mo.texCoef[2] * w);
          lu.uMatTexCoef.value.w = THREE.MathUtils.clamp(lu.uMatTexCoef.value.w + mo.texCoef[3] * w, 0, 1);
          lu.uMatSphereCoef.value.x = Math.max(0, lu.uMatSphereCoef.value.x + mo.sphereCoef[0] * w);
          lu.uMatSphereCoef.value.y = Math.max(0, lu.uMatSphereCoef.value.y + mo.sphereCoef[1] * w);
          lu.uMatSphereCoef.value.z = Math.max(0, lu.uMatSphereCoef.value.z + mo.sphereCoef[2] * w);
          lu.uMatSphereCoef.value.w = THREE.MathUtils.clamp(lu.uMatSphereCoef.value.w + mo.sphereCoef[3] * w, 0, 1);
        }
      }
    }
  }

  clearImportedStage() {
    while (this.importedStageGroup.children.length > 0) {
      const obj = this.importedStageGroup.children[0];
      this.importedStageGroup.remove(obj);
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
    this.importedStageObj = null;
    this.importedStageModel = null;
    this.importedStageExtraModels = [];
    this.importedStageVMD = null;
    this.importedStageKind = null;
    this.importedStageBaseScale = 1.0;
    this.lastAppliedStageScale = 1.0;
    this.importedStageBasePos.set(0, 0, 0);
    this.importedStageLocalBox.makeEmpty();
    this.importedStageMorphOverrides.clear();
    this.importedStageBoneRestPos = [];
    this.importedStageBoneRestQuat = [];
    this.importedStageMaterialList = [];
    this.importedStageBaseUV = null;
    this.importedStageUVDirty = false;
    this.importedHasALMaterials = false;
    this.importedDetectedMirrorProxy = false;
    this.importedMirrorLocalY = null;
    this.lastStageDoubleSided = null;
    this.lastHideMirrorProxyQuads = null;
    this.importedPartCount = 0;
  }

  private ensureStageReflector(texRes: number): Reflector {
    if (this.stageReflector && this.lastReflTexRes === texRes) {
      return this.stageReflector;
    }
    if (this.stageReflector) {
      this.stageReflectorGroup.remove(this.stageReflector);
      this.stageReflector.geometry.dispose();
      this.stageReflector.dispose();
      this.stageReflector = null;
      this.stageReflectorUniforms = null;
    }

    const geo = new THREE.CircleGeometry(1.0, 48);
    const reflector = new Reflector(geo, {
      clipBias: 0.008,
      textureWidth: texRes,
      textureHeight: texRes,
      color: 0xffffff,
      multisample: 0,
      shader: WORKING_FLOOR_REFLECTOR_SHADER,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.renderOrder = 2;

    const mat = reflector.material as THREE.ShaderMaterial;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.depthTest = true;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -1;
    mat.blending = THREE.CustomBlending;
    mat.blendEquation = THREE.AddEquation;
    mat.blendSrc = THREE.SrcAlphaFactor;
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.ZeroFactor;
    mat.blendDstAlpha = THREE.OneFactor;
    mat.needsUpdate = true;

    const origBeforeRender = reflector.onBeforeRender;
    reflector.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
      if (this.isMobileDevice && this.reflHalfRate && (this.reflFrameCounter & 1) === 1) {
        return;
      }
      this.reflBeforeRenderHook?.();
      try {
        origBeforeRender.call(reflector, renderer, scene, camera, geometry, material, group);
      } finally {
        this.reflAfterRenderHook?.();
      }
    };

    this.stageReflector = reflector;
    this.stageReflectorUniforms = mat.uniforms as unknown as typeof WORKING_FLOOR_REFLECTOR_SHADER.uniforms;
    this.lastReflTexRes = texRes;
    this.stageReflectorGroup.add(reflector);
    return reflector;
  }

  hasMirrorProxyDetected(): boolean {
    return this.importedDetectedMirrorProxy;
  }

  syncStageFloorReflection(
    cfg: StageFloorReflectionConfig | undefined,
    stageCfg: StageAdvancedConfig,
    focusXZ: { x: number; z: number },
    onBeforeMirrorRender?: () => void,
    onAfterMirrorRender?: () => void
  ) {
    const rc = cfg ?? DEFAULT_STAGE_FLOOR_REFLECTION_CONFIG;
    this.reflBeforeRenderHook = onBeforeMirrorRender ?? null;
    this.reflAfterRenderHook = onAfterMirrorRender ?? null;
    this.reflHalfRate = rc.halfRateMobile;
    this.reflFrameCounter = (this.reflFrameCounter + 1) & 0xffff;

    // Live-sync proxy white-quad suppression visibility when toggled
    if (this.lastHideMirrorProxyQuads !== rc.hideMirrorProxyQuads) {
      this.hideMirrorProxyQuads = rc.hideMirrorProxyQuads;
      this.lastHideMirrorProxyQuads = rc.hideMirrorProxyQuads;
      for (let i = 0; i < this.importedStageMaterialList.length; i++) {
        const m = this.importedStageMaterialList[i];
        if (m.userData?.isProxyQuad) {
          m.visible = !rc.hideMirrorProxyQuads;
        }
      }
    }

    const hasImported = this.hasImportedStage();
    const stageMode = stageCfg.stageMode ?? 'kawaii360';
    const modularMirrorActive =
      !hasImported &&
      stageMode === 'modular' &&
      stageCfg.floorEnabled &&
      (stageCfg.reflectiveReflection > 0.03 || stageCfg.floorType === 'mirror');

    const active =
      !this.isSoftwareGl &&
      (rc.enabled || modularMirrorActive) &&
      (hasImported || stageMode !== 'modular' || stageCfg.floorEnabled);

    if (!active) {
      this.stageReflectorGroup.visible = false;
      return;
    }

    const baseMax = this.isMobileDevice ? 512 : 1024;
    const texRes = Math.max(
      128,
      Math.min(1024, Math.round((baseMax * THREE.MathUtils.clamp(rc.resolutionScale, 0.2, 1.0)) / 32) * 32)
    );
    const reflector = this.ensureStageReflector(texRes);
    this.stageReflectorGroup.visible = true;

    let targetY = rc.floorOffsetY;
    let targetRadius = rc.reflectionRadius;
    if (hasImported) {
      const totalScale = this.importedStageBaseScale * this.lastAppliedStageScale;
      const stageOffY = stageCfg.stageAutoLuminous?.stageOffsetY ?? 0;
      const autoY =
        this.importedMirrorLocalY !== null
          ? this.importedMirrorLocalY * totalScale + (this.importedStageObj?.position.y ?? 0)
          : stageOffY;
      targetY = (rc.autoMatchStageFloor ? autoY : 0) + rc.floorOffsetY;
      const wb = this.getImportedStageWorldBounds();
      if (rc.autoMatchStageFloor && wb) {
        targetRadius = THREE.MathUtils.clamp(Math.max(wb.horizRadius * 0.95, 5.5), 4.0, 28.0);
      }
    } else if (rc.autoMatchStageFloor) {
      if (stageMode === 'modular') {
        targetRadius = Math.max(3.5, stageCfg.floorSize * 0.55);
      } else {
        targetRadius = 12.0 * (stageCfg.kawaiiProperties?.stageScale ?? 1.0);
        if ((stageCfg.kawaiiBackdrop ?? 'vanilla_normal') !== 'nothing_at_all') {
          targetY = 0.044 + rc.floorOffsetY;
        }
      }
    }

    reflector.position.set(0, targetY, 0);
    reflector.scale.set(targetRadius, targetRadius, 1);

    const u = this.stageReflectorUniforms;
    if (u) {
      const effectiveOpacity =
        !rc.enabled && modularMirrorActive
          ? THREE.MathUtils.clamp(
              stageCfg.floorType === 'mirror'
                ? Math.max(0.45, stageCfg.reflectiveReflection)
                : stageCfg.reflectiveReflection,
              0.05,
              0.92
            )
          : rc.opacity;
      u.uOpacity.value = effectiveOpacity;
      u.uFresnelPower.value = rc.fresnelPower;
      u.uHeightFade.value = rc.heightFade;
      u.uBlurRadius.value = rc.blurRadius;
      u.color.value.set(rc.tintColor || '#ffffff');
      u.uBrightness.value = rc.brightness;
      u.uSaturation.value = rc.saturation;
      u.uRadius.value = targetRadius;
      u.uEdgeFeather.value = rc.edgeFeather;
      u.uTexelSize.value.set(1 / texRes, 1 / texRes);
      u.uFocusXZ.value.set(focusXZ.x, focusXZ.z);
    }
  }

  private savedOverlayVis = {
    fog: false,
    particles: false,
    reflector: false,
  };

  setDepthMaskOverlayHidden(hidden: boolean) {
    if (hidden) {
      this.savedOverlayVis.fog = this.grooveFogMesh.visible;
      this.savedOverlayVis.particles = this.particlePoints.visible;
      this.savedOverlayVis.reflector = this.stageReflectorGroup.visible;
      this.grooveFogMesh.visible = false;
      this.particlePoints.visible = false;
      this.stageReflectorGroup.visible = false;
    } else {
      this.grooveFogMesh.visible = this.savedOverlayVis.fog;
      this.particlePoints.visible = this.savedOverlayVis.particles;
      this.stageReflectorGroup.visible = this.savedOverlayVis.reflector;
    }
  }

  dispose() {
    this.clearImportedStage();
    this.disposeVariantDecor();
    this.clearOutlineLines();
    if (this.stageReflector) {
      this.stageReflectorGroup.remove(this.stageReflector);
      this.stageReflector.geometry.dispose();
      this.stageReflector.dispose();
      this.stageReflector = null;
      this.stageReflectorUniforms = null;
    }
    this.floorMesh.geometry.dispose();
    (this.floorMesh.material as THREE.Material).dispose();
    this.grooveFogMesh.geometry.dispose();
    (this.grooveFogMesh.material as THREE.Material).dispose();
    this.particleGeometry.dispose();
    this.particleMaterial.dispose();
    this.outlineMaterial.dispose();
    this.haloMaterial.dispose();
    this.floorTextures.forEach((t) => t.dispose());
    this.particleTextures.forEach((t) => t.dispose());
  }
}
