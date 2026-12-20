import * as THREE from 'three';
import { scene, renderer, camera } from '../core/renderer.js';
import { invalidate } from '../core/frame.js';

import { lights, samples, lightPhase, orbitSpeed, trailStrength } from '../lightSettings.js';
const positions = new Float32Array(lights * samples * 3);
const strengths = new Float32Array(lights * samples);
for (let i = 0; i < strengths.length; i++) strengths[i] = trailStrength(i % samples);
const geometry = new THREE.BufferGeometry();
const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
geometry.setAttribute('position', position);
geometry.setAttribute('strength', new THREE.BufferAttribute(strengths, 1));
const material = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { pixelScale: { value: 1 } },
  vertexShader: `
    attribute float strength;
    varying float glow;
    uniform float pixelScale;
    void main() {
      glow = strength;
      vec4 view = modelViewMatrix * vec4(position, 1.);
      gl_Position = projectionMatrix * view;
      gl_PointSize = clamp(pixelScale * (.002 + .011 * strength * strength) / max(.1, -view.z), 1., 14.);
    }`,
  fragmentShader: `
    varying float glow;
    void main() {
      float r = length(gl_PointCoord - .5) * 2.;
      float halo = pow(max(0., 1. - r), 2.);
      vec3 color = mix(vec3(1., .48, .16), vec3(1., .96, .77), halo * glow);
      gl_FragColor = vec4(color, halo * glow * glow);
      #include <colorspace_fragment>
    }`,
});
const motes = new THREE.Points(geometry, material);
motes.frustumCulled = false;
motes.userData.noPick = true;
scene.add(motes);
let elapsed = 0;
let remaining = 0;
const center = new THREE.Vector3();
const front = new THREE.Vector3();
const across = new THREE.Vector3();
const goal = new THREE.Vector3();
let radius, height;
export function gatherFairies(item) {
  const box = new THREE.Box3().setFromObject(item.group);
  box.getCenter(center);
  const size = box.getSize(new THREE.Vector3());
  front.set(item.view.x - center.x, 0, item.view.z - center.z).normalize();
  across.set(front.z, 0, -front.x);
  const extent = axis => (Math.abs(axis.x) * size.x + Math.abs(axis.z) * size.z) / 2;
  center.addScaledVector(front, extent(front) + 0.07);
  radius = THREE.MathUtils.clamp(extent(across) + 0.05, 0.12, 0.75);
  height = THREE.MathUtils.clamp(size.y * 0.36, 0.08, 0.55);
  remaining = 12;
}

const trails = Array.from({ length: lights }, () =>
  Array.from({ length: samples }, () => new THREE.Vector3()));
const frustum = new THREE.Frustum();
const viewProjection = new THREE.Matrix4();
const glowBounds = new THREE.Sphere(new THREE.Vector3(), 0.03);
let refreshTime = 0;
let initialized = false;
export function updateFloatingLights(dt) {
  elapsed += dt;
  refreshTime += dt;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let inView = false;
  remaining = Math.max(0, remaining - dt);
  material.uniforms.pixelScale.value = renderer.domElement.height;
  for (let i = 0; i < lights; i++) {
    const phase = lightPhase(i);
    if (remaining > 0) {
      const angle = elapsed * orbitSpeed(i) + phase;
      goal.copy(center).addScaledVector(across, radius * Math.cos(angle))
        .addScaledVector(front, 0.04 * Math.sin(angle * 2));
      goal.y += height * Math.sin(angle);
    } else {
      goal.set(1.6 * Math.cos(phase) + 0.34 * Math.sin(elapsed * 0.41 + phase),
        1.55 + 0.54 * Math.sin(elapsed * 0.53 + phase),
        1.25 * Math.sin(phase) + 0.32 * Math.cos(elapsed * 0.47 + phase));
    }
    const trail = trails[i];
    for (let j = 0; j < samples; j++) {
      const next = j ? trail[j - 1] : goal;
      if (initialized) trail[j].lerp(next, 1 - Math.exp(-dt * (j ? 42 : 2.8)));
      else trail[j].copy(next);
      if (!inView) {
        glowBounds.center.copy(trail[j]);
        inView = frustum.intersectsSphere(glowBounds);
      }
      position.setXYZ(i * samples + j, trail[j].x, trail[j].y, trail[j].z);
    }
  }
  initialized = true;
  position.needsUpdate = true;
  if (inView !== motes.visible || (inView && refreshTime >= 1 / 30)) {
    invalidate();
    refreshTime = 0;
  }
  motes.visible = inView;
}
