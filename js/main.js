import * as THREE from 'three';
import { createWorld } from './world.js';
import { PlayerTank, EnemyTank, dampAngle } from './tank.js';
import { BulletSystem } from './bullets.js';
import { Effects } from './effects.js';
import { AudioSys } from './audio.js';

/* ================================================================== */
/* DOM references                                                     */
/* ================================================================== */
const canvas = document.querySelector('#game');
const hpFill = document.querySelector('#hp-fill');
const hpText = document.querySelector('#hp-text');
const waveText = document.querySelector('#wave-text');
const scoreText = document.querySelector('#score-text');
const enemyText = document.querySelector('#enemy-text');
const crosshair = document.querySelector('#crosshair');
const hitmarker = document.querySelector('#hitmarker');
const banner = document.querySelector('#banner');
const damageFlashEl = document.querySelector('#damage-flash');
const startScreen = document.querySelector('#start-screen');
const pauseScreen = document.querySelector('#pause-screen');
const gameoverScreen = document.querySelector('#gameover-screen');
const finalScore = document.querySelector('#final-score');
const finalWave = document.querySelector('#final-wave');
const startBtn = document.querySelector('#start-btn');
const resumeBtn = document.querySelector('#resume-btn');
const restartBtn = document.querySelector('#restart-btn');

/* ================================================================== */
/* Renderer / scene                                                   */
/* ================================================================== */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 900);
camera.position.set(0, 10, 24);

const world = createWorld(scene, renderer);
const effects = new Effects(scene);
const audio = new AudioSys();
const player = new PlayerTank(scene);

/* ================================================================== */
/* Game state                                                         */
/* ================================================================== */
const state = {
  mode: 'menu',
  score: 0,
  wave: 1,
  waveTimer: 0,
  enemies: [],
  orbitTime: 0,
};

let shakeAmount = 0;
let damageFlash = 0;
let fireHeld = false;
let bannerTimer = 0;
let hitmarkerTimer = 0;

const keys = new Set();
const mouseNDC = new THREE.Vector2(0, -0.15);
const aimPoint = new THREE.Vector3(0, 0, 30);
let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight / 2;

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();

const ENEMY_PALETTES = [
  { hullColor: 0x8a7150, turretColor: 0x77603f, accentColor: 0x4a3b26, lampColor: 0xff7a4a },
  { hullColor: 0x757c78, turretColor: 0x636a66, accentColor: 0x3c4340, lampColor: 0xff7a4a },
  { hullColor: 0x835a48, turretColor: 0x6f4b3b, accentColor: 0x452e24, lampColor: 0xff7a4a },
  { hullColor: 0x66644f, turretColor: 0x56543f, accentColor: 0x35331f, lampColor: 0xff7a4a },
];

/* ================================================================== */
/* Bullets                                                            */
/* ================================================================== */
const bullets = new BulletSystem(scene, {
  onHitTank(tank, damage, bullet) {
    if (!tank.alive) return;
    tank.takeDamage(damage);

    if (tank === player) {
      damageFlash = Math.max(damageFlash, 0.9);
      shakeNow(0.7);
      audio.hit();
      if (tank.health <= 0) playerDestroyed();
    } else {
      effects.impact(bullet.pos, 0xffe2a8);
      showHitmarker();
      audio.hit();
      if (tank.health <= 0) enemyDestroyed(tank);
    }
  },
  onImpact(pos, bullet) {
    effects.impact(pos, bullet.owner === 'player' ? 0xffd9a0 : 0xff9a6a);
  },
});

/* ================================================================== */
/* Helpers                                                            */
/* ================================================================== */
function shakeNow(value) {
  shakeAmount = Math.min(1.6, Math.max(shakeAmount, value));
}

function showBanner(title, sub = '', duration = 2.2) {
  banner.innerHTML = `<div class="banner-title">${title}</div>${sub ? `<div class="banner-sub">${sub}</div>` : ''}`;
  banner.classList.remove('show');
  void banner.offsetWidth;
  banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => banner.classList.remove('show'), duration * 1000);
}

function showHitmarker() {
  hitmarker.style.left = `${pointerX}px`;
  hitmarker.style.top = `${pointerY}px`;
  hitmarker.classList.remove('show');
  void hitmarker.offsetWidth;
  hitmarker.classList.add('show');
  clearTimeout(hitmarkerTimer);
  hitmarkerTimer = window.setTimeout(() => hitmarker.classList.remove('show'), 220);
}

function updateHUD() {
  const frac = THREE.MathUtils.clamp(player.health / player.maxHealth, 0, 1);
  hpFill.style.width = `${frac * 100}%`;
  hpText.textContent = Math.ceil(player.health);

  hpFill.style.background =
    frac > 0.6
      ? 'linear-gradient(90deg,#7bc24a,#c3e35e)'
      : frac > 0.3
        ? 'linear-gradient(90deg,#d9a331,#ffd465)'
        : 'linear-gradient(90deg,#d63c26,#ff7d5c)';

  scoreText.textContent = String(state.score).padStart(4, '0');
  waveText.textContent = String(state.wave || 1).padStart(2, '0');
  enemyText.textContent = String(state.enemies.length);
}

/* ================================================================== */
/* Enemies / waves                                                    */
/* ================================================================== */
function findSpawnPoint() {
  const p = player.position;

  for (let attempt = 0; attempt < 60; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 30 + Math.random() * 18;
    const x = p.x + Math.cos(angle) * dist;
    const z = p.z + Math.sin(angle) * dist;

    if (Math.abs(x) > world.bounds - 6 || Math.abs(z) > world.bounds - 6) continue;

    let ok = true;
    for (const o of world.obstacles) {
      if (Math.hypot(x - o.x, z - o.z) < o.radius + 4) {
        ok = false;
        break;
      }
    }
    if (ok) return new THREE.Vector3(x, 0, z);
  }

  const limit = world.bounds - 8;
  return new THREE.Vector3((Math.random() * 2 - 1) * limit, 0, (Math.random() * 2 - 1) * limit);
}

function spawnEnemies(count) {
  for (let i = 0; i < count; i++) {
    const palette = ENEMY_PALETTES[(Math.random() * ENEMY_PALETTES.length) | 0];
    const enemy = new EnemyTank(scene, palette);
    const pos = findSpawnPoint();

    enemy.group.position.copy(pos);
    enemy.yaw = Math.atan2(player.position.x - pos.x, player.position.z - pos.z);
    enemy.group.rotation.y = enemy.yaw;
    enemy.aiTime = Math.random() * 10;

    state.enemies.push(enemy);
    effects.spawn(pos);
  }
}

function nextWave() {
  state.wave++;
  const count = Math.min(2 + (state.wave - 1), 8);
  spawnEnemies(count);
  showBanner(`LÀN SÓNG ${String(state.wave).padStart(2, '0')}`, `${count} XE TĂNG ĐỊCH TIẾP CẬN`, 2.4);
}

function updateWaves(dt) {
  if (state.enemies.length > 0) return;

  if (state.waveTimer > 0) {
    state.waveTimer -= dt;
    if (state.waveTimer <= 0) nextWave();
  } else {
    state.waveTimer = 2.8;
    player.heal(15);
    showBanner('KHU VỰC AN TOÀN', `+15 GIÁP · LÀN SÓNG ${state.wave + 1} SẮP TỚI`, 2.2);
  }
}

function clearEnemies() {
  for (const enemy of state.enemies) enemy.dispose();
  state.enemies.length = 0;
}

function enemyDestroyed(enemy) {
  enemy.alive = false;

  const index = state.enemies.indexOf(enemy);
  if (index >= 0) state.enemies.splice(index, 1);

  const explosionPos = enemy.position.clone();
  explosionPos.y = 1.2;

  effects.explosion(explosionPos, 1.35);
  audio.explosion(enemy.position.distanceTo(player.position) < 25);
  shakeNow(0.55);

  state.score += 100;
  enemy.dispose();
}

function playerDestroyed() {
  player.alive = false;
  state.mode = 'gameover';
  fireHeld = false;
  document.body.classList.remove('playing');

  const explosionPos = player.position.clone();
  explosionPos.y = 1.2;

  effects.explosion(explosionPos, 2.2);
  audio.explosion(true);
  shakeNow(1.6);

  window.setTimeout(() => {
    player.group.visible = false;
    if (state.mode === 'gameover') {
      finalScore.textContent = String(state.score);
      finalWave.textContent = String(state.wave);
      gameoverScreen.classList.remove('hidden');
    }
  }, 900);
}

/* ================================================================== */
/* Firing                                                             */
/* ================================================================== */
function firePlayerShot(shot) {
  bullets.spawn({
    position: shot.position,
    direction: shot.direction,
    speed: 90,
    damage: player.damage,
    owner: 'player',
    color: 0xffd36b,
  });

  effects.muzzle(shot.position, shot.direction);
  audio.shoot(true);
  shakeNow(0.3);

  crosshair.classList.add('fire');
  window.setTimeout(() => crosshair.classList.remove('fire'), 90);
}

function fireEnemyShot(enemy, shot) {
  const dir = shot.direction.clone();
  dir.x += (Math.random() - 0.5) * 0.07;
  dir.y += (Math.random() - 0.5) * 0.035;
  dir.z += (Math.random() - 0.5) * 0.07;
  dir.normalize();

  bullets.spawn({
    position: shot.position,
    direction: dir,
    speed: 46,
    damage: enemy.damage,
    owner: 'enemy',
    color: 0xff7a4a,
  });

  effects.muzzle(shot.position, dir);
  audio.shoot(false);
}

/* ================================================================== */
/* Camera                                                             */
/* ================================================================== */
const camState = {
  yaw: 0,
  pos: new THREE.Vector3(),
  look: new THREE.Vector3(),
};

const camTmpA = new THREE.Vector3();
const camTmpB = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function resetCamera() {
  camState.yaw = player.yaw;
  const offset = camTmpA.set(0, 8.2, -13.2).applyAxisAngle(UP, camState.yaw);
  camState.pos.copy(player.position).add(offset);
  camera.position.copy(camState.pos);

  camState.look.copy(player.position);
  camState.look.y = 2;
  camera.lookAt(camState.look);

  aimPoint.copy(player.position).add(camTmpB.set(0, 0, 30));
}

function applyShake(dt) {
  if (shakeAmount <= 0.001) return;
  const s = shakeAmount * 0.45;
  camera.position.x += (Math.random() - 0.5) * s;
  camera.position.y += (Math.random() - 0.5) * s * 0.7;
  camera.position.z += (Math.random() - 0.5) * s;
  shakeAmount = Math.max(0, shakeAmount - dt * 3.5);
}

function updateCamera(dt) {
  camState.yaw = dampAngle(camState.yaw, player.yaw, 4.2, dt);

  const offset = camTmpA.set(0, 8.2, -13.2).applyAxisAngle(UP, camState.yaw);
  const desired = camTmpB.copy(player.position).add(offset);
  camState.pos.lerp(desired, 1 - Math.exp(-5 * dt));
  camera.position.copy(camState.pos);

  const fx = Math.sin(camState.yaw);
  const fz = Math.cos(camState.yaw);
  const lookTarget = camTmpA.copy(player.position);
  lookTarget.x += fx * 7;
  lookTarget.z += fz * 7;
  lookTarget.y = 1.9;

  camState.look.lerp(lookTarget, 1 - Math.exp(-8 * dt));
  camera.lookAt(camState.look);

  applyShake(dt);
}

function updateMenuCamera(dt) {
  state.orbitTime += dt * 0.25;
  const radius = 24;
  camera.position.set(Math.sin(state.orbitTime) * radius, 10, Math.cos(state.orbitTime) * radius);
  camera.lookAt(0, 1.8, 0);

  if (shakeAmount > 0) shakeAmount = Math.max(0, shakeAmount - dt * 3);
}

function updateGameOverCamera(dt) {
  state.orbitTime += dt * 0.18;
  const radius = 22;
  const center = player.position;
  camera.position.set(
    center.x + Math.sin(state.orbitTime) * radius,
    13,
    center.z + Math.cos(state.orbitTime) * radius
  );
  camera.lookAt(center.x, 1, center.z);

  applyShake(dt);
}

function followSun() {
  world.sun.position.set(player.position.x + 45, 75, player.position.z + 32);
  world.sun.target.position.set(player.position.x, 0, player.position.z);
  world.sun.target.updateMatrixWorld();
}

/* ================================================================== */
/* Aim                                                                */
/* ================================================================== */
function updateAim() {
  raycaster.setFromCamera(mouseNDC, camera);
  if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
    if (hitPoint.distanceToSquared(player.position) < 120 * 120) {
      aimPoint.copy(hitPoint);
    }
  }
}

/* ================================================================== */
/* Controls                                                           */
/* ================================================================== */
function readControls() {
  const forward =
    (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
    (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);

  const turn =
    (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
    (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

  return { forward, turn, fire: fireHeld || keys.has('Space') };
}

window.addEventListener('keydown', (event) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.repeat) return;

  keys.add(event.code);

  if (event.code === 'KeyP' || event.code === 'Escape') togglePause();

  if (event.code === 'KeyM') {
    audio.init();
    const muted = audio.toggleMute();
    showBanner(muted ? 'ÂM THANH: TẮT' : 'ÂM THANH: BẬT', '', 1.1);
  }

  if (event.code === 'Enter') {
    if (state.mode === 'menu') startGame();
    else if (state.mode === 'gameover') restartGame();
  }
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  fireHeld = false;
  crosshair.classList.remove('fire');
});

window.addEventListener('mousemove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
  mouseNDC.set(
    (event.clientX / window.innerWidth) * 2 - 1,
    -(event.clientY / window.innerHeight) * 2 + 1
  );
  crosshair.style.left = `${event.clientX}px`;
  crosshair.style.top = `${event.clientY}px`;
});

window.addEventListener('mousedown', (event) => {
  audio.init();
  if (event.button === 0 && state.mode === 'playing') {
    fireHeld = true;
    crosshair.classList.add('fire');
  }
});

window.addEventListener('mouseup', (event) => {
  if (event.button === 0) {
    fireHeld = false;
    crosshair.classList.remove('fire');
  }
});

window.addEventListener('contextmenu', (event) => event.preventDefault());

/* ================================================================== */
/* Flow                                                               */
/* ================================================================== */
function startGame() {
  clearEnemies();
  bullets.clear();

  state.mode = 'playing';
  state.score = 0;
  state.wave = 0;
  state.waveTimer = 0;
  state.orbitTime = 0;

  player.reset();
  fireHeld = false;
  damageFlash = 0;
  shakeAmount = 0;
  damageFlashEl.style.opacity = '0';

  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');

  document.body.classList.add('playing');
  resetCamera();
  nextWave();
  audio.init();
  updateHUD();
}

function restartGame() {
  gameoverScreen.classList.add('hidden');
  startGame();
}

function togglePause() {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    fireHeld = false;
    keys.clear();
    crosshair.classList.remove('fire');
    pauseScreen.classList.remove('hidden');
    document.body.classList.remove('playing');
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    pauseScreen.classList.add('hidden');
    document.body.classList.add('playing');
  }
}

startBtn.addEventListener('click', () => {
  audio.init();
  startGame();
});

resumeBtn.addEventListener('click', () => {
  togglePause();
});

restartBtn.addEventListener('click', () => {
  audio.init();
  restartGame();
});

/* keep overlay button clicks from triggering shots */
for (const btn of [startBtn, resumeBtn, restartBtn]) {
  btn.addEventListener('mousedown', (event) => event.stopPropagation());
}

/* ================================================================== */
/* Main loop                                                          */
/* ================================================================== */
const clock = new THREE.Clock();

function update(dt) {
  switch (state.mode) {
    case 'playing': {
      updateAim();

      const controls = readControls();
      player.update(dt, controls, aimPoint, world.obstacles, world.bounds);

      if (controls.fire && player.alive) {
        const shot = player.fire();
        if (shot) firePlayerShot(shot);
      }

      for (const enemy of state.enemies.slice()) {
        if (!enemy.alive) continue;
        const shot = enemy.update(dt, player.position, world.obstacles, world.bounds, state.enemies);
        if (shot) fireEnemyShot(enemy, shot);
      }

      bullets.update(dt, player, state.enemies.slice(), world.obstacles);
      updateWaves(dt);
      updateCamera(dt);
      break;
    }

    case 'menu': {
      state.orbitTime += dt;
      player.turretYaw = Math.sin(state.orbitTime * 0.4) * 0.5;
      player.tickVisuals(dt);
      updateMenuCamera(dt);
      break;
    }

    case 'gameover': {
      updateGameOverCamera(dt);
      break;
    }

    case 'paused':
    default:
      break;
  }

  if (state.mode !== 'paused') {
    effects.update(dt);

    if (damageFlash > 0) {
      damageFlash = Math.max(0, damageFlash - dt * 1.8);
      damageFlashEl.style.opacity = String(damageFlash * 0.65);
    }
  }

  followSun();
  updateHUD();
  renderer.render(scene, camera);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateMenuCamera(0);
animate();
