import JSZip from 'jszip';
import SOURCE_FILES from 'virtual:source-archive';
import {
  SHADER_PACK_ASSETS_README,
  SHADER_PACK_CSS,
  SHADER_PACK_ENGINE_HOOK_TS,
  SHADER_PACK_FEATURE_MANIFEST_MD,
  SHADER_PACK_TYPES_TS,
} from './ShadersFeaturePack';
import {
  adaptStageBuilderForPack,
  STAGE_PACK_ASSETS_README,
  STAGE_PACK_CSS,
  STAGE_PACK_ENGINE_HOOK_TS,
  STAGE_PACK_FEATURE_MANIFEST_MD,
  STAGE_PACK_IMPORTER_TS,
  STAGE_PACK_TYPES_TS,
} from './StagesFeaturePack';

interface CompiledAPKPayload {
  indexHtml: string;
  appJs: string;
  styleCss: string;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function looksLikeHtmlDocument(text: string): boolean {
  return /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(text);
}

async function readTextOffline(url: string, rejectHtml = false): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (res.ok) {
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (rejectHtml && contentType.includes('text/html')) {
        return null;
      }
      const text = await res.text();
      if (rejectHtml && looksLikeHtmlDocument(text)) {
        return null;
      }
      return text;
    }
  } catch {
    // fetch() rejects file:// URLs inside Android WebView; fall back to XHR below
  }

  return await new Promise<string | null>((resolve) => {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.onload = () => {
        if (xhr.status === 200 || (xhr.status === 0 && xhr.responseText.length > 0)) {
          const text = xhr.responseText;
          if (rejectHtml && looksLikeHtmlDocument(text)) {
            resolve(null);
            return;
          }
          resolve(text);
        } else {
          resolve(null);
        }
      };
      xhr.onerror = () => resolve(null);
      xhr.send();
    } catch {
      resolve(null);
    }
  });
}

async function fetchCompiledFreeWebToAPKPayload(): Promise<CompiledAPKPayload> {
  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const bundleUrls = isFileProtocol
    ? ['./freewebtoapk-bundle.json']
    : ['./freewebtoapk-bundle.json', '/freewebtoapk-bundle.json'];

  for (let attempt = 0; attempt < 2; attempt++) {
    for (const bundleUrl of bundleUrls) {
      try {
        const rawBundle = await readTextOffline(bundleUrl, true);
        if (!rawBundle) continue;
        const data = JSON.parse(rawBundle) as Partial<CompiledAPKPayload>;
        if (
          typeof data.indexHtml === 'string' &&
          data.indexHtml.length > 100 &&
          typeof data.appJs === 'string' &&
          data.appJs.length >= 50_000 &&
          !looksLikeHtmlDocument(data.appJs)
        ) {
          return {
            indexHtml: data.indexHtml,
            appJs: data.appJs,
            styleCss: typeof data.styleCss === 'string' ? data.styleCss : '',
          };
        }
      } catch {
        // Try next candidate URL or retry once
      }
    }
    if (attempt === 0 && !isFileProtocol) {
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  // Fallback ONLY when running inside an already-unpacked offline FreeWebToAPK bundle
  // where ./app.js and ./style.css are real files (never Vite/SPA index.html fallbacks)
  const [indexHtml, appJs, styleCss] = await Promise.all([
    readTextOffline('./index.html', false),
    readTextOffline('./app.js', true),
    readTextOffline('./style.css', true),
  ]);

  if (!indexHtml || !appJs || appJs.length < 50_000 || looksLikeHtmlDocument(appJs)) {
    throw new Error(
      'FreeWebToAPK compiled bundle could not be fetched yet — please wait a second and tap again.'
    );
  }
  return {
    indexHtml,
    appJs,
    styleCss: styleCss && !looksLikeHtmlDocument(styleCss) ? styleCss : '',
  };
}

function createOfflineManifest(): string {
  return JSON.stringify(
    {
      name: 'MMD Studio',
      short_name: 'MMD Studio',
      description: 'Offline MMD 3D Model, Camera Motion, Shaders & ZZZ Hybrid Physics Studio',
      start_url: './index.html',
      display: 'standalone',
      orientation: 'any',
      background_color: '#0b0d12',
      theme_color: '#0b0d12',
      icons: [
        {
          src: './icon.png',
          sizes: '512x512',
          type: 'image/png',
        },
      ],
    },
    null,
    2
  );
}

async function renderAppIconPng(): Promise<Uint8Array | null> {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 40;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(128, 368);
    ctx.lineTo(128, 144);
    ctx.lineTo(256, 256);
    ctx.lineTo(384, 144);
    ctx.lineTo(384, 368);
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(256, 144, 24, 0, Math.PI * 2);
    ctx.fill();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

async function populateAPKRootFiles(zip: JSZip, payload: CompiledAPKPayload | null): Promise<number> {
  let count = 0;
  if (payload) {
    zip.file('index.html', payload.indexHtml);
    count++;
    zip.file('app.js', payload.appJs);
    count++;
    zip.file('style.css', payload.styleCss);
    count++;
  }
  zip.file('manifest.json', createOfflineManifest());
  count++;
  const iconPng = await renderAppIconPng();
  if (iconPng) {
    zip.file('icon.png', iconPng);
    count++;
  }
  return count;
}

export async function downloadFreeWebToAPKBundle(): Promise<{ fileCount: number; sizeBytes: number }> {
  const payload = await fetchCompiledFreeWebToAPKPayload();
  const zip = new JSZip();
  const fileCount = await populateAPKRootFiles(zip, payload);
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'UNIX',
  });
  if (blob.size < 100_000) {
    throw new Error(`FreeWebToAPK .ZIP incomplete (${blob.size} bytes). Please retry.`);
  }
  triggerBlobDownload(blob, `mmd-studio-freewebtoapk-${Date.now()}.zip`);
  return { fileCount, sizeBytes: blob.size };
}

export async function downloadFullSourceZip(): Promise<{ fileCount: number; sizeBytes: number }> {
  const zip = new JSZip();
  let fileCount = 0;

  let payload: CompiledAPKPayload | null = null;
  try {
    payload = await fetchCompiledFreeWebToAPKPayload();
  } catch {
    payload = null;
  }
  fileCount += await populateAPKRootFiles(zip, payload);

  const sourceEntries = Object.entries(SOURCE_FILES);
  if (sourceEntries.length === 0) {
    throw new Error('Source archive is empty in this build.');
  }

  for (const [rawPath, content] of sourceEntries) {
    if (typeof content === 'string') {
      const cleanPath = rawPath.startsWith('/') ? rawPath.slice(1) : rawPath;
      if (content.startsWith('__b64__:')) {
        zip.file(`source/${cleanPath}`, content.slice(8), { base64: true });
      } else {
        zip.file(`source/${cleanPath}`, content);
      }
      fileCount++;
    }
  }

  zip.file(
    'README.txt',
    `MMD Studio - Offline FreeWebToAPK Bundle + Complete Source Code
===========================================================================
Root files (index.html, app.js, style.css, icon.png, manifest.json):
- 100% offline compiled HTML5 bundle ready to upload directly to FreeWebToAPK / WebFreeAPK.
- Zero external CDN fonts or internet dependencies required.
- In FreeWebToAPK: enable JavaScript, DOM Storage, File Access, and Hardware Acceleration.
- Set Minimum Android SDK to Android 7.0 (API 24) or 5.0 (API 21).

Editable TypeScript/Vite source code is located in the source/ folder:
1. cd source
2. npm install
3. npm run build`
  );
  fileCount++;

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'UNIX',
  });
  if (blob.size < 100_000) {
    throw new Error(`Source .ZIP incomplete (${blob.size} bytes). Please retry.`);
  }
  triggerBlobDownload(blob, `mmd-studio-source-${Date.now()}.zip`);
  return { fileCount, sizeBytes: blob.size };
}

function getArchiveSourceFile(relPath: string): string | null {
  const clean = relPath.startsWith('/') ? relPath.slice(1) : relPath;
  const direct = SOURCE_FILES[clean];
  if (typeof direct === 'string') return direct;
  const withSlash = SOURCE_FILES[`/${clean}`];
  return typeof withSlash === 'string' ? withSlash : null;
}

export async function downloadShadersFeaturePackZip(): Promise<{ fileCount: number }> {
  const zip = new JSZip();
  let fileCount = 0;

  const liveFiles = [
    'src/mmd/ShaderLibrary.ts',
    'src/components/dock/ShadersTab.tsx',
    'src/components/dock/SliderRow.tsx',
    'src/mmd/UiTheme.ts',
  ];

  for (const path of liveFiles) {
    const content = getArchiveSourceFile(path);
    if (!content) {
      throw new Error(`Missing shader source file in archive: ${path}`);
    }
    zip.file(path, content);
    fileCount++;
  }

  zip.file('src/types.ts', SHADER_PACK_TYPES_TS);
  fileCount++;

  zip.file('src/mmd/ShaderEngineHook.ts', SHADER_PACK_ENGINE_HOOK_TS);
  fileCount++;

  zip.file('src/styles/shader-ui.css', SHADER_PACK_CSS);
  fileCount++;

  zip.file('assets/README.md', SHADER_PACK_ASSETS_README);
  fileCount++;

  zip.file('FEATURE_MANIFEST.md', SHADER_PACK_FEATURE_MANIFEST_MD);
  fileCount++;

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'UNIX',
  });
  triggerBlobDownload(blob, `mmd-studio-shaders-feature-pack-${Date.now()}.zip`);
  return { fileCount };
}

export async function downloadStagesFeaturePackZip(): Promise<{ fileCount: number }> {
  const zip = new JSZip();
  let fileCount = 0;

  const liveStageTextFiles = [
    'src/mmd/KawaiiStageEngine.ts',
    'src/mmd/StageDecorGeometry.ts',
    'src/mmd/StageThemes.ts',
    'src/components/dock/StagesTab.tsx',
    'src/components/dock/SliderRow.tsx',
    'src/mmd/UiTheme.ts',
  ];

  for (const path of liveStageTextFiles) {
    const content = getArchiveSourceFile(path);
    if (!content) {
      throw new Error(`Missing stage source file in archive: ${path}`);
    }
    zip.file(path, content);
    fileCount++;
  }

  const rawStageBuilder = getArchiveSourceFile('src/mmd/StageBuilder.ts');
  if (!rawStageBuilder) {
    throw new Error('Missing stage source file in archive: src/mmd/StageBuilder.ts');
  }
  zip.file('src/mmd/StageBuilder.ts', adaptStageBuilderForPack(rawStageBuilder));
  fileCount++;

  const stageTextureAssets = [
    'src/assets/images/love_neon_outline_1796182713274.jpg',
    'src/assets/images/sakura_neon_outline_1796183022130.jpg',
    'src/assets/images/butterfly_neon_outline_1796183023208.jpg',
    'src/assets/images/crystal_bow_outline_1796183024434.jpg',
    'src/assets/images/girly_sparkle_glint_1796182713800.jpg',
    'src/assets/images/neon_flame_ribbon_1796354250958.jpg',
    'src/assets/images/neon_fire_orb_1796354251223.jpg',
  ];

  for (const assetPath of stageTextureAssets) {
    const content = getArchiveSourceFile(assetPath);
    if (!content) {
      throw new Error(`Missing stage texture asset in archive: ${assetPath}`);
    }
    if (content.startsWith('__b64__:')) {
      zip.file(assetPath, content.slice(8), { base64: true });
    } else {
      zip.file(assetPath, content);
    }
    fileCount++;
  }

  zip.file('src/types.ts', STAGE_PACK_TYPES_TS);
  fileCount++;

  zip.file('src/mmd/StageImporter.ts', STAGE_PACK_IMPORTER_TS);
  fileCount++;

  zip.file('src/mmd/StageEngineHook.ts', STAGE_PACK_ENGINE_HOOK_TS);
  fileCount++;

  zip.file('src/styles/stage-ui.css', STAGE_PACK_CSS);
  fileCount++;

  zip.file('assets/README.md', STAGE_PACK_ASSETS_README);
  fileCount++;

  zip.file('FEATURE_MANIFEST.md', STAGE_PACK_FEATURE_MANIFEST_MD);
  fileCount++;

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    platform: 'UNIX',
  });
  triggerBlobDownload(blob, `mmd-studio-stages-feature-pack-${Date.now()}.zip`);
  return { fileCount };
}
