import * as THREE from 'three';
import { Z, T, WIN } from '../config.js';
import { scene, camera } from '../core/renderer.js';
import { invalidate } from '../core/frame.js';

const leaves = [];
const frustum = new THREE.Frustum();
const viewProjection = new THREE.Matrix4();
const between = THREE.MathUtils.randFloat;
let nextFall = 0.6;

export function buildLeaves() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.035);
  shape.quadraticCurveTo(-0.027, -0.006, -0.004, 0.034);
  shape.quadraticCurveTo(0.026, 0.005, 0, -0.035);
  const geometry = new THREE.ShapeGeometry(shape, 6);
  for (const color of [0xe47c36, 0xc85929, 0xda6931, 0xcb702e]) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    mesh.visible = false;
    mesh.userData.noPick = true;
    scene.add(mesh);
    leaves.push({ mesh });
  }
}

export function updateLeaves(dt) {
  nextFall -= dt;
  if (nextFall <= 0) {
    const leaf = leaves.find(({ mesh }) => !mesh.visible);
    if (leaf) {
      Object.assign(leaf, {
        age: 0, x: between(WIN.x0 + 0.1, WIN.x0 + 0.85),
        z: -Z - T / 2 - between(0.22, 0.48),
        speed: between(0.42, 0.62), phase: between(0, 2 * Math.PI),
        swing: between(2, 3.2), drift: between(0.035, 0.11),
      });
      leaf.mesh.scale.setScalar(between(0.8, 1.15));
      leaf.mesh.visible = true;
      nextFall = between(1.7, 3.9);
    }
  }
  if (!leaves.some(({ mesh }) => mesh.visible)) return;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const leaf of leaves) {
    const { mesh } = leaf;
    if (!mesh.visible) continue;
    leaf.age += dt;
    const wave = leaf.phase + leaf.age * leaf.swing;
    mesh.position.set(leaf.x + leaf.age * leaf.drift + 0.12 * Math.sin(wave),
      WIN.y1 + 0.22 - leaf.age * leaf.speed + 0.025 * Math.sin(2 * wave),
      leaf.z + 0.045 * Math.cos(wave));
    mesh.rotation.set(0.35 * Math.cos(wave), wave * 0.8, 0.65 * Math.sin(wave));
    if (mesh.position.y < WIN.y0 - 0.65) mesh.visible = false;
    mesh.updateMatrixWorld();
    if (frustum.intersectsObject(mesh)) invalidate();
  }
}
