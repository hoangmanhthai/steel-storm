import * as THREE from 'three';

function makeGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* squared distance from a point to a segment */
function distSqPointSegment(px, py, pz, ax, ay, az, bx, by, bz) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = abLenSq > 0 ? (apx * abx + apy * aby + apz * abz) / abLenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return dx * dx + dy * dy + dz * dz;
}

export class BulletSystem {
  constructor(scene, callbacks) {
    this.scene = scene;
    this.cb = callbacks;

    this.bullets = [];
    this.pool = [];
    this.geometry = new THREE.BoxGeometry(0.09, 0.09, 1.4);
    this.glowTex = makeGlowTexture();
    this.zAxis = new THREE.Vector3(0, 0, 1);
    this.prevPos = new THREE.Vector3();
    this.dirTmp = new THREE.Vector3();
  }

  _create() {
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;

    const glowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(1.15, 1.15, 1);
    mesh.add(glow);

    this.scene.add(mesh);

    return {
      mesh,
      material,
      glowMat,
      glow,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      damage: 0,
      owner: 'player',
    };
  }

  spawn({ position, direction, speed, damage, owner, color }) {
    const bullet = this.pool.pop() || this._create();

    const dir = this.dirTmp.copy(direction).normalize();

    bullet.pos.copy(position);
    bullet.vel.copy(dir).multiplyScalar(speed);
    bullet.life = 4;
    bullet.damage = damage;
    bullet.owner = owner;

    bullet.material.color.setHex(color);
    bullet.glowMat.color.setHex(color);

    bullet.mesh.position.copy(bullet.pos);
    bullet.mesh.quaternion.setFromUnitVectors(this.zAxis, dir);
    bullet.mesh.visible = true;

    this.bullets.push(bullet);
  }

  update(dt, player, enemies, obstacles) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];

      bullet.life -= dt;
      if (bullet.life <= 0) {
        this._release(i);
        continue;
      }

      this.prevPos.copy(bullet.pos);
      bullet.pos.addScaledVector(bullet.vel, dt);
      bullet.mesh.position.copy(bullet.pos);

      /* ground */
      if (bullet.pos.y <= 0.04) {
        bullet.pos.y = 0.04;
        this.cb.onImpact(bullet.pos, bullet);
        this._release(i);
        continue;
      }

      /* obstacles */
      let hitObstacle = false;
      for (const o of obstacles) {
        const dx = bullet.pos.x - o.x;
        const dz = bullet.pos.z - o.z;
        const r = o.radius + 0.15;
        if (dx * dx + dz * dz < r * r && bullet.pos.y < o.height) {
          hitObstacle = true;
          break;
        }
      }
      if (hitObstacle) {
        this.cb.onImpact(bullet.pos, bullet);
        this._release(i);
        continue;
      }

      /* tanks */
      if (bullet.owner === 'player') {
        let hit = false;
        for (const enemy of enemies) {
          if (!enemy.alive) continue;
          if (this._segmentHitsTank(bullet, enemy)) {
            this.cb.onHitTank(enemy, bullet.damage, bullet);
            this._release(i);
            hit = true;
            break;
          }
        }
        if (hit) continue;
      } else if (player.alive && this._segmentHitsTank(bullet, player)) {
        this.cb.onHitTank(player, bullet.damage, bullet);
        this._release(i);
        continue;
      }
    }
  }

  _segmentHitsTank(bullet, tank) {
    const p = tank.position;
    const cy = p.y + 1.35;
    const r = 1.85;
    const d2 = distSqPointSegment(
      p.x, cy, p.z,
      this.prevPos.x, this.prevPos.y, this.prevPos.z,
      bullet.pos.x, bullet.pos.y, bullet.pos.z
    );
    return d2 < r * r;
  }

  _release(index) {
    const bullet = this.bullets[index];
    bullet.mesh.visible = false;
    this.bullets.splice(index, 1);
    this.pool.push(bullet);
  }

  clear() {
    for (const bullet of this.bullets) {
      bullet.mesh.visible = false;
      this.pool.push(bullet);
    }
    this.bullets.length = 0;
  }
}
