import * as THREE from 'three';

const MAX_PARTICLES = 900;

function makeRadialTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const VERTEX_SHADER = /* glsl */ `
  attribute float aLife;
  attribute float aSize;
  attribute vec3 aColor;
  varying float vLife;
  varying vec3 vColor;

  void main() {
    vLife = aLife;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (420.0 / max(-mv.z, 0.001)) * (0.35 + 0.65 * aLife);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying float vLife;
  varying vec3 vColor;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float alpha = smoothstep(0.5, 0.05, d) * vLife;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

export class Effects {
  constructor(scene) {
    this.scene = scene;

    /* ---------------- particle pool ---------------- */
    this.slots = [];
    this.cursor = 0;

    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.colors = new Float32Array(MAX_PARTICLES * 3);
    this.lives = new Float32Array(MAX_PARTICLES);
    this.sizes = new Float32Array(MAX_PARTICLES);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.slots.push({
        p: new THREE.Vector3(0, -60, 0),
        v: new THREE.Vector3(),
        life: 0,
        max: 1,
        size: 1,
        drag: 0,
        gravity: 0,
        color: new THREE.Color(),
        active: false,
      });
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aLife', new THREE.BufferAttribute(this.lives, 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1000);

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
    this.geometry = geometry;

    /* ---------------- shockwave rings ---------------- */
    this.ringGeo = new THREE.RingGeometry(0.82, 1, 48);
    this.rings = [];
    for (let i = 0; i < 8; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffb060,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, ringMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 7;
      scene.add(mesh);
      this.rings.push({ mesh, mat: ringMat, active: false, t: 0, duration: 0.5, maxRadius: 5 });
    }

    /* ---------------- flash sprites ---------------- */
    this.flashTex = makeRadialTexture();
    this.flashes = [];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.flashTex,
        color: 0xffd8a0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 8;
      scene.add(sprite);
      this.flashes.push({ sprite, mat, active: false, t: 0, duration: 0.12, maxScale: 2 });
    }

    /* ---------------- pooled point lights ---------------- */
    this.lights = [];
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xffa040, 0, 30, 2);
      scene.add(light);
      this.lights.push({ light, t: 0, duration: 0, maxIntensity: 0 });
    }
  }

  _emit(pos, opts) {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;

    const theta = Math.random() * Math.PI * 2;
    const cosPhi = Math.random() * 2 - 1;
    const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
    const speed = opts.speedMin + Math.random() * (opts.speedMax - opts.speedMin);

    slot.p.copy(pos);
    slot.v.set(sinPhi * Math.cos(theta), cosPhi, sinPhi * Math.sin(theta)).multiplyScalar(speed);
    if (opts.up) slot.v.y += opts.up;

    slot.life = opts.lifeMin + Math.random() * (opts.lifeMax - opts.lifeMin);
    slot.max = slot.life;
    slot.size = opts.sizeMin + Math.random() * (opts.sizeMax - opts.sizeMin);
    slot.drag = opts.drag || 0;
    slot.gravity = opts.gravity || 0;
    slot.color.copy(opts.color);
    slot.color.offsetHSL((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.1);
    slot.active = true;
  }

  /* ---------------- public effects ---------------- */
  explosion(pos, power = 1) {
    const p = pos.clone();
    p.y = Math.max(p.y, 0.6);

    const fire = new THREE.Color(0xffa53a);
    const bright = new THREE.Color(0xfff0b0);
    const smoke = new THREE.Color(0x3a3a34);

    const fireCount = Math.round(34 * power);
    for (let i = 0; i < fireCount; i++) {
      this._emit(p, {
        speedMin: 3,
        speedMax: 15 * power,
        lifeMin: 0.35,
        lifeMax: 0.95,
        sizeMin: 0.5,
        sizeMax: 1.6,
        drag: 2.4,
        gravity: -14,
        up: 2.5,
        color: Math.random() < 0.3 ? bright : fire,
      });
    }

    const smokeCount = Math.round(18 * power);
    for (let i = 0; i < smokeCount; i++) {
      this._emit(p, {
        speedMin: 1,
        speedMax: 6 * power,
        lifeMin: 0.9,
        lifeMax: 1.9,
        sizeMin: 1.2,
        sizeMax: 2.8,
        drag: 1.2,
        gravity: 1.5,
        up: 1.2,
        color: smoke,
      });
    }

    this._ring(p.x, 0.12, p.z, 7 * power, 0xffc070, 0.5);
    this._flash(p, 0xffc070, 9 * power, 0.14);
    this._light(p, 0xffa050, 60 * power, 0.3);
  }

  muzzle(pos, dir) {
    const p = pos.clone();
    const color = new THREE.Color(0xffd27a);

    for (let i = 0; i < 8; i++) {
      this._emit(p, {
        speedMin: 5,
        speedMax: 16,
        lifeMin: 0.1,
        lifeMax: 0.25,
        sizeMin: 0.25,
        sizeMax: 0.7,
        drag: 2,
        gravity: -4,
        color,
      });
    }

    this._flash(p, 0xffd27a, 2.2, 0.08);
    this._light(p, 0xffb060, 18, 0.08);
  }

  impact(pos, color = 0xffc070) {
    const c = new THREE.Color(color);
    for (let i = 0; i < 8; i++) {
      this._emit(pos, {
        speedMin: 2,
        speedMax: 9,
        lifeMin: 0.15,
        lifeMax: 0.4,
        sizeMin: 0.15,
        sizeMax: 0.4,
        drag: 1.5,
        gravity: -16,
        up: 1,
        color: c,
      });
    }
    this._light(pos, c.getHex(), 8, 0.06);
  }

  spawn(pos) {
    const p = pos.clone();
    p.y = 0.15;
    const color = new THREE.Color(0xb9b49a);

    for (let i = 0; i < 22; i++) {
      this._emit(p, {
        speedMin: 4,
        speedMax: 14,
        lifeMin: 0.3,
        lifeMax: 0.8,
        sizeMin: 0.4,
        sizeMax: 1.2,
        drag: 2.5,
        gravity: -2,
        up: 2,
        color,
      });
    }

    this._ring(p.x, 0.12, p.z, 4, 0xcfe08a, 0.55);
  }

  /* ---------------- pools helpers ---------------- */
  _ring(x, y, z, radius, color, duration) {
    let ring = this.rings.find((r) => !r.active);
    if (!ring) ring = this.rings[0];

    ring.active = true;
    ring.t = 0;
    ring.duration = duration;
    ring.maxRadius = radius;
    ring.mesh.position.set(x, y, z);
    ring.mesh.visible = true;
    ring.mesh.scale.setScalar(0.01);
    ring.mat.color.setHex(color);
    ring.mat.opacity = 0.9;
  }

  _flash(pos, color, size, duration) {
    let flash = this.flashes.find((f) => !f.active);
    if (!flash) flash = this.flashes[0];

    flash.active = true;
    flash.t = 0;
    flash.duration = duration;
    flash.maxScale = size;
    flash.sprite.position.copy(pos);
    flash.sprite.visible = true;
    flash.sprite.scale.setScalar(size * 0.4);
    flash.mat.color.setHex(color);
    flash.mat.opacity = 1;
  }

  _light(pos, color, intensity, duration) {
    let entry = this.lights.find((l) => l.duration <= 0);
    if (!entry) entry = this.lights[0];

    entry.light.position.copy(pos);
    entry.light.color.setHex(color);
    entry.light.intensity = intensity;
    entry.duration = duration;
    entry.maxIntensity = intensity;
    entry.t = 0;
  }

  /* ---------------- per-frame update ---------------- */
  update(dt) {
    let i = 0;
    for (const slot of this.slots) {
      if (slot.active) {
        slot.life -= dt;

        if (slot.life <= 0) {
          slot.active = false;
          this.lives[i] = 0;
          this.sizes[i] = 0;
          this.positions[i * 3 + 1] = -80;
        } else {
          const damping = Math.max(0, 1 - slot.drag * dt);
          slot.v.multiplyScalar(damping);
          slot.v.y += slot.gravity * dt;
          slot.p.addScaledVector(slot.v, dt);

          if (slot.p.y < 0.06) {
            slot.p.y = 0.06;
            slot.v.y *= -0.35;
            slot.v.x *= 0.75;
            slot.v.z *= 0.75;
          }

          const t = slot.life / slot.max;
          this.positions[i * 3] = slot.p.x;
          this.positions[i * 3 + 1] = slot.p.y;
          this.positions[i * 3 + 2] = slot.p.z;
          this.colors[i * 3] = slot.color.r;
          this.colors[i * 3 + 1] = slot.color.g;
          this.colors[i * 3 + 2] = slot.color.b;
          this.lives[i] = t;
          this.sizes[i] = slot.size;
        }
      }
      i++;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aLife.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;

    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.t += dt;
      const k = ring.t / ring.duration;
      if (k >= 1) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      ring.mesh.scale.setScalar(0.4 + k * ring.maxRadius);
      ring.mat.opacity = (1 - k) * 0.85;
    }

    for (const flash of this.flashes) {
      if (!flash.active) continue;
      flash.t += dt;
      const k = flash.t / flash.duration;
      if (k >= 1) {
        flash.active = false;
        flash.sprite.visible = false;
        continue;
      }
      flash.sprite.scale.setScalar(flash.maxScale * (0.4 + k * 0.9));
      flash.mat.opacity = 1 - k;
    }

    for (const entry of this.lights) {
      if (entry.duration <= 0) continue;
      entry.t += dt;
      const k = Math.min(entry.t / entry.duration, 1);
      entry.light.intensity = entry.maxIntensity * (1 - k) * (1 - k);
      if (k >= 1) {
        entry.duration = 0;
        entry.light.intensity = 0;
      }
    }
  }
}
