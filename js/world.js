import * as THREE from 'three';

export const ARENA_SIZE = 130;

/* ------------------------------------------------------------------ */
/* Procedural textures                                                */
/* ------------------------------------------------------------------ */
function makeGroundTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#58633f');
  base.addColorStop(0.5, '#4d5736');
  base.addColorStop(1, '#5b6741');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 80; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 40 + Math.random() * 150;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, Math.random() > 0.5 ? 'rgba(98,110,66,0.3)' : 'rgba(54,62,36,0.34)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.2 + 0.4;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(28,34,18,0.45)' : 'rgba(140,150,100,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(36,40,24,0.22)';
  ctx.lineWidth = 12;
  for (let i = 0; i < 9; i++) {
    const y0 = Math.random() * size;
    const drift = (Math.random() - 0.5) * 120;
    ctx.beginPath();
    ctx.moveTo(-20, y0);
    ctx.bezierCurveTo(size * 0.33, y0 + drift, size * 0.66, y0 + drift * 0.4, size + 20, y0 + drift * 1.4);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(24, 24);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeDetailTexture(repeat = 30) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 9 + 1;
    const shade = 90 + Math.random() * 90;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.25)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = Math.random() * 255;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.16)`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 4;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Sky                                                                */
/* ------------------------------------------------------------------ */
function makeSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#4c7093') },
      bottomColor: { value: new THREE.Color('#cfd0bb') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos + vec3(0.0, 24.0, 0.0)).y;
        float t = pow(clamp(h, 0.0, 1.0), 0.72);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
}

function makeSky(radius = 480) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), makeSkyMaterial());
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Image-based lighting (procedural outdoor environment)              */
/* ------------------------------------------------------------------ */
function buildEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 12), makeSkyMaterial());
  envScene.add(envSky);

  const groundDisc = new THREE.Mesh(
    new THREE.CircleGeometry(150, 32),
    new THREE.MeshBasicMaterial({ color: 0x4e5939 })
  );
  groundDisc.rotation.x = -Math.PI / 2;
  groundDisc.position.y = -2;
  envScene.add(groundDisc);

  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(8, 16, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6, 4.4) })
  );
  sunDisc.position.set(55, 66, 30);
  envScene.add(sunDisc);

  const target = pmrem.fromScene(envScene, 0.03);
  scene.environment = target.texture;
  pmrem.dispose();
}

/* ------------------------------------------------------------------ */
/* World                                                              */
/* ------------------------------------------------------------------ */
export function createWorld(scene, renderer) {
  const bounds = ARENA_SIZE / 2 - 4;

  scene.background = new THREE.Color('#b9c2b2');
  scene.fog = new THREE.Fog('#b9c2b2', 110, 340);

  buildEnvironment(renderer, scene);

  scene.add(makeSky());

  const hemi = new THREE.HemisphereLight(0xbdd6ff, 0x3f4630, 0.35);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe7c2, 2.6);
  sun.position.set(45, 75, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -60;
  sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60;
  sun.shadow.camera.bottom = -60;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  /* ground */
  const detailTex = makeDetailTexture(36);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    new THREE.MeshStandardMaterial({
      map: makeGroundTexture(),
      roughness: 0.95,
      metalness: 0.02,
      bumpMap: detailTex,
      bumpScale: 0.22,
      roughnessMap: detailTex,
      envMapIntensity: 0.35,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /* ---------------- obstacles ---------------- */
  const obstacles = [];
  const placed = [];

  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c7a6a, roughness: 0.95, metalness: 0.05, flatShading: true });
  const crateGeo = new THREE.BoxGeometry(2, 2, 2);
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x6f5236, roughness: 0.9 });
  const barrelGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.5, 12);
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x7d3a2c, roughness: 0.72, metalness: 0.35 });
  const sandbagGeo = new THREE.BoxGeometry(2.4, 1.1, 1.4);
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x6d6650, roughness: 1 });

  let attempts = 0;
  while (obstacles.length < 32 && attempts < 900) {
    attempts++;
    const x = THREE.MathUtils.randFloatSpread(bounds * 1.82);
    const z = THREE.MathUtils.randFloatSpread(bounds * 1.82);

    if (Math.hypot(x, z) < 15) continue;

    let tooClose = false;
    for (const p of placed) {
      if (Math.hypot(x - p.x, z - p.z) < 7.5) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const roll = Math.random();
    let mesh;
    let radius;
    let height;

    if (roll < 0.42) {
      const scale = 1.4 + Math.random() * 2.1;
      const sy = scale * (0.7 + Math.random() * 0.7);
      mesh = new THREE.Mesh(rockGeo, rockMat);
      mesh.scale.set(scale * (0.85 + Math.random() * 0.5), sy, scale * (0.85 + Math.random() * 0.5));
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      mesh.position.set(x, sy * 0.5, z);
      radius = scale * 0.92;
      height = sy * 1.25;
    } else if (roll < 0.62) {
      const s = 1 + Math.random() * 0.65;
      mesh = new THREE.Mesh(crateGeo, crateMat);
      mesh.scale.setScalar(s);
      mesh.rotation.y = Math.random() * Math.PI;
      mesh.position.set(x, s, z);
      radius = s * 1.25;
      height = s * 2;
    } else if (roll < 0.8) {
      mesh = new THREE.Mesh(barrelGeo, barrelMat);
      mesh.position.set(x, 0.75, z);
      mesh.rotation.y = Math.random() * Math.PI;
      radius = 0.8;
      height = 1.5;
    } else {
      mesh = new THREE.Mesh(sandbagGeo, sandbagMat);
      mesh.position.set(x, 0.55, z);
      mesh.rotation.y = Math.random() * Math.PI;
      radius = 1.35;
      height = 1.1;
    }

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    obstacles.push({ mesh, x, z, radius, height });
    placed.push({ x, z });
  }

  /* ---------------- perimeter markers ---------------- */
  const postGeo = new THREE.BoxGeometry(2.4, 1.4, 1.4);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6e6b58, roughness: 0.9 });

  const addPost = (x, z, rot) => {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, 0.7, z);
    post.rotation.y = rot;
    post.castShadow = true;
    post.receiveShadow = true;
    scene.add(post);
  };

  const step = 13;
  for (let x = -bounds; x <= bounds; x += step) {
    addPost(x, -bounds - 4, Math.random() * 0.25);
    addPost(x, bounds + 4, Math.random() * 0.25);
  }
  for (let z = -bounds + step; z <= bounds - step; z += step) {
    addPost(-bounds - 4, z, Math.PI / 2 + Math.random() * 0.25);
    addPost(bounds + 4, z, Math.PI / 2 + Math.random() * 0.25);
  }

  /* ---------------- distant mountains & hills ---------------- */
  const mountainGeo = new THREE.ConeGeometry(1, 1, 7);
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x59665c, roughness: 1, flatShading: true });
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2 + Math.random() * 0.2;
    const dist = 235 + Math.random() * 110;
    const height = 22 + Math.random() * 34;
    const width = 55 + Math.random() * 60;
    const mountain = new THREE.Mesh(mountainGeo, mountainMat);
    mountain.position.set(Math.cos(angle) * dist, height / 2 - 6, Math.sin(angle) * dist);
    mountain.scale.set(width, height, width * 0.75);
    mountain.rotation.y = Math.random() * Math.PI;
    scene.add(mountain);
  }

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x55614a, roughness: 1, flatShading: true });
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
    const dist = 150 + Math.random() * 55;
    const height = 7 + Math.random() * 12;
    const width = 55 + Math.random() * 60;
    const hill = new THREE.Mesh(mountainGeo, hillMat);
    hill.position.set(Math.cos(angle) * dist, height / 2 - 3, Math.sin(angle) * dist);
    hill.scale.set(width, height, width * 0.8);
    hill.rotation.y = Math.random() * Math.PI;
    scene.add(hill);
  }

  /* ---------------- scattered vegetation & pebbles ---------------- */
  const dummy = new THREE.Object3D();

  const bushGeo = new THREE.IcosahedronGeometry(0.55, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x4a5530, roughness: 1, flatShading: true });
  const bushCount = 110;
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  bushes.castShadow = true;
  bushes.receiveShadow = true;
  for (let i = 0; i < bushCount; i++) {
    let x;
    let z;
    do {
      x = THREE.MathUtils.randFloatSpread(bounds * 2.1);
      z = THREE.MathUtils.randFloatSpread(bounds * 2.1);
    } while (Math.hypot(x, z) < 9);

    const s = 0.5 + Math.random() * 1.1;
    dummy.position.set(x, s * 0.18, z);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(s * (0.8 + Math.random() * 0.7), s * (0.5 + Math.random() * 0.5), s);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
  }
  scene.add(bushes);

  const pebbleGeo = new THREE.DodecahedronGeometry(0.22, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x777567, roughness: 0.95, flatShading: true });
  const pebbleCount = 90;
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbles.receiveShadow = true;
  for (let i = 0; i < pebbleCount; i++) {
    const x = THREE.MathUtils.randFloatSpread(bounds * 2);
    const z = THREE.MathUtils.randFloatSpread(bounds * 2);
    const s = 0.5 + Math.random() * 1.8;
    dummy.position.set(x, s * 0.1, z);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
  }
  scene.add(pebbles);

  return { obstacles, bounds, sun };
}
