import * as THREE from 'three';
import JSZip from 'jszip';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';
import { saveCachedAsset } from './AssetCache';

export interface ImportedBundleResult {
  modelFile?: { name: string; buffer: ArrayBuffer; textures: Map<string, THREE.Texture>; cacheId: string };
  modelFiles: { name: string; buffer: ArrayBuffer; textures: Map<string, THREE.Texture>; cacheId: string }[];
  vmdFiles: { name: string; buffer: ArrayBuffer; cacheId: string }[];
  audioFiles: {
    name: string;
    file?: Blob;
    buffer?: ArrayBuffer;
    mimeType: string;
    cacheId: string;
    skippedCache?: boolean;
  }[];
  summary: string;
  /** Resolves once background IndexedDB caching completes so model loading never stalls on disk I/O */
  cacheWritePromise?: Promise<void>;
}

export interface ImportedStageAsset {
  name: string;
  kind: 'glb' | 'obj' | 'pmx' | 'x';
  buffer: ArrayBuffer;
  textures: Map<string, THREE.Texture>;
  stageVmd?: { name: string; buffer: ArrayBuffer; cacheId?: string };
  cacheId?: string;
  rawImages?: { path: string; mimeType: string; buffer: ArrayBuffer }[];
  cacheWritePromise?: Promise<void>;
}

/**
 * Yields to browser compositor/rAF (with timeout fallback if tab is hidden)
 * so 3D viewport keeps rendering smoothly while loading large assets on phone.
 */
const yieldFrame = (): Promise<void> =>
  new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function' && typeof document !== 'undefined' && document.visibilityState === 'visible') {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve();
        }
      }, 32);
      requestAnimationFrame(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve();
        }
      });
    } else {
      setTimeout(resolve, 0);
    }
  });

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tga', 'spa', 'sph']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm', 'opus']);
const MAX_AUDIO_CACHE_BYTES = 80 * 1024 * 1024;

function extOf(name: string): string {
  return name.split('.').pop()?.toLowerCase() || '';
}

function guessAudioMime(ext: string): string {
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'ogg' || ext === 'opus') return 'audio/ogg';
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'aac') return 'audio/aac';
  if (ext === 'flac') return 'audio/flac';
  if (ext === 'webm') return 'audio/webm';
  return 'audio/mpeg';
}

function guessImageMime(ext: string): string {
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'bmp') return 'image/bmp';
  if (ext === 'gif') return 'image/gif';
  return 'image/jpeg';
}

function isMobileRuntime(): boolean {
  return typeof window !== 'undefined' && (window.innerWidth < 820 || /Android|Mobile|Mali|Helio/i.test(navigator.userAgent));
}

function getMaxTextureDim(): number {
  // 1024px on mobile GPUs (Helio G96 / Mali-G57) keeps multiple models fast inside L2 texture cache
  return isMobileRuntime() ? 1024 : 2048;
}

function detectImageHasTransparentAlpha(source: CanvasImageSource): boolean {
  try {
    // 24x24 probe (576px vs 4096px) is 7x faster on mobile CPUs while preserving cutout detection
    const sampleSize = 24;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return true;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, sampleSize, sampleSize);
    ctx.drawImage(source, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;
    const totalPixels = sampleSize * sampleSize;
    const minTransparentPixels = Math.max(2, Math.floor(totalPixels * 0.002));
    let transparentCount = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 240) {
        transparentCount++;
        if (transparentCount >= minTransparentPixels) return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

function detectRgbaBufferHasAlpha(data: Uint8Array | Uint8ClampedArray): boolean {
  const step = Math.max(4, Math.floor(data.length / (32 * 32 * 4)) * 4);
  const sampleCount = Math.max(1, Math.floor(data.length / step));
  const minTransparentPixels = Math.max(3, Math.floor(sampleCount * 0.002));
  let transparentCount = 0;
  for (let i = 3; i < data.length; i += step) {
    if (data[i] < 240) {
      transparentCount++;
      if (transparentCount >= minTransparentPixels) return true;
    }
  }
  return false;
}

function drawResizedCanvas(
  source: CanvasImageSource,
  w: number,
  h: number,
  maxDim: number
): HTMLCanvasElement | null {
  const scale = w > maxDim || h > maxDim ? maxDim / Math.max(w, h) : 1;
  const nw = Math.max(1, Math.round(w * scale));
  const nh = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = scale < 1;
  if (scale < 1) ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(source, 0, 0, nw, nh);
  return canvas;
}

function downscaleImageIfNeeded(img: HTMLImageElement, maxDim: number): HTMLImageElement | HTMLCanvasElement {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= maxDim && h <= maxDim) return img;
  return drawResizedCanvas(img, w, h, maxDim) || img;
}

function finalizeDecodedTexture(
  source: HTMLImageElement | HTMLCanvasElement,
  hasAlpha: boolean,
  mobile: boolean
): THREE.Texture {
  const tex = new THREE.Texture(source);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  // Mobile TBDR GPUs lose up to 4x texture fetch throughput with anisotropy > 1
  tex.anisotropy = mobile ? 1 : 4;
  tex.userData.hasAlpha = hasAlpha;
  tex.needsUpdate = true;
  return tex;
}

async function decodeTexture(name: string, buffer: ArrayBuffer): Promise<THREE.Texture | null> {
  const ext = extOf(name);
  const mobile = isMobileRuntime();
  const maxDim = getMaxTextureDim();

  if (ext === 'tga') {
    try {
      const loader = new TGALoader();
      const parsed = loader.parse(buffer);
      if (!parsed.data || !parsed.width || !parsed.height) return null;
      const tgaWidth = parsed.width;
      const tgaHeight = parsed.height;
      const tgaData =
        parsed.data instanceof Uint8Array
          ? parsed.data
          : new Uint8Array(parsed.data.buffer, parsed.data.byteOffset, parsed.data.byteLength);
      const hasAlpha = detectRgbaBufferHasAlpha(tgaData);

      if (tgaWidth > maxDim || tgaHeight > maxDim) {
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = tgaWidth;
        srcCanvas.height = tgaHeight;
        const sCtx = srcCanvas.getContext('2d');
        if (sCtx) {
          const imgData = sCtx.createImageData(tgaWidth, tgaHeight);
          imgData.data.set(tgaData);
          sCtx.putImageData(imgData, 0, 0);
          const scale = maxDim / Math.max(tgaWidth, tgaHeight);
          const dstCanvas = document.createElement('canvas');
          dstCanvas.width = Math.max(1, Math.round(tgaWidth * scale));
          dstCanvas.height = Math.max(1, Math.round(tgaHeight * scale));
          const dCtx = dstCanvas.getContext('2d');
          if (dCtx) {
            dCtx.imageSmoothingEnabled = true;
            dCtx.imageSmoothingQuality = 'medium';
            dCtx.translate(0, dstCanvas.height);
            dCtx.scale(1, -1);
            dCtx.drawImage(srcCanvas, 0, 0, dstCanvas.width, dstCanvas.height);
            return finalizeDecodedTexture(dstCanvas, hasAlpha, mobile);
          }
        }
      }

      const tex = new THREE.DataTexture(tgaData, tgaWidth, tgaHeight, THREE.RGBAFormat);
      tex.flipY = true;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = mobile ? 1 : 2;
      tex.userData.hasAlpha = hasAlpha;
      tex.needsUpdate = true;
      return tex;
    } catch {
      return null;
    }
  }

  const blob = new Blob([buffer], { type: guessImageMime(ext) });
  const canHaveAlpha = ext === 'png' || ext === 'webp' || ext === 'gif' || ext === 'tga';

  // Fast off-thread decode using createImageBitmap when available (keeps FPS high during load)
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(blob);
      try {
        const canvas = drawResizedCanvas(bmp, bmp.width, bmp.height, maxDim);
        if (canvas) {
          const hasAlpha = canHaveAlpha ? detectImageHasTransparentAlpha(canvas) : false;
          bmp.close();
          return finalizeDecodedTexture(canvas, hasAlpha, mobile);
        }
      } finally {
        try {
          bmp.close();
        } catch {
          // ignore if already closed
        }
      }
    } catch {
      // Fallback cleanly to HTMLImageElement below
    }
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const source = downscaleImageIfNeeded(img, maxDim);
      const hasAlpha = canHaveAlpha ? detectImageHasTransparentAlpha(source) : false;
      const tex = finalizeDecodedTexture(source, hasAlpha, mobile);
      URL.revokeObjectURL(url);
      resolve(tex);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function decodeTexturesBatched(
  rawImages: { path: string; buffer: ArrayBuffer }[],
  batchSize?: number
): Promise<Map<string, THREE.Texture>> {
  const textures = new Map<string, THREE.Texture>();
  if (rawImages.length === 0) return textures;
  const mobile = isMobileRuntime();
  const effectiveBatch = Math.max(1, batchSize ?? (mobile ? 2 : 4));

  for (let i = 0; i < rawImages.length; i += effectiveBatch) {
    const batch = rawImages.slice(i, i + effectiveBatch);
    await Promise.all(
      batch.map(async (img) => {
        if (textures.has(img.path)) return;
        const tex = await decodeTexture(img.path, img.buffer);
        if (tex) {
          textures.set(img.path, tex);
          const base = img.path.split('/').pop();
          if (base && !textures.has(base)) textures.set(base, tex);
        }
      })
    );
    if (i + effectiveBatch < rawImages.length) {
      await yieldFrame();
    }
  }
  return textures;
}

export async function processImportedFiles(
  fileList: FileList | File[],
  options?: { parallelDecode?: boolean }
): Promise<ImportedBundleResult> {
  const files = Array.from(fileList);
  const rawImages: { path: string; buffer: ArrayBuffer; mimeType: string }[] = [];
  const rawModels: { name: string; buffer: ArrayBuffer }[] = [];
  const rawVmds: { name: string; buffer: ArrayBuffer }[] = [];
  const rawAudios: { name: string; buffer?: ArrayBuffer; file?: File; sizeBytes: number; mimeType: string }[] = [];

  for (let fIdx = 0; fIdx < files.length; fIdx++) {
    const file = files[fIdx];
    const ext = extOf(file.name);

    if (ext === 'zip') {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      await yieldFrame();
      const entries = Object.values(zip.files).filter((entry) => !entry.dir);
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const eExt = extOf(entry.name);
        if (eExt === 'pmx' || eExt === 'pmd') {
          rawModels.push({ name: entry.name.split('/').pop() || entry.name, buffer: await entry.async('arraybuffer') });
        } else if (eExt === 'vmd') {
          rawVmds.push({ name: entry.name.split('/').pop() || entry.name, buffer: await entry.async('arraybuffer') });
        } else if (IMAGE_EXTS.has(eExt)) {
          rawImages.push({
            path: entry.name.replace(/\\/g, '/').toLowerCase(),
            buffer: await entry.async('arraybuffer'),
            mimeType: guessImageMime(eExt),
          });
        } else if (AUDIO_EXTS.has(eExt)) {
          const buf = await entry.async('arraybuffer');
          rawAudios.push({
            name: entry.name.split('/').pop() || entry.name,
            buffer: buf,
            sizeBytes: buf.byteLength,
            mimeType: guessAudioMime(eExt),
          });
        }
        if (i % 6 === 5) await yieldFrame();
      }
    } else if (ext === 'pmx' || ext === 'pmd') {
      rawModels.push({ name: file.name, buffer: await file.arrayBuffer() });
    } else if (ext === 'vmd') {
      rawVmds.push({ name: file.name, buffer: await file.arrayBuffer() });
    } else if (IMAGE_EXTS.has(ext)) {
      const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      rawImages.push({
        path: relPath.replace(/\\/g, '/').toLowerCase(),
        buffer: await file.arrayBuffer(),
        mimeType: guessImageMime(ext),
      });
    } else if (AUDIO_EXTS.has(ext)) {
      rawAudios.push({
        name: file.name,
        file,
        sizeBytes: file.size,
        mimeType: file.type || guessAudioMime(ext),
      });
    }
    if (fIdx % 6 === 5) await yieldFrame();
  }

  const batchSize = options?.parallelDecode ? 6 : undefined;
  const textures = await decodeTexturesBatched(rawImages, batchSize);

  const bgCacheTasks: Promise<void>[] = [];

  const modelFiles: ImportedBundleResult['modelFiles'] = [];
  for (const mod of rawModels) {
    const cacheId = `model_${mod.name}_${mod.buffer.byteLength}`;
    modelFiles.push({ name: mod.name, buffer: mod.buffer, textures, cacheId });
    bgCacheTasks.push(
      saveCachedAsset({
        id: cacheId,
        name: mod.name,
        kind: 'model',
        mimeType: 'application/octet-stream',
        buffer: mod.buffer,
        textures: rawImages,
        createdAt: Date.now(),
      })
    );
  }

  const vmdFiles: ImportedBundleResult['vmdFiles'] = [];
  for (const vmd of rawVmds) {
    const cacheId = `vmd_${vmd.name}_${vmd.buffer.byteLength}`;
    vmdFiles.push({ name: vmd.name, buffer: vmd.buffer, cacheId });
    bgCacheTasks.push(
      saveCachedAsset({
        id: cacheId,
        name: vmd.name,
        kind: 'motion',
        mimeType: 'application/octet-stream',
        buffer: vmd.buffer,
        createdAt: Date.now(),
      })
    );
  }

  const audioFiles: ImportedBundleResult['audioFiles'] = [];
  for (const audio of rawAudios) {
    const cacheId = `audio_${audio.name}_${audio.sizeBytes}`;
    const canCache = audio.sizeBytes > 0 && audio.sizeBytes <= MAX_AUDIO_CACHE_BYTES;

    if (audio.file) {
      audioFiles.push({
        name: audio.name,
        file: audio.file,
        mimeType: audio.mimeType,
        cacheId,
        skippedCache: !canCache,
      });
      if (canCache) {
        bgCacheTasks.push(
          saveCachedAsset({
            id: cacheId,
            name: audio.name,
            kind: 'audio',
            mimeType: audio.mimeType,
            blob: audio.file,
            sizeBytes: audio.sizeBytes,
            createdAt: Date.now(),
          }).catch(() => undefined)
        );
      }
    } else if (audio.buffer) {
      audioFiles.push({
        name: audio.name,
        buffer: audio.buffer,
        mimeType: audio.mimeType,
        cacheId,
        skippedCache: !canCache,
      });
      if (canCache) {
        bgCacheTasks.push(
          saveCachedAsset({
            id: cacheId,
            name: audio.name,
            kind: 'audio',
            mimeType: audio.mimeType,
            buffer: audio.buffer,
            sizeBytes: audio.sizeBytes,
            createdAt: Date.now(),
          }).catch(() => undefined)
        );
      }
    }
  }

  const cacheWritePromise = bgCacheTasks.length > 0 ? Promise.allSettled(bgCacheTasks).then(() => undefined) : undefined;

  const modelFile = modelFiles[0];
  const summaryParts: string[] = [];
  if (modelFiles.length > 0) {
    summaryParts.push(`Model: ${modelFiles.map((m) => m.name).join(', ')} (${textures.size} tex)`);
  }
  if (vmdFiles.length > 0) summaryParts.push(`Motion: ${vmdFiles.map((v) => v.name).join(', ')}`);
  if (audioFiles.length > 0) {
    const hasUncached = audioFiles.some((a) => a.skippedCache);
    summaryParts.push(
      `Audio: ${audioFiles.map((a) => a.name).join(', ')}${hasUncached ? ' (streamed)' : ''}`
    );
  }

  return {
    modelFile,
    modelFiles,
    vmdFiles,
    audioFiles,
    summary: summaryParts.length > 0 ? summaryParts.join(' · ') : 'No supported PMX/PMD, VMD, or audio files detected.',
    cacheWritePromise,
  };
}

export async function decodeTexturesFromCache(
  rawImages: { path: string; buffer: ArrayBuffer }[],
  batchSize?: number
): Promise<Map<string, THREE.Texture>> {
  return decodeTexturesBatched(rawImages, batchSize);
}

export async function processStageImportFiles(
  fileList: FileList | File[],
  options?: { parallelDecode?: boolean }
): Promise<ImportedStageAsset | null> {
  const files = Array.from(fileList);
  const rawImages: { path: string; mimeType: string; buffer: ArrayBuffer }[] = [];
  let stageMesh: { name: string; kind: 'glb' | 'obj' | 'pmx' | 'x'; buffer: ArrayBuffer } | null = null;
  let stageVmd: { name: string; buffer: ArrayBuffer; cacheId?: string } | undefined;

  for (let fIdx = 0; fIdx < files.length; fIdx++) {
    const file = files[fIdx];
    const ext = extOf(file.name);
    if (ext === 'zip') {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      await yieldFrame();
      const entries = Object.values(zip.files).filter((e) => !e.dir);
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const eExt = extOf(entry.name);
        if (!stageMesh && (eExt === 'glb' || eExt === 'gltf' || eExt === 'obj' || eExt === 'pmx' || eExt === 'pmd' || eExt === 'x')) {
          const kind = eExt === 'glb' || eExt === 'gltf' ? 'glb' : eExt === 'obj' ? 'obj' : eExt === 'x' ? 'x' : 'pmx';
          stageMesh = {
            name: entry.name.split('/').pop() || entry.name,
            kind,
            buffer: await entry.async('arraybuffer'),
          };
        } else if (!stageVmd && eExt === 'vmd') {
          stageVmd = {
            name: entry.name.split('/').pop() || entry.name,
            buffer: await entry.async('arraybuffer'),
          };
        } else if (IMAGE_EXTS.has(eExt)) {
          rawImages.push({
            path: entry.name.replace(/\\/g, '/').toLowerCase(),
            mimeType: guessImageMime(eExt),
            buffer: await entry.async('arraybuffer'),
          });
        }
        if (i % 6 === 5) await yieldFrame();
      }
    } else if (!stageMesh && (ext === 'glb' || ext === 'gltf' || ext === 'obj' || ext === 'pmx' || ext === 'pmd' || ext === 'x')) {
      const kind = ext === 'glb' || ext === 'gltf' ? 'glb' : ext === 'obj' ? 'obj' : ext === 'x' ? 'x' : 'pmx';
      stageMesh = { name: file.name, kind, buffer: await file.arrayBuffer() };
    } else if (!stageVmd && ext === 'vmd') {
      stageVmd = { name: file.name, buffer: await file.arrayBuffer() };
    } else if (IMAGE_EXTS.has(ext)) {
      rawImages.push({
        path: file.name.replace(/\\/g, '/').toLowerCase(),
        mimeType: guessImageMime(ext),
        buffer: await file.arrayBuffer(),
      });
    }
    if (fIdx % 6 === 5) await yieldFrame();
  }

  if (!stageMesh) return null;
  const batchSize = options?.parallelDecode ? 6 : undefined;
  const textures = await decodeTexturesBatched(rawImages, batchSize);
  const cacheId = `stage_${stageMesh.name}_${stageMesh.buffer.byteLength}`;
  const bgTasks: Promise<void>[] = [
    saveCachedAsset({
      id: cacheId,
      name: stageMesh.name,
      kind: 'stage',
      stageKind: stageMesh.kind,
      mimeType: 'application/octet-stream',
      buffer: stageMesh.buffer,
      textures: rawImages,
      createdAt: Date.now(),
    }).catch(() => undefined),
  ];

  if (stageVmd) {
    const svCacheId = `stagevmd_${stageVmd.name}_${stageVmd.buffer.byteLength}`;
    stageVmd.cacheId = svCacheId;
    bgTasks.push(
      saveCachedAsset({
        id: svCacheId,
        name: stageVmd.name,
        kind: 'stage_vmd',
        mimeType: 'application/octet-stream',
        buffer: stageVmd.buffer,
        createdAt: Date.now(),
      }).catch(() => undefined)
    );
  }

  return {
    name: stageMesh.name,
    kind: stageMesh.kind,
    buffer: stageMesh.buffer,
    textures,
    stageVmd,
    cacheId,
    rawImages,
    cacheWritePromise: Promise.allSettled(bgTasks).then(() => undefined),
  };
}
