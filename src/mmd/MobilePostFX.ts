import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const HDR_BLOOM_RANGE = 4.0;

const KawaseHighPassShader = {
  uniforms: {
    tDiffuse: { value: null },
    tScopeMask: { value: null },
    luminosityThreshold: { value: 0.56 },
    uSoftKnee: { value: 0.52 },
    uClamp: { value: 2.2 },
    uSaturation: { value: 1.25 },
    uFloorBoost: { value: 1.2 },
    uSkinPreserve: { value: 0.48 },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uScopeMode: { value: 0 }, // 0=scene, 1=model (alpha), 2=body_part (tScopeMask.g), 3=stage_floor (alpha)
    uAllowStageALBloom: { value: 1.0 },
    uHdrScale: { value: HDR_BLOOM_RANGE },
    uBaseIsRgba8: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision mediump float;
    uniform sampler2D tDiffuse;
    uniform sampler2D tScopeMask;
    uniform float luminosityThreshold;
    uniform float uSoftKnee;
    uniform float uClamp;
    uniform float uSaturation;
    uniform float uFloorBoost;
    uniform float uSkinPreserve;
    uniform vec2 uTexelSize;
    uniform int uScopeMode;
    uniform float uAllowStageALBloom;
    uniform float uHdrScale;
    uniform float uBaseIsRgba8;
    varying vec2 vUv;

    vec3 karisSample(vec3 c) {
      float maxCh = max(c.r, max(c.g, c.b));
      if (uBaseIsRgba8 > 0.5 && maxCh > 0.72) {
        c *= 1.0 + smoothstep(0.72, 1.0, maxCh) * 0.65;
        maxCh = max(c.r, max(c.g, c.b));
      }
      if (maxCh > uClamp) {
        c *= (uClamp / max(0.0001, maxCh));
      }
      return c;
    }

    void main() {
      // 4-tap Karis box prefilter kills 1px model rim aliasing & reads baseRt.a mask for free
      vec2 d = uTexelSize * 0.75;
      vec4 s0 = texture2D(tDiffuse, clamp(vUv + vec2(-d.x, -d.y), 0.001, 0.999));
      vec4 s1 = texture2D(tDiffuse, clamp(vUv + vec2( d.x, -d.y), 0.001, 0.999));
      vec4 s2 = texture2D(tDiffuse, clamp(vUv + vec2(-d.x,  d.y), 0.001, 0.999));
      vec4 s3 = texture2D(tDiffuse, clamp(vUv + vec2( d.x,  d.y), 0.001, 0.999));
      vec3 rawMaxCol = max(max(s0.rgb, s1.rgb), max(s2.rgb, s3.rgb));
      vec3 col = (karisSample(s0.rgb) + karisSample(s1.rgb) + karisSample(s2.rgb) + karisSample(s3.rgb)) * 0.25;

      float hdrPeak = max(rawMaxCol.r, max(rawMaxCol.g, rawMaxCol.b));
      float alStageAllow = uAllowStageALBloom > 0.5
        ? (uBaseIsRgba8 > 0.5 ? smoothstep(0.88, 0.995, hdrPeak) : smoothstep(1.02, 1.38, hdrPeak))
        : 0.0;

      float scopeWeight = 1.0;
      if (uScopeMode == 1) {
        float stageAlpha = (s0.a + s1.a + s2.a + s3.a) * 0.25;
        float modelScope = 1.0 - smoothstep(0.08, 0.65, stageAlpha);
        scopeWeight = max(modelScope, alStageAllow);
      } else if (uScopeMode == 2) {
        vec4 maskTex = texture2D(tScopeMask, vUv);
        scopeWeight = max(smoothstep(0.06, 0.55, maskTex.g), alStageAllow);
      } else if (uScopeMode == 3) {
        float stageAlpha = (s0.a + s1.a + s2.a + s3.a) * 0.25;
        scopeWeight = smoothstep(0.08, 0.55, stageAlpha);
      }

      float floorZone = smoothstep(0.62, 0.08, vUv.y);
      float floorMult = mix(1.0, max(0.0, uFloorBoost), floorZone);

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float skinHue = smoothstep(0.04, 0.24, col.r - col.b) * (1.0 - smoothstep(0.75, 1.35, luma));
      float skinMask = 1.0 - clamp(skinHue * uSkinPreserve * 0.85, 0.0, 0.92);

      float knee = max(0.025, uSoftKnee * 0.65);
      float soft = luma - luminosityThreshold + knee;
      soft = clamp(soft, 0.0, 2.0 * knee);
      soft = (soft * soft) / max(0.0001, 4.0 * knee);
      float contribution = max(soft, luma - luminosityThreshold) / max(luma, 0.0001);
      float alpha = clamp(contribution, 0.0, 1.45);

      vec3 satCol = mix(vec3(luma), col, uSaturation);
      satCol = max(satCol, vec3(0.0));

      vec3 bloomSample = satCol * alpha * scopeWeight * floorMult * skinMask;
      // Gamma-2 pack into 32-bit RGBA8 for 2x lower Mali LPDDR4X bandwidth & native bilinear filtering
      vec3 packed = sqrt(clamp(bloomSample / max(0.5, uHdrScale), 0.0, 1.0));
      gl_FragColor = vec4(packed, 1.0);
    }
  `,
};

const KawaseDownShader = {
  uniforms: {
    tDiffuse: { value: null },
    uHalfPixel: { value: new THREE.Vector2(0.002, 0.002) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision mediump float;
    uniform sampler2D tDiffuse;
    uniform vec2 uHalfPixel;
    varying vec2 vUv;

    vec3 readLin(vec2 uv) {
      vec3 c = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
      return c * c;
    }

    void main() {
      vec3 sum = readLin(vUv) * 4.0;
      sum += readLin(vUv - uHalfPixel);
      sum += readLin(vUv + uHalfPixel);
      sum += readLin(vUv + vec2( uHalfPixel.x, -uHalfPixel.y));
      sum += readLin(vUv + vec2(-uHalfPixel.x,  uHalfPixel.y));
      gl_FragColor = vec4(sqrt(clamp(sum * 0.125, 0.0, 1.0)), 1.0);
    }
  `,
};

const KawaseUpShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDetail: { value: null },
    uHalfPixel: { value: new THREE.Vector2(0.004, 0.004) },
    uDetailMix: { value: 0.35 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision mediump float;
    uniform sampler2D tDiffuse;
    uniform sampler2D tDetail;
    uniform vec2 uHalfPixel;
    uniform float uDetailMix;
    varying vec2 vUv;

    vec3 readLin(sampler2D tex, vec2 uv) {
      vec3 c = texture2D(tex, clamp(uv, 0.001, 0.999)).rgb;
      return c * c;
    }

    void main() {
      vec2 h = uHalfPixel;
      vec3 sum = readLin(tDiffuse, vUv + vec2(-h.x * 2.0, 0.0));
      sum += readLin(tDiffuse, vUv + vec2(-h.x,  h.y)) * 2.0;
      sum += readLin(tDiffuse, vUv + vec2(0.0,  h.y * 2.0));
      sum += readLin(tDiffuse, vUv + vec2( h.x,  h.y)) * 2.0;
      sum += readLin(tDiffuse, vUv + vec2( h.x * 2.0, 0.0));
      sum += readLin(tDiffuse, vUv + vec2( h.x, -h.y)) * 2.0;
      sum += readLin(tDiffuse, vUv + vec2(0.0, -h.y * 2.0));
      sum += readLin(tDiffuse, vUv + vec2(-h.x, -h.y)) * 2.0;
      vec3 upsampled = sum * (1.0 / 12.0);
      vec3 detail = readLin(tDetail, vUv);
      vec3 combined = mix(upsampled, detail, uDetailMix) + upsampled * 0.35;
      gl_FragColor = vec4(sqrt(clamp(combined, 0.0, 1.0)), 1.0);
    }
  `,
};

/**
 * Mobile-tuned 4-mip Dual-Kawase Bloom running in 32-bit RGBA8 gamma-2 targets.
 * Replaces 13 heavy RGBA16F Gaussian passes with 7 tiny hardware-bilinear passes.
 */
export class DualKawaseBloomPass extends Pass {
  highPassUniforms: Record<string, THREE.IUniform>;
  strength: number;
  radius: number;
  threshold: number;
  scatterMix = 0.5;
  tintColor = new THREE.Color('#66f7ff');
  tintMix = 0.16;

  private downRts: THREE.WebGLRenderTarget[] = [];
  private upRts: THREE.WebGLRenderTarget[] = [];
  private highPassMat: THREE.ShaderMaterial;
  private downMat: THREE.ShaderMaterial;
  private upMat: THREE.ShaderMaterial;
  private fsQuad: FullScreenQuad;
  private basePhysW = 640;
  private basePhysH = 360;

  constructor(physW: number, physH: number, strength = 0.65, radius = 0.45, threshold = 0.56) {
    super();
    this.needsSwap = false;
    this.strength = strength;
    this.radius = radius;
    this.threshold = threshold;

    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    };

    for (let i = 0; i < 4; i++) {
      this.downRts.push(new THREE.WebGLRenderTarget(64, 64, rtOpts));
    }
    for (let i = 0; i < 3; i++) {
      this.upRts.push(new THREE.WebGLRenderTarget(64, 64, rtOpts));
    }

    this.highPassMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(KawaseHighPassShader.uniforms),
      vertexShader: KawaseHighPassShader.vertexShader,
      fragmentShader: KawaseHighPassShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.highPassMat.uniforms.luminosityThreshold.value = threshold;
    this.highPassUniforms = this.highPassMat.uniforms;

    this.downMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(KawaseDownShader.uniforms),
      vertexShader: KawaseDownShader.vertexShader,
      fragmentShader: KawaseDownShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });

    this.upMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(KawaseUpShader.uniforms),
      vertexShader: KawaseUpShader.vertexShader,
      fragmentShader: KawaseUpShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });

    this.fsQuad = new FullScreenQuad(this.highPassMat);
    this.setSize(physW, physH);
  }

  get tightTexture(): THREE.Texture {
    return this.upRts[0].texture;
  }

  get wideTexture(): THREE.Texture {
    return this.upRts[1].texture;
  }

  setSize(physW: number, physH: number) {
    this.basePhysW = Math.max(1, Math.round(physW));
    this.basePhysH = Math.max(1, Math.round(physH));

    let rw = Math.max(128, Math.round(this.basePhysW * 0.5));
    let rh = Math.max(128, Math.round(this.basePhysH * 0.5));
    for (let i = 0; i < 4; i++) {
      this.downRts[i].setSize(rw, rh);
      if (i < 3) {
        this.upRts[i].setSize(rw, rh);
      }
      rw = Math.max(16, Math.floor(rw * 0.5));
      rh = Math.max(16, Math.floor(rh * 0.5));
    }

    (this.highPassUniforms.uTexelSize.value as THREE.Vector2).set(1 / this.basePhysW, 1 / this.basePhysH);
  }

  render(renderer: THREE.WebGLRenderer, _writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const prevAutoClear = renderer.autoClear;
    const prevTarget = renderer.getRenderTarget();
    renderer.autoClear = false;

    try {
      // 1. High-Pass extraction -> mip0 (half res)
      this.highPassUniforms.tDiffuse.value = readBuffer.texture;
      this.highPassUniforms.luminosityThreshold.value = this.threshold;
      this.fsQuad.material = this.highPassMat;
      renderer.setRenderTarget(this.downRts[0]);
      renderer.clear(true, false, false);
      this.fsQuad.render(renderer);

      // 2. Downsample chain (mip0 -> mip1 -> mip2 -> mip3)
      this.fsQuad.material = this.downMat;
      for (let i = 0; i < 3; i++) {
        const src = this.downRts[i];
        const dst = this.downRts[i + 1];
        this.downMat.uniforms.tDiffuse.value = src.texture;
        (this.downMat.uniforms.uHalfPixel.value as THREE.Vector2).set(
          0.5 / Math.max(1, src.width),
          0.5 / Math.max(1, src.height)
        );
        renderer.setRenderTarget(dst);
        renderer.clear(true, false, false);
        this.fsQuad.render(renderer);
      }

      // 3. Upsample chain (mip3 -> up2 -> up1 -> up0)
      const spread = 0.65 + THREE.MathUtils.clamp(this.radius, 0.05, 1.2) * 1.15;
      const detailMix = THREE.MathUtils.lerp(0.45, 0.18, THREE.MathUtils.clamp(this.scatterMix, 0, 1));
      this.upMat.uniforms.uDetailMix.value = detailMix;
      this.fsQuad.material = this.upMat;

      for (let i = 2; i >= 0; i--) {
        const src = i === 2 ? this.downRts[3] : this.upRts[i + 1];
        const detail = this.downRts[i];
        const dst = this.upRts[i];
        this.upMat.uniforms.tDiffuse.value = src.texture;
        this.upMat.uniforms.tDetail.value = detail.texture;
        (this.upMat.uniforms.uHalfPixel.value as THREE.Vector2).set(
          (0.5 * spread) / Math.max(1, src.width),
          (0.5 * spread) / Math.max(1, src.height)
        );
        renderer.setRenderTarget(dst);
        renderer.clear(true, false, false);
        this.fsQuad.render(renderer);
      }
    } finally {
      renderer.autoClear = prevAutoClear;
      renderer.setRenderTarget(prevTarget);
    }
  }

  dispose() {
    for (const rt of this.downRts) rt.dispose();
    for (const rt of this.upRts) rt.dispose();
    this.highPassMat.dispose();
    this.downMat.dispose();
    this.upMat.dispose();
    this.fsQuad.dispose();
  }
}

/**
 * Half-resolution Mobile Depth FX Pass (SSAO-lite + SSR-lite).
 * Runs in a single RGBA8 target at 50% physical resolution ONLY when ssaoEnabled || ssrEnabled.
 * RGB = SSR reflection bounce radiance, A = (1.0 - SSAO occlusion factor).
 */
export class MobileDepthFXPass extends Pass {
  uniforms: Record<string, THREE.IUniform>;
  private rt: THREE.WebGLRenderTarget;
  private mat: THREE.ShaderMaterial;
  private fsQuad: FullScreenQuad;

  constructor(physW: number, physH: number) {
    super();
    this.needsSwap = false;
    this.enabled = false;

    const rw = Math.max(128, Math.round(physW * 0.5));
    const rh = Math.max(128, Math.round(physH * 0.5));
    this.rt = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    });

    this.uniforms = {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uTexelSize: { value: new THREE.Vector2(1 / rw, 1 / rh) },
      uCameraNear: { value: 0.05 },
      uCameraFar: { value: 80.0 },
      uTanHalfFov: { value: Math.tan((40 * Math.PI) / 360) },
      uAspect: { value: 1.0 },
      uSsaoEnabled: { value: 0.0 },
      uSsaoIntensity: { value: 0.55 },
      uSsaoRadius: { value: 0.45 },
      uSsaoBias: { value: 0.03 },
      uSsrEnabled: { value: 0.0 },
      uSsrIntensity: { value: 0.45 },
      uSsrMaxSteps: { value: 4.0 },
      uSsrRoughnessCutoff: { value: 0.55 },
      uSsrEdgeFade: { value: 0.2 },
    };

    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec2 uTexelSize;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform float uTanHalfFov;
        uniform float uAspect;
        uniform float uSsaoEnabled;
        uniform float uSsaoIntensity;
        uniform float uSsaoRadius;
        uniform float uSsaoBias;
        uniform float uSsrEnabled;
        uniform float uSsrIntensity;
        uniform float uSsrMaxSteps;
        uniform float uSsrRoughnessCutoff;
        uniform float uSsrEdgeFade;
        varying vec2 vUv;

        #ifdef GL_FRAGMENT_PRECISION_HIGH
        highp float readLinearDepth(highp vec2 uv) {
          highp float z = texture2D(tDepth, clamp(uv, 0.001, 0.999)).r;
          highp float zNdc = z * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / max(0.0001, uCameraFar + uCameraNear - zNdc * (uCameraFar - uCameraNear));
        }

        highp vec3 viewPosFromDepth(highp vec2 uv, highp float linZ) {
          highp vec2 ndc = uv * 2.0 - 1.0;
          return vec3(ndc.x * linZ * uTanHalfFov * uAspect, ndc.y * linZ * uTanHalfFov, -linZ);
        }
        #else
        float readLinearDepth(vec2 uv) {
          float z = texture2D(tDepth, clamp(uv, 0.001, 0.999)).r;
          float zNdc = z * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / max(0.0001, uCameraFar + uCameraNear - zNdc * (uCameraFar - uCameraNear));
        }

        vec3 viewPosFromDepth(vec2 uv, float linZ) {
          vec2 ndc = uv * 2.0 - 1.0;
          return vec3(ndc.x * linZ * uTanHalfFov * uAspect, ndc.y * linZ * uTanHalfFov, -linZ);
        }
        #endif

        void main() {
          float depthZ = readLinearDepth(vUv);
          if (depthZ > uCameraFar * 0.92) {
            gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
            return;
          }

          vec3 P = viewPosFromDepth(vUv, depthZ);
          float dR = readLinearDepth(vUv + vec2(uTexelSize.x, 0.0));
          float dU = readLinearDepth(vUv + vec2(0.0, uTexelSize.y));
          vec3 pR = viewPosFromDepth(vUv + vec2(uTexelSize.x, 0.0), dR);
          vec3 pU = viewPosFromDepth(vUv + vec2(0.0, uTexelSize.y), dU);
          vec3 N = normalize(cross(pR - P, pU - P));
          if (dot(N, -P) < 0.0) N = -N;

          float aoFactor = 1.0;
          if (uSsaoEnabled > 0.5) {
            float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            float radScreen = clamp((uSsaoRadius * 0.35) / max(0.35, depthZ), 0.004, 0.048);
            float occ = 0.0;
            float angle0 = ign * 6.2831853;
            for (int i = 0; i < 4; i++) {
              float a = angle0 + float(i) * 1.5707963;
              vec2 off = vec2(cos(a), sin(a)) * radScreen * (0.45 + 0.55 * fract(ign + float(i) * 0.37));
              vec2 suv = vUv + off;
              float sz = readLinearDepth(suv);
              vec3 diff = viewPosFromDepth(suv, sz) - P;
              float distSq = dot(diff, diff);
              float dist = sqrt(max(1e-6, distSq));
              float rangeAtt = smoothstep(uSsaoRadius * 1.4, 0.0, dist);
              float horizon = max(0.0, dot(N, diff / dist) - uSsaoBias);
              occ += horizon * rangeAtt;
            }
            aoFactor = clamp(1.0 - (occ * 0.25) * uSsaoIntensity * 1.65, 0.12, 1.0);
          }

          vec3 ssrCol = vec3(0.0);
          if (uSsrEnabled > 0.5) {
            vec3 V = normalize(P);
            vec3 R = reflect(V, N);
            if (R.z < 0.35) {
              vec3 baseSample = texture2D(tDiffuse, vUv).rgb;
              float luma = dot(baseSample, vec3(0.2126, 0.7152, 0.0722));
              float glossGate = smoothstep(0.05, max(0.15, 1.0 - uSsrRoughnessCutoff * 0.7), luma + max(0.0, N.y) * 0.22);
              vec2 rayDirUv = vec2(
                R.x / max(0.25, uTanHalfFov * uAspect * depthZ),
                R.y / max(0.25, uTanHalfFov * depthZ)
              );
              float rayLen = length(rayDirUv);
              if (rayLen > 0.0001 && glossGate > 0.01) {
                float steps = clamp(uSsrMaxSteps, 1.0, 6.0);
                float stepSize = 0.022;
                vec2 dirNorm = rayDirUv / rayLen;
                vec2 hitUv = vec2(-1.0);
                for (int i = 1; i <= 6; i++) {
                  if (float(i) > steps) break;
                  vec2 testUv = vUv + dirNorm * (stepSize * float(i) * (0.7 + 0.3 * float(i)));
                  if (testUv.x < 0.01 || testUv.x > 0.99 || testUv.y < 0.01 || testUv.y > 0.99) break;
                  float sceneZ = readLinearDepth(testUv);
                  float marchZ = depthZ - R.z * float(i) * 0.28;
                  if (sceneZ < marchZ && (marchZ - sceneZ) < 0.55) {
                    hitUv = testUv;
                    break;
                  }
                }
                if (hitUv.x >= 0.0) {
                  vec2 edgeDist = min(hitUv, 1.0 - hitUv);
                  float edgeFade = smoothstep(0.0, max(0.02, uSsrEdgeFade), min(edgeDist.x, edgeDist.y));
                  vec3 hitSample = texture2D(tDiffuse, hitUv).rgb;
                  float f1 = clamp(1.0 - max(0.0, dot(N, -V)), 0.0, 1.0);
                  float fres = f1 * f1 * f1;
                  ssrCol = min(hitSample, vec3(2.2)) * edgeFade * glossGate * (0.28 + 0.72 * fres) * uSsrIntensity;
                }
              }
            }
          }

          gl_FragColor = vec4(clamp(ssrCol * 0.5, 0.0, 1.0), aoFactor);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.fsQuad = new FullScreenQuad(this.mat);
  }

  get texture(): THREE.Texture {
    return this.rt.texture;
  }

  setSize(physW: number, physH: number) {
    const rw = Math.max(128, Math.round(physW * 0.5));
    const rh = Math.max(128, Math.round(physH * 0.5));
    this.rt.setSize(rw, rh);
    (this.uniforms.uTexelSize.value as THREE.Vector2).set(1 / rw, 1 / rh);
  }

  render(renderer: THREE.WebGLRenderer, _writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const prevAutoClear = renderer.autoClear;
    const prevTarget = renderer.getRenderTarget();
    renderer.autoClear = false;
    try {
      this.uniforms.tDiffuse.value = readBuffer.texture;
      if (readBuffer.depthTexture) {
        this.uniforms.tDepth.value = readBuffer.depthTexture;
      }
      renderer.setRenderTarget(this.rt);
      renderer.clear(true, false, false);
      this.fsQuad.render(renderer);
    } finally {
      renderer.autoClear = prevAutoClear;
      renderer.setRenderTarget(prevTarget);
    }
  }

  dispose() {
    this.rt.dispose();
    this.mat.dispose();
    this.fsQuad.dispose();
  }
}

/**
 * Fused Final Pass: Depth DoF + SSAO/SSR Composite + Bloom + Multi-Curve Tone Mapping +
 * Color Grading + Vignette + sRGB + 4-Tap IGN Motion Blur + Contrast Edge AA.
 */
export class UberPostPass extends Pass {
  uniforms: Record<string, THREE.IUniform>;
  private mat: THREE.ShaderMaterial;
  private fsQuad: FullScreenQuad;

  constructor(physW: number, physH: number) {
    super();
    this.needsSwap = false;
    this.renderToScreen = true;

    this.uniforms = {
      tDiffuse: { value: null },
      tBloomTight: { value: null },
      tBloomWide: { value: null },
      tScopeMask: { value: null },
      tDepth: { value: null },
      tDepthFx: { value: null },
      uCameraNear: { value: 0.05 },
      uCameraFar: { value: 80.0 },
      uBloomEnabled: { value: 0.0 },
      uBloomStrength: { value: 0.65 },
      uScatterMix: { value: 0.5 },
      uBloomTint: { value: new THREE.Color('#66f7ff') },
      uBloomTintMix: { value: 0.16 },
      uHdrScale: { value: HDR_BLOOM_RANGE },
      uToneMappingExposure: { value: 1.04 },
      uToneMappingMode: { value: 0 }, // 0=aces_filmic, 1=neutral_pbr, 2=reinhard2, 3=cinema_filmic
      uColorGradingEnabled: { value: 0.0 },
      uColorTemp: { value: 0.0 },
      uColorTint: { value: 0.0 },
      uColorSat: { value: 1.0 },
      uColorVibrance: { value: 0.12 },
      uColorContrast: { value: 1.0 },
      uShadowLift: { value: 0.0 },
      uHighlightGain: { value: 1.0 },
      uColorGamma: { value: 1.0 },
      uVignetteEnabled: { value: 0.0 },
      uVignetteIntensity: { value: 0.35 },
      uVignetteSmoothness: { value: 0.55 },
      uVignetteRoundness: { value: 0.72 },
      uDofEnabled: { value: 0.0 },
      uDofFocusDist: { value: 2.6 },
      uDofFocalRange: { value: 1.4 },
      uDofBlurStrength: { value: 0.65 },
      uDofBokehEdge: { value: 0.45 },
      uSsaoEnabled: { value: 0.0 },
      uSsrEnabled: { value: 0.0 },
      uMotionBlurEnabled: { value: 0.0 },
      uBlurVel: { value: new THREE.Vector2(0, 0) },
      uMotionBlurStrength: { value: 0.0 },
      uBlurScopeMode: { value: 0 }, // 0=scene, 1=model (alpha), 2=body_part (tScopeMask.b), 3=stage_floor (alpha)
      uTexelSize: { value: new THREE.Vector2(1 / Math.max(1, physW), 1 / Math.max(1, physH)) },
      uEdgeAaEnabled: { value: 1.0 },
      uMobileFast: { value: 0.0 },
    };

    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        uniform sampler2D tDiffuse;
        uniform sampler2D tBloomTight;
        uniform sampler2D tBloomWide;
        uniform sampler2D tScopeMask;
        uniform sampler2D tDepth;
        uniform sampler2D tDepthFx;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform float uBloomEnabled;
        uniform float uBloomStrength;
        uniform float uScatterMix;
        uniform vec3 uBloomTint;
        uniform float uBloomTintMix;
        uniform float uHdrScale;
        uniform float uToneMappingExposure;
        uniform int uToneMappingMode;
        uniform float uColorGradingEnabled;
        uniform float uColorTemp;
        uniform float uColorTint;
        uniform float uColorSat;
        uniform float uColorVibrance;
        uniform float uColorContrast;
        uniform float uShadowLift;
        uniform float uHighlightGain;
        uniform float uColorGamma;
        uniform float uVignetteEnabled;
        uniform float uVignetteIntensity;
        uniform float uVignetteSmoothness;
        uniform float uVignetteRoundness;
        uniform float uDofEnabled;
        uniform float uDofFocusDist;
        uniform float uDofFocalRange;
        uniform float uDofBlurStrength;
        uniform float uDofBokehEdge;
        uniform float uSsaoEnabled;
        uniform float uSsrEnabled;
        uniform float uMotionBlurEnabled;
        uniform vec2 uBlurVel;
        uniform float uMotionBlurStrength;
        uniform int uBlurScopeMode;
        uniform vec2 uTexelSize;
        uniform float uEdgeAaEnabled;
        uniform float uMobileFast;
        varying vec2 vUv;

        vec3 rrtAndOdtFit(vec3 v) {
          vec3 a = v * (v + 0.0245786) - 0.000090537;
          vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
          return a / b;
        }

        vec3 applyColorGradingLinear(vec3 c) {
          if (uColorGradingEnabled < 0.5) return c;
          c.r *= (1.0 + uColorTemp * 0.16 + uColorTint * 0.08);
          c.g *= (1.0 - uColorTint * 0.12);
          c.b *= (1.0 - uColorTemp * 0.16 + uColorTint * 0.08);
          c = max(c, vec3(0.0));
          c = max(vec3(0.0), c * uHighlightGain + vec3(uShadowLift * 0.08));
          c = max(vec3(0.0), (c - 0.18) * uColorContrast + 0.18);

          float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float maxCh = max(c.r, max(c.g, c.b));
          float minCh = min(c.r, min(c.g, c.b));
          float satAmt = maxCh - minCh;
          float vibWeight = 1.0 + uColorVibrance * (1.0 - clamp(satAmt * 1.4, 0.0, 1.0));
          return max(mix(vec3(luma), c, max(0.0, uColorSat * vibWeight)), vec3(0.0));
        }

        vec3 toneMapCurve(vec3 color) {
          color *= max(0.1, uToneMappingExposure);
          if (uToneMappingMode == 1) {
            float startCompression = 0.76;
            float x = min(color.r, min(color.g, color.b));
            float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
            color -= offset;
            float peak = max(color.r, max(color.g, color.b));
            if (peak >= startCompression) {
              float d = 1.0 - startCompression;
              float newPeak = 1.0 - d * d / (peak + d - startCompression);
              color *= newPeak / max(0.0001, peak);
              float g = 1.0 - 1.0 / (0.15 * (peak - newPeak) + 1.0);
              color = mix(color, vec3(newPeak), g);
            }
            return clamp(color, 0.0, 1.0);
          }
          if (uToneMappingMode == 2) {
            return clamp(color / (1.0 + color * 0.85) * 1.12, 0.0, 1.0);
          }
          if (uToneMappingMode == 3) {
            vec3 x = max(vec3(0.0), color * 0.92 - vec3(0.004));
            vec3 mapped = (x * (6.2 * x + 0.5)) / (x * (6.2 * x + 1.7) + 0.06);
            return clamp(pow(mapped, vec3(1.18)), 0.0, 1.0);
          }
          const mat3 ACESInputMat = mat3(
            vec3(0.59719, 0.07600, 0.02840),
            vec3(0.35458, 0.90834, 0.13383),
            vec3(0.04823, 0.01566, 0.83777)
          );
          const mat3 ACESOutputMat = mat3(
            vec3( 1.60475, -0.10208, -0.00327),
            vec3(-0.53108,  1.10813, -0.07276),
            vec3(-0.07367, -0.00605,  1.07602)
          );
          color = ACESInputMat * (color / 0.6);
          color = rrtAndOdtFit(color);
          return clamp(ACESOutputMat * color, 0.0, 1.0);
        }

        vec3 toneMapAndSrgb(vec3 color) {
          color = applyColorGradingLinear(color);
          color = toneMapCurve(color);
          if (uColorGradingEnabled > 0.5 && abs(uColorGamma - 1.0) > 0.01) {
            color = pow(max(color, vec3(0.0)), vec3(1.0 / clamp(uColorGamma, 0.6, 1.6)));
          }
          if (uVignetteEnabled > 0.5) {
            vec2 vigUv = (vUv - 0.5) * vec2(mix(1.0, 1.35, clamp(1.0 - uVignetteRoundness, 0.0, 1.0)), 1.0);
            float dist = length(vigUv) * 1.4142;
            float vig = smoothstep(1.05 - uVignetteSmoothness * 0.55, 0.25, dist);
            color *= mix(1.0 - clamp(uVignetteIntensity, 0.0, 0.95), 1.0, vig);
          }
          vec3 hi = 1.055 * pow(max(color, vec3(0.0)), vec3(0.4166667)) - 0.055;
          vec3 lo = color * 12.92;
          return mix(lo, hi, step(vec3(0.0031308), color));
        }

        vec3 evalBloom(vec2 uv) {
          vec3 b0 = texture2D(tBloomTight, uv).rgb;
          vec3 b1 = texture2D(tBloomWide, uv).rgb;
          vec3 tightLin = b0 * b0;
          vec3 wideLin = b1 * b1;
          vec3 tintTight = mix(vec3(1.0), uBloomTint, uBloomTintMix * 0.60);
          vec3 tintWide = mix(vec3(1.0), uBloomTint, uBloomTintMix);
          vec3 blended = mix(tightLin * tintTight, (tightLin * tintTight * 0.45 + wideLin * tintWide * 0.85), uScatterMix);
          return blended * (uHdrScale * uBloomStrength);
        }

        float readBlurScope(vec2 uv, float rawStageAlpha) {
          if (uBlurScopeMode == 0) return 1.0;
          if (uBlurScopeMode == 1) return 1.0 - smoothstep(0.08, 0.65, rawStageAlpha);
          if (uBlurScopeMode == 2) return smoothstep(0.06, 0.55, texture2D(tScopeMask, uv).b);
          return smoothstep(0.08, 0.55, rawStageAlpha);
        }

        #ifdef GL_FRAGMENT_PRECISION_HIGH
        highp float readLinearDepthUber(highp vec2 uv) {
          highp float z = texture2D(tDepth, clamp(uv, 0.001, 0.999)).r;
          highp float zNdc = z * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / max(0.0001, uCameraFar + uCameraNear - zNdc * (uCameraFar - uCameraNear));
        }
        #else
        float readLinearDepthUber(vec2 uv) {
          float z = texture2D(tDepth, clamp(uv, 0.001, 0.999)).r;
          float zNdc = z * 2.0 - 1.0;
          return (2.0 * uCameraNear * uCameraFar) / max(0.0001, uCameraFar + uCameraNear - zNdc * (uCameraFar - uCameraNear));
        }
        #endif

        void main() {
          vec4 rawCenter = texture2D(tDiffuse, vUv);
          float dfxAo = 1.0;
          vec3 dfxSsr = vec3(0.0);
          if (uSsaoEnabled > 0.5 || uSsrEnabled > 0.5) {
            vec4 dfx = texture2D(tDepthFx, vUv);
            if (uSsaoEnabled > 0.5) dfxAo = dfx.a;
            if (uSsrEnabled > 0.5) dfxSsr = dfx.rgb * 2.0;
          }
          vec3 centerBloom = uBloomEnabled > 0.5 ? evalBloom(vUv) : vec3(0.0);
          vec3 centerLinear = rawCenter.rgb * dfxAo + dfxSsr + centerBloom;

          // Depth of Field (reuse center low-freq Bloom & DepthFX so bokeh loop only samples tDiffuse!)
          if (uDofEnabled > 0.5) {
            float linZ = readLinearDepthUber(vUv);
            float coc = clamp((abs(linZ - uDofFocusDist) - uDofFocalRange * 0.35) / max(0.25, uDofFocalRange), 0.0, 1.0);
            if (coc > 0.03) {
              float radiusPx = coc * uDofBlurStrength * 6.5;
              vec2 radUv = uTexelSize * radiusPx;
              vec3 dofAcc = centerLinear;
              float dofW = 1.0;
              float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
              float tapStep = uMobileFast > 0.5 ? 1.5707963 : 1.0471975;
              int tapCount = uMobileFast > 0.5 ? 4 : 6;
              for (int i = 0; i < 6; i++) {
                if (i >= tapCount) break;
                float ang = ign * 6.2831853 + float(i) * tapStep;
                vec2 suv = clamp(vUv + vec2(cos(ang), sin(ang)) * radUv, 0.001, 0.999);
                vec3 sCol = texture2D(tDiffuse, suv).rgb * dfxAo + dfxSsr + centerBloom;
                float lum = dot(sCol, vec3(0.2126, 0.7152, 0.0722));
                float bokehW = 1.0 + smoothstep(0.65, 1.8, lum) * uDofBokehEdge * 1.6;
                dofAcc += sCol * bokehW;
                dofW += bokehW;
              }
              centerLinear = mix(centerLinear, dofAcc / max(0.0001, dofW), coc);
            }
          }

          float spd = uMotionBlurEnabled > 0.5 ? length(uBlurVel) * uMotionBlurStrength : 0.0;
          float centerScope = spd >= 0.0006 ? readBlurScope(vUv, rawCenter.a) : 0.0;

          if (spd >= 0.0006 && centerScope >= 0.02) {
            float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            vec2 totalSpan = clamp(uBlurVel * uMotionBlurStrength * centerScope, vec2(-0.028), vec2(0.028));
            vec3 accLinear = centerLinear;
            float wSum = 1.0;
            vec3 compositeOffset = centerLinear - rawCenter.rgb;

            for (int i = 0; i < 4; i++) {
              float fi = ((float(i) + ign) * 0.5) - 1.0;
              vec2 suv = clamp(vUv + totalSpan * fi, 0.001, 0.999);
              vec4 tapRaw = texture2D(tDiffuse, suv);
              float tapScope = readBlurScope(suv, tapRaw.a);
              float w = (1.15 - abs(fi) * 0.55) * (uBlurScopeMode == 3 ? tapScope : mix(0.25, 1.0, tapScope));
              accLinear += (tapRaw.rgb + compositeOffset) * w;
              wSum += w;
            }

            gl_FragColor = vec4(toneMapAndSrgb(accLinear / max(0.0001, wSum)), 1.0);
            return;
          }

          // Linear-space contrast Edge AA BEFORE a single toneMapAndSrgb() call (5x fewer ACES + pow ops on mobile!)
          if (uEdgeAaEnabled > 0.5) {
            vec2 e = uTexelSize * 0.5;
            vec3 n0 = texture2D(tDiffuse, clamp(vUv + vec2(-e.x, -e.y), 0.001, 0.999)).rgb;
            vec3 n1 = texture2D(tDiffuse, clamp(vUv + vec2( e.x, -e.y), 0.001, 0.999)).rgb;
            vec3 n2 = texture2D(tDiffuse, clamp(vUv + vec2(-e.x,  e.y), 0.001, 0.999)).rgb;
            vec3 n3 = texture2D(tDiffuse, clamp(vUv + vec2( e.x,  e.y), 0.001, 0.999)).rgb;

            const vec3 lW = vec3(0.299, 0.587, 0.114);
            float lC = dot(rawCenter.rgb, lW);
            float l0 = dot(n0, lW);
            float l1 = dot(n1, lW);
            float l2 = dot(n2, lW);
            float l3 = dot(n3, lW);
            float lMin = min(lC, min(min(l0, l1), min(l2, l3)));
            float lMax = max(lC, max(max(l0, l1), max(l2, l3)));
            float contrast = (lMax - lMin) / max(0.25, lC + 0.25);
            float aaWeight = smoothstep(0.08, 0.34, contrast) * 0.56;
            if (aaWeight > 0.01) {
              vec3 avgN = (n0 + n1 + n2 + n3) * 0.25;
              centerLinear = mix(centerLinear, avgN * dfxAo + dfxSsr + centerBloom, aaWeight);
            }
          }

          gl_FragColor = vec4(toneMapAndSrgb(centerLinear), 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.fsQuad = new FullScreenQuad(this.mat);
  }

  setSize(physW: number, physH: number) {
    (this.uniforms.uTexelSize.value as THREE.Vector2).set(
      1 / Math.max(1, Math.round(physW)),
      1 / Math.max(1, Math.round(physH))
    );
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    if (readBuffer.depthTexture) {
      this.uniforms.tDepth.value = readBuffer.depthTexture;
    }

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
      this.fsQuad.render(renderer);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear();
      this.fsQuad.render(renderer);
    }
  }

  dispose() {
    this.mat.dispose();
    this.fsQuad.dispose();
  }
}
