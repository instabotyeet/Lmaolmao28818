import * as THREE from 'three';

function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    if (pos) totalVerts += pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  let offset = 0;

  for (let gi = 0; gi < nonIndexed.length; gi++) {
    const g = nonIndexed[gi];
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
    for (let i = 0; i < pos.count; i++) {
      const dst3 = (offset + i) * 3;
      const dst2 = (offset + i) * 2;
      positions[dst3] = pos.getX(i);
      positions[dst3 + 1] = pos.getY(i);
      positions[dst3 + 2] = pos.getZ(i);
      if (norm) {
        normals[dst3] = norm.getX(i);
        normals[dst3 + 1] = norm.getY(i);
        normals[dst3 + 2] = norm.getZ(i);
      }
      if (uv) {
        uvs[dst2] = uv.getX(i);
        uvs[dst2 + 1] = uv.getY(i);
      }
    }
    offset += pos.count;
    if (g !== geos[gi]) {
      g.dispose();
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return merged;
}

function buildCurvedTube(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  radialSegs = 8,
  uRepeat = 1.0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = Math.max(8, points.length * 4);
  const frames = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const norm: number[] = [];
  const uvArr: number[] = [];

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const c0 = curve.getPointAt(t0);
    const c1 = curve.getPointAt(t1);
    const r0 = THREE.MathUtils.lerp(radiusStart, radiusEnd, t0);
    const r1 = THREE.MathUtils.lerp(radiusStart, radiusEnd, t1);
    const n0 = frames.normals[i];
    const b0 = frames.binormals[i];
    const n1 = frames.normals[i + 1];
    const b1 = frames.binormals[i + 1];

    const u0 = t0 * uRepeat;
    const u1 = t1 * uRepeat;

    for (let s = 0; s < radialSegs; s++) {
      const vs0 = s / radialSegs;
      const vs1 = (s + 1) / radialSegs;
      const a0 = vs0 * Math.PI * 2;
      const a1 = vs1 * Math.PI * 2;
      const cos0 = Math.cos(a0);
      const sin0 = Math.sin(a0);
      const cos1 = Math.cos(a1);
      const sin1 = Math.sin(a1);

      const d00x = n0.x * cos0 + b0.x * sin0;
      const d00y = n0.y * cos0 + b0.y * sin0;
      const d00z = n0.z * cos0 + b0.z * sin0;

      const d01x = n0.x * cos1 + b0.x * sin1;
      const d01y = n0.y * cos1 + b0.y * sin1;
      const d01z = n0.z * cos1 + b0.z * sin1;

      const d10x = n1.x * cos0 + b1.x * sin0;
      const d10y = n1.y * cos0 + b1.y * sin0;
      const d10z = n1.z * cos0 + b1.z * sin0;

      const d11x = n1.x * cos1 + b1.x * sin1;
      const d11y = n1.y * cos1 + b1.y * sin1;
      const d11z = n1.z * cos1 + b1.z * sin1;

      const v00x = c0.x + d00x * r0;
      const v00y = c0.y + d00y * r0;
      const v00z = c0.z + d00z * r0;
      const v01x = c0.x + d01x * r0;
      const v01y = c0.y + d01y * r0;
      const v01z = c0.z + d01z * r0;
      const v10x = c1.x + d10x * r1;
      const v10y = c1.y + d10y * r1;
      const v10z = c1.z + d10z * r1;
      const v11x = c1.x + d11x * r1;
      const v11y = c1.y + d11y * r1;
      const v11z = c1.z + d11z * r1;

      pos.push(
        v00x, v00y, v00z,
        v10x, v10y, v10z,
        v11x, v11y, v11z,
        v00x, v00y, v00z,
        v11x, v11y, v11z,
        v01x, v01y, v01z
      );
      norm.push(
        d00x, d00y, d00z,
        d10x, d10y, d10z,
        d11x, d11y, d11z,
        d00x, d00y, d00z,
        d11x, d11y, d11z,
        d01x, d01y, d01z
      );
      uvArr.push(
        u0, vs0,
        u1, vs0,
        u1, vs1,
        u0, vs0,
        u1, vs1,
        u0, vs1
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  return geo;
}

export const ROAD_LAMP_HEAD_Z = 0.56;
export const ROAD_LAMP_BULB_Y = 2.13;

export interface OutlineOrbPath {
  points: THREE.Vector3[];
  closed: boolean;
  speedMul: number;
  sizeScale: number;
}

export interface RoadLampGeometries {
  postGeo: THREE.BufferGeometry;
  outlineGeo: THREE.BufferGeometry;
  outlineBloomGeo: THREE.BufferGeometry;
  bulbGeo: THREE.BufferGeometry;
  beamGeo: THREE.BufferGeometry;
  orbPaths: OutlineOrbPath[];
}

function sampleCircleRing(
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  steps = 36,
  scaleX = 1,
  scaleY = 1,
  tiltZ = 0,
  translateX = 0,
  translateY = 0,
  translateZ = 0
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const cosT = Math.cos(tiltZ);
  const sinT = Math.sin(tiltZ);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    let px = Math.cos(a) * radius * scaleX;
    let py = Math.sin(a) * radius * scaleY;
    const pz = 0;
    if (tiltZ !== 0) {
      const rx = px * cosT - py * sinT;
      const ry = px * sinT + py * cosT;
      px = rx;
      py = ry;
    }
    pts.push(new THREE.Vector3(cx + translateX + px, cy + translateY + py, cz + translateZ + pz));
  }
  return pts;
}

function sampleHorizontalRing(cx: number, cy: number, cz: number, radius: number, steps = 36): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push(new THREE.Vector3(cx + Math.cos(a) * radius, cy, cz + Math.sin(a) * radius));
  }
  return pts;
}

export function buildRoadLampGeometries(): RoadLampGeometries {
  // Cute kawaii Victorian-idol gooseneck road lamp facing +Z inward toward stage
  const postParts: THREE.BufferGeometry[] = [];
  const outlineParts: THREE.BufferGeometry[] = [];
  const outlineBloomParts: THREE.BufferGeometry[] = [];
  const orbPaths: OutlineOrbPath[] = [];

  // 1. Scalloped Pedestal Base
  const plinth = new THREE.CylinderGeometry(0.145, 0.185, 0.08, 12);
  plinth.translate(0, 0.04, 0);
  postParts.push(plinth);

  const collarBase = new THREE.CylinderGeometry(0.082, 0.125, 0.22, 12);
  collarBase.translate(0, 0.19, 0);
  postParts.push(collarBase);

  const waistRing = new THREE.TorusGeometry(0.082, 0.016, 6, 16);
  waistRing.rotateX(Math.PI / 2);
  waistRing.translate(0, 0.30, 0);
  postParts.push(waistRing);

  // 2. Curved Shepherd's-Hook Gooseneck Pole (pole -> graceful arch -> lantern drop at z=0.56)
  const spinePts = [
    new THREE.Vector3(0, 0.28, 0),
    new THREE.Vector3(0, 1.05, 0),
    new THREE.Vector3(0, 1.92, 0.01),
    new THREE.Vector3(0, 2.34, 0.14),
    new THREE.Vector3(0, 2.49, 0.36),
    new THREE.Vector3(0, 2.41, ROAD_LAMP_HEAD_Z),
    new THREE.Vector3(0, 2.31, ROAD_LAMP_HEAD_Z),
  ];
  const postCurve = buildCurvedTube(spinePts, 0.044, 0.024, 9);
  postParts.push(postCurve);

  // Cute decorative collar bead near neck start
  const neckBead = new THREE.SphereGeometry(0.048, 10, 8);
  neckBead.translate(0, 1.88, 0.008);
  postParts.push(neckBead);

  // 3. Cute Bell / Parasol Lantern Hood & Bow Finial sitting at (0, 2.26, 0.56)
  const hoodRim = new THREE.CylinderGeometry(0.078, 0.195, 0.11, 14);
  hoodRim.translate(0, 2.24, ROAD_LAMP_HEAD_Z);
  postParts.push(hoodRim);

  const hoodCrown = new THREE.SphereGeometry(0.068, 10, 8);
  hoodCrown.scale(1.1, 0.85, 1.1);
  hoodCrown.translate(0, 2.31, ROAD_LAMP_HEAD_Z);
  postParts.push(hoodCrown);

  // Bottom lantern cap frame
  const lanternFoot = new THREE.CylinderGeometry(0.075, 0.036, 0.045, 10);
  lanternFoot.translate(0, 1.99, ROAD_LAMP_HEAD_Z);
  postParts.push(lanternFoot);

  const lanternDropTip = new THREE.SphereGeometry(0.026, 8, 6);
  lanternDropTip.translate(0, 1.96, ROAD_LAMP_HEAD_Z);
  postParts.push(lanternDropTip);

  // 4. Crisp Glowing Neon Silhouette Outlines + Localized Bloom Shells
  const addOutlineTorus = (
    radius: number,
    tube: number,
    radialSegs: number,
    tubularSegs: number,
    setup: (g: THREE.BufferGeometry) => void
  ) => {
    const core = new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs);
    setup(core);
    outlineParts.push(core);

    const bloom = new THREE.TorusGeometry(radius, tube * 2.7, radialSegs, tubularSegs);
    setup(bloom);
    outlineBloomParts.push(bloom);
  };

  addOutlineTorus(0.225, 0.012, 6, 24, (g) => {
    g.rotateX(Math.PI / 2);
    g.translate(0, 0.015, 0);
  });
  orbPaths.push({
    points: sampleHorizontalRing(0, 0.02, 0, 0.228, 32),
    closed: true,
    speedMul: 0.72,
    sizeScale: 0.9,
  });

  addOutlineTorus(0.095, 0.010, 5, 18, (g) => {
    g.rotateX(Math.PI / 2);
    g.translate(0, 0.30, 0);
  });

  addOutlineTorus(0.056, 0.010, 5, 16, (g) => {
    g.rotateX(Math.PI / 2);
    g.translate(0, 1.88, 0.008);
  });

  // Twin luminous neon outline strips hugging the left & right edges of the curved gooseneck pole
  for (const sideX of [-0.040, 0.040]) {
    const edgePts = spinePts.map(
      (p, idx) => new THREE.Vector3(sideX * THREE.MathUtils.lerp(1.0, 0.68, idx / (spinePts.length - 1)), p.y, p.z)
    );
    outlineParts.push(buildCurvedTube(edgePts, 0.0085, 0.007, 5, 2.2));
    outlineBloomParts.push(buildCurvedTube(edgePts, 0.024, 0.021, 6, 2.2));

    const curve = new THREE.CatmullRomCurve3(edgePts);
    const sampled = curve.getPoints(32);
    orbPaths.push({
      points: sampled,
      closed: false,
      speedMul: sideX < 0 ? 0.55 : -0.55,
      sizeScale: 0.85,
    });
  }

  // Cute glowing kawaii neon Heart Scroll bracket nestled cleanly under the curved arm (YZ plane)
  const heartPts: THREE.Vector3[] = [];
  const heartSteps = 28;
  for (let i = 0; i <= heartSteps; i++) {
    const t = (i / heartSteps) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    heartPts.push(new THREE.Vector3(0, 2.09 + hy * 0.0095, 0.245 + hx * 0.0095));
  }
  outlineParts.push(buildCurvedTube(heartPts, 0.010, 0.010, 6, 2.0));
  outlineBloomParts.push(buildCurvedTube(heartPts, 0.028, 0.028, 6, 2.0));
  orbPaths.push({
    points: heartPts.slice(0, heartPts.length - 1),
    closed: true,
    speedMul: 0.95,
    sizeScale: 1.05,
  });

  // Crisp glowing Neon Rings framing the scalloped lantern shade + cute bow loops on top!
  addOutlineTorus(0.198, 0.0115, 6, 22, (g) => {
    g.rotateX(Math.PI / 2);
    g.translate(0, 2.19, ROAD_LAMP_HEAD_Z);
  });
  orbPaths.push({
    points: sampleHorizontalRing(0, 2.19, ROAD_LAMP_HEAD_Z, 0.202, 28),
    closed: true,
    speedMul: 1.08,
    sizeScale: 1.05,
  });

  addOutlineTorus(0.132, 0.0085, 5, 18, (g) => {
    g.rotateX(Math.PI / 2);
    g.translate(0, 2.10, ROAD_LAMP_HEAD_Z);
  });

  addOutlineTorus(0.080, 0.0095, 5, 16, (g) => {
    g.rotateX(Math.PI / 2);
    g.translate(0, 2.01, ROAD_LAMP_HEAD_Z);
  });
  orbPaths.push({
    points: sampleHorizontalRing(0, 2.01, ROAD_LAMP_HEAD_Z, 0.084, 20),
    closed: true,
    speedMul: -1.15,
    sizeScale: 0.85,
  });

  // Cute Neon Ribbon Bow crowning the top of the lantern hood
  for (const bx of [-1, 1]) {
    addOutlineTorus(0.044, 0.0085, 5, 12, (g) => {
      g.scale(1.25, 0.78, 0.85);
      g.rotateZ(bx * -0.45);
      g.translate(bx * 0.056, 2.385, ROAD_LAMP_HEAD_Z);
    });
    orbPaths.push({
      points: sampleCircleRing(0, 0, 0, 0.044, 16, 1.25, 0.78, bx * -0.45, bx * 0.056, 2.385, ROAD_LAMP_HEAD_Z),
      closed: true,
      speedMul: bx * 1.35,
      sizeScale: 0.78,
    });
  }

  // 4 Vertical neon ribs around the lantern cage
  for (let r = 0; r < 4; r++) {
    const ra = (r / 4) * Math.PI * 2 + Math.PI / 4;
    const ribPts = [
      new THREE.Vector3(Math.cos(ra) * 0.165, 2.19, ROAD_LAMP_HEAD_Z + Math.sin(ra) * 0.165),
      new THREE.Vector3(Math.cos(ra) * 0.125, 2.10, ROAD_LAMP_HEAD_Z + Math.sin(ra) * 0.125),
      new THREE.Vector3(Math.cos(ra) * 0.075, 2.01, ROAD_LAMP_HEAD_Z + Math.sin(ra) * 0.075),
    ];
    outlineParts.push(buildCurvedTube(ribPts, 0.007, 0.007, 5, 1.0));
    outlineBloomParts.push(buildCurvedTube(ribPts, 0.020, 0.020, 5, 1.0));
  }

  // 5. Luminous Lantern Core Bulb (tapered faceted prism inside the neon lantern cage)
  const bulbOuter = new THREE.CylinderGeometry(0.145, 0.078, 0.175, 10);
  bulbOuter.translate(0, 2.105, ROAD_LAMP_HEAD_Z);

  // 6. Volumetric Downward Spotlight Cone (from lantern bulb y=2.04 straight down to ground y=0.0)
  const beamGeo = new THREE.CylinderGeometry(0.11, 1.18, 2.04, 24, 1, true);
  beamGeo.translate(0, 1.02, ROAD_LAMP_HEAD_Z);

  const postGeo = mergeGeometries(postParts);
  const outlineGeo = mergeGeometries(outlineParts);
  const outlineBloomGeo = mergeGeometries(outlineBloomParts);

  postParts.forEach((g) => g.dispose());
  outlineParts.forEach((g) => g.dispose());
  outlineBloomParts.forEach((g) => g.dispose());

  return { postGeo, outlineGeo, outlineBloomGeo, bulbGeo: bulbOuter, beamGeo, orbPaths };
}

export interface NeonBenchGeometries {
  frameGeo: THREE.BufferGeometry;
  cushionGeo: THREE.BufferGeometry;
  neonGeo: THREE.BufferGeometry;
  neonBloomGeo: THREE.BufferGeometry;
  orbPaths: OutlineOrbPath[];
}

export function buildNeonBenchGeometries(): NeonBenchGeometries {
  // Cute modern idol lounge bench (~1.34m wide, seat y=0.41, backrest y=0.84, facing +Z)
  const frameParts: THREE.BufferGeometry[] = [];
  const cushionParts: THREE.BufferGeometry[] = [];
  const neonParts: THREE.BufferGeometry[] = [];
  const neonBloomParts: THREE.BufferGeometry[] = [];
  const orbPaths: OutlineOrbPath[] = [];

  for (const sx of [-0.56, 0.56]) {
    const frontLeg = new THREE.CylinderGeometry(0.022, 0.020, 0.41, 8);
    frontLeg.translate(sx, 0.205, 0.19);
    frameParts.push(frontLeg);

    const backLeg = new THREE.CylinderGeometry(0.022, 0.020, 0.41, 8);
    backLeg.translate(sx, 0.205, -0.19);
    frameParts.push(backLeg);

    const footBar = new THREE.BoxGeometry(0.044, 0.032, 0.42);
    footBar.translate(sx, 0.022, 0.0);
    frameParts.push(footBar);

    const sideRail = new THREE.BoxGeometry(0.044, 0.042, 0.44);
    sideRail.translate(sx, 0.39, 0.0);
    frameParts.push(sideRail);

    const backPost = new THREE.BoxGeometry(0.040, 0.48, 0.038);
    backPost.rotateX(-0.18);
    backPost.translate(sx, 0.62, -0.23);
    frameParts.push(backPost);

    const armRest = new THREE.BoxGeometry(0.056, 0.036, 0.42);
    armRest.translate(sx, 0.56, -0.01);
    frameParts.push(armRest);

    const armFrontSupport = new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8);
    armFrontSupport.translate(sx, 0.48, 0.17);
    frameParts.push(armFrontSupport);

    const armX = sx + Math.sign(sx) * 0.026;
    const armPts = [new THREE.Vector3(armX, 0.56, -0.19), new THREE.Vector3(armX, 0.56, 0.17)];
    neonParts.push(buildCurvedTube(armPts, 0.010, 0.010, 6, 1.0));
    neonBloomParts.push(buildCurvedTube(armPts, 0.028, 0.028, 6, 1.0));
    orbPaths.push({
      points: [
        new THREE.Vector3(armX, 0.57, -0.19),
        new THREE.Vector3(armX, 0.57, 0.17),
      ],
      closed: false,
      speedMul: sx < 0 ? 0.8 : -0.8,
      sizeScale: 0.82,
    });
  }

  const underCross = new THREE.BoxGeometry(1.12, 0.032, 0.05);
  underCross.translate(0, 0.36, 0);
  frameParts.push(underCross);

  const seatZ = [0.145, 0.0, -0.145];
  for (let i = 0; i < seatZ.length; i++) {
    const slat = new THREE.BoxGeometry(1.08, 0.048, 0.125);
    slat.translate(0, 0.435, seatZ[i]);
    cushionParts.push(slat);
  }

  const backSpecs = [
    { y: 0.58, z: -0.22 },
    { y: 0.74, z: -0.25 },
  ];
  for (const bs of backSpecs) {
    const backSlat = new THREE.BoxGeometry(1.08, 0.125, 0.046);
    backSlat.rotateX(-0.18);
    backSlat.translate(0, bs.y, bs.z);
    cushionParts.push(backSlat);
  }

  // Front under-seat neon rail
  const frontPts = [new THREE.Vector3(-0.56, 0.375, 0.215), new THREE.Vector3(0.56, 0.375, 0.215)];
  neonParts.push(buildCurvedTube(frontPts, 0.014, 0.014, 7, 1.8));
  neonBloomParts.push(buildCurvedTube(frontPts, 0.036, 0.036, 7, 1.8));
  orbPaths.push({
    points: frontPts,
    closed: false,
    speedMul: 0.9,
    sizeScale: 0.92,
  });

  // Top backrest neon rail
  const topPts = [new THREE.Vector3(-0.58, 0.855, -0.275), new THREE.Vector3(0.58, 0.855, -0.275)];
  neonParts.push(buildCurvedTube(topPts, 0.015, 0.015, 7, 1.8));
  neonBloomParts.push(buildCurvedTube(topPts, 0.038, 0.038, 7, 1.8));
  orbPaths.push({
    points: topPts,
    closed: false,
    speedMul: -0.95,
    sizeScale: 0.98,
  });

  // Base floor neon rail
  const basePts = [new THREE.Vector3(-0.52, 0.015, 0.205), new THREE.Vector3(0.52, 0.015, 0.205)];
  neonParts.push(buildCurvedTube(basePts, 0.011, 0.011, 6, 1.6));
  neonBloomParts.push(buildCurvedTube(basePts, 0.030, 0.030, 6, 1.6));

  // Complete perimeter groove loop circling the whole bench neon frame
  const benchLoop: THREE.Vector3[] = [
    new THREE.Vector3(-0.58, 0.855, -0.275),
    new THREE.Vector3(0.58, 0.855, -0.275),
    new THREE.Vector3(0.586, 0.56, -0.19),
    new THREE.Vector3(0.586, 0.56, 0.17),
    new THREE.Vector3(0.56, 0.375, 0.215),
    new THREE.Vector3(-0.56, 0.375, 0.215),
    new THREE.Vector3(-0.586, 0.56, 0.17),
    new THREE.Vector3(-0.586, 0.56, -0.19),
  ];
  orbPaths.push({
    points: benchLoop,
    closed: true,
    speedMul: 0.52,
    sizeScale: 1.0,
  });

  const frameGeo = mergeGeometries(frameParts);
  const cushionGeo = mergeGeometries(cushionParts);
  const neonGeo = mergeGeometries(neonParts);
  const neonBloomGeo = mergeGeometries(neonBloomParts);

  frameParts.forEach((g) => g.dispose());
  cushionParts.forEach((g) => g.dispose());
  neonParts.forEach((g) => g.dispose());
  neonBloomParts.forEach((g) => g.dispose());

  return { frameGeo, cushionGeo, neonGeo, neonBloomGeo, orbPaths };
}
