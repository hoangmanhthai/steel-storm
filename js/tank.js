import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ================================================================== */
/* Track path (rounded rectangle in the local Z-Y plane)              */
/* ================================================================== */
const TRACK_LINKS = 26;
const TRACK_HALF_LEN = 1.28;
const TRACK_Y0 = 0.08;
const TRACK_Y1 = 0.9;
const TRACK_RADIUS = (TRACK_Y1 - TRACK_Y0) / 2;
const TRACK_ARC = Math.PI * TRACK_RADIUS;
const TRACK_TOTAL = 4 * TRACK_HALF_LEN + 2 * TRACK_ARC;
const TRACK_SPACING = TRACK_TOTAL / TRACK_LINKS;
const TRACK_PATH = { y: 0, z: 0, ty: 0, tz: 1 };

function trackPath(s, out) {
  const total = TRACK_TOTAL;
  s = ((s % total) + total) % total;

  const L = TRACK_HALF_LEN;
  const r = TRACK_RADIUS;
  const yMid = (TRACK_Y0 + TRACK_Y1) / 2;
  const straight = 2 * L;

  if (s < straight) {
    out.y = TRACK_Y0;
    out.z = -L + s;
    out.ty = 0;
    out.tz = 1;
  } else if (s < straight + TRACK_ARC) {
    const phi = -Math.PI / 2 + (s - straight) / r;
    out.y = yMid + r * Math.sin(phi);
    out.z = L + r * Math.cos(phi);
    out.ty = Math.cos(phi);
    out.tz = -Math.sin(phi);
  } else if (s < 2 * straight + TRACK_ARC) {
    const d = s - (straight + TRACK_ARC);
    out.y = TRACK_Y1;
    out.z = L - d;
    out.ty = 0;
    out.tz = -1;
  } else {
    const d = s - (2 * straight + TRACK_ARC);
    const phi = Math.PI / 2 + d / r;
    out.y = yMid + r * Math.sin(phi);
    out.z = -L + r * Math.cos(phi);
    out.ty = Math.cos(phi);
    out.tz = -Math.sin(phi);
  }
}

function updateTrackMatrices(instances, offset, dummy) {
  for (const entry of instances) {
    for (let i = 0; i < TRACK_LINKS; i++) {
      const s = i * TRACK_SPACING - offset;
      trackPath(s, TRACK_PATH);

      dummy.position.set(entry.x, TRACK_PATH.y, TRACK_PATH.z);
      dummy.rotation.set(Math.atan2(-TRACK_PATH.ty, TRACK_PATH.tz), 0, 0);
      dummy.updateMatrix();
      entry.mesh.setMatrixAt(i, dummy.matrix);
    }
    entry.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ================================================================== */
/* Shared geometry                                                    */
/* ================================================================== */
const G = {
  unitBox: new THREE.BoxGeometry(1, 1, 1),
  lowerHull: new RoundedBoxGeometry(1.9, 0.62, 3.15, 3, 0.09),
  upperHull: new RoundedBoxGeometry(1.55, 0.42, 2.55, 3, 0.07),
  turret: new RoundedBoxGeometry(1.5, 0.52, 1.9, 3, 0.16),
  mantlet: new RoundedBoxGeometry(0.72, 0.46, 0.42, 2, 0.08),
  fender: new RoundedBoxGeometry(0.8, 0.08, 3.55, 2, 0.03),
  stowage: new RoundedBoxGeometry(1, 1, 1, 2, 0.1),
  glacis: new RoundedBoxGeometry(1.55, 0.15, 1.2, 2, 0.04),
  wheel: (() => {
    const geo = new THREE.CylinderGeometry(0.33, 0.33, 0.62, 22);
    geo.rotateZ(Math.PI / 2);
    return geo;
  })(),
  hub: (() => {
    const geo = new THREE.CylinderGeometry(0.13, 0.13, 0.66, 14);
    geo.rotateZ(Math.PI / 2);
    return geo;
  })(),
  sprocket: (() => {
    const geo = new THREE.CylinderGeometry(0.38, 0.38, 0.5, 16);
    geo.rotateZ(Math.PI / 2);
    return geo;
  })(),
  idler: (() => {
    const geo = new THREE.CylinderGeometry(0.36, 0.36, 0.5, 18);
    geo.rotateZ(Math.PI / 2);
    return geo;
  })(),
  tooth: new THREE.BoxGeometry(0.5, 0.09, 0.12),
  link: new RoundedBoxGeometry(0.56, 0.11, 0.3, 1, 0.02),
  trackBand: new THREE.BoxGeometry(0.42, 0.72, 3.2),
  barrel: (() => {
    const geo = new THREE.CylinderGeometry(0.085, 0.11, 2.1, 14);
    geo.rotateX(Math.PI / 2);
    return geo;
  })(),
  brake: (() => {
    const geo = new THREE.CylinderGeometry(0.14, 0.14, 0.34, 12);
    geo.rotateX(Math.PI / 2);
    return geo;
  })(),
  canvasCover: (() => {
    const geo = new THREE.CylinderGeometry(0.19, 0.19, 0.55, 12);
    geo.rotateX(Math.PI / 2);
    return geo;
  })(),
  clamp: new THREE.TorusGeometry(0.2, 0.02, 6, 16),
  grab: new THREE.TorusGeometry(0.1, 0.012, 6, 10, Math.PI),
  ringGuard: new THREE.TorusGeometry(0.15, 0.012, 6, 16),
  cupola: new THREE.CylinderGeometry(0.3, 0.32, 0.22, 16),
  hatch: new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16),
  periscope: new THREE.BoxGeometry(0.1, 0.06, 0.08),
  barrelTip: new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8),
  lamp: (() => {
    const geo = new THREE.CylinderGeometry(0.1, 0.11, 0.12, 12);
    geo.rotateX(Math.PI / 2);
    return geo;
  })(),
  exhaust: (() => {
    const geo = new THREE.CylinderGeometry(0.07, 0.075, 0.5, 10);
    geo.rotateX(Math.PI / 2);
    return geo;
  })(),
  antennaRod: new THREE.CylinderGeometry(0.014, 0.014, 1.5, 4),
  antennaBase: new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8),
  smoke: (() => {
    const geo = new THREE.CylinderGeometry(0.05, 0.05, 0.26, 8);
    geo.rotateX(Math.PI / 2);
    return geo;
  })(),
  mgBody: new THREE.BoxGeometry(0.09, 0.11, 0.42),
};

/* ================================================================== */
/* Shared materials                                                   */
/* ================================================================== */
const SHARED = {
  trackLink: new THREE.MeshStandardMaterial({ color: 0x30302a, roughness: 0.62, metalness: 0.55, envMapIntensity: 0.6 }),
  trackBand: new THREE.MeshStandardMaterial({ color: 0x141410, roughness: 0.95, metalness: 0.2 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x1a1a14, roughness: 0.92, metalness: 0.08 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x585c52, roughness: 0.42, metalness: 0.85, envMapIntensity: 1.1 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x2c2e27, roughness: 0.55, metalness: 0.75, envMapIntensity: 0.8 }),
  exhaust: new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.85, metalness: 0.5 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x12171b, roughness: 0.12, metalness: 0.9, envMapIntensity: 1.2 }),
  cable: new THREE.MeshStandardMaterial({ color: 0x34352d, roughness: 0.7, metalness: 0.6 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0x6c6a53, roughness: 0.98, metalness: 0.02 }),
};

/* ================================================================== */
/* Procedural paint textures (cached by colour)                       */
/* ================================================================== */
const paintCache = new Map();

function paintTexture(hex) {
  if (paintCache.has(hex)) return paintCache.get(hex);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  const base = new THREE.Color(hex);
  ctx.fillStyle = base.getStyle();
  ctx.fillRect(0, 0, size, size);

  const dark = base.clone().offsetHSL(0, -0.03, -0.1);
  const light = base.clone().offsetHSL(0.015, 0.02, 0.06);

  /* camo blotches */
  for (let i = 0; i < 30; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rx = 35 + Math.random() * 105;
    const ry = 25 + Math.random() * 70;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillStyle = (Math.random() < 0.55 ? dark : light).getStyle();
    ctx.globalAlpha = 0.55 + Math.random() * 0.35;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* grime patches */
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 12 + Math.random() * 55;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(30,28,18,0.16)');
    grad.addColorStop(1, 'rgba(30,28,18,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  /* scratches & paint chips */
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 4 + Math.random() * 26;
    const angle = Math.random() * Math.PI * 2;
    ctx.strokeStyle = Math.random() < 0.7 ? 'rgba(214,210,186,0.16)' : 'rgba(20,20,16,0.18)';
    ctx.lineWidth = Math.random() < 0.8 ? 1 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  /* rivet-like speckles */
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,240,0.04)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.6, 1.6);
  texture.anisotropy = 4;

  paintCache.set(hex, texture);
  return texture;
}

/* shared detail / grunge map */
const grungeTexture = (() => {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9a9a9a';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 700; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 16;
    const shade = 60 + Math.random() * 120;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.18)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = Math.random() * 255;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.12)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.4, 2.4);
  return texture;
})();

/* soft blob shadow under tanks */
const blobTexture = (() => {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
})();

/* ================================================================== */
/* Small helpers                                                      */
/* ================================================================== */
function addBox(parent, material, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(G.unitBox, material);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function addMesh(parent, geometry, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

/* ================================================================== */
/* Tank model                                                         */
/* ================================================================== */
export function buildTank({ hullColor, turretColor, accentColor, lampColor = 0xfff3cf }) {
  const group = new THREE.Group();

  const hullPaint = paintTexture(hullColor);
  const turretPaint = paintTexture(turretColor);

  const matBody = new THREE.MeshStandardMaterial({
    map: hullPaint,
    roughness: 0.82,
    metalness: 0.3,
    roughnessMap: grungeTexture,
    bumpMap: grungeTexture,
    bumpScale: 0.018,
    envMapIntensity: 0.9,
    emissive: 0xff2200,
    emissiveIntensity: 0,
  });

  const matTurret = new THREE.MeshStandardMaterial({
    map: turretPaint,
    roughness: 0.8,
    metalness: 0.32,
    roughnessMap: grungeTexture,
    bumpMap: grungeTexture,
    bumpScale: 0.018,
    envMapIntensity: 0.9,
    emissive: 0xff2200,
    emissiveIntensity: 0,
  });

  const matAccent = new THREE.MeshStandardMaterial({
    map: hullPaint,
    color: 0x9a9a9a,
    roughness: 0.86,
    metalness: 0.28,
    roughnessMap: grungeTexture,
    bumpMap: grungeTexture,
    bumpScale: 0.02,
    envMapIntensity: 0.8,
    emissive: 0xff2200,
    emissiveIntensity: 0,
  });

  const matLamp = new THREE.MeshStandardMaterial({
    color: 0x161614,
    emissive: lampColor,
    emissiveIntensity: 0.9,
  });

  const wheels = [];

  /* ---------------- running gear ---------------- */
  for (const side of [-1, 1]) {
    const x = side * 0.98;

    /* road wheels */
    for (let i = 0; i < 5; i++) {
      const wheel = new THREE.Group();
      wheel.position.set(side * 0.94, 0.46, -1.0 + i * 0.5);

      const tyre = new THREE.Mesh(G.wheel, SHARED.rubber);
      wheel.add(tyre);

      const hub = new THREE.Mesh(G.hub, SHARED.darkSteel);
      wheel.add(hub);

      group.add(wheel);
      wheels.push(wheel);
    }

    /* idler (front) & drive sprocket (rear) */
    const idler = new THREE.Group();
    idler.position.set(side * 0.94, 0.465, 1.42);
    idler.add(new THREE.Mesh(G.idler, SHARED.darkSteel));
    group.add(idler);
    wheels.push(idler);

    const sprocket = new THREE.Group();
    sprocket.position.set(side * 0.94, 0.465, -1.42);
    sprocket.add(new THREE.Mesh(G.sprocket, SHARED.darkSteel));
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const tooth = new THREE.Mesh(G.tooth, SHARED.darkSteel);
      tooth.position.set(0, Math.cos(angle) * 0.37, Math.sin(angle) * 0.37);
      tooth.rotation.x = angle;
      sprocket.add(tooth);
    }
    group.add(sprocket);
    wheels.push(sprocket);

    /* fender + mud flap */
    const fender = new THREE.Mesh(G.fender, matAccent);
    fender.position.set(side * 0.98, 0.99, 0);
    group.add(fender);

    addBox(group, matAccent, 0.78, 0.28, 0.045, side * 0.98, 0.855, 1.79, -0.1, 0, 0);
  }

  /* articulated track links */
  const trackInstances = [];
  for (const side of [-1, 1]) {
    const inst = new THREE.InstancedMesh(G.link, SHARED.trackLink, TRACK_LINKS);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
    inst.castShadow = true;
    inst.receiveShadow = true;

    const shade = new THREE.Color();
    for (let i = 0; i < TRACK_LINKS; i++) {
      const v = 0.7 + Math.random() * 0.55;
      shade.setRGB(v, v, v);
      inst.setColorAt(i, shade);
    }
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

    group.add(inst);
    trackInstances.push({ mesh: inst, x: side * 1.0 });
  }
  updateTrackMatrices(trackInstances, 0, new THREE.Object3D());

  /* ---------------- hull ---------------- */
  const lowerHull = new THREE.Mesh(G.lowerHull, matBody);
  lowerHull.position.y = 0.97;
  group.add(lowerHull);

  const upperHull = new THREE.Mesh(G.upperHull, matBody);
  upperHull.position.set(0, 1.36, -0.05);
  group.add(upperHull);

  const glacis = new THREE.Mesh(G.glacis, matBody);
  glacis.position.set(0, 1.27, 1.3);
  glacis.rotation.x = 0.52;
  group.add(glacis);

  /* driver hatch, periscopes */
  addMesh(group, G.hatch, matAccent, -0.32, 1.585, 0.92).scale.set(0.72, 0.6, 0.72);
  addBox(group, SHARED.darkSteel, 0.13, 0.05, 0.09, 0.28, 1.59, 1.02, 0, 0, 0);
  addBox(group, SHARED.darkSteel, 0.13, 0.05, 0.09, 0.5, 1.59, 0.9, 0, -0.3, 0);

  /* headlights with guards */
  for (const side of [-1, 1]) {
    addMesh(group, G.lamp, matLamp, side * 0.62, 1.38, 1.52);
    addMesh(group, G.ringGuard, SHARED.darkSteel, side * 0.62, 1.38, 1.56);
    addBox(group, SHARED.darkSteel, 0.08, 0.08, 0.18, side * 0.62, 1.33, 1.42);
  }

  /* front tow hooks */
  addBox(group, SHARED.darkSteel, 0.1, 0.16, 0.12, -0.55, 0.82, 1.58, 0.2, 0, 0);
  addBox(group, SHARED.darkSteel, 0.1, 0.16, 0.12, 0.55, 0.82, 1.58, 0.2, 0, 0);

  /* spare track links on glacis */
  addBox(group, SHARED.trackLink, 0.4, 0.09, 0.24, -0.22, 1.4, 1.43, 0.52, 0, 0);
  addBox(group, SHARED.trackLink, 0.4, 0.09, 0.24, 0.22, 1.38, 1.45, 0.52, 0, 0);

  /* engine deck grille */
  addBox(group, SHARED.darkSteel, 1.24, 0.05, 0.62, 0, 1.585, -0.86);
  for (let i = 0; i < 5; i++) {
    addBox(group, SHARED.steel, 1.12, 0.04, 0.06, 0, 1.61, -0.65 - i * 0.105);
  }

  /* exhaust pipes */
  addMesh(group, G.exhaust, SHARED.exhaust, -0.72, 1.28, -1.56);
  addMesh(group, G.exhaust, SHARED.exhaust, 0.72, 1.28, -1.56);

  /* rear plate & hooks */
  addBox(group, matAccent, 1.5, 0.5, 0.07, 0, 1.0, -1.58);
  addBox(group, SHARED.darkSteel, 0.1, 0.16, 0.12, -0.55, 0.85, -1.62);
  addBox(group, SHARED.darkSteel, 0.1, 0.16, 0.12, 0.55, 0.85, -1.62);

  /* fender stowage */
  const box1 = new THREE.Mesh(G.stowage, matAccent);
  box1.scale.set(0.55, 0.26, 0.72);
  box1.position.set(-0.93, 1.13, -0.6);
  group.add(box1);

  addBox(group, SHARED.darkSteel, 0.58, 0.035, 0.06, -0.93, 1.13, -0.35);
  addBox(group, SHARED.darkSteel, 0.58, 0.035, 0.06, -0.93, 1.13, -0.85);

  /* jerry can */
  addBox(group, matAccent, 0.28, 0.42, 0.5, 0.94, 1.16, -0.95);
  addBox(group, SHARED.darkSteel, 0.08, 0.05, 0.08, 0.94, 1.39, -0.95);
  addBox(group, SHARED.darkSteel, 0.06, 0.18, 0.08, 0.94, 1.3, -1.16);

  /* tow cable */
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.9, 1.33, 1.42),
    new THREE.Vector3(-1.0, 1.24, 0.35),
    new THREE.Vector3(-0.9, 1.33, -1.0),
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 24, 0.025, 5), SHARED.cable);
  group.add(cable);

  /* turret ring */
  addMesh(group, G.hatch, SHARED.darkSteel, 0, 1.6, -0.1).scale.set(2.55, 1.1, 2.55);

  /* ---------------- turret ---------------- */
  const turret = new THREE.Group();
  turret.position.set(0, 1.72, -0.12);
  group.add(turret);

  const turretMesh = new THREE.Mesh(G.turret, matTurret);
  turretMesh.position.y = 0.3;
  turret.add(turretMesh);

  const mantlet = new THREE.Mesh(G.mantlet, matTurret);
  mantlet.position.set(0, 0.3, 0.94);
  turret.add(mantlet);

  const barrel = new THREE.Mesh(G.barrel, SHARED.steel);
  barrel.position.set(0, 0.3, 1.95);
  turret.add(barrel);

  const canvasCover = new THREE.Mesh(G.canvasCover, SHARED.fabric);
  canvasCover.position.set(0, 0, -0.8);
  barrel.add(canvasCover);

  for (const z of [-0.98, -0.76, -0.54]) {
    addMesh(barrel, G.clamp, SHARED.darkSteel, 0, 0, z);
  }

  const brake = new THREE.Mesh(G.brake, SHARED.darkSteel);
  brake.position.set(0, 0, 0.92);
  barrel.add(brake);
  addBox(barrel, SHARED.darkSteel, 0.06, 0.28, 0.1, -0.115, 0, 0.92);
  addBox(barrel, SHARED.darkSteel, 0.06, 0.28, 0.1, 0.115, 0, 0.92);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, 1.16);
  barrel.add(muzzle);

  /* commander cupola */
  addMesh(turret, G.cupola, matTurret, -0.3, 0.68, -0.35);
  addMesh(turret, G.hatch, matAccent, -0.3, 0.8, -0.35);
  addBox(turret, SHARED.darkSteel, 0.06, 0.04, 0.14, -0.16, 0.82, -0.35);
  addMesh(turret, G.periscope, SHARED.glass, -0.3, 0.72, -0.12);
  addMesh(turret, G.periscope, SHARED.glass, -0.48, 0.72, -0.3);
  addMesh(turret, G.periscope, SHARED.glass, -0.3, 0.72, -0.58);

  /* loader hatch */
  addMesh(turret, G.hatch, matAccent, 0.4, 0.59, -0.2).scale.set(0.72, 0.9, 0.72);

  /* machine gun */
  const mg = new THREE.Group();
  mg.position.set(-0.3, 0.94, -0.3);
  mg.rotation.y = 0.35;
  addMesh(mg, G.hatch, SHARED.darkSteel, 0, -0.02, 0).scale.set(0.4, 0.5, 0.4);
  addMesh(mg, G.mgBody, SHARED.darkSteel, 0, 0.06, 0.12);
  const mgBarrel = addMesh(mg, G.barrelTip, SHARED.darkSteel, 0, 0.08, 0.52, Math.PI / 2, 0, 0);
  mgBarrel.scale.set(0.65, 0.9, 0.65);
  addBox(mg, SHARED.fabric, 0.14, 0.12, 0.2, 0, -0.02, -0.12);
  turret.add(mg);

  /* smoke grenade launchers */
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      addMesh(
        turret,
        G.smoke,
        SHARED.darkSteel,
        side * 0.6,
        0.48,
        0.5 + i * 0.16,
        -0.55,
        side * 0.25,
        0
      );
    }
  }

  /* spare links & grab handles on turret sides */
  for (const side of [-1, 1]) {
    addBox(turret, SHARED.trackLink, 0.08, 0.3, 0.46, side * 0.77, 0.28, 0.28);
    addBox(turret, SHARED.trackLink, 0.08, 0.3, 0.46, side * 0.77, 0.28, -0.2);
    addMesh(turret, G.grab, SHARED.darkSteel, side * 0.77, 0.34, 0.72, 0, Math.PI / 2, 0);
  }

  /* bustle rack & stowage */
  addBox(turret, SHARED.darkSteel, 0.94, 0.035, 0.035, 0, 0.14, -1.08);
  addBox(turret, SHARED.darkSteel, 0.94, 0.035, 0.035, 0, 0.55, -1.08);
  addBox(turret, SHARED.darkSteel, 0.035, 0.42, 0.035, -0.44, 0.35, -1.08);
  addBox(turret, SHARED.darkSteel, 0.035, 0.42, 0.035, 0.44, 0.35, -1.08);

  const bag = new THREE.Mesh(G.stowage, SHARED.fabric);
  bag.scale.set(0.62, 0.3, 0.38);
  bag.position.set(0, 0.36, -1.08);
  turret.add(bag);
  addBox(turret, SHARED.darkSteel, 0.05, 0.33, 0.4, -0.2, 0.36, -1.08);
  addBox(turret, SHARED.darkSteel, 0.05, 0.33, 0.4, 0.2, 0.36, -1.08);

  /* antenna */
  addMesh(turret, G.antennaBase, SHARED.darkSteel, 0.58, 0.62, -0.68);
  addMesh(turret, G.antennaRod, SHARED.cable, 0.58, 1.32, -0.7, -0.1, 0, 0.14);

  /* turret roof weld strip */
  addBox(turret, matAccent, 1.1, 0.025, 0.06, 0, 0.57, 0.3);

  /* ---------------- soft contact shadow ---------------- */
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 32),
    new THREE.MeshBasicMaterial({
      map: blobTexture,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.03;
  blob.renderOrder = 1;
  group.add(blob);

  group.traverse((obj) => {
    if (obj.isMesh && obj !== blob) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    group,
    turret,
    barrel,
    muzzle,
    wheels,
    trackInstances,
    barrelBaseZ: barrel.position.z,
    materials: [matBody, matTurret, matAccent],
    extraMaterials: [matLamp],
  };
}

/* ================================================================== */
/* Math helpers                                                       */
/* ================================================================== */
export function wrapAngle(angle) {
  let a = (angle + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

export function dampAngle(current, target, lambda, dt) {
  const diff = wrapAngle(target - current);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export function approach(value, target, step) {
  if (value < target) return Math.min(value + step, target);
  if (value > target) return Math.max(value - step, target);
  return value;
}

export function resolveCollisions(pos, radius, obstacles, bounds) {
  for (const o of obstacles) {
    const dx = pos.x - o.x;
    const dz = pos.z - o.z;
    const min = radius + o.radius;
    const d2 = dx * dx + dz * dz;
    if (d2 < min * min) {
      const d = Math.sqrt(d2) || 0.0001;
      pos.x = o.x + (dx / d) * min;
      pos.z = o.z + (dz / d) * min;
    }
  }
  const limit = bounds - radius;
  pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
  pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);
}

/* ================================================================== */
/* Base tank                                                          */
/* ================================================================== */
class TankBase {
  constructor(scene, options) {
    const model = buildTank(options);

    this.scene = scene;
    this.group = model.group;
    this.turret = model.turret;
    this.barrel = model.barrel;
    this.muzzle = model.muzzle;
    this.wheels = model.wheels;
    this.trackInstances = model.trackInstances;
    this.barrelBaseZ = model.barrelBaseZ;
    this.bodyMaterials = model.materials;
    this.extraMaterials = model.extraMaterials;
    this.ownMaterials = [];

    this.yaw = 0;
    this.turretYaw = 0;
    this.speed = 0;
    this.radius = 1.5;
    this.maxHealth = 100;
    this.health = 100;
    this.alive = true;
    this.cooldown = 0;
    this.flash = 0;
    this.recoil = 0;
    this.wheelSpin = 0;
    this.trackOffset = 0;

    this._q = new THREE.Quaternion();
    this._mPos = new THREE.Vector3();
    this._mDir = new THREE.Vector3();
    this._dummy = new THREE.Object3D();

    scene.add(this.group);
  }

  get position() {
    return this.group.position;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.health = Math.max(0, this.health - amount);
    this.flash = 1;
  }

  tickVisuals(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.recoil = Math.max(0, this.recoil - dt * 5);

    this.group.rotation.y = this.yaw;
    this.turret.rotation.y = this.turretYaw;
    this.barrel.position.z = this.barrelBaseZ - this.recoil * 0.34;

    const intensity = this.flash * 2.2;
    for (const mat of this.bodyMaterials) mat.emissiveIntensity = intensity;

    const delta = this.speed * dt;
    this.wheelSpin += delta / 0.33;
    for (const wheel of this.wheels) wheel.rotation.x = this.wheelSpin;

    if (Math.abs(delta) > 1e-5) {
      this.trackOffset = (this.trackOffset + delta) % TRACK_TOTAL;
      if (this.trackOffset < 0) this.trackOffset += TRACK_TOTAL;
      updateTrackMatrices(this.trackInstances, this.trackOffset, this._dummy);
    }
  }

  muzzleWorld(outPos, outDir) {
    this.muzzle.updateWorldMatrix(true, false);
    this.muzzle.getWorldPosition(outPos);
    this.muzzle.getWorldQuaternion(this._q);
    outDir.set(0, 0, 1).applyQuaternion(this._q).normalize();
  }

  dispose() {
    this.scene.remove(this.group);
    for (const mat of this.bodyMaterials) mat.dispose();
    for (const mat of this.extraMaterials) mat.dispose();
    for (const mat of this.ownMaterials) mat.dispose();
  }
}

/* ================================================================== */
/* Player tank                                                        */
/* ================================================================== */
export class PlayerTank extends TankBase {
  constructor(scene) {
    super(scene, {
      hullColor: 0x6e7d4d,
      turretColor: 0x65743f,
      accentColor: 0x3b452b,
      lampColor: 0xfff0c0,
    });

    this.maxSpeed = 13;
    this.reverseSpeed = 6.5;
    this.turnRate = 2.0;
    this.accel = 22;
    this.brake = 30;
    this.maxHealth = 100;
    this.health = 100;
    this.radius = 1.55;
    this.fireDelay = 0.48;
    this.damage = 34;
  }

  reset() {
    this.group.position.set(0, 0, 0);
    this.yaw = 0;
    this.turretYaw = 0;
    this.speed = 0;
    this.health = this.maxHealth;
    this.alive = true;
    this.cooldown = 0;
    this.flash = 0;
    this.recoil = 0;
    this.wheelSpin = 0;
    this.trackOffset = 0;
    this.group.rotation.set(0, 0, 0);
    this.turret.rotation.y = 0;
    this.barrel.position.z = this.barrelBaseZ;
    this.group.visible = true;
    for (const mat of this.bodyMaterials) mat.emissiveIntensity = 0;
    updateTrackMatrices(this.trackInstances, 0, this._dummy);
  }

  heal(amount) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  update(dt, controls, aimPoint, obstacles, bounds) {
    const speedRatio = Math.min(Math.abs(this.speed) / this.maxSpeed, 1);
    this.yaw += controls.turn * this.turnRate * dt * (1 - speedRatio * 0.35);

    let targetSpeed = 0;
    if (controls.forward > 0) targetSpeed = this.maxSpeed;
    else if (controls.forward < 0) targetSpeed = -this.reverseSpeed;

    const rate = targetSpeed === 0 ? this.brake : this.accel;
    this.speed = approach(this.speed, targetSpeed, rate * dt);

    this.group.position.x += Math.sin(this.yaw) * this.speed * dt;
    this.group.position.z += Math.cos(this.yaw) * this.speed * dt;
    resolveCollisions(this.group.position, this.radius, obstacles, bounds);

    const dx = aimPoint.x - this.group.position.x;
    const dz = aimPoint.z - this.group.position.z;
    if (dx * dx + dz * dz > 4) {
      const worldTarget = Math.atan2(dx, dz);
      this.turretYaw = dampAngle(this.turretYaw, wrapAngle(worldTarget - this.yaw), 12, dt);
    }

    this.tickVisuals(dt);
  }

  fire() {
    if (!this.alive || this.cooldown > 0) return null;
    this.cooldown = this.fireDelay;
    this.recoil = 1;
    this.muzzleWorld(this._mPos, this._mDir);
    return { position: this._mPos, direction: this._mDir };
  }
}

/* ================================================================== */
/* Enemy tank                                                         */
/* ================================================================== */
export class EnemyTank extends TankBase {
  constructor(scene, palette) {
    super(scene, palette);

    this.maxSpeed = 6.5 + Math.random() * 2;
    this.turnRate = 1.1;
    this.accel = 9;
    this.brake = 12;
    this.maxHealth = 60;
    this.health = 60;
    this.radius = 1.5;
    this.fireDelay = 2.7 + Math.random() * 0.9;
    this.fireRange = 48;
    this.damage = 7;
    this.aiTime = Math.random() * 10;
    this.cooldown = 2 + Math.random() * 1.6;

    /* floating health bar */
    this.hpGroup = new THREE.Group();
    this.hpGroup.position.y = 3.6;

    this.hpBg = new THREE.Sprite(
      new THREE.SpriteMaterial({ color: 0x0a0a08, transparent: true, opacity: 0.75, depthTest: false })
    );
    this.hpBg.scale.set(1.7, 0.2, 1);
    this.hpBg.renderOrder = 11;

    this.hpFg = new THREE.Sprite(
      new THREE.SpriteMaterial({ color: 0x9fd44f, depthTest: false })
    );
    this.hpFg.scale.set(1.5, 0.12, 1);
    this.hpFg.center.set(0, 0.5);
    this.hpFg.position.x = -0.75;
    this.hpFg.renderOrder = 12;

    this.hpGroup.add(this.hpBg, this.hpFg);
    this.hpGroup.visible = false;
    this.group.add(this.hpGroup);

    this.ownMaterials.push(this.hpBg.material, this.hpFg.material);
  }

  update(dt, playerPos, obstacles, bounds, allEnemies) {
    const pos = this.group.position;
    const dx = playerPos.x - pos.x;
    const dz = playerPos.z - pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const aimWorld = Math.atan2(dx, dz);

    let drive = 0;
    if (dist > 26) drive = 1;
    else if (dist < 12) drive = -0.9;

    let avoidX = 0;
    let avoidZ = 0;

    for (const o of obstacles) {
      const ox = pos.x - o.x;
      const oz = pos.z - o.z;
      const d = Math.hypot(ox, oz);
      const range = o.radius + 5;
      if (d < range && d > 0.0001) {
        const strength = (range - d) / range;
        avoidX += (ox / d) * strength;
        avoidZ += (oz / d) * strength;
      }
    }

    for (const other of allEnemies) {
      if (other === this || !other.alive) continue;
      const ox = pos.x - other.group.position.x;
      const oz = pos.z - other.group.position.z;
      const d = Math.hypot(ox, oz);
      const range = 6;
      if (d < range && d > 0.0001) {
        const strength = ((range - d) / range) * 0.8;
        avoidX += (ox / d) * strength;
        avoidZ += (oz / d) * strength;
      }
    }

    let desiredYaw = aimWorld;
    const avoidLen = Math.hypot(avoidX, avoidZ);
    if (avoidLen > 0.02) {
      const avoidYaw = Math.atan2(avoidX, avoidZ);
      const weight = Math.min(avoidLen, 1) * 0.85;
      desiredYaw = wrapAngle(aimWorld + wrapAngle(avoidYaw - aimWorld) * weight);
    }

    const turnDiff = wrapAngle(desiredYaw - this.yaw);
    const maxTurn = this.turnRate * dt;
    this.yaw += THREE.MathUtils.clamp(turnDiff, -maxTurn, maxTurn);

    const targetSpeed = drive * this.maxSpeed;
    this.speed = approach(this.speed, targetSpeed, this.accel * dt);

    pos.x += Math.sin(this.yaw) * this.speed * dt;
    pos.z += Math.cos(this.yaw) * this.speed * dt;
    resolveCollisions(pos, this.radius, obstacles, bounds);

    for (const other of allEnemies) {
      if (other === this || !other.alive) continue;
      const ox = pos.x - other.group.position.x;
      const oz = pos.z - other.group.position.z;
      const d = Math.hypot(ox, oz);
      const min = this.radius + other.radius;
      if (d < min && d > 0.0001) {
        const push = (min - d) * 0.5;
        pos.x += (ox / d) * push;
        pos.z += (oz / d) * push;
      }
    }

    const turretTarget = aimWorld + Math.sin(this.aiTime * 1.1) * 0.04;
    this.turretYaw = dampAngle(this.turretYaw, wrapAngle(turretTarget - this.yaw), 3.2, dt);

    this.aiTime += dt;

    const frac = this.health / this.maxHealth;
    this.hpGroup.visible = frac < 0.999 && this.alive;
    if (this.hpGroup.visible) {
      this.hpFg.scale.x = Math.max(1.5 * frac, 0.05);
      this.hpFg.material.color.setHSL(0.28 * frac, 0.85, 0.52);
    }

    this.tickVisuals(dt);

    if (this.alive && this.cooldown <= 0 && dist < this.fireRange) {
      const turretWorld = wrapAngle(this.yaw + this.turretYaw);
      const aimError = Math.abs(wrapAngle(aimWorld - turretWorld));
      if (aimError < 0.1 && this.hasLineOfSight(obstacles, playerPos)) {
        this.cooldown = this.fireDelay * (0.85 + Math.random() * 0.4);
        this.recoil = 1;
        this.muzzleWorld(this._mPos, this._mDir);
        return { position: this._mPos, direction: this._mDir };
      }
    }

    return null;
  }

  hasLineOfSight(obstacles, target) {
    const ax = this.group.position.x;
    const az = this.group.position.z;
    const dx = target.x - ax;
    const dz = target.z - az;
    const lenSq = dx * dx + dz * dz || 1;

    for (const o of obstacles) {
      if (o.height < 1.2) continue;
      const t = THREE.MathUtils.clamp(((o.x - ax) * dx + (o.z - az) * dz) / lenSq, 0, 1);
      const cx = ax + dx * t - o.x;
      const cz = az + dz * t - o.z;
      const r = o.radius + 0.4;
      if (cx * cx + cz * cz < r * r) return false;
    }
    return true;
  }
}
