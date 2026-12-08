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
    varying vec2 vUv;

    vec3 karisSample(vec3 c) {
      float maxCh = max(c.r, max(c.g, c.b));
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
      float alStageAllow = uAllowStageALBloom > 0.5 ? smoothstep(1.02, 1.38, hdrPeak) : 0.0;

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
 * Fused Final Pass: Bloom Composite + ACES Filmic ToneMapping + sRGB + 4-Tap IGN Motion Blur + Contrast Edge AA.
 * Eliminates 3 separate full-screen RGBA16F passes (OutputPass + MotionBlurPass + FXAAShader).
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
      uBloomEnabled: { value: 0.0 },
      uBloomStrength: { value: 0.65 },
      uScatterMix: { value: 0.5 },
      uBloomTint: { value: new THREE.Color('#66f7ff') },
      uBloomTintMix: { value: 0.16 },
      uHdrScale: { value: HDR_BLOOM_RANGE },
      uToneMappingExposure: { value: 1.04 },
      uMotionBlurEnabled: { value: 0.0 },
      uBlurVel: { value: new THREE.Vector2(0, 0) },
      uMotionBlurStrength: { value: 0.0 },
      uBlurScopeMode: { value: 0 }, // 0=scene, 1=model (alpha), 2=body_part (tScopeMask.b), 3=stage_floor (alpha)
      uTexelSize: { value: new THREE.Vector2(1 / Math.max(1, physW), 1 / Math.max(1, physH)) },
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
        uniform float uBloomEnabled;
        uniform float uBloomStrength;
        uniform float uScatterMix;
        uniform vec3 uBloomTint;
        uniform float uBloomTintMix;
        uniform float uHdrScale;
        uniform float uToneMappingExposure;
        uniform float uMotionBlurEnabled;
        uniform vec2 uBlurVel;
        uniform float uMotionBlurStrength;
        uniform int uBlurScopeMode;
        uniform vec2 uTexelSize;
        varying vec2 vUv;

        vec3 rrtAndOdtFit(vec3 v) {
          vec3 a = v * (v + 0.0245786) - 0.000090537;
          vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
          return a / b;
        }

        vec3 toneMapAndSrgb(vec3 color) {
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
          color *= (uToneMappingExposure / 0.6);
          color = ACESInputMat * color;
          color = rrtAndOdtFit(color);
          color = clamp(ACESOutputMat * color, 0.0, 1.0);
          // Fast exact piecewise linear->sRGB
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

        void main() {
          vec4 rawCenter = texture2D(tDiffuse, vUv);
          vec3 centerBloom = uBloomEnabled > 0.5 ? evalBloom(vUv) : vec3(0.0);
          vec3 centerTone = toneMapAndSrgb(rawCenter.rgb + centerBloom);

          float spd = uMotionBlurEnabled > 0.5 ? length(uBlurVel) * uMotionBlurStrength : 0.0;
          float centerScope = spd >= 0.0006 ? readBlurScope(vUv, rawCenter.a) : 0.0;

          if (spd >= 0.0006 && centerScope >= 0.02) {
            // 4-Tap Stratified Interleaved Gradient Noise (IGN) Motion Blur (replaces heavy 18-fetch loop)
            float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            vec2 totalSpan = clamp(uBlurVel * uMotionBlurStrength * centerScope, vec2(-0.028), vec2(0.028));
            vec3 acc = centerTone;
            float wSum = 1.0;

            for (int i = 0; i < 4; i++) {
              float fi = ((float(i) + ign) * 0.5) - 1.0;
              vec2 suv = clamp(vUv + totalSpan * fi, 0.001, 0.999);
              vec4 tapRaw = texture2D(tDiffuse, suv);
              float tapScope = readBlurScope(suv, tapRaw.a);
              float w = (1.15 - abs(fi) * 0.55) * (uBlurScopeMode == 3 ? tapScope : mix(0.25, 1.0, tapScope));
              vec3 tapBloom = uBloomEnabled > 0.5 ? evalBloom(suv) : vec3(0.0);
              acc += toneMapAndSrgb(tapRaw.rgb + tapBloom) * w;
              wSum += w;
            }

            gl_FragColor = vec4(acc / max(0.0001, wSum), 1.0);
            return;
          }

          // Sharp pixel path: lightweight 4-tap bilinear sub-texel Edge AA replaces standalone FXAAShader pass
          vec2 e = uTexelSize * 0.5;
          vec3 nw = toneMapAndSrgb(texture2D(tDiffuse, clamp(vUv + vec2(-e.x, -e.y), 0.001, 0.999)).rgb + centerBloom);
          vec3 ne = toneMapAndSrgb(texture2D(tDiffuse, clamp(vUv + vec2( e.x, -e.y), 0.001, 0.999)).rgb + centerBloom);
          vec3 sw = toneMapAndSrgb(texture2D(tDiffuse, clamp(vUv + vec2(-e.x,  e.y), 0.001, 0.999)).rgb + centerBloom);
          vec3 se = toneMapAndSrgb(texture2D(tDiffuse, clamp(vUv + vec2( e.x,  e.y), 0.001, 0.999)).rgb + centerBloom);

          float lC  = dot(centerTone, vec3(0.299, 0.587, 0.114));
          float lNW = dot(nw, vec3(0.299, 0.587, 0.114));
          float lNE = dot(ne, vec3(0.299, 0.587, 0.114));
          float lSW = dot(sw, vec3(0.299, 0.587, 0.114));
          float lSE = dot(se, vec3(0.299, 0.587, 0.114));

          float lMin = min(lC, min(min(lNW, lNE), min(lSW, lSE)));
          float lMax = max(lC, max(max(lNW, lNE), max(lSW, lSE)));
          float aaWeight = smoothstep(0.06, 0.28, lMax - lMin) * 0.62;
          vec3 aaAvg = (nw + ne + sw + se) * 0.25;

          gl_FragColor = vec4(mix(centerTone, aaAvg, aaWeight), 1.0);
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
    this.uniforms.uToneMappingExposure.value = renderer.toneMappingExposure;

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
