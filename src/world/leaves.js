import * as THREE from 'three';
import { Z, T, WIN } from '../config.js';
import { scene, camera } from '../core/renderer.js';
import { state } from '../core/state.js';
import { playWindGust } from '../systems/audio.js';
import { invalidate } from '../core/frame.js';

const between = THREE.MathUtils.randFloat;
const colors = [0xe47c36, 0xc85929, 0xda6931, 0xcb702e].map(value => new THREE.Color(value));
const leaves = [];
const capacity = 64;
const pose = new THREE.Object3D();
const frustum = new THREE.Frustum();
const viewProjection = new THREE.Matrix4();
const windowBounds = new THREE.Box3(
  new THREE.Vector3(WIN.x0, WIN.y0, -Z - T),
  new THREE.Vector3(WIN.x1, WIN.y1, -Z)
);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let batch;
let nextFall = .6;
let nextGust = between(4, 7);
let gustAge = Infinity;
let direction = 1;
const duration = 3.6;

export function buildLeaves() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.035);
  shape.quadraticCurveTo(-0.027, -0.006, -0.004, 0.034);
  shape.quadraticCurveTo(0.026, 0.005, 0, -0.035);
  // All the leaves share one draw call, even during a gust.
  batch = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape, 6),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), capacity);
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  batch.count = 0;
  batch.frustumCulled = false;
  batch.userData.noPick = true;
  batch.visible = false;
  scene.add(batch);
}

function spawn(wind) {
  const fromLeft = wind >= 0;
  const offset = wind ? between(-.65, 1.15) : between(.1, .85);
  leaves.push({
    x: fromLeft ? WIN.x0 + offset : WIN.x1 - offset,
    y: WIN.y1 + between(.12, .36),
    z: -Z - T / 2 - between(.22, .48),
    speed: between(.42, .62) + Math.abs(wind) * .32,
    wave: between(0, 2 * Math.PI),
    swing: between(2, 3.2),
    drift: between(.035, .11),
    response: between(.65, 1.25),
    scale: between(.78, 1.22),
    color: colors[THREE.MathUtils.randInt(0, colors.length - 1)],
  });
}

export function updateLeaves(dt) {
  nextGust -= dt;
  if (nextGust <= 0) {
    direction = Math.random() < .5 ? -1 : 1;
    gustAge = 0;
    nextGust = between(8, 13);
    if (!reducedMotion.matches && state.mode === 'play' && !state.panel && !document.hidden) {
      playWindGust(duration);
    }
    nextFall = 0;
  }
  gustAge += dt;
  const strength = !reducedMotion.matches && gustAge < duration
    ? Math.sin(Math.PI * gustAge / duration) : 0;
  const wind = direction * strength;
  nextFall -= dt;
  if (nextFall <= 0 && leaves.length < capacity) {
    spawn(wind);
    nextFall = strength > 0 ? between(.045, .078) : between(1.7, 3.9);
  }
  const previous = batch.count;
  if (!leaves.length && !previous) return;
  let count = 0;
  for (const leaf of leaves) {
    leaf.wave += dt * leaf.swing * (1 + strength);
    leaf.x += dt * (leaf.drift + .69 * wind * leaf.response);
    leaf.y -= dt * (leaf.speed + .14 * strength);
    if (leaf.y < WIN.y0 - .65) continue;
    const wave = leaf.wave;
    pose.position.set(leaf.x + .12 * Math.sin(wave),
      leaf.y + .025 * Math.sin(2 * wave), leaf.z + .045 * Math.cos(wave));
    pose.rotation.set(.35 * Math.cos(wave), wave * .8, .65 * Math.sin(wave) + wind * .55);
    pose.scale.setScalar(leaf.scale);
    pose.updateMatrix();
    batch.setMatrixAt(count, pose.matrix);
    batch.setColorAt(count, leaf.color);
    leaves[count++] = leaf;
  }
  leaves.length = batch.count = count;
  batch.instanceMatrix.needsUpdate = true;
  if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const visible = count > 0 && frustum.intersectsBox(windowBounds);
  if (visible || batch.visible) invalidate();
  batch.visible = visible;
}
