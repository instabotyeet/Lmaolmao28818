import * as THREE from 'three';
import { LoadedMMDModel, PMXMaterialMeta } from '../types';
import { translateMMDName } from './AutoTranslator';
import {
  createStageShaderMaterial,
  createStageShaderUniforms,
  detectStageNeonHint,
  StageShaderUniforms,
} from './ShaderLibrary';

const MMD_SCALE = 0.08;

interface XParsedMaterial {
  name: string;
  diffuse: [number, number, number, number];
  power: number;
  specular: [number, number, number];
  emissive: [number, number, number];
  texPath: string;
  spherePath: string;
  sphereMode: 0 | 1 | 2;
}

function findXTexture(texPath: string, textureMap: Map<string, THREE.Texture>): THREE.Texture | null {
  if (!texPath) return null;
  const clean = texPath
    .replace(/^["']|["']$/g, '')
    .replace(/\\+/g, '/')
    .replace(/^(?:\.\.?\/)+/, '')
    .normalize('NFKC')
    .trim();
  const full = clean.toLowerCase();
  if (!full) return null;
  if (textureMap.has(full)) return textureMap.get(full)!;
  const base = full.split('/').pop() || '';
  if (base && textureMap.has(base)) return textureMap.get(base)!;
  for (const [k, v] of textureMap.entries()) {
    const kn = k.replace(/\\+/g, '/').normalize('NFKC').toLowerCase();
    if (kn === base || kn.endsWith('/' + base) || kn.endsWith(full)) return v;
  }
  const stem = base.replace(/\.[^.]+$/, '');
  if (stem) {
    for (const [k, v] of textureMap.entries()) {
      const kn = k.replace(/\\+/g, '/').normalize('NFKC').toLowerCase();
      const kBase = kn.split('/').pop() || '';
      const kStem = kBase.replace(/\.[^.]+$/, '');
      if (kStem === stem) return v;
    }
  }
  return null;
}

interface IXTokenizer {
  peek(): string | null;
  next(): string | null;
  nextNum(): number;
  nextInt(): number;
  skipBlock(): void;
}

class XTokenizer implements IXTokenizer {
  private src: string;
  private pos = 0;
  private len: number;

  constructor(src: string) {
    this.src = src;
    this.len = src.length;
  }

  private skipWSAndComments() {
    while (this.pos < this.len) {
      const ch = this.src.charCodeAt(this.pos);
      if (ch <= 32 || ch === 44 || ch === 59) {
        // whitespace, comma, semicolon
        this.pos++;
        continue;
      }
      if (ch === 35 || (ch === 47 && this.src.charCodeAt(this.pos + 1) === 47)) {
        // # or // comment
        while (this.pos < this.len && this.src.charCodeAt(this.pos) !== 10) this.pos++;
        continue;
      }
      break;
    }
  }

  peek(): string | null {
    const saved = this.pos;
    const tok = this.next();
    this.pos = saved;
    return tok;
  }

  next(): string | null {
    this.skipWSAndComments();
    if (this.pos >= this.len) return null;
    const ch = this.src[this.pos];
    if (ch === '{' || ch === '}') {
      this.pos++;
      return ch;
    }
    if (ch === '"') {
      this.pos++;
      const start = this.pos;
      while (this.pos < this.len && this.src[this.pos] !== '"') this.pos++;
      const str = this.src.slice(start, this.pos);
      if (this.pos < this.len && this.src[this.pos] === '"') this.pos++;
      return str;
    }
    const start = this.pos;
    while (this.pos < this.len) {
      const c = this.src.charCodeAt(this.pos);
      if (c <= 32 || c === 44 || c === 59 || c === 123 || c === 125 || c === 34) break;
      this.pos++;
    }
    return this.src.slice(start, this.pos);
  }

  nextNum(): number {
    const t = this.next();
    if (t === null) return 0;
    const n = Number(t);
    return Number.isFinite(n) ? n : 0;
  }

  nextInt(): number {
    return Math.round(this.nextNum());
  }

  skipBlock() {
    let depth = 1;
    while (depth > 0) {
      const t = this.next();
      if (t === null) break;
      if (t === '{') depth++;
      else if (t === '}') depth--;
    }
  }
}

class BinaryXTokenizer implements IXTokenizer {
  private view: DataView;
  private bytes: Uint8Array;
  private offset: number;
  private isDouble: boolean;
  private sjisDec = new TextDecoder('shift-jis', { fatal: false });
  private utf8Dec = new TextDecoder('utf-8', { fatal: false });
  private pending: string[] = [];
  private pendingIdx = 0;

  constructor(buffer: ArrayBuffer, startOffset: number, isDouble: boolean) {
    this.view = new DataView(buffer);
    this.bytes = new Uint8Array(buffer);
    this.offset = startOffset;
    this.isDouble = isDouble;
  }

  private decodeString(slice: Uint8Array): string {
    const s = this.sjisDec.decode(slice);
    if (s.includes('\uFFFD')) return this.utf8Dec.decode(slice);
    return s;
  }

  private enqueue(val: string) {
    if (this.pendingIdx > 0 && this.pendingIdx >= this.pending.length) {
      this.pending.length = 0;
      this.pendingIdx = 0;
    }
    this.pending.push(val);
  }

  private readNextRecord(): boolean {
    while (this.offset + 2 <= this.bytes.length) {
      const tok = this.view.getUint16(this.offset, true);
      this.offset += 2;
      switch (tok) {
        case 1: {
          // NAME
          if (this.offset + 4 > this.bytes.length) return false;
          const count = this.view.getUint32(this.offset, true);
          this.offset += 4;
          const end = Math.min(this.bytes.length, this.offset + count);
          this.enqueue(this.decodeString(this.bytes.subarray(this.offset, end)));
          this.offset = end;
          return true;
        }
        case 2: {
          // STRING
          if (this.offset + 4 > this.bytes.length) return false;
          const count = this.view.getUint32(this.offset, true);
          this.offset += 4;
          const end = Math.min(this.bytes.length, this.offset + count);
          this.enqueue(this.decodeString(this.bytes.subarray(this.offset, end)));
          this.offset = Math.min(this.bytes.length, end + 2); // skip uint16 terminator
          return true;
        }
        case 3: {
          // INTEGER
          if (this.offset + 4 > this.bytes.length) return false;
          const v = this.view.getInt32(this.offset, true);
          this.offset += 4;
          this.enqueue(String(v));
          return true;
        }
        case 5: {
          // GUID (16 bytes)
          this.offset = Math.min(this.bytes.length, this.offset + 16);
          continue;
        }
        case 6: {
          // INTEGER_LIST
          if (this.offset + 4 > this.bytes.length) return false;
          const count = this.view.getUint32(this.offset, true);
          this.offset += 4;
          const safeCount = Math.min(count, Math.floor((this.bytes.length - this.offset) / 4));
          for (let i = 0; i < safeCount; i++) {
            this.enqueue(String(this.view.getInt32(this.offset, true)));
            this.offset += 4;
          }
          if (safeCount > 0) return true;
          continue;
        }
        case 7: {
          // FLOAT_LIST
          if (this.offset + 4 > this.bytes.length) return false;
          const count = this.view.getUint32(this.offset, true);
          this.offset += 4;
          const stride = this.isDouble ? 8 : 4;
          const safeCount = Math.min(count, Math.floor((this.bytes.length - this.offset) / stride));
          for (let i = 0; i < safeCount; i++) {
            const v = this.isDouble
              ? this.view.getFloat64(this.offset, true)
              : this.view.getFloat32(this.offset, true);
            this.enqueue(String(v));
            this.offset += stride;
          }
          if (safeCount > 0) return true;
          continue;
        }
        case 10:
          this.enqueue('{');
          return true;
        case 11:
          this.enqueue('}');
          return true;
        case 12:
        case 13:
        case 14:
        case 15:
        case 16:
        case 17:
        case 18:
        case 19:
        case 20:
        case 21:
          // punctuation tokens: OPAREN..SEMICOLON
          continue;
        case 31:
          this.enqueue('template');
          return true;
        default: {
          if (tok >= 32 && tok <= 55) {
            this.enqueue('__kw');
            return true;
          }
          continue;
        }
      }
    }
    return false;
  }

  peek(): string | null {
    if (this.pendingIdx >= this.pending.length) {
      if (!this.readNextRecord()) return null;
    }
    return this.pending[this.pendingIdx] ?? null;
  }

  next(): string | null {
    if (this.pendingIdx >= this.pending.length) {
      if (!this.readNextRecord()) return null;
    }
    const val = this.pending[this.pendingIdx++] ?? null;
    if (this.pendingIdx >= this.pending.length) {
      this.pending.length = 0;
      this.pendingIdx = 0;
    }
    return val;
  }

  nextNum(): number {
    const t = this.next();
    if (t === null) return 0;
    const n = Number(t);
    return Number.isFinite(n) ? n : 0;
  }

  nextInt(): number {
    return Math.round(this.nextNum());
  }

  skipBlock() {
    let depth = 1;
    while (depth > 0) {
      const t = this.next();
      if (t === null) break;
      if (t === '{') depth++;
      else if (t === '}') depth--;
    }
  }
}

function parseXMaterialBlock(
  tz: IXTokenizer,
  matName: string
): XParsedMaterial {
  const dr = tz.nextNum();
  const dg = tz.nextNum();
  const db = tz.nextNum();
  const da = tz.nextNum();
  const power = tz.nextNum();
  const sr = tz.nextNum();
  const sg = tz.nextNum();
  const sb = tz.nextNum();
  const er = tz.nextNum();
  const eg = tz.nextNum();
  const eb = tz.nextNum();

  let texPath = '';
  let spherePath = '';
  let sphereMode: 0 | 1 | 2 = 0;

  while (true) {
    const t = tz.next();
    if (t === null || t === '}') break;
    if (t === 'TextureFilename') {
      if (tz.peek() !== '{') tz.next(); // optional name
      if (tz.next() === '{') {
        while (true) {
          const tok = tz.next();
          if (tok === null || tok === '}') break;
          if (tok === '{') {
            tz.skipBlock();
            continue;
          }
          const cleanTex = tok.replace(/^["']|["']$/g, '').trim();
          if (!cleanTex) continue;
          const parts = cleanTex.split('*');
          for (const rawP of parts) {
            const p = rawP.trim();
            if (!p) continue;
            const low = p.toLowerCase();
            if (low.endsWith('.spa')) {
              spherePath = p;
              sphereMode = 2;
            } else if (low.endsWith('.sph')) {
              spherePath = p;
              sphereMode = 1;
            } else {
              texPath = p;
            }
          }
        }
      }
    } else if (t === '{') {
      tz.skipBlock();
    }
  }

  return {
    name: matName || 'XMaterial',
    diffuse: [dr, dg, db, Number.isFinite(da) ? da : 1.0],
    power,
    specular: [sr, sg, sb],
    emissive: [er, eg, eb],
    texPath,
    spherePath,
    sphereMode,
  };
}

function triangulateAndPushMesh(
  tz: IXTokenizer,
  worldMat: THREE.Matrix4,
  namedMaterials: Map<string, XParsedMaterial>,
  outGeometries: {
    positions: number[];
    normals: number[];
    uvs: number[];
    groups: { start: number; count: number; matIndex: number }[];
    materials: XParsedMaterial[];
  }
) {
  const nVerts = Math.max(0, tz.nextInt());
  const rawVerts: number[] = new Array(nVerts * 3);
  const tmpV = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const normalMat = new THREE.Matrix3().getNormalMatrix(worldMat);

  for (let i = 0; i < nVerts; i++) {
    const x = tz.nextNum() * MMD_SCALE;
    const y = tz.nextNum() * MMD_SCALE;
    const z = -tz.nextNum() * MMD_SCALE; // DirectX LH -> Three.js RH Z flip
    tmpV.set(x, y, z).applyMatrix4(worldMat);
    rawVerts[i * 3] = tmpV.x;
    rawVerts[i * 3 + 1] = tmpV.y;
    rawVerts[i * 3 + 2] = tmpV.z;
  }

  const nFaces = Math.max(0, tz.nextInt());
  const faces: number[][] = [];
  for (let f = 0; f < nFaces; f++) {
    const count = Math.max(0, tz.nextInt());
    const idxList: number[] = new Array(count);
    for (let k = 0; k < count; k++) idxList[k] = tz.nextInt();
    faces.push(idxList);
  }

  let rawNormals: number[] | null = null;
  let faceNormalIndices: number[][] | null = null;
  let rawUVs: number[] | null = null;
  let faceMatIndices: number[] = [];
  const localMaterials: XParsedMaterial[] = [];

  while (true) {
    const tok = tz.next();
    if (tok === null || tok === '}') break;

    if (tok === 'MeshNormals') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') {
        const nNorms = Math.max(0, tz.nextInt());
        rawNormals = new Array(nNorms * 3);
        for (let i = 0; i < nNorms; i++) {
          const nx = tz.nextNum();
          const ny = tz.nextNum();
          const nz = -tz.nextNum();
          tmpN.set(nx, ny, nz).applyMatrix3(normalMat).normalize();
          rawNormals[i * 3] = tmpN.x;
          rawNormals[i * 3 + 1] = tmpN.y;
          rawNormals[i * 3 + 2] = tmpN.z;
        }
        const nNormFaces = Math.max(0, tz.nextInt());
        faceNormalIndices = [];
        for (let f = 0; f < nNormFaces; f++) {
          const c = Math.max(0, tz.nextInt());
          const arr: number[] = new Array(c);
          for (let k = 0; k < c; k++) arr[k] = tz.nextInt();
          faceNormalIndices.push(arr);
        }
        // Finish remaining tokens inside MeshNormals block
        let depth = 1;
        while (depth > 0) {
          const nt = tz.next();
          if (nt === null) break;
          if (nt === '{') depth++;
          else if (nt === '}') depth--;
        }
      }
    } else if (tok === 'MeshTextureCoords') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') {
        const nTex = Math.max(0, tz.nextInt());
        rawUVs = new Array(nTex * 2);
        for (let i = 0; i < nTex; i++) {
          const u = tz.nextNum();
          const v = tz.nextNum();
          rawUVs[i * 2] = Number.isFinite(u) ? u : 0;
          rawUVs[i * 2 + 1] = Number.isFinite(v) ? 1 - v : 0;
        }
        let depth = 1;
        while (depth > 0) {
          const nt = tz.next();
          if (nt === null) break;
          if (nt === '{') depth++;
          else if (nt === '}') depth--;
        }
      }
    } else if (tok === 'MeshMaterialList') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') {
        const nMatCount = Math.max(1, tz.nextInt());
        const nMatFaces = Math.max(0, tz.nextInt());
        faceMatIndices = new Array(nMatFaces);
        for (let f = 0; f < nMatFaces; f++) {
          faceMatIndices[f] = Math.max(0, tz.nextInt());
        }
        // Parse inline Material { ... } or { matName } references inside MeshMaterialList
        while (true) {
          const mt = tz.next();
          if (mt === null || mt === '}') break;
          if (mt === 'Material' && localMaterials.length < nMatCount * 2) {
            let mName = `Mat_${outGeometries.materials.length + localMaterials.length + 1}`;
            if (tz.peek() !== '{') mName = tz.next() || mName;
            if (tz.next() === '{') {
              const parsed = parseXMaterialBlock(tz, mName);
              localMaterials.push(parsed);
              namedMaterials.set(mName, parsed);
            }
          } else if (mt === 'Material') {
            if (tz.peek() !== '{') tz.next();
            if (tz.next() === '{') tz.skipBlock();
          } else if (mt === '{') {
            const refName = tz.next();
            if (refName && refName !== '}') {
              const resolved = namedMaterials.get(refName);
              if (resolved && localMaterials.length < nMatCount * 2) localMaterials.push(resolved);
              tz.skipBlock();
            }
          }
        }
      }
    } else if (tok === 'MeshVertexColors' || tok === 'MeshFaceWraps' || tok === 'XSkinMeshHeader' || tok === 'SkinWeights' || tok === 'DeclData') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') tz.skipBlock();
    } else if (tok === '{') {
      tz.skipBlock();
    }
  }

  if (localMaterials.length === 0) {
    localMaterials.push({
      name: `StageMat_${outGeometries.materials.length + 1}`,
      diffuse: [0.85, 0.85, 0.85, 1.0],
      power: 10,
      specular: [0.2, 0.2, 0.2],
      emissive: [0, 0, 0],
      texPath: '',
      spherePath: '',
      sphereMode: 0,
    });
  }

  const baseMatIndex = outGeometries.materials.length;
  for (const lm of localMaterials) outGeometries.materials.push(lm);

  // Group triangles by material so Three.js uses 1 draw call per material
  const trisByMat = new Map<number, number[]>();
  const nrmByMat = new Map<number, number[]>();
  const uvByMat = new Map<number, number[]>();

  const eA = new THREE.Vector3();
  const eB = new THREE.Vector3();
  const fNorm = new THREE.Vector3();

  for (let f = 0; f < faces.length; f++) {
    const face = faces[f];
    if (face.length < 3) continue;
    const rawMatIdx = f < faceMatIndices.length ? faceMatIndices[f] : 0;
    const mSlot = Math.min(localMaterials.length - 1, Math.max(0, rawMatIdx));
    const nFace = faceNormalIndices && f < faceNormalIndices.length ? faceNormalIndices[f] : null;

    let posArr = trisByMat.get(mSlot);
    let nrmArr = nrmByMat.get(mSlot);
    let uvArr = uvByMat.get(mSlot);
    if (!posArr) {
      posArr = [];
      nrmArr = [];
      uvArr = [];
      trisByMat.set(mSlot, posArr);
      nrmByMat.set(mSlot, nrmArr);
      uvByMat.set(mSlot, uvArr);
    }

    // Fan-triangulate polygons with Z-flipped winding reversal (0, k+1, k)
    for (let k = 1; k + 1 < face.length; k++) {
      const corners = [0, k + 1, k];
      const v0 = face[corners[0]];
      const v1 = face[corners[1]];
      const v2 = face[corners[2]];
      if (v0 >= nVerts || v1 >= nVerts || v2 >= nVerts) continue;

      eA.set(rawVerts[v1 * 3] - rawVerts[v0 * 3], rawVerts[v1 * 3 + 1] - rawVerts[v0 * 3 + 1], rawVerts[v1 * 3 + 2] - rawVerts[v0 * 3 + 2]);
      eB.set(rawVerts[v2 * 3] - rawVerts[v0 * 3], rawVerts[v2 * 3 + 1] - rawVerts[v0 * 3 + 1], rawVerts[v2 * 3 + 2] - rawVerts[v0 * 3 + 2]);
      fNorm.crossVectors(eA, eB).normalize();
      if (fNorm.lengthSq() < 1e-6) fNorm.set(0, 1, 0);

      for (const ci of corners) {
        const vi = face[ci];
        posArr.push(rawVerts[vi * 3], rawVerts[vi * 3 + 1], rawVerts[vi * 3 + 2]);
        if (rawNormals && nFace && ci < nFace.length && nFace[ci] * 3 + 2 < rawNormals.length) {
          const ni = nFace[ci];
          nrmArr!.push(rawNormals[ni * 3], rawNormals[ni * 3 + 1], rawNormals[ni * 3 + 2]);
        } else if (rawNormals && vi * 3 + 2 < rawNormals.length) {
          nrmArr!.push(rawNormals[vi * 3], rawNormals[vi * 3 + 1], rawNormals[vi * 3 + 2]);
        } else {
          nrmArr!.push(fNorm.x, fNorm.y, fNorm.z);
        }
        if (rawUVs && vi * 2 + 1 < rawUVs.length) {
          uvArr!.push(rawUVs[vi * 2], rawUVs[vi * 2 + 1]);
        } else {
          uvArr!.push(0, 0);
        }
      }
    }
  }

  trisByMat.forEach((pArr, mSlot) => {
    const nArr = nrmByMat.get(mSlot)!;
    const uArr = uvByMat.get(mSlot)!;
    const startVert = outGeometries.positions.length / 3;
    const countVerts = pArr.length / 3;
    for (let i = 0; i < pArr.length; i++) outGeometries.positions.push(pArr[i]);
    for (let i = 0; i < nArr.length; i++) outGeometries.normals.push(nArr[i]);
    for (let i = 0; i < uArr.length; i++) outGeometries.uvs.push(uArr[i]);
    outGeometries.groups.push({
      start: startVert,
      count: countVerts,
      matIndex: baseMatIndex + mSlot,
    });
  });
}

function parseFrameBlock(
  tz: IXTokenizer,
  parentWorld: THREE.Matrix4,
  namedMaterials: Map<string, XParsedMaterial>,
  outGeometries: {
    positions: number[];
    normals: number[];
    uvs: number[];
    groups: { start: number; count: number; matIndex: number }[];
    materials: XParsedMaterial[];
  }
) {
  const localMat = new THREE.Matrix4().identity();
  const worldMat = parentWorld.clone();

  while (true) {
    const tok = tz.next();
    if (tok === null || tok === '}') break;

    if (tok === 'FrameTransformMatrix') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') {
        const m: number[] = new Array(16);
        for (let i = 0; i < 16; i++) m[i] = tz.nextNum();
        // DirectX row-major -> Three.js transpose + Z-flip similarity (S * M * S with S=diag(1,1,-1))
        localMat.set(
          m[0], m[4], -m[8], m[12] * MMD_SCALE,
          m[1], m[5], -m[9], m[13] * MMD_SCALE,
          -m[2], -m[6], m[10], -m[14] * MMD_SCALE,
          m[3], m[7], -m[11], m[15]
        );
        worldMat.copy(parentWorld).multiply(localMat);
        let depth = 1;
        while (depth > 0) {
          const nt = tz.next();
          if (nt === null) break;
          if (nt === '{') depth++;
          else if (nt === '}') depth--;
        }
      }
    } else if (tok === 'Frame') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') {
        parseFrameBlock(tz, worldMat, namedMaterials, outGeometries);
      }
    } else if (tok === 'Mesh') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') {
        triangulateAndPushMesh(tz, worldMat, namedMaterials, outGeometries);
      }
    } else if (tok === 'Material') {
      let mName = `NamedMat_${namedMaterials.size + 1}`;
      if (tz.peek() !== '{') mName = tz.next() || mName;
      if (tz.next() === '{') {
        const parsed = parseXMaterialBlock(tz, mName);
        namedMaterials.set(mName, parsed);
      }
    } else if (tok === '{') {
      tz.skipBlock();
    }
  }
}

export function parseDirectXStage(
  buffer: ArrayBuffer,
  fileName: string,
  textureMap: Map<string, THREE.Texture>,
  stageUniforms?: StageShaderUniforms
): LoadedMMDModel {
  const bytes = new Uint8Array(buffer);
  const headerAscii = String.fromCharCode(...bytes.subarray(0, Math.min(16, bytes.length)));
  if (headerAscii.startsWith('xof') && (headerAscii.includes('tzip') || headerAscii.includes('bzip'))) {
    throw new Error(`MSZIP-compressed DirectX .x (${fileName}) is compressed — please re-save uncompressed in PMXEditor.`);
  }

  let tz: IXTokenizer;
  if (headerAscii.startsWith('xof') && headerAscii.includes('bin')) {
    const isDouble = headerAscii.includes('0064');
    tz = new BinaryXTokenizer(buffer, Math.min(16, bytes.length), isDouble);
  } else {
    let text = '';
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder('shift-jis', { fatal: false }).decode(bytes);
    }
    const firstLineEnd = text.indexOf('\n');
    if (headerAscii.startsWith('xof') && firstLineEnd > 0) {
      text = text.slice(firstLineEnd + 1);
    }
    tz = new XTokenizer(text);
  }
  const namedMaterials = new Map<string, XParsedMaterial>();
  const accum = {
    positions: [] as number[],
    normals: [] as number[],
    uvs: [] as number[],
    groups: [] as { start: number; count: number; matIndex: number }[],
    materials: [] as XParsedMaterial[],
  };
  const identity = new THREE.Matrix4().identity();

  while (true) {
    const tok = tz.next();
    if (tok === null) break;
    if (tok === 'template') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') tz.skipBlock();
    } else if (tok === 'Material') {
      let mName = `NamedMat_${namedMaterials.size + 1}`;
      if (tz.peek() !== '{') mName = tz.next() || mName;
      if (tz.next() === '{') {
        namedMaterials.set(mName, parseXMaterialBlock(tz, mName));
      }
    } else if (tok === 'Frame') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') {
        parseFrameBlock(tz, identity, namedMaterials, accum);
      }
    } else if (tok === 'Mesh') {
      if (tz.peek() !== '{') tz.next();
      if (tz.next() === '{') {
        triangulateAndPushMesh(tz, identity, namedMaterials, accum);
      }
    } else if (tok === '{') {
      tz.skipBlock();
    }
  }

  const vertexCount = Math.floor(accum.positions.length / 3);
  if (vertexCount === 0) {
    throw new Error(`No renderable triangles found inside DirectX .x file "${fileName}".`);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(accum.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(accum.normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(accum.uvs, 2));
  for (const g of accum.groups) {
    geometry.addGroup(g.start, g.count, g.matIndex);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const liveStageUniforms = stageUniforms ?? createStageShaderUniforms();
  const materials: THREE.Material[] = [];
  const materialMetas: PMXMaterialMeta[] = [];
  const originalMaterials = new Map<THREE.Material, any>();

  for (let i = 0; i < accum.materials.length; i++) {
    const xm = accum.materials[i];
    const map = findXTexture(xm.texPath, textureMap);
    const sphereMap = findXTexture(xm.spherePath, textureMap);
    const isTransparent = xm.diffuse[3] < 0.99;
    const mapHasAlpha = map ? map.userData?.hasAlpha !== false : false;
    const cutout = !isTransparent && mapHasAlpha ? 0.35 : 0.0;
    const neonHint = detectStageNeonHint(xm.name);

    const meta: PMXMaterialMeta = {
      index: i,
      name: xm.name,
      diffuse: [...xm.diffuse] as [number, number, number, number],
      specular: [...xm.specular] as [number, number, number],
      specularPower: xm.power,
      ambient: [
        Math.max(0, xm.diffuse[0] * 0.45),
        Math.max(0, xm.diffuse[1] * 0.45),
        Math.max(0, xm.diffuse[2] * 0.45),
      ],
      edgeColor: [0, 0, 0, 0],
      edgeSize: 0,
      sphereMode: xm.sphereMode,
      hasTexture: Boolean(map),
      hasSphereMap: Boolean(sphereMap),
      isAutoLuminous: xm.power > 100,
      hasNeonHint: neonHint,
      emissive: [...xm.emissive] as [number, number, number],
    };
    materialMetas.push(meta);

    const mat = createStageShaderMaterial(
      meta,
      map,
      sphereMap,
      isTransparent,
      cutout,
      THREE.DoubleSide,
      liveStageUniforms
    );
    originalMaterials.set(mat, {
      color: new THREE.Color(xm.diffuse[0], xm.diffuse[1], xm.diffuse[2]),
      map,
      emissive: new THREE.Color(xm.emissive[0], xm.emissive[1], xm.emissive[2]),
      transparent: isTransparent,
      opacity: xm.diffuse[3],
      alphaTest: cutout,
      side: THREE.DoubleSide,
      roughness: 0.65,
      metalness: 0,
    });
    materials.push(mat);
  }

  const mesh = new THREE.Mesh(geometry, materials);
  mesh.name = fileName.replace(/\.x$/i, '');
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const root = new THREE.Group();
  root.name = mesh.name;
  root.add(mesh);

  const bb = geometry.boundingBox!;
  const minY = isFinite(bb.min.y) ? bb.min.y : 0;
  const maxY = isFinite(bb.max.y) ? bb.max.y : 2;
  const height = Math.max(0.5, maxY - minY);

  return {
    id: `x_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: translateMMDName(fileName.replace(/\.x$/i, ''), 'Stage'),
    source: 'x',
    root,
    skinnedMeshes: [],
    bones: [],
    boneNames: [],
    morphNames: [],
    materialMetas,
    parts: materialMetas.map((mm, idx) => ({
      id: `part_${idx}`,
      materialIndex: idx,
      meshIndex: 0,
      rawName: mm.name,
      name: translateMMDName(mm.name, 'Stage Part', idx + 1),
      category: 'accessory',
      visible: true,
    })),
    iks: [],
    grants: [],
    movableBones: new Set(),
    vertexCount,
    triangleCount: Math.floor(vertexCount / 3),
    materialCount: materials.length,
    chestCenterY: height * 0.5,
    hipCenterY: height * 0.35,
    modelHeight: height,
    baseY: 0,
    anatomy: {
      minY,
      chestCenterY: height * 0.5,
      chestMaxY: height * 0.6,
      chestCenterZ: 0,
      chestHalfX: 0.1,
      waistY: height * 0.4,
      hipCenterY: height * 0.35,
      hipCenterZ: 0,
      hipHalfX: 0.1,
      thighTopY: height * 0.3,
      kneeY: height * 0.15,
      thighHalfX: 0.1,
      thighCenterZ: 0,
    },
    originalMaterials,
  };
}
