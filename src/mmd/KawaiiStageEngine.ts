import * as THREE from 'three';
import loveNeonHeartImgUrl from '../assets/images/love_neon_outline_1796182713274.jpg';
import sakuraNeonImgUrl from '../assets/images/sakura_neon_outline_1796183022130.jpg';
import butterflyNeonImgUrl from '../assets/images/butterfly_neon_outline_1796183023208.jpg';
import crystalNeonImgUrl from '../assets/images/crystal_bow_outline_1796183024434.jpg';
import girlySparkleImgUrl from '../assets/images/girly_sparkle_glint_1796182713800.jpg';
import neonFlameRibbonImgUrl from '../assets/images/neon_flame_ribbon_1796354250958.jpg';
import neonFireOrbImgUrl from '../assets/images/neon_fire_orb_1796354251223.jpg';
import {
  buildNeonBenchGeometries,
  buildRoadLampGeometries,
  OutlineOrbPath,
  ROAD_LAMP_HEAD_Z,
} from './StageDecorGeometry';
import { DEFAULT_STAGE_PROPERTIES, StageBackdrop, StageProperties } from '../types';

export interface StageEngineOptions {
  keyLight?: THREE.DirectionalLight;
  rimLight?: THREE.DirectionalLight;
  hemiLight?: THREE.HemisphereLight;
  isMobileDevice?: boolean;
  isSoftwareGl?: boolean;
  active?: boolean;
  helioPerfMode?: boolean;
}

export interface StageUpdateOptions {
  focusX?: number;
  focusZ?: number;
  impulseX?: number;
  impulseZ?: number;
}

export class KawaiiStageEngine {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ownsLights = false;
  private isMobileDevice: boolean;
  private isSoftwareGl: boolean;
  private isActive: boolean;
  private helioPerfMode: boolean;
  private modelLoadTier = 1;
  private sceneFogEnabled = true;
  private outlineFrameParity = 0;
  private disposed = false;
  private elapsedSec = 0;
  currentBackdrop: StageBackdrop = 'vanilla_normal';
  stageNeonColor = '#ff2e74';
  stageProperties: StageProperties = { ...DEFAULT_STAGE_PROPERTIES };
  private vanillaStageGroup: THREE.Group;
  private vanillaFloorAndPropsGroup: THREE.Group;
  private vanillaPropsGroup: THREE.Group;
  private vanillaSkyDomeGeo: THREE.BufferGeometry;
  private vanillaSkyDomeMat: THREE.ShaderMaterial;
  private vanillaSkyDomeMesh: THREE.Mesh;
  private vanillaFloorMat: THREE.MeshLambertMaterial;
  private vanillaBorderMat: THREE.MeshLambertMaterial;
  private vanillaNeonRingMat: THREE.MeshBasicMaterial;
  private vanillaHaloMat: THREE.MeshBasicMaterial;
  private vanillaHeartMat: THREE.ShaderMaterial;
  private vanillaSparkleMat: THREE.ShaderMaterial;
  private vanillaHeartGeo: THREE.BufferGeometry;
  private vanillaSparkleGeo: THREE.BufferGeometry;
  private baseParticleHeartCount = 64;
  private baseParticleSparkleCount = 136;
  private particlePhaseTime = 0;
  private fogPhaseTime = 0;
  private groovePhaseTime = 0;
  private skyRotAngle = 0;
  private vanillaHeartTex: THREE.CanvasTexture;
  private vanillaSakuraTex: THREE.CanvasTexture;
  private vanillaButterflyTex: THREE.CanvasTexture;
  private vanillaCrystalTex: THREE.CanvasTexture;
  private vanillaSparkleTex: THREE.CanvasTexture;
  private vanillaHaloTex: THREE.CanvasTexture;
  private vanillaFlameRibbonTex: THREE.CanvasTexture;
  private vanillaFireOrbTex: THREE.CanvasTexture;
  private outlineGrooveUniforms = {
    uGrooveTime: { value: 0 },
    uThemeColor: { value: new THREE.Color(0xff0a5c) },
    uFireColor: { value: new THREE.Color(0xff6220) },
    uBloomBoost: { value: DEFAULT_STAGE_PROPERTIES.outlineGrooveBloom },
    uFireMix: { value: DEFAULT_STAGE_PROPERTIES.outlineGrooveFireMix },
  };
  private vanillaRingFireOverlayGeoOuter: THREE.BufferGeometry;
  private vanillaRingFireOverlayGeoInner: THREE.BufferGeometry;
  private vanillaRingFireOverlayMat: THREE.ShaderMaterial;
  private vanillaRingFireBloomGeoOuter: THREE.BufferGeometry;
  private vanillaRingFireBloomGeoInner: THREE.BufferGeometry;
  private vanillaRingFireBloomMat: THREE.ShaderMaterial;
  private ringFireBloomMeshes: THREE.Mesh[] = [];
  private vanillaRingFireGroup: THREE.Group;
  private vanillaLampPostGeo: THREE.BufferGeometry;
  private vanillaLampOutlineGeo: THREE.BufferGeometry;
  private vanillaLampOutlineBloomGeo: THREE.BufferGeometry;
  private vanillaLampBulbGeo: THREE.BufferGeometry;
  private vanillaLampBeamGeo: THREE.BufferGeometry;
  private vanillaLampPostMat: THREE.MeshLambertMaterial;
  private vanillaLampOutlineMat: THREE.MeshBasicMaterial;
  private vanillaLampOutlineBloomMat: THREE.ShaderMaterial;
  private vanillaLampBulbMat: THREE.MeshBasicMaterial;
  private vanillaLampBeamMat: THREE.ShaderMaterial;
  private lampOutlineBloomInst: THREE.InstancedMesh;
  private vanillaBenchFrameGeo: THREE.BufferGeometry;
  private vanillaBenchCushionGeo: THREE.BufferGeometry;
  private vanillaBenchNeonGeo: THREE.BufferGeometry;
  private vanillaBenchNeonBloomGeo: THREE.BufferGeometry;
  private vanillaBenchFrameMat: THREE.MeshLambertMaterial;
  private vanillaBenchCushionMat: THREE.MeshLambertMaterial;
  private vanillaBenchNeonMat: THREE.MeshBasicMaterial;
  private vanillaBenchNeonBloomMat: THREE.ShaderMaterial;
  private benchNeonBloomInst: THREE.InstancedMesh;
  private outlineRingOrbsGeo: THREE.BufferGeometry;
  private outlineRingOrbsMat: THREE.ShaderMaterial;
  private outlineRingOrbsPoints: THREE.Points;
  private ringOrbCount = 0;
  private outlinePropOrbsGeo: THREE.BufferGeometry;
  private outlinePropOrbsMat: THREE.ShaderMaterial;
  private outlinePropOrbsPoints: THREE.Points;
  private propOrbTracks: {
    pts: Float32Array;
    ptCount: number;
    closed: boolean;
    phase0: number;
    speedMul: number;
    bobPhase: number;
  }[] = [];
  private propOrbCount = 0;
  private activePropOrbCount = 0;
  private baseLampPools: THREE.Vector2[] = [];
  private floorSpotUniforms = {
    uSpotCenterXZ: { value: new THREE.Vector2(0, 0) },
    uSpotGlowColor: { value: new THREE.Color(0xff146c) },
    uFloorAmbient: { value: DEFAULT_STAGE_PROPERTIES.floorAmbient },
    uSpotMult: { value: DEFAULT_STAGE_PROPERTIES.spotlightIntensity },
    uFloorPattern: { value: 0 },
    uStageTime: { value: 0 },
    uLampPools: {
      value: [
        new THREE.Vector2(),
        new THREE.Vector2(),
        new THREE.Vector2(),
        new THREE.Vector2(),
        new THREE.Vector2(),
        new THREE.Vector2(),
      ],
    },
  };
  private stageBasePalette = {
    ringHex: 0xff0a5c,
    haloHex: 0xff0858,
    lampOutlineHex: 0xff0a5c,
    lampBulbHex: 0xffcfe0,
    beamHex: 0xff146c,
    spotGlowHex: 0xff146c,
    benchNeonHex: 0xff0a5c,
    fogAHex: 0xff0055,
    fogBHex: 0xff429e,
    heartGlowBoost: 2.2,
    tintAHex: 0xff004c,
    tintBHex: 0xff1e78,
    tintCHex: 0xff4da6,
    sparkleAHex: 0xfff0f6,
    sparkleBHex: 0xff4295,
    sparkleCHex: 0xff0858,
    skyMode: 0,
    skyTopHex: 0x07030c,
    skyHorizonHex: 0x3b0c28,
    skyAccentHex: 0xff2277,
  };
  private lampSwayUniforms = {
    uLampTime: { value: 0 },
    uLampJiggle: { value: new THREE.Vector2(0, 0) },
  };
  private lampJiggle = { x: 0, z: 0, vx: 0, vz: 0 };
  private prevActiveChestY = 0;
  private activeChestYInit = false;
  private vanillaFloorFogGeo: THREE.BufferGeometry;
  private vanillaFloorFogMat: THREE.ShaderMaterial;
  private vanillaFloorFogMesh: THREE.Mesh;
  private fogNoiseTex: THREE.DataTexture;
  private lampFloorLutTex: THREE.DataTexture;
  private lampFloorLutData = new Uint8Array(128 * 128 * 4);
  private lastLutScale = -1;
  stageFloorFog = true;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, options: StageEngineOptions = {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.isMobileDevice = Boolean(options.isMobileDevice);
    this.isSoftwareGl = Boolean(options.isSoftwareGl);
    this.isActive = options.active ?? true;
    this.helioPerfMode = Boolean(options.helioPerfMode);

    if (options.keyLight && options.rimLight && options.hemiLight) {
      this.keyLight = options.keyLight;
      this.rimLight = options.rimLight;
      this.hemiLight = options.hemiLight;
    } else {
      this.ownsLights = true;
      this.keyLight = options.keyLight ?? new THREE.DirectionalLight(0xfff2f4, 1.34);
      this.keyLight.position.set(2.8, 4.5, 3.2);
      this.rimLight = options.rimLight ?? new THREE.DirectionalLight(0xff2e7a, 0.98);
      this.rimLight.position.set(-2.5, 2.4, -3.5);
      this.hemiLight = options.hemiLight ?? new THREE.HemisphereLight(0xffe6ef, 0x2e1020, 0.48);
      if (!options.keyLight) this.scene.add(this.keyLight);
      if (!options.rimLight) this.scene.add(this.rimLight);
      if (!options.hemiLight) this.scene.add(this.hemiLight);
    }

    this.vanillaStageGroup = new THREE.Group();
    this.vanillaStageGroup.visible = true;

    this.vanillaFloorAndPropsGroup = new THREE.Group();
    this.vanillaPropsGroup = new THREE.Group();
    this.vanillaFloorAndPropsGroup.add(this.vanillaPropsGroup);
    this.vanillaStageGroup.add(this.vanillaFloorAndPropsGroup);

    // 360° Panoramic GPU Sky Dome (Single draw call, BackSide sphere, zero scene fog washout)
    this.vanillaSkyDomeGeo = new THREE.SphereGeometry(42, 24, 16);
    this.vanillaSkyDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRotAngle: { value: 0 },
        uSkyMode: { value: 0 },
        uSkyBrightness: { value: 1.0 },
        uSkyTopColor: { value: new THREE.Color(0x07030c) },
        uSkyHorizonColor: { value: new THREE.Color(0x3b0c28) },
        uSkyAccentColor: { value: new THREE.Color(0xff2277) },
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform float uTime;
        uniform float uRotAngle;
        uniform float uSkyMode;
        uniform float uSkyBrightness;
        uniform vec3 uSkyTopColor;
        uniform vec3 uSkyHorizonColor;
        uniform vec3 uSkyAccentColor;
        varying vec3 vLocalDir;

        float skyHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          float cR = cos(uRotAngle);
          float sR = sin(uRotAngle);
          vec2 rxz = vec2(dir.x * cR - dir.z * sR, dir.x * sR + dir.z * cR);
          float y = dir.y;
          float ang = atan(rxz.y, rxz.x);
          float angNorm = ang / 6.2831853 + 0.5;

          float horizonBand = exp(-abs(y) * 4.6);
          float upperMix = smoothstep(-0.08, 0.62, y);
          vec3 col = mix(uSkyHorizonColor, uSkyTopColor, upperMix);
          col += uSkyAccentColor * horizonBand * 0.24;

          // Lightweight 360° twinkling stars above horizon
          if (y > -0.04) {
            vec2 starUv = vec2(angNorm * 110.0, (y + 0.05) * 48.0);
            vec2 cell = floor(starUv);
            vec2 fuv = fract(starUv) - 0.5;
            float rnd = skyHash(cell);
            float starThreshold = uSkyMode > 3.5 && uSkyMode < 4.5 ? 0.90 : 0.955;
            if (rnd > starThreshold) {
              float d = length(fuv);
              float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + rnd * 4.5) + rnd * 40.0);
              float starDot = smoothstep(0.26, 0.02, d) * twinkle * smoothstep(-0.02, 0.22, y);
              float starBoost = uSkyMode > 3.5 && uSkyMode < 4.5 ? 1.35 : 0.85;
              col += mix(vec3(1.0), uSkyAccentColor, 0.35) * starDot * starBoost;
            }
          }

          if (uSkyMode > 0.5 && uSkyMode < 1.5) {
            // Mode 1: Aurora Borealis 360° flowing curtains
            float waveA = sin(ang * 3.0 + uTime * 0.28 + sin(ang * 5.0 - uTime * 0.22) * 0.8);
            float waveB = cos(ang * 4.0 - uTime * 0.24 + sin(ang * 2.0 + uTime * 0.19));
            float bandY = 0.24 + waveA * 0.09 + waveB * 0.06;
            float curtain = exp(-pow(abs(y - bandY) * 6.2, 1.6)) * smoothstep(0.0, 0.14, y);
            float shimmer = 0.58 + 0.42 * sin(ang * 14.0 + uTime * 1.1 + waveA * 3.0);
            vec3 auroraA = uSkyAccentColor;
            vec3 auroraB = vec3(0.45, 0.28, 1.0);
            col += mix(auroraA, auroraB, 0.5 + 0.5 * waveB) * curtain * (0.75 + 0.65 * shimmer);
          } else if (uSkyMode > 1.5 && uSkyMode < 2.5) {
            // Mode 2: Cyber City 360° skyline silhouettes + neon horizon haze
            float bCol = floor(angNorm * 56.0);
            float bH = 0.03 + skyHash(vec2(bCol, 7.3)) * 0.17;
            float inBuilding = step(0.0, y) * (1.0 - step(bH, y));
            col = mix(col, uSkyTopColor * 0.32, inBuilding * 0.88);
            float winGridX = step(0.32, fract(angNorm * 168.0));
            float winGridY = step(0.55, fract(y * 85.0));
            float winMask = skyHash(vec2(floor(angNorm * 168.0), floor(y * 85.0)));
            float litWin = inBuilding * winGridX * winGridY * step(0.62, winMask);
            vec3 neonWinCol = mix(uSkyAccentColor, vec3(1.0, 0.18, 0.72), step(0.82, winMask));
            col += neonWinCol * litWin * 0.75;
            // Subtle lower 360° synth horizon line
            float underGrid = smoothstep(0.0, -0.45, y) * pow(max(0.0, sin(ang * 24.0)), 14.0);
            col += uSkyAccentColor * underGrid * 0.28;
          } else if (uSkyMode > 2.5 && uSkyMode < 3.5) {
            // Mode 3: Sunset Idol 360° warm horizon + glowing twilight sun halo
            vec3 sunDir = normalize(vec3(-0.35, 0.12, -0.92));
            float sunDot = max(0.0, dot(vec3(rxz.x, y, rxz.y), sunDir));
            float sunDisc = smoothstep(0.985, 0.996, sunDot);
            float sunHalo = pow(sunDot, 12.0) * 0.65 + pow(sunDot, 4.0) * 0.28;
            col += vec3(1.0, 0.72, 0.38) * (sunDisc * 1.4 + sunHalo);
            float cloudRib = 0.5 + 0.5 * sin(ang * 5.0 + y * 14.0 + uTime * 0.2);
            col += uSkyAccentColor * horizonBand * cloudRib * 0.32;
          } else if (uSkyMode > 3.5 && uSkyMode < 4.5) {
            // Mode 4: Galaxy Nebula 360° swirling cosmic band
            float galPlane = abs(dot(vec3(rxz.x, y, rxz.y), normalize(vec3(0.42, 0.76, 0.49))));
            float dust = exp(-galPlane * 4.5);
            float cloud = 0.55 + 0.45 * sin(ang * 4.0 + y * 8.0 + uTime * 0.15);
            col += mix(uSkyAccentColor, vec3(0.18, 0.78, 1.0), 0.5 + 0.5 * sin(ang * 2.0)) * dust * cloud * 0.55;
          } else if (uSkyMode > 4.5) {
            // Mode 5: Idol Concert 360° sweeping arena beams
            float beamA = pow(max(0.0, sin(ang * 6.0 + uTime * 0.65 + y * 2.4)), 10.0);
            float beamB = pow(max(0.0, cos(ang * 5.0 - uTime * 0.52 - y * 1.8)), 10.0);
            float maskY = smoothstep(-0.02, 0.15, y) * (1.0 - smoothstep(0.45, 0.95, y));
            col += (uSkyAccentColor * beamA + vec3(0.65, 0.35, 1.0) * beamB) * maskY * 0.55;
          }

          col *= max(0.0, uSkyBrightness);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.vanillaSkyDomeMesh = new THREE.Mesh(this.vanillaSkyDomeGeo, this.vanillaSkyDomeMat);
    // Render after opaque stage + models (renderOrder 0) so Mali Hardware Early-Z discards 60-75% occluded sky pixels
    this.vanillaSkyDomeMesh.renderOrder = 1;
    this.vanillaSkyDomeMesh.frustumCulled = false;
    this.vanillaStageGroup.add(this.vanillaSkyDomeMesh);

    this.fogNoiseTex = this.createFogNoiseTexture();
    this.lampFloorLutTex = new THREE.DataTexture(
      this.lampFloorLutData,
      128,
      128,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.lampFloorLutTex.wrapS = THREE.ClampToEdgeWrapping;
    this.lampFloorLutTex.wrapT = THREE.ClampToEdgeWrapping;
    this.lampFloorLutTex.minFilter = THREE.LinearFilter;
    this.lampFloorLutTex.magFilter = THREE.LinearFilter;
    this.lampFloorLutTex.generateMipmaps = false;

    const vanillaRimGeo = new THREE.CylinderGeometry(6.6, 6.8, 0.04, 32, 1, true);
    const vanillaTopGeo = new THREE.CircleGeometry(6.6, 32);
    this.vanillaFloorMat = new THREE.MeshLambertMaterial({
      color: 0xf4b6cd,
    });
    // Night-spotlight area-of-effect shader: LUT-baked road-lamp pools + dynamic hero spotlight + optional neon floor patterns
    this.vanillaFloorMat.customProgramCacheKey = () => 'night-floor-spotlight-v4';
    this.vanillaFloorMat.onBeforeCompile = (shader) => {
      shader.uniforms.uSpotCenterXZ = this.floorSpotUniforms.uSpotCenterXZ;
      shader.uniforms.uSpotGlowColor = this.floorSpotUniforms.uSpotGlowColor;
      shader.uniforms.uFloorAmbient = this.floorSpotUniforms.uFloorAmbient;
      shader.uniforms.uSpotMult = this.floorSpotUniforms.uSpotMult;
      shader.uniforms.uFloorPattern = this.floorSpotUniforms.uFloorPattern;
      shader.uniforms.uStageTime = this.floorSpotUniforms.uStageTime;
      shader.uniforms.uLampFloorLut = { value: this.lampFloorLutTex };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vFloorXZ;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vFloorXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec2 uSpotCenterXZ;
          uniform vec3 uSpotGlowColor;
          uniform float uFloorAmbient;
          uniform float uSpotMult;
          uniform float uFloorPattern;
          uniform float uStageTime;
          uniform sampler2D uLampFloorLut;
          varying vec2 vFloorXZ;

          float flHash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec2 dHeroV = vFloorXZ - uSpotCenterXZ;
          float heroSpot = 1.0 - smoothstep(1.3924, 3.6864, dot(dHeroV, dHeroV));
          vec2 lampLut = texture2D(uLampFloorLut, vFloorXZ * 0.05102041 + 0.5).rg;
          float lampSpot = lampLut.r;
          float lampCore = lampLut.g;
          float litArea = max(heroSpot, lampSpot);
          float baseAmb = clamp(uFloorAmbient, 0.015, 1.0);
          outgoingLight *= mix(baseAmb, 1.08, litArea);
          outgoingLight += uSpotGlowColor * (lampCore * 0.42 + lampSpot * 0.14 + heroSpot * 0.12) * uSpotMult;

          if (uFloorPattern > 0.5) {
            float patGlow = 0.0;
            float radSq = dot(vFloorXZ, vFloorXZ);
            float radialMask = 1.0 - smoothstep(23.04, 40.96, radSq);
            if (uFloorPattern < 1.5) {
              vec2 g = abs(fract(vFloorXZ * 1.15 - 0.5) - 0.5);
              float line = 1.0 - smoothstep(0.02, 0.065, min(g.x, g.y));
              float pulse = 0.72 + 0.28 * sin(sqrt(radSq) * 1.8 - uStageTime * 2.2);
              patGlow = line * pulse * 0.42;
            } else if (uFloorPattern < 2.5) {
              float r = sqrt(radSq);
              float ring = 1.0 - smoothstep(0.03, 0.09, abs(fract(r * 0.75 - uStageTime * 0.24) - 0.5));
              float ang = atan(vFloorXZ.y, vFloorXZ.x);
              float petals = 0.55 + 0.45 * sin(ang * 6.0 + r * 1.4 - uStageTime * 1.4);
              patGlow = ring * petals * 0.48;
            } else {
              vec2 sUv = vFloorXZ * 2.6;
              vec2 sc = floor(sUv);
              vec2 sf = fract(sUv) - 0.5;
              float rnd = flHash(sc);
              if (rnd > 0.74) {
                float tw = 0.45 + 0.55 * sin(uStageTime * (2.6 + rnd * 3.0) + rnd * 30.0);
                patGlow = smoothstep(0.0576, 0.0004, dot(sf, sf)) * tw * 0.65;
              }
            }
            outgoingLight += uSpotGlowColor * patGlow * radialMask * (0.28 + 0.72 * litArea);
          }
          #include <opaque_fragment>`
        );
    };
    const vanillaRim = new THREE.Mesh(vanillaRimGeo, this.vanillaFloorMat);
    vanillaRim.position.y = 0.02;
    const vanillaFloor = new THREE.Mesh(vanillaTopGeo, this.vanillaFloorMat);
    vanillaFloor.rotation.x = -Math.PI / 2;
    vanillaFloor.position.y = 0.04;
    vanillaFloor.receiveShadow = !this.isSoftwareGl;
    this.vanillaFloorAndPropsGroup.add(vanillaRim);
    this.vanillaFloorAndPropsGroup.add(vanillaFloor);

    // Dark night metallic stage trim border (recolored per theme)
    const borderRingGeo = new THREE.RingGeometry(6.48, 6.76, 36);
    this.vanillaBorderMat = new THREE.MeshLambertMaterial({
      color: 0x3b1326,
    });
    const borderRing = new THREE.Mesh(borderRingGeo, this.vanillaBorderMat);
    borderRing.rotation.x = -Math.PI / 2;
    borderRing.position.y = 0.042;
    this.vanillaFloorAndPropsGroup.add(borderRing);

    // Crisp Neon Stage Outline Rings (Additive glow, transparent inside)
    this.vanillaNeonRingMat = new THREE.MeshBasicMaterial({
      color: 0xff0a5c,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const loveOuterRing = new THREE.Mesh(new THREE.RingGeometry(6.30, 6.45, 44), this.vanillaNeonRingMat);
    loveOuterRing.rotation.x = -Math.PI / 2;
    loveOuterRing.position.y = 0.045;
    this.vanillaFloorAndPropsGroup.add(loveOuterRing);

    const loveInnerRing = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.13, 44), this.vanillaNeonRingMat);
    loveInnerRing.rotation.x = -Math.PI / 2;
    loveInnerRing.position.y = 0.045;
    this.vanillaFloorAndPropsGroup.add(loveInnerRing);

    // Subtle soft radial halo along rim (kept muted so night-spotlight contrast pops!)
    this.vanillaHaloTex = this.createRadialNeonHaloTexture();
    this.vanillaHaloMat = new THREE.MeshBasicMaterial({
      color: 0xff0858,
      map: this.vanillaHaloTex,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const haloRing = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 14.2), this.vanillaHaloMat);
    haloRing.rotation.x = -Math.PI / 2;
    haloRing.position.y = 0.043;
    this.vanillaFloorAndPropsGroup.add(haloRing);

    // Mipmapped 256px textures so thin neon outlines stay crisp & anti-aliased at all sprite sizes
    const maxAniso = this.isMobileDevice ? 1 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy?.() || 1);
    this.vanillaHeartTex = this.createKeyedNeonTexture(loveNeonHeartImgUrl, 256, 13, maxAniso, 0.12, 'heart');
    this.vanillaSakuraTex = this.createKeyedNeonTexture(sakuraNeonImgUrl, 256, 15, maxAniso, 0.04, 'ring');
    this.vanillaButterflyTex = this.createKeyedNeonTexture(butterflyNeonImgUrl, 256, 15, maxAniso, 0.04, 'ring');
    this.vanillaCrystalTex = this.createKeyedNeonTexture(crystalNeonImgUrl, 256, 15, maxAniso, 0.04, 'ring');
    this.vanillaSparkleTex = this.createKeyedNeonTexture(girlySparkleImgUrl, 128, 12, maxAniso, 0.02, 'sparkle');
    this.vanillaFlameRibbonTex = this.createSeamlessFlameRibbonTexture(neonFlameRibbonImgUrl, 512, 256, maxAniso);
    this.vanillaFireOrbTex = this.createKeyedNeonTexture(neonFireOrbImgUrl, 256, 14, maxAniso, 0.03, 'sparkle');

    // Animated Fiery Neon-Bloom Rings tightly hugging Stage Floor Outlines
    this.vanillaRingFireGroup = new THREE.Group();
    this.vanillaRingFireOverlayGeoOuter = new THREE.RingGeometry(6.27, 6.48, 72);
    this.vanillaRingFireOverlayGeoInner = new THREE.RingGeometry(2.03, 2.15, 64);
    this.vanillaRingFireBloomGeoOuter = new THREE.RingGeometry(5.96, 6.78, 72);
    this.vanillaRingFireBloomGeoInner = new THREE.RingGeometry(1.86, 2.32, 64);

    const makeRingFireShader = (isBloomPass: boolean) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uGrooveTime: this.outlineGrooveUniforms.uGrooveTime,
          uRibbonMap: { value: this.vanillaFlameRibbonTex },
          uThemeColor: this.outlineGrooveUniforms.uThemeColor,
          uFireColor: this.outlineGrooveUniforms.uFireColor,
          uBloomBoost: this.outlineGrooveUniforms.uBloomBoost,
          uFireMix: this.outlineGrooveUniforms.uFireMix,
          uIsBloomPass: { value: isBloomPass ? 1.0 : 0.0 },
        },
        vertexShader: `
          varying vec2 vRingXY;
          void main() {
            vRingXY = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          precision mediump float;
          uniform float uGrooveTime;
          uniform sampler2D uRibbonMap;
          uniform vec3 uThemeColor;
          uniform vec3 uFireColor;
          uniform float uBloomBoost;
          uniform float uFireMix;
          uniform float uIsBloomPass;
          varying vec2 vRingXY;

          void main() {
            float rad = length(vRingXY);
            float ang = atan(vRingXY.y, vRingXY.x);
            bool isOuter = rad > 4.0;
            float rMin = isOuter ? (uIsBloomPass > 0.5 ? 5.96 : 6.27) : (uIsBloomPass > 0.5 ? 1.86 : 2.03);
            float rMax = isOuter ? (uIsBloomPass > 0.5 ? 6.78 : 6.48) : (uIsBloomPass > 0.5 ? 2.32 : 2.15);
            float v = clamp((rad - rMin) / max(0.001, rMax - rMin), 0.0, 1.0);
            float uFreq = isOuter ? 8.0 : 4.0;
            float dir = isOuter ? 1.0 : -1.0;

            float uA = (ang / 6.2831853) * uFreq + uGrooveTime * 0.42 * dir;
            float uB = (ang / 6.2831853) * (uFreq * 0.5) - uGrooveTime * 0.24 * dir + 0.37;
            vec4 texA = texture2D(uRibbonMap, vec2(uA, v));
            vec4 texB = texture2D(uRibbonMap, vec2(uB, 1.0 - v));

            float centered = abs(v - 0.5) * 2.0;
            float radialEnv = uIsBloomPass > 0.5
              ? exp(-centered * centered * 3.8)
              : (1.0 - smoothstep(0.55, 1.0, centered));

            float energy = (texA.a * 0.78 + texB.a * 0.45) * radialEnv;
            if (energy < 0.015) discard;

            float lum = max(texA.r, max(texA.g, texA.b));
            vec3 ribbonRgb = mix(texA.rgb, texB.rgb, 0.32);
            vec3 neonFlameTint = mix(uThemeColor, mix(uFireColor, ribbonRgb, 0.65), uFireMix);
            vec3 hotCore = mix(neonFlameTint, vec3(1.0, 0.96, 0.92), pow(clamp(lum, 0.0, 1.0), 2.1) * (uIsBloomPass > 0.5 ? 0.35 : 0.75));
            float gain = (uIsBloomPass > 0.5 ? 0.68 : 1.15) * uBloomBoost;
            float alpha = clamp(energy * (uIsBloomPass > 0.5 ? 0.62 : 0.95) * uBloomBoost, 0.0, 1.0);
            gl_FragColor = vec4(hotCore * energy * gain, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });

    this.vanillaRingFireOverlayMat = makeRingFireShader(false);
    this.vanillaRingFireBloomMat = makeRingFireShader(true);

    const addStageRingFire = (
      geo: THREE.BufferGeometry,
      mat: THREE.ShaderMaterial,
      yPos: number,
      renderOrder: number,
      isBloom: boolean
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = yPos;
      m.renderOrder = renderOrder;
      if (isBloom) this.ringFireBloomMeshes.push(m);
      this.vanillaRingFireGroup.add(m);
    };
    addStageRingFire(this.vanillaRingFireBloomGeoOuter, this.vanillaRingFireBloomMat, 0.044, 2, true);
    addStageRingFire(this.vanillaRingFireBloomGeoInner, this.vanillaRingFireBloomMat, 0.044, 2, true);
    addStageRingFire(this.vanillaRingFireOverlayGeoOuter, this.vanillaRingFireOverlayMat, 0.047, 3, false);
    addStageRingFire(this.vanillaRingFireOverlayGeoInner, this.vanillaRingFireOverlayMat, 0.047, 3, false);
    this.vanillaFloorAndPropsGroup.add(this.vanillaRingFireGroup);

    // Chasing Fiery Comet Orbs along Outer & Inner Stage Rings
    const outerOrbCount = 48;
    const innerOrbCount = 28;
    this.ringOrbCount = outerOrbCount + innerOrbCount;
    const ringPosArr = new Float32Array(this.ringOrbCount * 3);
    const ringSeedArr = new Float32Array(this.ringOrbCount * 3);
    const ringOrbitArr = new Float32Array(this.ringOrbCount * 4);
    for (let i = 0; i < this.ringOrbCount; i++) {
      const isOuter = i < outerOrbCount;
      const idx = isOuter ? i : i - outerOrbCount;
      const groupLen = isOuter ? outerOrbCount : innerOrbCount;
      const radius = isOuter ? 6.375 : 2.09;
      const baseAng = (idx / groupLen) * Math.PI * 2;
      const dir = idx % 3 === 0 ? -1 : 1;
      const speedMul = (isOuter ? 0.24 : 0.42) * dir * (0.85 + 0.3 * ((idx * 17) % 5) / 4);
      const bobPhase = idx * 1.13 + (isOuter ? 0 : 2.1);
      const sizeScale = (isOuter ? 1.05 : 0.85) * (0.78 + 0.44 * (((idx * 29) % 7) / 6));
      const yBase = isOuter ? 0.08 : 0.072;

      ringPosArr[i * 3] = Math.cos(baseAng) * radius;
      ringPosArr[i * 3 + 1] = yBase;
      ringPosArr[i * 3 + 2] = Math.sin(baseAng) * radius;
      ringSeedArr[i * 3] = (idx / groupLen) * 6.28318;
      ringSeedArr[i * 3 + 1] = speedMul;
      ringSeedArr[i * 3 + 2] = sizeScale;
      ringOrbitArr[i * 4] = radius;
      ringOrbitArr[i * 4 + 1] = baseAng;
      ringOrbitArr[i * 4 + 2] = bobPhase;
      ringOrbitArr[i * 4 + 3] = yBase;
    }

    this.outlineRingOrbsGeo = new THREE.BufferGeometry();
    this.outlineRingOrbsGeo.setAttribute('position', new THREE.BufferAttribute(ringPosArr, 3));
    this.outlineRingOrbsGeo.setAttribute('aOrbSeed', new THREE.BufferAttribute(ringSeedArr, 3));
    this.outlineRingOrbsGeo.setAttribute('aOrbOrbit', new THREE.BufferAttribute(ringOrbitArr, 4));

    this.outlineRingOrbsMat = new THREE.ShaderMaterial({
      uniforms: {
        uGrooveTime: this.outlineGrooveUniforms.uGrooveTime,
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uOrbSize: { value: DEFAULT_STAGE_PROPERTIES.outlineGrooveSize },
        uMaxOrbPx: { value: this.isMobileDevice ? 40.0 : 66.0 },
        uOrbMap: { value: this.vanillaFireOrbTex },
        uThemeColor: this.outlineGrooveUniforms.uThemeColor,
        uFireColor: this.outlineGrooveUniforms.uFireColor,
        uBloomBoost: this.outlineGrooveUniforms.uBloomBoost,
        uFireMix: this.outlineGrooveUniforms.uFireMix,
      },
      vertexShader: `
        uniform float uGrooveTime;
        uniform float uPixelRatio;
        uniform float uOrbSize;
        uniform float uMaxOrbPx;
        attribute vec3 aOrbSeed;
        attribute vec4 aOrbOrbit;
        varying float vAlpha;
        varying float vRot;
        void main() {
          float ang = aOrbOrbit.y + uGrooveTime * aOrbSeed.y + sin(uGrooveTime * 2.1 + aOrbOrbit.z) * 0.04;
          float r = aOrbOrbit.x + sin(uGrooveTime * 3.4 + aOrbOrbit.z) * 0.032;
          vec3 orbPos = vec3(
            cos(ang) * r,
            aOrbOrbit.w + sin(uGrooveTime * 4.2 + aOrbOrbit.z) * 0.025,
            sin(ang) * r
          );
          float groovePulse = 0.80 + 0.28 * sin(uGrooveTime * 4.4 + aOrbSeed.x * 3.0);
          vAlpha = 0.84 + 0.16 * sin(uGrooveTime * 5.2 + aOrbSeed.x * 5.0);
          vRot = uGrooveTime * (1.85 * aOrbSeed.y) + aOrbSeed.x;
          vec4 mvPos = modelViewMatrix * vec4(orbPos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          float distScale = 310.0 / max(0.85, -mvPos.z);
          gl_PointSize = clamp(aOrbSeed.z * 0.24 * groovePulse * uOrbSize * uPixelRatio * distScale, 7.0 * uOrbSize, uMaxOrbPx * uOrbSize);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform sampler2D uOrbMap;
        uniform vec3 uThemeColor;
        uniform vec3 uFireColor;
        uniform float uBloomBoost;
        uniform float uFireMix;
        varying float vAlpha;
        varying float vRot;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot);
          float s = sin(vRot);
          vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          if (ruv.x < 0.0 || ruv.x > 1.0 || ruv.y < 0.0 || ruv.y > 1.0) discard;
          vec4 tex = texture2D(uOrbMap, ruv);
          float strength = max(tex.a, max(tex.r, max(tex.g, tex.b)));
          if (strength < 0.02) discard;
          float lum = max(tex.r, max(tex.g, tex.b));
          vec3 flameTint = mix(uThemeColor, mix(uFireColor, tex.rgb, 0.72), uFireMix);
          vec3 col = mix(flameTint * max(lum, strength), vec3(1.0, 0.96, 0.92), pow(clamp(lum, 0.0, 1.0), 2.3) * 0.72);
          float boost = 1.25 * uBloomBoost;
          gl_FragColor = vec4(col * boost * vAlpha, clamp(strength * vAlpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.outlineRingOrbsPoints = new THREE.Points(this.outlineRingOrbsGeo, this.outlineRingOrbsMat);
    this.outlineRingOrbsPoints.frustumCulled = false;
    this.outlineRingOrbsPoints.renderOrder = 6;
    this.vanillaFloorAndPropsGroup.add(this.outlineRingOrbsPoints);

    // GPU Particle Layer 1: Slowly rising themed hollow neon outlines (follows dancer + frames whole stage)
    const heartCount = this.isMobileDevice ? 48 : 64;
    this.baseParticleHeartCount = heartCount;
    const heartPos = new Float32Array(heartCount * 3);
    const heartParams = new Float32Array(heartCount * 4);
    const heartFollow = new Float32Array(heartCount);
    for (let i = 0; i < heartCount; i++) {
      const h1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin(i * 78.233 + 4.56) * 43758.5453;
      const r2 = h2 - Math.floor(h2);
      const h3 = Math.sin(i * 39.425 + 7.89) * 43758.5453;
      const r3 = h3 - Math.floor(h3);

      const isFollower = i % 2 === 0;
      const angle = i * 2.399963 + r1 * 0.48;
      const radius = isFollower ? 0.52 + r2 * 1.65 : 1.95 + r2 * 3.35;
      heartPos[i * 3] = Math.cos(angle) * radius;
      heartPos[i * 3 + 1] = 0.12;
      heartPos[i * 3 + 2] = Math.sin(angle) * radius;

      heartParams[i * 4] = i / heartCount + r1 * 0.04;
      heartParams[i * 4 + 1] = 0.24 + r2 * 0.16;
      heartParams[i * 4 + 2] = 0.46 + r3 * 0.36;
      heartParams[i * 4 + 3] = r1;
      heartFollow[i] = isFollower ? 1.0 : 0.0;
    }

    this.vanillaHeartGeo = new THREE.BufferGeometry();
    this.vanillaHeartGeo.setAttribute('position', new THREE.BufferAttribute(heartPos, 3));
    this.vanillaHeartGeo.setAttribute('aParams', new THREE.BufferAttribute(heartParams, 4));
    this.vanillaHeartGeo.setAttribute('aFollow', new THREE.BufferAttribute(heartFollow, 1));

    this.vanillaHeartMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uMaxPointSize: { value: this.isMobileDevice ? 86.0 : 122.0 },
        uSizeMult: { value: DEFAULT_STAGE_PROPERTIES.particleSize },
        uMap: { value: this.vanillaHeartTex },
        uGlowBoost: { value: 2.15 },
        uMotionMode: { value: 0.0 },
        uFocusXZ: { value: new THREE.Vector2(0, 0) },
        uTintA: { value: new THREE.Color(0xff004c) },
        uTintB: { value: new THREE.Color(0xff1e78) },
        uTintC: { value: new THREE.Color(0xff4da6) },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uMaxPointSize;
        uniform float uSizeMult;
        uniform float uMotionMode;
        uniform vec2 uFocusXZ;
        uniform vec3 uTintA;
        uniform vec3 uTintB;
        uniform vec3 uTintC;
        attribute vec4 aParams;
        attribute float aFollow;
        varying float vAlpha;
        varying float vRot;
        varying vec3 vTint;
        void main() {
          float speedMult = uMotionMode > 1.5 ? 0.20 : 0.25;
          float life = fract(aParams.x + uTime * (aParams.y * speedMult));
          vec3 p = position;
          p.x += uFocusXZ.x * aFollow;
          p.z += uFocusXZ.y * aFollow;
          p.y += life * (aFollow > 0.5 ? 2.55 : 3.50);
          float swayT = uTime * (uMotionMode > 0.5 && uMotionMode < 1.5 ? 1.25 : 0.85) + aParams.w * 6.28318;
          float swayAmp = uMotionMode > 0.5 && uMotionMode < 1.5 ? 0.20 : 0.13;
          p.x += sin(swayT) * (swayAmp + 0.14 * life);
          p.z += cos(swayT * 0.81) * (swayAmp + 0.14 * life);
          float fadeIn = smoothstep(0.0, 0.12, life);
          float fadeOut = 1.0 - smoothstep(0.70, 1.0, life);
          float pulse = 0.92 + 0.08 * sin(uTime * 2.4 + aParams.w * 12.0);
          vAlpha = fadeIn * fadeOut * (0.90 + 0.10 * sin(uTime * 3.0 + aParams.x * 16.0));
          float tiltAmp = uMotionMode > 1.5 ? 0.14 : (uMotionMode > 0.5 ? 0.30 : 0.24);
          vRot = sin(uTime * 1.15 + aParams.w * 9.0) * tiltAmp;
          float sel = fract(aParams.w * 3.73);
          vTint = sel < 0.5 ? mix(uTintA, uTintB, sel * 2.0) : mix(uTintB, uTintC, (sel - 0.5) * 2.0);
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;
          float distScale = 350.0 / max(0.85, -mvPos.z);
          gl_PointSize = clamp(aParams.z * uSizeMult * pulse * uPixelRatio * distScale, 10.0 * uSizeMult, uMaxPointSize * uSizeMult);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform sampler2D uMap;
        uniform float uGlowBoost;
        varying float vAlpha;
        varying float vRot;
        varying vec3 vTint;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot);
          float s = sin(vRot);
          vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          if (ruv.x < 0.0 || ruv.x > 1.0 || ruv.y < 0.0 || ruv.y > 1.0) discard;
          vec4 tex = texture2D(uMap, ruv);
          float strength = max(tex.a, max(tex.r, max(tex.g, tex.b)));
          if (strength < 0.02) discard;
          float lum = max(tex.r, max(tex.g, tex.b));
          vec3 vividTint = mix(vTint * max(lum, strength) * 1.35, tex.rgb * (0.78 + 0.52 * vTint), 0.56);
          vec3 col = mix(vividTint, vec3(1.0, 0.94, 0.97), smoothstep(0.68, 0.99, lum) * 0.65);
          gl_FragColor = vec4(col * uGlowBoost * vAlpha, clamp(strength * vAlpha * 1.15, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const vanillaHeartPoints = new THREE.Points(this.vanillaHeartGeo, this.vanillaHeartMat);
    vanillaHeartPoints.frustumCulled = false;
    vanillaHeartPoints.renderOrder = 6;
    this.vanillaStageGroup.add(vanillaHeartPoints);

    // GPU Particle Layer 2: Delicate girly sparkles ✨ rising & twinkling around dancer and stage
    const sparkleCount = this.isMobileDevice ? 96 : 136;
    this.baseParticleSparkleCount = sparkleCount;
    this.baseParticleSparkleCount = sparkleCount;
    const spPos = new Float32Array(sparkleCount * 3);
    const spParams = new Float32Array(sparkleCount * 4);
    const spFollow = new Float32Array(sparkleCount);
    for (let i = 0; i < sparkleCount; i++) {
      const h1 = Math.sin(i * 41.123 + 2.71) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin(i * 93.719 + 5.13) * 43758.5453;
      const r2 = h2 - Math.floor(h2);
      const h3 = Math.sin(i * 19.371 + 8.42) * 43758.5453;
      const r3 = h3 - Math.floor(h3);

      const isFollower = i % 2 === 0;
      const angle = i * 2.399963 + r2 * 0.65;
      const radius = isFollower ? 0.42 + r1 * 2.15 : 1.75 + r1 * 4.05;
      spPos[i * 3] = Math.cos(angle) * radius;
      spPos[i * 3 + 1] = 0.06;
      spPos[i * 3 + 2] = Math.sin(angle) * radius;

      spParams[i * 4] = i / sparkleCount + r3 * 0.07;
      spParams[i * 4 + 1] = 0.20 + r2 * 0.22;
      spParams[i * 4 + 2] = 0.12 + r3 * 0.15;
      spParams[i * 4 + 3] = r1;
      spFollow[i] = isFollower ? 1.0 : 0.0;
    }

    this.vanillaSparkleGeo = new THREE.BufferGeometry();
    this.vanillaSparkleGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    this.vanillaSparkleGeo.setAttribute('aParams', new THREE.BufferAttribute(spParams, 4));
    this.vanillaSparkleGeo.setAttribute('aFollow', new THREE.BufferAttribute(spFollow, 1));

    this.vanillaSparkleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uMaxPointSize: { value: this.isMobileDevice ? 42.0 : 58.0 },
        uSizeMult: { value: DEFAULT_STAGE_PROPERTIES.particleSize },
        uMap: { value: this.vanillaSparkleTex },
        uFocusXZ: { value: new THREE.Vector2(0, 0) },
        uTintA: { value: new THREE.Color(0xfff4f8) },
        uTintB: { value: new THREE.Color(0xff4295) },
        uTintC: { value: new THREE.Color(0xff0858) },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uMaxPointSize;
        uniform float uSizeMult;
        uniform vec2 uFocusXZ;
        uniform vec3 uTintA;
        uniform vec3 uTintB;
        uniform vec3 uTintC;
        attribute vec4 aParams;
        attribute float aFollow;
        varying float vAlpha;
        varying float vRot;
        varying vec3 vTint;
        void main() {
          float life = fract(aParams.x + uTime * (aParams.y * 0.26));
          vec3 p = position;
          p.x += uFocusXZ.x * aFollow;
          p.z += uFocusXZ.y * aFollow;
          p.y += life * (aFollow > 0.5 ? 2.60 : 3.45);
          float swirl = uTime * 0.6 + aParams.w * 6.28318;
          p.x += sin(swirl) * 0.15;
          p.z += cos(swirl * 0.9) * 0.15;
          float fadeIn = smoothstep(0.0, 0.12, life);
          float fadeOut = 1.0 - smoothstep(0.72, 1.0, life);
          float twinkle = 0.30 + 0.70 * pow(0.5 + 0.5 * sin(uTime * (2.8 + aParams.w * 3.4) + aParams.x * 36.0), 2.0);
          vAlpha = fadeIn * fadeOut * twinkle;
          vRot = aParams.w * 6.28318 + uTime * (0.35 - aParams.w * 0.7);
          float sel = fract(aParams.w * 5.19);
          vTint = sel < 0.5 ? mix(uTintA, uTintB, sel * 2.0) : mix(uTintB, uTintC, (sel - 0.5) * 2.0);
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;
          float distScale = 320.0 / max(0.85, -mvPos.z);
          gl_PointSize = clamp(aParams.z * uSizeMult * (0.75 + 0.45 * twinkle) * uPixelRatio * distScale, 4.0 * uSizeMult, uMaxPointSize * uSizeMult);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform sampler2D uMap;
        varying float vAlpha;
        varying float vRot;
        varying vec3 vTint;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot);
          float s = sin(vRot);
          vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          if (ruv.x < 0.0 || ruv.x > 1.0 || ruv.y < 0.0 || ruv.y > 1.0) discard;
          vec4 tex = texture2D(uMap, ruv);
          float strength = max(tex.a, max(tex.r, max(tex.g, tex.b)));
          if (strength < 0.025) discard;
          vec3 col = tex.rgb * vTint * 1.62;
          gl_FragColor = vec4(col * vAlpha, strength * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const vanillaSparklePoints = new THREE.Points(this.vanillaSparkleGeo, this.vanillaSparkleMat);
    vanillaSparklePoints.frustumCulled = false;
    vanillaSparklePoints.renderOrder = 7;
    this.vanillaStageGroup.add(vanillaSparklePoints);

    // Scenic Perimeter Kawaii Neon Road Lamps with Downward Spotlight Beams (6 lamps via 4 InstancedMesh draw calls)
    const lampPlacements = [
      { angle: -2.10, radius: 5.18, scale: 1.0 },
      { angle: -1.26, radius: 5.10, scale: 1.04 },
      { angle: -0.45, radius: 5.26, scale: 1.06 },
      { angle: 0.45, radius: 5.26, scale: 1.06 },
      { angle: 1.26, radius: 5.10, scale: 1.04 },
      { angle: 2.10, radius: 5.18, scale: 1.0 },
    ];
    const lampCount = lampPlacements.length;
    const lampGeos = buildRoadLampGeometries();
    this.vanillaLampPostGeo = lampGeos.postGeo;
    this.vanillaLampOutlineGeo = lampGeos.outlineGeo;
    this.vanillaLampOutlineBloomGeo = lampGeos.outlineBloomGeo;
    this.vanillaLampBulbGeo = lampGeos.bulbGeo;
    this.vanillaLampBeamGeo = lampGeos.beamGeo;

    const attachLampSway = (mat: THREE.Material, cacheKey: string, jiggleWeight: number) => {
      mat.customProgramCacheKey = () => cacheKey;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uLampTime = this.lampSwayUniforms.uLampTime;
        shader.uniforms.uLampJiggle = this.lampSwayUniforms.uLampJiggle;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uLampTime;
            uniform vec2 uLampJiggle;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float lampH = clamp(transformed.y / 2.40, 0.0, 1.25);
            float lampBend = lampH * lampH;
            float lampPhase = 0.0;
            #ifdef USE_INSTANCING
              lampPhase = instanceMatrix[3][0] * 0.72 + instanceMatrix[3][2] * 1.14;
            #endif
            float swayX = sin(uLampTime * 1.35 + lampPhase) * 0.024;
            float swayZ = cos(uLampTime * 1.10 + lampPhase * 0.85) * 0.020;
            float jigX = uLampJiggle.x * ${jiggleWeight.toFixed(2)};
            float jigZ = uLampJiggle.y * ${jiggleWeight.toFixed(2)};
            transformed.x += (swayX + jigX) * lampBend;
            transformed.z += (swayZ + jigZ) * lampBend;`
          );
      };
    };

    const createOutlineBloomMaterial = (isLampInstanced: boolean) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uGrooveTime: this.outlineGrooveUniforms.uGrooveTime,
          uRibbonMap: { value: this.vanillaFlameRibbonTex },
          uThemeColor: this.outlineGrooveUniforms.uThemeColor,
          uFireColor: this.outlineGrooveUniforms.uFireColor,
          uBloomBoost: this.outlineGrooveUniforms.uBloomBoost,
          uFireMix: this.outlineGrooveUniforms.uFireMix,
          uLampTime: this.lampSwayUniforms.uLampTime,
          uLampJiggle: this.lampSwayUniforms.uLampJiggle,
        },
        vertexShader: `
          uniform float uLampTime;
          uniform vec2 uLampJiggle;
          varying vec2 vBloomUv;
          varying vec3 vBloomViewNormal;
          varying vec3 vBloomViewPos;
          varying float vPhaseBias;
          void main() {
            vBloomUv = uv;
            vec3 transformed = position;
            mat4 mv = modelViewMatrix;
            vPhaseBias = 0.0;
            #ifdef USE_INSTANCING
              mv = modelViewMatrix * instanceMatrix;
              vPhaseBias = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.53;
              ${
                isLampInstanced
                  ? `
              float lampH = clamp(transformed.y / 2.40, 0.0, 1.25);
              float lampBend = lampH * lampH;
              float lampPhase = instanceMatrix[3][0] * 0.72 + instanceMatrix[3][2] * 1.14;
              transformed.x += (sin(uLampTime * 1.35 + lampPhase) * 0.024 + uLampJiggle.x * 0.24) * lampBend;
              transformed.z += (cos(uLampTime * 1.10 + lampPhase * 0.85) * 0.020 + uLampJiggle.y * 0.24) * lampBend;
              `
                  : ''
              }
            #endif
            vec4 mvPos = mv * vec4(transformed, 1.0);
            vBloomViewPos = -mvPos.xyz;
            vBloomViewNormal = normalize(mat3(mv) * normal);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          precision mediump float;
          uniform float uGrooveTime;
          uniform sampler2D uRibbonMap;
          uniform vec3 uThemeColor;
          uniform vec3 uFireColor;
          uniform float uBloomBoost;
          uniform float uFireMix;
          varying vec2 vBloomUv;
          varying vec3 vBloomViewNormal;
          varying vec3 vBloomViewPos;
          varying float vPhaseBias;
          void main() {
            float ndv = abs(dot(normalize(vBloomViewNormal), normalize(vBloomViewPos)));
            float bloomEnv = pow(ndv, 1.75);
            if (bloomEnv < 0.02) discard;

            float flowA = vBloomUv.x * 1.45 - uGrooveTime * 0.55 + vPhaseBias;
            float flowB = vBloomUv.x * 0.85 + uGrooveTime * 0.34 - vPhaseBias;
            vec4 texA = texture2D(uRibbonMap, vec2(flowA, 0.26 + 0.48 * vBloomUv.y));
            vec4 texB = texture2D(uRibbonMap, vec2(flowB, 0.74 - 0.48 * vBloomUv.y));

            float flameMask = clamp(0.28 + (texA.a * 0.72 + texB.a * 0.42), 0.0, 1.35);
            float lum = max(texA.r, max(texA.g, texA.b));
            vec3 ribbonRgb = mix(texA.rgb, texB.rgb, 0.35);
            vec3 neonFlame = mix(uThemeColor, mix(uFireColor, ribbonRgb, 0.68), uFireMix);
            vec3 col = mix(neonFlame, vec3(1.0, 0.95, 0.90), pow(clamp(lum, 0.0, 1.0), 2.2) * 0.45);
            float alpha = clamp(bloomEnv * flameMask * 0.55 * uBloomBoost, 0.0, 0.95);
            gl_FragColor = vec4(col * bloomEnv * flameMask * 0.88 * uBloomBoost, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });

    this.vanillaLampPostMat = new THREE.MeshLambertMaterial({
      color: 0x261724,
    });
    attachLampSway(this.vanillaLampPostMat, 'lamp-post-sway-v1', 0.24);

    this.vanillaLampOutlineMat = new THREE.MeshBasicMaterial({
      color: 0xff146c,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    attachLampSway(this.vanillaLampOutlineMat, 'lamp-outline-sway-v1', 0.24);
    this.vanillaLampOutlineBloomMat = createOutlineBloomMaterial(true);

    this.vanillaLampBulbMat = new THREE.MeshBasicMaterial({
      color: 0xffd1e6,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    attachLampSway(this.vanillaLampBulbMat, 'lamp-bulb-sway-v1', 0.24);

    this.vanillaLampBeamMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBeamColor: { value: new THREE.Color(0xff146c) },
        uIntensity: { value: 0.44 },
        uLampTime: this.lampSwayUniforms.uLampTime,
        uLampJiggle: this.lampSwayUniforms.uLampJiggle,
      },
      vertexShader: `
        uniform float uLampTime;
        uniform vec2 uLampJiggle;
        varying vec2 vBeamUv;
        varying vec3 vBeamViewNormal;
        varying vec3 vBeamViewPos;
        void main() {
          vBeamUv = uv;
          vec3 transformed = position;
          float lampH = clamp(transformed.y / 2.40, 0.0, 1.25);
          float lampBend = lampH * lampH;
          float lampPhase = 0.0;
          mat4 mv = modelViewMatrix;
          #ifdef USE_INSTANCING
            lampPhase = instanceMatrix[3][0] * 0.72 + instanceMatrix[3][2] * 1.14;
            mv = modelViewMatrix * instanceMatrix;
          #endif
          transformed.x += (sin(uLampTime * 1.35 + lampPhase) * 0.024 + uLampJiggle.x * 0.24) * lampBend;
          transformed.z += (cos(uLampTime * 1.10 + lampPhase * 0.85) * 0.020 + uLampJiggle.y * 0.24) * lampBend;
          vec4 mvPos = mv * vec4(transformed, 1.0);
          vBeamViewPos = -mvPos.xyz;
          vBeamViewNormal = normalize(mat3(mv) * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform float uTime;
        uniform vec3 uBeamColor;
        uniform float uIntensity;
        varying vec2 vBeamUv;
        varying vec3 vBeamViewNormal;
        varying vec3 vBeamViewPos;
        void main() {
          float ndv = abs(dot(normalize(vBeamViewNormal), normalize(vBeamViewPos)));
          float edgeSoft = pow(ndv, 1.85);
          float bottomFade = smoothstep(0.0, 0.14, vBeamUv.y);
          float beamReach = 0.24 + 0.76 * pow(vBeamUv.y, 0.78);
          float airShimmer = 0.90 + 0.10 * sin(vBeamUv.y * 10.0 - uTime * 1.6 + vBeamUv.x * 12.566);
          float alpha = edgeSoft * bottomFade * beamReach * airShimmer * uIntensity * 1.42;
          vec3 col = mix(uBeamColor, vec3(1.0, 0.95, 0.98), pow(vBeamUv.y, 2.4) * 0.55);
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });

    const lampPostInst = new THREE.InstancedMesh(this.vanillaLampPostGeo, this.vanillaLampPostMat, lampCount);
    const lampOutlineInst = new THREE.InstancedMesh(this.vanillaLampOutlineGeo, this.vanillaLampOutlineMat, lampCount);
    this.lampOutlineBloomInst = new THREE.InstancedMesh(
      this.vanillaLampOutlineBloomGeo,
      this.vanillaLampOutlineBloomMat,
      lampCount
    );
    const lampBulbInst = new THREE.InstancedMesh(this.vanillaLampBulbGeo, this.vanillaLampBulbMat, lampCount);
    const lampBeamInst = new THREE.InstancedMesh(this.vanillaLampBeamGeo, this.vanillaLampBeamMat, lampCount);

    lampPostInst.frustumCulled = false;
    lampOutlineInst.frustumCulled = false;
    this.lampOutlineBloomInst.frustumCulled = false;
    lampBulbInst.frustumCulled = false;
    lampBeamInst.frustumCulled = false;
    lampOutlineInst.renderOrder = 4;
    this.lampOutlineBloomInst.renderOrder = 4;
    lampBulbInst.renderOrder = 4;
    lampBeamInst.renderOrder = 5;

    const propOrbSeeds: number[] = [];
    const propOrbLampMeta: number[] = [];
    const tmpVec = new THREE.Vector3();

    const addPathOrbs = (
      pathSpec: OutlineOrbPath,
      instMatrix: THREE.Matrix4,
      countOnPath: number,
      lampOriginX: number,
      lampOriginZ: number,
      isLampFlag: number
    ) => {
      const pts = pathSpec.points;
      const flat = new Float32Array(pts.length * 3);
      for (let pIdx = 0; pIdx < pts.length; pIdx++) {
        tmpVec.copy(pts[pIdx]).applyMatrix4(instMatrix);
        flat[pIdx * 3] = tmpVec.x;
        flat[pIdx * 3 + 1] = tmpVec.y;
        flat[pIdx * 3 + 2] = tmpVec.z;
      }
      for (let k = 0; k < countOnPath; k++) {
        const phase0 = (k / countOnPath + (lampOriginX * 0.13 + lampOriginZ * 0.19)) % 1;
        this.propOrbTracks.push({
          pts: flat,
          ptCount: pts.length,
          closed: pathSpec.closed,
          phase0: phase0 < 0 ? phase0 + 1 : phase0,
          speedMul: pathSpec.speedMul * (0.88 + 0.24 * (k % 2)),
          bobPhase: this.propOrbTracks.length * 0.91,
        });
        propOrbSeeds.push(phase0 * 6.28318, pathSpec.speedMul, pathSpec.sizeScale);
        propOrbLampMeta.push(lampOriginX, lampOriginZ, isLampFlag);
      }
    };

    const lampDummy = new THREE.Object3D();
    for (let i = 0; i < lampCount; i++) {
      const lp = lampPlacements[i];
      const lx = Math.sin(lp.angle) * lp.radius;
      const lz = -Math.cos(lp.angle) * lp.radius;
      const rotY = Math.atan2(-lx, -lz);
      const s = lp.scale;

      lampDummy.position.set(lx, 0.04, lz);
      lampDummy.rotation.set(0, rotY, 0);
      lampDummy.scale.set(s, s, s);
      lampDummy.updateMatrix();
      lampPostInst.setMatrixAt(i, lampDummy.matrix);
      lampOutlineInst.setMatrixAt(i, lampDummy.matrix);
      this.lampOutlineBloomInst.setMatrixAt(i, lampDummy.matrix);
      lampBulbInst.setMatrixAt(i, lampDummy.matrix);
      lampBeamInst.setMatrixAt(i, lampDummy.matrix);

      for (let pi = 0; pi < lampGeos.orbPaths.length; pi++) {
        addPathOrbs(lampGeos.orbPaths[pi], lampDummy.matrix, 2, lx, lz, 1.0);
      }

      // Exact floor world XZ directly beneath this lamp's downward spotlight cone
      const poolX = lx + Math.sin(rotY) * ROAD_LAMP_HEAD_Z * s;
      const poolZ = lz + Math.cos(rotY) * ROAD_LAMP_HEAD_Z * s;
      this.baseLampPools.push(new THREE.Vector2(poolX, poolZ));
      this.floorSpotUniforms.uLampPools.value[i].set(poolX, poolZ);
    }
    this.rebuildLampFloorLut(1.0);

    lampPostInst.instanceMatrix.needsUpdate = true;
    lampOutlineInst.instanceMatrix.needsUpdate = true;
    this.lampOutlineBloomInst.instanceMatrix.needsUpdate = true;
    lampBulbInst.instanceMatrix.needsUpdate = true;
    lampBeamInst.instanceMatrix.needsUpdate = true;

    this.vanillaPropsGroup.add(lampPostInst);
    this.vanillaPropsGroup.add(lampOutlineInst);
    this.vanillaPropsGroup.add(this.lampOutlineBloomInst);
    this.vanillaPropsGroup.add(lampBulbInst);
    this.vanillaPropsGroup.add(lampBeamInst);

    // Cute Simple Neon Stage Benches placed cozy beside the road lamps (4 benches via 3 InstancedMesh draw calls)
    const benchPlacements = [
      { angle: -1.84, radius: 4.36, scale: 1.0 },
      { angle: -1.00, radius: 4.38, scale: 1.0 },
      { angle: 1.00, radius: 4.38, scale: 1.0 },
      { angle: 1.84, radius: 4.36, scale: 1.0 },
    ];
    const benchCount = benchPlacements.length;
    const benchGeos = buildNeonBenchGeometries();
    this.vanillaBenchFrameGeo = benchGeos.frameGeo;
    this.vanillaBenchCushionGeo = benchGeos.cushionGeo;
    this.vanillaBenchNeonGeo = benchGeos.neonGeo;
    this.vanillaBenchNeonBloomGeo = benchGeos.neonBloomGeo;

    this.vanillaBenchFrameMat = new THREE.MeshLambertMaterial({
      color: 0x261724,
    });
    this.vanillaBenchCushionMat = new THREE.MeshLambertMaterial({
      color: 0xf7b2cc,
    });
    this.vanillaBenchNeonMat = new THREE.MeshBasicMaterial({
      color: 0xff0a5c,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.vanillaBenchNeonBloomMat = createOutlineBloomMaterial(false);

    const benchFrameInst = new THREE.InstancedMesh(this.vanillaBenchFrameGeo, this.vanillaBenchFrameMat, benchCount);
    const benchCushionInst = new THREE.InstancedMesh(this.vanillaBenchCushionGeo, this.vanillaBenchCushionMat, benchCount);
    const benchNeonInst = new THREE.InstancedMesh(this.vanillaBenchNeonGeo, this.vanillaBenchNeonMat, benchCount);
    this.benchNeonBloomInst = new THREE.InstancedMesh(
      this.vanillaBenchNeonBloomGeo,
      this.vanillaBenchNeonBloomMat,
      benchCount
    );

    benchFrameInst.frustumCulled = false;
    benchCushionInst.frustumCulled = false;
    benchNeonInst.frustumCulled = false;
    this.benchNeonBloomInst.frustumCulled = false;
    benchNeonInst.renderOrder = 4;
    this.benchNeonBloomInst.renderOrder = 4;

    for (let i = 0; i < benchCount; i++) {
      const bp = benchPlacements[i];
      const bx = Math.sin(bp.angle) * bp.radius;
      const bz = -Math.cos(bp.angle) * bp.radius;
      const rotY = Math.atan2(-bx, -bz);

      lampDummy.position.set(bx, 0.04, bz);
      lampDummy.rotation.set(0, rotY, 0);
      lampDummy.scale.set(bp.scale, bp.scale, bp.scale);
      lampDummy.updateMatrix();
      benchFrameInst.setMatrixAt(i, lampDummy.matrix);
      benchCushionInst.setMatrixAt(i, lampDummy.matrix);
      benchNeonInst.setMatrixAt(i, lampDummy.matrix);
      this.benchNeonBloomInst.setMatrixAt(i, lampDummy.matrix);

      for (let pi = 0; pi < benchGeos.orbPaths.length; pi++) {
        const orbsHere = pi === benchGeos.orbPaths.length - 1 ? 3 : 2;
        addPathOrbs(benchGeos.orbPaths[pi], lampDummy.matrix, orbsHere, bx, bz, 0.0);
      }
    }
    benchFrameInst.instanceMatrix.needsUpdate = true;
    benchCushionInst.instanceMatrix.needsUpdate = true;
    benchNeonInst.instanceMatrix.needsUpdate = true;
    this.benchNeonBloomInst.instanceMatrix.needsUpdate = true;

    this.vanillaPropsGroup.add(benchFrameInst);
    this.vanillaPropsGroup.add(benchCushionInst);
    this.vanillaPropsGroup.add(benchNeonInst);
    this.vanillaPropsGroup.add(this.benchNeonBloomInst);

    // Chasing Fiery Neon Comet Orbs circling Lamp Outlines & Bench Outlines
    this.propOrbCount = this.propOrbTracks.length;
    this.activePropOrbCount = this.propOrbCount;
    const propOrbPosArr = new Float32Array(this.propOrbCount * 3);
    this.outlinePropOrbsGeo = new THREE.BufferGeometry();
    this.outlinePropOrbsGeo.setAttribute('position', new THREE.BufferAttribute(propOrbPosArr, 3));
    this.outlinePropOrbsGeo.setAttribute('aOrbSeed', new THREE.Float32BufferAttribute(propOrbSeeds, 3));
    this.outlinePropOrbsGeo.setAttribute('aLampMeta', new THREE.Float32BufferAttribute(propOrbLampMeta, 3));

    this.outlinePropOrbsMat = new THREE.ShaderMaterial({
      uniforms: {
        uGrooveTime: this.outlineGrooveUniforms.uGrooveTime,
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uOrbSize: { value: DEFAULT_STAGE_PROPERTIES.outlineGrooveSize },
        uMaxOrbPx: { value: this.isMobileDevice ? 34.0 : 52.0 },
        uOrbMap: { value: this.vanillaFireOrbTex },
        uThemeColor: this.outlineGrooveUniforms.uThemeColor,
        uFireColor: this.outlineGrooveUniforms.uFireColor,
        uBloomBoost: this.outlineGrooveUniforms.uBloomBoost,
        uFireMix: this.outlineGrooveUniforms.uFireMix,
        uLampTime: this.lampSwayUniforms.uLampTime,
        uLampJiggle: this.lampSwayUniforms.uLampJiggle,
      },
      vertexShader: `
        uniform float uGrooveTime;
        uniform float uPixelRatio;
        uniform float uOrbSize;
        uniform float uMaxOrbPx;
        uniform float uLampTime;
        uniform vec2 uLampJiggle;
        attribute vec3 aOrbSeed;
        attribute vec3 aLampMeta;
        varying float vAlpha;
        varying float vRot;
        void main() {
          vec3 p = position;
          if (aLampMeta.z > 0.5) {
            float lampH = clamp(p.y / 2.40, 0.0, 1.25);
            float lampBend = lampH * lampH;
            float lampPhase = aLampMeta.x * 0.72 + aLampMeta.y * 1.14;
            p.x += (sin(uLampTime * 1.35 + lampPhase) * 0.024 + uLampJiggle.x * 0.24) * lampBend;
            p.z += (cos(uLampTime * 1.10 + lampPhase * 0.85) * 0.020 + uLampJiggle.y * 0.24) * lampBend;
          }
          float groovePulse = 0.78 + 0.30 * sin(uGrooveTime * 4.8 + aOrbSeed.x * 4.0);
          vAlpha = 0.86 + 0.14 * sin(uGrooveTime * 5.6 + aOrbSeed.x * 6.0);
          vRot = uGrooveTime * (2.2 * aOrbSeed.y) + aOrbSeed.x;
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;
          float distScale = 290.0 / max(0.75, -mvPos.z);
          gl_PointSize = clamp(aOrbSeed.z * 0.16 * groovePulse * uOrbSize * uPixelRatio * distScale, 6.0 * uOrbSize, uMaxOrbPx * uOrbSize);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform sampler2D uOrbMap;
        uniform vec3 uThemeColor;
        uniform vec3 uFireColor;
        uniform float uBloomBoost;
        uniform float uFireMix;
        varying float vAlpha;
        varying float vRot;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot);
          float s = sin(vRot);
          vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          if (ruv.x < 0.0 || ruv.x > 1.0 || ruv.y < 0.0 || ruv.y > 1.0) discard;
          vec4 tex = texture2D(uOrbMap, ruv);
          float strength = max(tex.a, max(tex.r, max(tex.g, tex.b)));
          if (strength < 0.02) discard;
          float lum = max(tex.r, max(tex.g, tex.b));
          vec3 flameTint = mix(uThemeColor, mix(uFireColor, tex.rgb, 0.72), uFireMix);
          vec3 col = mix(flameTint * max(lum, strength), vec3(1.0, 0.96, 0.92), pow(clamp(lum, 0.0, 1.0), 2.3) * 0.76);
          float boost = 1.32 * uBloomBoost;
          gl_FragColor = vec4(col * boost * vAlpha, clamp(strength * vAlpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.outlinePropOrbsPoints = new THREE.Points(this.outlinePropOrbsGeo, this.outlinePropOrbsMat);
    this.outlinePropOrbsPoints.frustumCulled = false;
    this.outlinePropOrbsPoints.renderOrder = 6;
    this.vanillaPropsGroup.add(this.outlinePropOrbsPoints);
    this.updateOutlineGroovePositions(0);

    // Helio-G96 Optimized Night Neon Floor Fog (concentrated gently inside & near spotlight pools)
    this.vanillaFloorFogGeo = new THREE.RingGeometry(1.10, 7.20, 32, 1);
    this.vanillaFloorFogGeo.rotateX(-Math.PI / 2);
    this.vanillaFloorFogMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFogColorA: { value: new THREE.Color(0xff0055) },
        uFogColorB: { value: new THREE.Color(0xff429e) },
        uIntensity: { value: 0.62 },
        uSpotCenterXZ: this.floorSpotUniforms.uSpotCenterXZ,
        uLampFloorLut: { value: this.lampFloorLutTex },
        uFogNoiseTex: { value: this.fogNoiseTex },
      },
      vertexShader: `
        varying vec2 vRingPos;
        varying vec2 vWorldXZ;
        void main() {
          vRingPos = position.xz / 7.20;
          vWorldXZ = (modelMatrix * vec4(position, 1.0)).xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform float uTime;
        uniform vec3 uFogColorA;
        uniform vec3 uFogColorB;
        uniform float uIntensity;
        uniform vec2 uSpotCenterXZ;
        uniform sampler2D uLampFloorLut;
        uniform sampler2D uFogNoiseTex;
        varying vec2 vRingPos;
        varying vec2 vWorldXZ;

        void main() {
          float radSq = dot(vRingPos, vRingPos);
          float n1 = texture2D(uFogNoiseTex, (vRingPos * 3.1 + vec2(uTime * 0.045, uTime * 0.028)) * 0.0625).r;
          float wave = 0.5 + 0.5 * sin(vRingPos.x * 5.2 - vRingPos.y * 4.4 + uTime * 0.45 + n1 * 3.0);
          float mist = smoothstep(0.22, 0.88, n1 * 0.68 + wave * 0.32);
          float innerMask = smoothstep(0.0256, 0.1764, radSq);
          float outerMask = 1.0 - smoothstep(0.49, 1.0, radSq);
          vec2 dSpotV = vWorldXZ - uSpotCenterXZ;
          float fogLampSpot = texture2D(uLampFloorLut, vWorldXZ * 0.05102041 + 0.5).b;
          float litSpot = max(1.0 - smoothstep(1.44, 3.8025, dot(dSpotV, dSpotV)), fogLampSpot);
          float spotMask = 0.14 + 0.86 * litSpot;
          float alpha = mist * innerMask * outerMask * spotMask * uIntensity;
          vec3 col = mix(uFogColorA, uFogColorB, clamp(wave * 0.55 + n1 * 0.45, 0.0, 1.0));
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    this.vanillaFloorFogMesh = new THREE.Mesh(this.vanillaFloorFogGeo, this.vanillaFloorFogMat);
    this.vanillaFloorFogMesh.position.y = 0.056;
    this.vanillaFloorFogMesh.renderOrder = 2;
    this.vanillaFloorFogMesh.frustumCulled = false;
    this.vanillaFloorFogMesh.visible = this.stageFloorFog;
    this.vanillaFloorAndPropsGroup.add(this.vanillaFloorFogMesh);

    this.scene.add(this.vanillaStageGroup);
    if (this.isActive) {
      this.setBackdrop('vanilla_normal');
    } else {
      this.vanillaStageGroup.visible = false;
    }
  }

  getStageGroup(): THREE.Group {
    return this.vanillaStageGroup;
  }

  setActive(active: boolean) {
    this.isActive = active;
    if (!active) {
      this.vanillaStageGroup.visible = false;
      return;
    }
    this.setBackdrop(this.currentBackdrop);
  }

  setHelioPerfMode(enabled: boolean) {
    this.helioPerfMode = enabled;
    if (this.isActive) {
      this.applyStageVisualProperties();
    }
  }

  setModelLoadTier(visibleModelCount: number) {
    const next = Math.max(1, Math.min(3, Math.round(visibleModelCount)));
    if (this.modelLoadTier === next) return;
    this.modelLoadTier = next;
    if (this.isActive) {
      this.applyStageVisualProperties();
    }
  }

  setSceneFogEnabled(enabled: boolean) {
    this.sceneFogEnabled = enabled;
    if (this.isActive) {
      this.setBackdrop(this.currentBackdrop);
    }
  }

  normalizeBackdrop(b?: StageBackdrop | string | null): StageBackdrop {
    if (!b || b === 'celestial_moon') return 'vanilla_normal';
    if (b === 'nothing_at_all' || b === 'transparent_dark') return 'nothing_at_all';
    if (b === 'sakura_dream' || b === 'sakura_shrine') return 'sakura_dream';
    if (b === 'butterfly_fairy') return 'butterfly_fairy';
    if (b === 'crystal_prism' || b === 'studio_grid') return 'crystal_prism';
    if (b === 'cyberpunk_arena' || b === 'neon_light') return 'cyberpunk_arena';
    if (b === 'aurora_borealis') return 'aurora_borealis';
    if (b === 'sunset_idol') return 'sunset_idol';
    if (b === 'midnight_galaxy' || b === 'midnight_cyclorama' || b === 'obsidian') return 'midnight_galaxy';
    if (b === 'idol_concert') return 'idol_concert';
    return 'vanilla_normal';
  }

  setBackdrop(backdrop: StageBackdrop, neonColor?: string) {
    if (neonColor) {
      this.stageNeonColor = neonColor;
    }
    const normalized = this.normalizeBackdrop(backdrop);
    this.currentBackdrop = normalized;

    if (!this.isActive) {
      this.vanillaStageGroup.visible = false;
      return;
    }

    if (normalized === 'nothing_at_all') {
      // "Nothing at all" - Clean isolated space with balanced studio light
      this.vanillaStageGroup.visible = false;
      this.scene.background = new THREE.Color(0x0b0d12);
      this.scene.fog = null;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 1.32;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.72;
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x3a4256);
      this.hemiLight.intensity = 0.68;
      return;
    }

    this.vanillaStageGroup.visible = true;

    const p = this.stageBasePalette;
    if (normalized === 'sakura_dream') {
      this.scene.background = new THREE.Color(0x0f060e);
      this.scene.fog = new THREE.FogExp2(0x0f060e, 0.022);
      this.vanillaFloorMat.color.setHex(0xf7bfd9);
      this.vanillaBorderMat.color.setHex(0x3f122a);
      this.vanillaLampPostMat.color.setHex(0x2d1727);
      this.vanillaBenchFrameMat.color.setHex(0x281524);
      this.vanillaBenchCushionMat.color.setHex(0xffb5da);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaSakuraTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 0.0;
      Object.assign(p, {
        ringHex: 0xff2497, haloHex: 0xff2e9e, lampOutlineHex: 0xff2497, lampBulbHex: 0xffd6ec,
        beamHex: 0xff2e9e, spotGlowHex: 0xff2497, benchNeonHex: 0xff2497,
        fogAHex: 0xff148d, fogBHex: 0xff75c3, heartGlowBoost: 2.15,
        tintAHex: 0xff148d, tintBHex: 0xff42a6, tintCHex: 0xff78c2,
        sparkleAHex: 0xfff0f8, sparkleBHex: 0xff5cb3, sparkleCHex: 0xff148d,
        skyMode: 0, skyTopHex: 0x0b0410, skyHorizonHex: 0x42102c, skyAccentHex: 0xff3b9d,
      });
      this.keyLight.color.setHex(0xfff4f8);
      this.keyLight.intensity = 1.34;
      this.rimLight.color.setHex(0xff4fb0);
      this.rimLight.intensity = 0.96;
      this.hemiLight.color.setHex(0xffeaf4);
      this.hemiLight.groundColor.setHex(0x2e1222);
      this.hemiLight.intensity = 0.48;
    } else if (normalized === 'butterfly_fairy') {
      this.scene.background = new THREE.Color(0x0a0614);
      this.scene.fog = new THREE.FogExp2(0x0a0614, 0.022);
      this.vanillaFloorMat.color.setHex(0xe0d8ee);
      this.vanillaBorderMat.color.setHex(0x24173d);
      this.vanillaLampPostMat.color.setHex(0x211936);
      this.vanillaBenchFrameMat.color.setHex(0x1d162e);
      this.vanillaBenchCushionMat.color.setHex(0xdcbffa);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaButterflyTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 1.0;
      Object.assign(p, {
        ringHex: 0xc45eff, haloHex: 0xb854ff, lampOutlineHex: 0xc45eff, lampBulbHex: 0xf1d6ff,
        beamHex: 0xc45eff, spotGlowHex: 0xc45eff, benchNeonHex: 0xc45eff,
        fogAHex: 0xa63dff, fogBHex: 0xf07aff, heartGlowBoost: 1.95,
        tintAHex: 0xb44cff, tintBHex: 0xd875ff, tintCHex: 0xff6ec7,
        sparkleAHex: 0xfaf5ff, sparkleBHex: 0xd580ff, sparkleCHex: 0xff6ec7,
        skyMode: 0, skyTopHex: 0x070412, skyHorizonHex: 0x2b1347, skyAccentHex: 0xc45eff,
      });
      this.keyLight.color.setHex(0xf7f2ff);
      this.keyLight.intensity = 1.32;
      this.rimLight.color.setHex(0xd07aff);
      this.rimLight.intensity = 0.94;
      this.hemiLight.color.setHex(0xf2ebff);
      this.hemiLight.groundColor.setHex(0x1f1433);
      this.hemiLight.intensity = 0.46;
    } else if (normalized === 'crystal_prism') {
      this.scene.background = new THREE.Color(0x060b14);
      this.scene.fog = new THREE.FogExp2(0x060b14, 0.022);
      this.vanillaFloorMat.color.setHex(0xdbe9f2);
      this.vanillaBorderMat.color.setHex(0x142c3d);
      this.vanillaLampPostMat.color.setHex(0x172433);
      this.vanillaBenchFrameMat.color.setHex(0x15202e);
      this.vanillaBenchCushionMat.color.setHex(0xc4f2ff);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaCrystalTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 0.0;
      Object.assign(p, {
        ringHex: 0x4ee8ff, haloHex: 0x42d9ff, lampOutlineHex: 0x4ee8ff, lampBulbHex: 0xd9f9ff,
        beamHex: 0x4ee8ff, spotGlowHex: 0x4ee8ff, benchNeonHex: 0x4ee8ff,
        fogAHex: 0x29d9ff, fogBHex: 0xff94dc, heartGlowBoost: 1.95,
        tintAHex: 0x3ce2ff, tintBHex: 0x9cefff, tintCHex: 0xff9ee0,
        sparkleAHex: 0xf5fcff, sparkleBHex: 0x70ecff, sparkleCHex: 0xff9ee0,
        skyMode: 0, skyTopHex: 0x040914, skyHorizonHex: 0x0e2f46, skyAccentHex: 0x4ee8ff,
      });
      this.keyLight.color.setHex(0xf2fbff);
      this.keyLight.intensity = 1.34;
      this.rimLight.color.setHex(0x6ef0ff);
      this.rimLight.intensity = 0.94;
      this.hemiLight.color.setHex(0xeaf8ff);
      this.hemiLight.groundColor.setHex(0x132233);
      this.hemiLight.intensity = 0.46;
    } else if (normalized === 'cyberpunk_arena') {
      // 🌆 Cyber City 360° (Neon Cyan & Magenta Skyline Dome)
      this.scene.background = new THREE.Color(0x060718);
      this.scene.fog = new THREE.FogExp2(0x060718, 0.018);
      this.vanillaFloorMat.color.setHex(0xcadcf5);
      this.vanillaBorderMat.color.setHex(0x151e3d);
      this.vanillaLampPostMat.color.setHex(0x141a33);
      this.vanillaBenchFrameMat.color.setHex(0x12182e);
      this.vanillaBenchCushionMat.color.setHex(0x88f2ff);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaCrystalTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 0.0;
      Object.assign(p, {
        ringHex: 0x00f0ff, haloHex: 0xff1e96, lampOutlineHex: 0x00f0ff, lampBulbHex: 0xd9fbff,
        beamHex: 0x00f0ff, spotGlowHex: 0x00f0ff, benchNeonHex: 0xff2299,
        fogAHex: 0x00d8ff, fogBHex: 0xff1e96, heartGlowBoost: 2.05,
        tintAHex: 0x00f0ff, tintBHex: 0x758cff, tintCHex: 0xff2299,
        sparkleAHex: 0xe6fdff, sparkleBHex: 0x00f0ff, sparkleCHex: 0xff2299,
        skyMode: 2, skyTopHex: 0x06081a, skyHorizonHex: 0x260d3d, skyAccentHex: 0x00f0ff,
      });
      this.keyLight.color.setHex(0xedf8ff);
      this.keyLight.intensity = 1.34;
      this.rimLight.color.setHex(0xff2e9a);
      this.rimLight.intensity = 1.02;
      this.hemiLight.color.setHex(0xdaf3ff);
      this.hemiLight.groundColor.setHex(0x131630);
      this.hemiLight.intensity = 0.48;
    } else if (normalized === 'aurora_borealis') {
      // 🌌 Aurora Night 360° (Emerald & Teal Northern Lights Dome)
      this.scene.background = new THREE.Color(0x040d12);
      this.scene.fog = new THREE.FogExp2(0x040d12, 0.018);
      this.vanillaFloorMat.color.setHex(0xcff5ea);
      this.vanillaBorderMat.color.setHex(0x102e2c);
      this.vanillaLampPostMat.color.setHex(0x122626);
      this.vanillaBenchFrameMat.color.setHex(0x112424);
      this.vanillaBenchCushionMat.color.setHex(0x9bf5df);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaButterflyTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 1.0;
      Object.assign(p, {
        ringHex: 0x1affb2, haloHex: 0x26e8d4, lampOutlineHex: 0x1affb2, lampBulbHex: 0xd9fff5,
        beamHex: 0x26f7c6, spotGlowHex: 0x1affb2, benchNeonHex: 0x26e8d4,
        fogAHex: 0x00e699, fogBHex: 0x5c7aff, heartGlowBoost: 1.95,
        tintAHex: 0x1affb2, tintBHex: 0x38e8ff, tintCHex: 0x9b70ff,
        sparkleAHex: 0xf0fffb, sparkleBHex: 0x3effc5, sparkleCHex: 0x6ba6ff,
        skyMode: 1, skyTopHex: 0x030912, skyHorizonHex: 0x0b363a, skyAccentHex: 0x1affb2,
      });
      this.keyLight.color.setHex(0xebfff9);
      this.keyLight.intensity = 1.32;
      this.rimLight.color.setHex(0x2effc4);
      this.rimLight.intensity = 0.96;
      this.hemiLight.color.setHex(0xdcfef5);
      this.hemiLight.groundColor.setHex(0x0d2224);
      this.hemiLight.intensity = 0.48;
    } else if (normalized === 'sunset_idol') {
      // 🌅 Sunset Idol 360° (Golden Amber & Rose Twilight Dome)
      this.scene.background = new THREE.Color(0x14080e);
      this.scene.fog = new THREE.FogExp2(0x14080e, 0.018);
      this.vanillaFloorMat.color.setHex(0xf9d5bd);
      this.vanillaBorderMat.color.setHex(0x401c22);
      this.vanillaLampPostMat.color.setHex(0x2d181e);
      this.vanillaBenchFrameMat.color.setHex(0x29161b);
      this.vanillaBenchCushionMat.color.setHex(0xffcba6);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaSakuraTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 0.0;
      Object.assign(p, {
        ringHex: 0xff8a3c, haloHex: 0xff4f86, lampOutlineHex: 0xff8a3c, lampBulbHex: 0xffe8cf,
        beamHex: 0xff944d, spotGlowHex: 0xff7742, benchNeonHex: 0xff5288,
        fogAHex: 0xff6b3d, fogBHex: 0xff4da6, heartGlowBoost: 2.05,
        tintAHex: 0xff8a3c, tintBHex: 0xff5978, tintCHex: 0xffc46b,
        sparkleAHex: 0xfff6eb, sparkleBHex: 0xffa65c, sparkleCHex: 0xff4f86,
        skyMode: 3, skyTopHex: 0x190924, skyHorizonHex: 0x6b2032, skyAccentHex: 0xff8c42,
      });
      this.keyLight.color.setHex(0xfff1e0);
      this.keyLight.intensity = 1.38;
      this.rimLight.color.setHex(0xff7d4d);
      this.rimLight.intensity = 0.98;
      this.hemiLight.color.setHex(0xffe6d4);
      this.hemiLight.groundColor.setHex(0x361820);
      this.hemiLight.intensity = 0.50;
    } else if (normalized === 'midnight_galaxy') {
      // 🪐 Galaxy Nebula 360° (Cosmic Indigo & Starfield Dome)
      this.scene.background = new THREE.Color(0x050512);
      this.scene.fog = new THREE.FogExp2(0x050512, 0.016);
      this.vanillaFloorMat.color.setHex(0xd6d4f7);
      this.vanillaBorderMat.color.setHex(0x1b1842);
      this.vanillaLampPostMat.color.setHex(0x161433);
      this.vanillaBenchFrameMat.color.setHex(0x15132e);
      this.vanillaBenchCushionMat.color.setHex(0xc4baff);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaCrystalTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 0.0;
      Object.assign(p, {
        ringHex: 0x8b6eff, haloHex: 0x52c4ff, lampOutlineHex: 0x8b6eff, lampBulbHex: 0xe6e0ff,
        beamHex: 0x7e6bff, spotGlowHex: 0x8b6eff, benchNeonHex: 0x52c4ff,
        fogAHex: 0x6a4dff, fogBHex: 0x33c4ff, heartGlowBoost: 2.0,
        tintAHex: 0x8b6eff, tintBHex: 0x57c7ff, tintCHex: 0xf270ff,
        sparkleAHex: 0xf5f2ff, sparkleBHex: 0x8b6eff, sparkleCHex: 0x4fd4ff,
        skyMode: 4, skyTopHex: 0x03030d, skyHorizonHex: 0x1c144a, skyAccentHex: 0x8b6eff,
      });
      this.keyLight.color.setHex(0xf2efff);
      this.keyLight.intensity = 1.32;
      this.rimLight.color.setHex(0x8c7aff);
      this.rimLight.intensity = 0.96;
      this.hemiLight.color.setHex(0xe8e4ff);
      this.hemiLight.groundColor.setHex(0x151333);
      this.hemiLight.intensity = 0.46;
    } else if (normalized === 'idol_concert') {
      // 🎤 Crimson Stage 360° (Arena Sweeping Lasers & Ruby Dome)
      this.scene.background = new THREE.Color(0x12030a);
      this.scene.fog = new THREE.FogExp2(0x12030a, 0.018);
      this.vanillaFloorMat.color.setHex(0xf7c3d3);
      this.vanillaBorderMat.color.setHex(0x420b1d);
      this.vanillaLampPostMat.color.setHex(0x2b0e19);
      this.vanillaBenchFrameMat.color.setHex(0x260c16);
      this.vanillaBenchCushionMat.color.setHex(0xff9eba);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaHeartTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 0.0;
      Object.assign(p, {
        ringHex: 0xff1c55, haloHex: 0xff0044, lampOutlineHex: 0xff1c55, lampBulbHex: 0xffd1de,
        beamHex: 0xff1c55, spotGlowHex: 0xff1c55, benchNeonHex: 0xff1c55,
        fogAHex: 0xff003c, fogBHex: 0xa63dff, heartGlowBoost: 2.2,
        tintAHex: 0xff003c, tintBHex: 0xff3b7f, tintCHex: 0xb44cff,
        sparkleAHex: 0xfff0f5, sparkleBHex: 0xff2b6d, sparkleCHex: 0xb44cff,
        skyMode: 5, skyTopHex: 0x0e020c, skyHorizonHex: 0x4a0823, skyAccentHex: 0xff1c55,
      });
      this.keyLight.color.setHex(0xfff2f6);
      this.keyLight.intensity = 1.36;
      this.rimLight.color.setHex(0xff2965);
      this.rimLight.intensity = 1.02;
      this.hemiLight.color.setHex(0xffe6ee);
      this.hemiLight.groundColor.setHex(0x2e0b18);
      this.hemiLight.intensity = 0.48;
    } else {
      // 💖 Love Neon (vanilla_normal — Dramatic Night Spotlight & Saturated Crimson Neon)
      this.scene.background = new THREE.Color(0x0d050b);
      this.scene.fog = new THREE.FogExp2(0x0d050b, 0.022);
      this.vanillaFloorMat.color.setHex(0xf4b6cd);
      this.vanillaBorderMat.color.setHex(0x3b1326);
      this.vanillaLampPostMat.color.setHex(0x291522);
      this.vanillaBenchFrameMat.color.setHex(0x261522);
      this.vanillaBenchCushionMat.color.setHex(0xf7b2cc);
      this.vanillaHeartMat.uniforms.uMap.value = this.vanillaHeartTex;
      this.vanillaHeartMat.uniforms.uMotionMode.value = 0.0;
      Object.assign(p, {
        ringHex: 0xff0a5c, haloHex: 0xff0858, lampOutlineHex: 0xff0a5c, lampBulbHex: 0xffcfe0,
        beamHex: 0xff146c, spotGlowHex: 0xff146c, benchNeonHex: 0xff0a5c,
        fogAHex: 0xff0055, fogBHex: 0xff429e, heartGlowBoost: 2.2,
        tintAHex: 0xff004c, tintBHex: 0xff1e78, tintCHex: 0xff4da6,
        sparkleAHex: 0xfff0f6, sparkleBHex: 0xff4295, sparkleCHex: 0xff0858,
        skyMode: 0, skyTopHex: 0x07030c, skyHorizonHex: 0x3b0c28, skyAccentHex: 0xff2277,
      });
      this.keyLight.color.setHex(0xfff2f4);
      this.keyLight.intensity = 1.34;
      this.rimLight.color.setHex(0xff2e7a);
      this.rimLight.intensity = 0.98;
      this.hemiLight.color.setHex(0xffe6ef);
      this.hemiLight.groundColor.setHex(0x2e1020);
      this.hemiLight.intensity = 0.48;
    }

    if (!this.sceneFogEnabled) {
      this.scene.fog = null;
    }
    this.applyStageVisualProperties();
  }

  private applyStageVisualProperties() {
    if (!this.isActive || this.currentBackdrop === 'nothing_at_all') return;
    const props = this.stageProperties;
    const p = this.stageBasePalette;

    const customCol = new THREE.Color(props.customNeonColor || this.stageNeonColor || '#ff2e74');
    const customBright = customCol.clone().lerp(new THREE.Color(0xffffff), 0.68);
    const useCustom = props.customTintEnabled;

    if (useCustom) {
      this.vanillaNeonRingMat.color.copy(customCol);
      this.vanillaHaloMat.color.copy(customCol);
      this.vanillaLampOutlineMat.color.copy(customCol);
      this.vanillaLampBulbMat.color.copy(customBright);
      (this.vanillaLampBeamMat.uniforms.uBeamColor.value as THREE.Color).copy(customCol);
      (this.floorSpotUniforms.uSpotGlowColor.value as THREE.Color).copy(customCol);
      this.vanillaBenchNeonMat.color.copy(customCol);
      (this.vanillaFloorFogMat.uniforms.uFogColorA.value as THREE.Color).copy(customCol);
      (this.vanillaFloorFogMat.uniforms.uFogColorB.value as THREE.Color).copy(customBright);
      (this.vanillaHeartMat.uniforms.uTintA.value as THREE.Color).copy(customCol);
      (this.vanillaHeartMat.uniforms.uTintB.value as THREE.Color).copy(customBright);
      (this.vanillaHeartMat.uniforms.uTintC.value as THREE.Color).copy(customCol);
      (this.vanillaSparkleMat.uniforms.uTintB.value as THREE.Color).copy(customBright);
      (this.vanillaSparkleMat.uniforms.uTintC.value as THREE.Color).copy(customCol);
      (this.vanillaSkyDomeMat.uniforms.uSkyAccentColor.value as THREE.Color).copy(customCol);
      (this.vanillaSkyDomeMat.uniforms.uSkyHorizonColor.value as THREE.Color)
        .setHex(p.skyHorizonHex)
        .lerp(customCol, 0.35);
      (this.vanillaSkyDomeMat.uniforms.uSkyTopColor.value as THREE.Color).setHex(p.skyTopHex);
      this.outlineGrooveUniforms.uThemeColor.value.copy(customCol);
    } else {
      this.vanillaNeonRingMat.color.setHex(p.ringHex);
      this.vanillaHaloMat.color.setHex(p.haloHex);
      this.vanillaLampOutlineMat.color.setHex(p.lampOutlineHex);
      this.vanillaLampBulbMat.color.setHex(p.lampBulbHex);
      (this.vanillaLampBeamMat.uniforms.uBeamColor.value as THREE.Color).setHex(p.beamHex);
      (this.floorSpotUniforms.uSpotGlowColor.value as THREE.Color).setHex(p.spotGlowHex);
      this.vanillaBenchNeonMat.color.setHex(p.benchNeonHex);
      (this.vanillaFloorFogMat.uniforms.uFogColorA.value as THREE.Color).setHex(p.fogAHex);
      (this.vanillaFloorFogMat.uniforms.uFogColorB.value as THREE.Color).setHex(p.fogBHex);
      (this.vanillaHeartMat.uniforms.uTintA.value as THREE.Color).setHex(p.tintAHex);
      (this.vanillaHeartMat.uniforms.uTintB.value as THREE.Color).setHex(p.tintBHex);
      (this.vanillaHeartMat.uniforms.uTintC.value as THREE.Color).setHex(p.tintCHex);
      (this.vanillaSparkleMat.uniforms.uTintA.value as THREE.Color).setHex(p.sparkleAHex);
      (this.vanillaSparkleMat.uniforms.uTintB.value as THREE.Color).setHex(p.sparkleBHex);
      (this.vanillaSparkleMat.uniforms.uTintC.value as THREE.Color).setHex(p.sparkleCHex);
      (this.vanillaSkyDomeMat.uniforms.uSkyTopColor.value as THREE.Color).setHex(p.skyTopHex);
      (this.vanillaSkyDomeMat.uniforms.uSkyHorizonColor.value as THREE.Color).setHex(p.skyHorizonHex);
      (this.vanillaSkyDomeMat.uniforms.uSkyAccentColor.value as THREE.Color).setHex(p.skyAccentHex);
      this.outlineGrooveUniforms.uThemeColor.value.setHex(p.lampOutlineHex);
    }

    this.vanillaSkyDomeMat.uniforms.uSkyMode.value = p.skyMode;
    this.vanillaSkyDomeMat.uniforms.uSkyBrightness.value = THREE.MathUtils.clamp(props.skyBrightness, 0, 2.5);
    this.vanillaSkyDomeMesh.visible = props.skyBrightness > 0.01;

    const glow = THREE.MathUtils.clamp(props.neonGlow, 0, 2.5);
    this.vanillaHeartMat.uniforms.uGlowBoost.value = p.heartGlowBoost * glow;
    this.vanillaHaloMat.opacity = THREE.MathUtils.clamp(0.34 * glow, 0, 0.95);

    // Sync Animated Outline Groove & Localized Fire Bloom uniforms
    const grooveOn = props.outlineGrooveEnabled !== false;
    this.vanillaRingFireGroup.visible = grooveOn;
    const hideWideBloomOnTrioMobile = this.isMobileDevice && this.modelLoadTier >= 3;
    for (let i = 0; i < this.ringFireBloomMeshes.length; i++) {
      this.ringFireBloomMeshes[i].visible = !hideWideBloomOnTrioMobile;
    }
    this.lampOutlineBloomInst.visible = grooveOn;
    this.benchNeonBloomInst.visible = grooveOn;
    this.outlineRingOrbsPoints.visible = grooveOn;
    this.outlinePropOrbsPoints.visible = grooveOn;

    const grooveBloom = THREE.MathUtils.clamp(props.outlineGrooveBloom ?? 1.25, 0, 2.5);
    const mobileOrbTier = this.isMobileDevice ? (this.modelLoadTier >= 3 ? 0.45 : this.modelLoadTier === 2 ? 0.58 : 0.72) : 1.0;
    const helioOrbCap = (this.helioPerfMode ? 0.65 : 1.0) * mobileOrbTier;
    const grooveDensity = THREE.MathUtils.clamp((props.outlineGrooveDensity ?? 1.0) / 1.5, 0, 1) * helioOrbCap;
    const grooveSize = THREE.MathUtils.clamp(props.outlineGrooveSize ?? 1.0, 0.35, 2.4);
    const fireMix = THREE.MathUtils.clamp(props.outlineGrooveFireMix ?? 0.72, 0, 1);

    this.outlineGrooveUniforms.uBloomBoost.value = grooveBloom;
    this.outlineGrooveUniforms.uFireMix.value = fireMix;
    this.outlineRingOrbsMat.uniforms.uOrbSize.value = grooveSize;
    this.outlinePropOrbsMat.uniforms.uOrbSize.value = grooveSize;
    this.outlineRingOrbsGeo.setDrawRange(0, Math.round(this.ringOrbCount * grooveDensity));
    this.activePropOrbCount = Math.round(this.propOrbCount * grooveDensity);
    this.outlinePropOrbsGeo.setDrawRange(0, this.activePropOrbCount);

    this.floorSpotUniforms.uFloorAmbient.value = THREE.MathUtils.clamp(props.floorAmbient, 0.015, 1.0);
    this.floorSpotUniforms.uSpotMult.value = THREE.MathUtils.clamp(props.spotlightIntensity, 0, 2.5);
    this.floorSpotUniforms.uFloorPattern.value =
      props.floorPattern === 'grid'
        ? 1.0
        : props.floorPattern === 'hearts'
          ? 2.0
          : props.floorPattern === 'stars'
            ? 3.0
            : 0.0;

    const scale = THREE.MathUtils.clamp(props.stageScale, 0.75, 1.35);
    this.vanillaFloorAndPropsGroup.scale.set(scale, 1, scale);
    for (let i = 0; i < this.baseLampPools.length; i++) {
      this.floorSpotUniforms.uLampPools.value[i].set(
        this.baseLampPools[i].x * scale,
        this.baseLampPools[i].y * scale
      );
    }
    this.rebuildLampFloorLut(scale);

    this.vanillaPropsGroup.visible = props.propsVisible;

    const mobileParticleTier = this.isMobileDevice ? (this.modelLoadTier >= 3 ? 0.44 : this.modelLoadTier === 2 ? 0.56 : 0.70) : 1.0;
    const helioParticleCap = (this.helioPerfMode ? 0.72 : 1.0) * mobileParticleTier;
    const density = THREE.MathUtils.clamp(props.particleDensity, 0, 1) * helioParticleCap;
    this.vanillaHeartGeo.setDrawRange(0, Math.round(this.baseParticleHeartCount * density));
    this.vanillaSparkleGeo.setDrawRange(0, Math.round(this.baseParticleSparkleCount * density));

    const pSize = THREE.MathUtils.clamp(props.particleSize ?? 1.0, 0.25, 3.0);
    this.vanillaHeartMat.uniforms.uSizeMult.value = pSize;
    this.vanillaSparkleMat.uniforms.uSizeMult.value = pSize;
    this.vanillaHeartMat.uniforms.uMaxPointSize.value = this.isMobileDevice
      ? (this.modelLoadTier >= 3 ? 44.0 : this.modelLoadTier === 2 ? 50.0 : 58.0)
      : 122.0;
    this.vanillaSparkleMat.uniforms.uMaxPointSize.value = this.isMobileDevice
      ? (this.modelLoadTier >= 3 ? 22.0 : this.modelLoadTier === 2 ? 25.0 : 28.0)
      : 58.0;

    const fogVal = THREE.MathUtils.clamp(props.fogDensity ?? 0.65, 0, 1.8);
    this.vanillaFloorFogMat.uniforms.uIntensity.value = fogVal;
    this.vanillaFloorFogMesh.visible = this.stageFloorFog && fogVal > 0.01;

    this.vanillaStageGroup.updateMatrixWorld(true);
  }

  setStageProperties(props: StageProperties) {
    this.stageProperties = { ...DEFAULT_STAGE_PROPERTIES, ...props };
    if (props.customNeonColor) {
      this.stageNeonColor = props.customNeonColor;
    }
    this.applyStageVisualProperties();
  }

  setStageFloorFog(enabled: boolean) {
    this.stageFloorFog = enabled;
    this.vanillaFloorFogMesh.visible = enabled && this.stageProperties.fogDensity > 0.01;
  }

  setStageNeonColor(colorHex: string) {
    this.stageNeonColor = colorHex;
    this.stageProperties = {
      ...this.stageProperties,
      customNeonColor: colorHex,
    };
    this.applyStageVisualProperties();
  }

  update(dt: number, options: StageUpdateOptions = {}) {
    if (this.disposed || !this.vanillaStageGroup.visible) return;
    const rawDt = Math.min(0.05, Math.max(0.0001, dt));
    this.elapsedSec += rawDt;
    const nowSec = this.elapsedSec;
    const focusX = options.focusX ?? 0;
    const focusZ = options.focusZ ?? 0;
    const bounceImpulseX = options.impulseX ?? 0;
    const bounceImpulseZ = options.impulseZ ?? 0;

    const lampK = 92;
    const lampC = 5.4;
    const axLamp = lampK * -this.lampJiggle.x - lampC * this.lampJiggle.vx + bounceImpulseX;
    const azLamp = lampK * -this.lampJiggle.z - lampC * this.lampJiggle.vz + bounceImpulseZ;
    this.lampJiggle.vx += axLamp * rawDt;
    this.lampJiggle.vz += azLamp * rawDt;
    this.lampJiggle.x = THREE.MathUtils.clamp(this.lampJiggle.x + this.lampJiggle.vx * rawDt, -0.35, 0.35);
    this.lampJiggle.z = THREE.MathUtils.clamp(this.lampJiggle.z + this.lampJiggle.vz * rawDt, -0.35, 0.35);

        const glowMult = THREE.MathUtils.clamp(this.stageProperties.neonGlow, 0, 2.5);
        const spotMult = THREE.MathUtils.clamp(this.stageProperties.spotlightIntensity, 0, 2.5);
        this.particlePhaseTime += rawDt * Math.max(0, this.stageProperties.particleSpeed);
        this.fogPhaseTime += rawDt * Math.max(0, this.stageProperties.fogSpeed ?? 1.0);
        this.groovePhaseTime += rawDt * Math.max(0, this.stageProperties.outlineGrooveSpeed ?? 1.0);
        this.skyRotAngle += rawDt * Math.max(0, this.stageProperties.skyRotationSpeed) * 0.14;

        this.lampSwayUniforms.uLampTime.value = nowSec;
        this.lampSwayUniforms.uLampJiggle.value.set(this.lampJiggle.x, this.lampJiggle.z);
        this.vanillaLampBeamMat.uniforms.uTime.value = nowSec;
        this.floorSpotUniforms.uSpotCenterXZ.value.set(focusX, focusZ);
        this.floorSpotUniforms.uStageTime.value = nowSec;

        if (this.stageProperties.outlineGrooveEnabled !== false) {
          const pxRatio = this.renderer.getPixelRatio();
          this.outlineGrooveUniforms.uGrooveTime.value = this.groovePhaseTime;
          this.outlineRingOrbsMat.uniforms.uPixelRatio.value = pxRatio;
          this.outlinePropOrbsMat.uniforms.uPixelRatio.value = pxRatio;
          this.outlineFrameParity = (this.outlineFrameParity + 1) & 1;
          if (!this.isMobileDevice || this.outlineFrameParity === 0) {
            this.updateOutlineGroovePositions(this.groovePhaseTime);
          }
        }

        if (this.vanillaSkyDomeMesh.visible) {
          this.vanillaSkyDomeMat.uniforms.uTime.value = nowSec;
          this.vanillaSkyDomeMat.uniforms.uRotAngle.value = this.skyRotAngle;
        }

        (this.vanillaHeartMat.uniforms.uFocusXZ.value as THREE.Vector2).set(focusX, focusZ);
        (this.vanillaSparkleMat.uniforms.uFocusXZ.value as THREE.Vector2).set(focusX, focusZ);
        this.vanillaHeartMat.uniforms.uTime.value = this.particlePhaseTime;
        this.vanillaHeartMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
        this.vanillaSparkleMat.uniforms.uTime.value = this.particlePhaseTime;
        this.vanillaSparkleMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
        this.vanillaNeonRingMat.opacity = Math.min(1, (0.68 + 0.14 * Math.sin(nowSec * 2.2)) * glowMult);
        this.vanillaLampOutlineMat.opacity = Math.min(1, (0.90 + 0.10 * Math.sin(nowSec * 2.2 + 0.8)) * glowMult);
        this.vanillaLampBeamMat.uniforms.uIntensity.value = (0.42 + 0.05 * Math.sin(nowSec * 2.0 + 0.4)) * spotMult;
        this.vanillaBenchNeonMat.opacity = Math.min(1, (0.86 + 0.12 * Math.sin(nowSec * 2.2 + 1.6)) * glowMult);
        if (this.vanillaFloorFogMesh.visible) {
          this.vanillaFloorFogMat.uniforms.uTime.value = this.fogPhaseTime;
        }
  }

  private updateOutlineGroovePositions(t: number) {
    const activeCount = Math.min(this.propOrbCount, this.activePropOrbCount);
    if (activeCount <= 0) return;

    const propPosAttr = this.outlinePropOrbsGeo.getAttribute('position') as THREE.BufferAttribute;
    const propArr = propPosAttr.array as Float32Array;
    for (let i = 0; i < activeCount; i++) {
      const tr = this.propOrbTracks[i];
      const ptCount = tr.ptCount;
      if (ptCount < 2) continue;

      const rawU = tr.phase0 + t * tr.speedMul * 0.28;
      let u = 0;
      if (tr.closed) {
        u = rawU - Math.floor(rawU);
      } else {
        const m2 = rawU % 2;
        const posM = m2 < 0 ? m2 + 2 : m2;
        u = posM <= 1 ? posM : 2 - posM;
      }

      const maxSeg = tr.closed ? ptCount : ptCount - 1;
      const fIdx = u * maxSeg;
      const i0 = Math.floor(fIdx) % ptCount;
      const i1 = tr.closed ? (i0 + 1) % ptCount : Math.min(ptCount - 1, i0 + 1);
      const frac = fIdx - Math.floor(fIdx);

      const p = tr.pts;
      const b0 = i0 * 3;
      const b1 = i1 * 3;
      const hover = Math.sin(t * 4.5 + tr.bobPhase) * 0.014;
      propArr[i * 3] = p[b0] + (p[b1] - p[b0]) * frac;
      propArr[i * 3 + 1] = p[b0 + 1] + (p[b1 + 1] - p[b0 + 1]) * frac + hover;
      propArr[i * 3 + 2] = p[b0 + 2] + (p[b1 + 2] - p[b0 + 2]) * frac;
    }
    propPosAttr.needsUpdate = true;
  }

  private createSeamlessFlameRibbonTexture(
    url: string,
    width: number,
    height: number,
    maxAnisotropy: number
  ): THREE.CanvasTexture {
    const seed = document.createElement('canvas');
    seed.width = 256;
    seed.height = 128;
    const sctx = seed.getContext('2d');
    if (sctx) {
      sctx.clearRect(0, 0, 256, 128);
      const grad = sctx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0.0, 'rgba(255, 40, 120, 0.0)');
      grad.addColorStop(0.28, 'rgba(255, 85, 30, 0.65)');
      grad.addColorStop(0.50, 'rgba(255, 245, 235, 1.0)');
      grad.addColorStop(0.72, 'rgba(255, 40, 140, 0.65)');
      grad.addColorStop(1.0, 'rgba(255, 40, 120, 0.0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 128);
    }

    const tex = new THREE.CanvasTexture(seed);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.disposed) return;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const sw = img.naturalWidth || img.width;
      const sh = img.naturalHeight || img.height;
      ctx.drawImage(img, 0, 0, sw, sh, 0, 0, width, height);

      const imgData = ctx.getImageData(0, 0, width, height);
      const d = imgData.data;
      for (let y = 0; y < height; y++) {
        const ny = (y / (height - 1)) * 2 - 1;
        const ay = Math.abs(ny);
        let vertFade = 1;
        if (ay > 0.72) {
          const t = Math.max(0, Math.min(1, (1.0 - ay) / 0.28));
          vertFade = t * t * (3 - 2 * t);
        }
        for (let x = 0; x < width; x++) {
          const idx = (y * width + x) * 4;
          const r = d[idx];
          const g = d[idx + 1];
          const b = d[idx + 2];
          const peak = Math.max(r, g, b);
          let k = Math.max(0, Math.min(1, (peak - 12) / 36));
          k = Math.pow(k * k * (3 - 2 * k), 0.72);
          const alpha = k * vertFade;
          const boost = alpha > 0.015 ? 1.15 * vertFade : 0;
          d[idx] = Math.min(255, Math.round(r * boost));
          d[idx + 1] = Math.min(255, Math.round(g * boost));
          d[idx + 2] = Math.min(255, Math.round(b * boost));
          d[idx + 3] = Math.min(255, Math.round(alpha * 255));
        }
      }
      ctx.putImageData(imgData, 0, 0);
      tex.image = canvas;
      tex.needsUpdate = true;
    };
    img.src = url;
    return tex;
  }

  private createKeyedNeonTexture(
    url: string,
    targetSize: number,
    blackThreshold: number,
    maxAnisotropy: number,
    cropInset = 0.04,
    seedKind: 'heart' | 'ring' | 'sparkle' = 'ring'
  ): THREE.CanvasTexture {
    // Immediate procedural neon seed so particles render visibly on frame 0 while JPG decodes
    const seed = document.createElement('canvas');
    seed.width = 128;
    seed.height = 128;
    const sctx = seed.getContext('2d');
    if (sctx) {
      sctx.clearRect(0, 0, 128, 128);
      if (seedKind === 'heart') {
        sctx.save();
        sctx.translate(64, 68);
        sctx.beginPath();
        sctx.moveTo(0, 32);
        sctx.bezierCurveTo(-48, 4, -50, -34, -22, -40);
        sctx.bezierCurveTo(-6, -43, 0, -24, 0, -20);
        sctx.bezierCurveTo(0, -24, 6, -43, 22, -40);
        sctx.bezierCurveTo(50, -34, 48, 4, 0, 32);
        sctx.closePath();
        sctx.strokeStyle = 'rgba(255, 24, 102, 0.55)';
        sctx.lineWidth = 14;
        sctx.lineJoin = 'round';
        sctx.stroke();
        sctx.strokeStyle = 'rgba(255, 196, 224, 0.95)';
        sctx.lineWidth = 5;
        sctx.stroke();
        sctx.restore();
      } else if (seedKind === 'sparkle') {
        sctx.fillStyle = '#ffffff';
        sctx.beginPath();
        sctx.moveTo(64, 14);
        sctx.quadraticCurveTo(64, 64, 114, 64);
        sctx.quadraticCurveTo(64, 64, 64, 114);
        sctx.quadraticCurveTo(64, 64, 14, 64);
        sctx.quadraticCurveTo(64, 64, 64, 14);
        sctx.fill();
      } else {
        sctx.strokeStyle = 'rgba(255, 150, 215, 0.85)';
        sctx.lineWidth = 8;
        sctx.beginPath();
        sctx.arc(64, 64, 38, 0, Math.PI * 2);
        sctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(seed);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.disposed) return;
      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const sw = img.naturalWidth || img.width;
      const sh = img.naturalHeight || img.height;
      const padX = sw * cropInset;
      const padY = sh * cropInset;
      ctx.drawImage(
        img,
        padX,
        padY,
        Math.max(1, sw - padX * 2),
        Math.max(1, sh - padY * 2),
        0,
        0,
        targetSize,
        targetSize
      );

      const imgData = ctx.getImageData(0, 0, targetSize, targetSize);
      const d = imgData.data;
      const half = targetSize * 0.5;
      for (let y = 0; y < targetSize; y++) {
        const ny = (y - half) / half;
        for (let x = 0; x < targetSize; x++) {
          const nx = (x - half) / half;
          const idx = (y * targetSize + x) * 4;
          const r = d[idx];
          const g = d[idx + 1];
          const b = d[idx + 2];
          const peak = Math.max(r, g, b);
          let k = Math.max(0, Math.min(1, (peak - blackThreshold) / 34));
          k = Math.pow(k * k * (3 - 2 * k), 0.74);
          // Smooth square-border fade so no quad edges ever show
          const edgeDist = Math.max(Math.abs(nx), Math.abs(ny));
          let edgeFade = 1;
          if (edgeDist > 0.86) {
            const t = Math.max(0, Math.min(1, (1.0 - edgeDist) / 0.14));
            edgeFade = t * t * (3 - 2 * t);
          }
          const alpha = k * edgeFade;
          const rgbBoost = alpha > 0.02 ? 1.12 * edgeFade : 0;
          d[idx] = Math.min(255, Math.round(r * rgbBoost));
          d[idx + 1] = Math.min(255, Math.round(g * rgbBoost));
          d[idx + 2] = Math.min(255, Math.round(b * rgbBoost));
          d[idx + 3] = Math.min(255, Math.round(alpha * 255));
        }
      }
      ctx.putImageData(imgData, 0, 0);
      tex.image = canvas;
      tex.needsUpdate = true;
    };
    img.src = url;
    return tex;
  }

  private createRadialNeonHaloTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size * 0.5;
      const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.16)');
      grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.34)');
      grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.08)');
      grad.addColorStop(0.80, 'rgba(255, 255, 255, 0.05)');
      grad.addColorStop(0.89, 'rgba(255, 255, 255, 0.64)');
      grad.addColorStop(0.95, 'rgba(255, 255, 255, 0.22)');
      grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createFogNoiseTexture(): THREE.DataTexture {
    const fogHash = (px: number, py: number): number => {
      const fx = px * 0.1031 - Math.floor(px * 0.1031);
      const fy = py * 0.1031 - Math.floor(py * 0.1031);
      const d = fx * (fy + 33.33) + fy * (fx + 33.33) + fx * (fx + 33.33);
      const v = (fx + d + (fy + d)) * (fx + d);
      return v - Math.floor(v);
    };

    const size = 128;
    const period = 16;
    const data = new Uint8Array(size * size * 4);
    for (let py = 0; py < size; py++) {
      const v = ((py + 0.5) / size) * period;
      const j0 = Math.floor(v) % period;
      const j1 = (j0 + 1) % period;
      const fy = v - Math.floor(v);
      const uy = fy * fy * (3 - 2 * fy);
      for (let px = 0; px < size; px++) {
        const u = ((px + 0.5) / size) * period;
        const i0 = Math.floor(u) % period;
        const i1 = (i0 + 1) % period;
        const fx = u - Math.floor(u);
        const ux = fx * fx * (3 - 2 * fx);

        const a = fogHash(i0, j0);
        const b = fogHash(i1, j0);
        const c = fogHash(i0, j1);
        const d = fogHash(i1, j1);
        const n = a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
        const byteVal = Math.max(0, Math.min(255, Math.round(n * 255)));
        const idx = (py * size + px) * 4;
        data[idx] = byteVal;
        data[idx + 1] = byteVal;
        data[idx + 2] = byteVal;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  private rebuildLampFloorLut(scale: number) {
    if (this.baseLampPools.length === 0) return;
    if (Math.abs(scale - this.lastLutScale) < 1e-4) return;
    this.lastLutScale = scale;

    const size = 128;
    const span = 19.6;
    const half = 9.8;
    const data = this.lampFloorLutData;
    const pools = this.baseLampPools;
    const poolCount = pools.length;

    const smoothstep = (e0: number, e1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    for (let py = 0; py < size; py++) {
      const wz = ((py + 0.5) / size) * span - half;
      for (let px = 0; px < size; px++) {
        const wx = ((px + 0.5) / size) * span - half;
        let lampSpot = 0;
        let lampCore = 0;
        let fogLampSpot = 0;
        for (let k = 0; k < poolCount; k++) {
          const dx = wx - pools[k].x * scale;
          const dz = wz - pools[k].y * scale;
          const dSq = dx * dx + dz * dz;
          const ls = 1 - smoothstep(0.4356, 1.7424, dSq);
          const lc = 1 - smoothstep(0.0324, 0.7744, dSq);
          const fls = 1 - smoothstep(0.4225, 1.7424, dSq);
          if (ls > lampSpot) lampSpot = ls;
          if (lc > lampCore) lampCore = lc;
          if (fls > fogLampSpot) fogLampSpot = fls;
        }
        const idx = (py * size + px) * 4;
        data[idx] = Math.round(lampSpot * 255);
        data[idx + 1] = Math.round(lampCore * 255);
        data[idx + 2] = Math.round(fogLampSpot * 255);
        data[idx + 3] = 255;
      }
    }
    this.lampFloorLutTex.needsUpdate = true;
  }

  dispose() {
    this.disposed = true;
    this.vanillaStageGroup.clear();
    this.vanillaSkyDomeGeo.dispose();
    this.vanillaSkyDomeMat.dispose();
    this.vanillaFloorMat.dispose();
    this.vanillaBorderMat.dispose();
    this.vanillaNeonRingMat.dispose();
    this.vanillaHaloMat.dispose();
    this.vanillaHeartGeo.dispose();
    this.vanillaHeartMat.dispose();
    this.vanillaSparkleGeo.dispose();
    this.vanillaSparkleMat.dispose();
    this.vanillaLampPostGeo.dispose();
    this.vanillaLampOutlineGeo.dispose();
    this.vanillaLampOutlineBloomGeo.dispose();
    this.vanillaLampBulbGeo.dispose();
    this.vanillaLampBeamGeo.dispose();
    this.vanillaLampPostMat.dispose();
    this.vanillaLampOutlineMat.dispose();
    this.vanillaLampOutlineBloomMat.dispose();
    this.vanillaLampBulbMat.dispose();
    this.vanillaLampBeamMat.dispose();
    this.vanillaBenchFrameGeo.dispose();
    this.vanillaBenchCushionGeo.dispose();
    this.vanillaBenchNeonGeo.dispose();
    this.vanillaBenchNeonBloomGeo.dispose();
    this.vanillaBenchFrameMat.dispose();
    this.vanillaBenchCushionMat.dispose();
    this.vanillaBenchNeonMat.dispose();
    this.vanillaBenchNeonBloomMat.dispose();
    this.vanillaRingFireOverlayGeoOuter.dispose();
    this.vanillaRingFireOverlayGeoInner.dispose();
    this.vanillaRingFireBloomGeoOuter.dispose();
    this.vanillaRingFireBloomGeoInner.dispose();
    this.vanillaRingFireOverlayMat.dispose();
    this.vanillaRingFireBloomMat.dispose();
    this.outlineRingOrbsGeo.dispose();
    this.outlineRingOrbsMat.dispose();
    this.outlinePropOrbsGeo.dispose();
    this.outlinePropOrbsMat.dispose();
    this.vanillaFloorFogGeo.dispose();
    this.vanillaFloorFogMat.dispose();
    this.fogNoiseTex.dispose();
    this.lampFloorLutTex.dispose();
    this.vanillaHeartTex.dispose();
    this.vanillaSakuraTex.dispose();
    this.vanillaButterflyTex.dispose();
    this.vanillaCrystalTex.dispose();
    this.vanillaSparkleTex.dispose();
    this.vanillaHaloTex.dispose();
    this.vanillaFlameRibbonTex.dispose();
    this.vanillaFireOrbTex.dispose();
    this.scene.remove(this.vanillaStageGroup);
    if (this.ownsLights) {
      this.scene.remove(this.keyLight);
      this.scene.remove(this.rimLight);
      this.scene.remove(this.hemiLight);
    }
  }
}

export { KawaiiStageEngine as StageEngine };
