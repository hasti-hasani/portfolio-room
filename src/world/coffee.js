import * as THREE from 'three';
import { canvasTex } from '../core/build.js';

let steam;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const projection = new THREE.Matrix4();
const frustum = new THREE.Frustum();

export function addCoffeeDetails(scene, coffee, glassY) {
  // The ring matches the 72 mm foot of the mug. Leave small gaps where the glass dried.
  const map = canvasTex(192, 192, ctx => {
    ctx.lineCap = 'round';
    function arc(x, y, radius, start, end, width, color) {
      ctx.beginPath();
      ctx.arc(x, y, radius, start, end);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    arc(96, 96, 68, 0, 6.29, 8, '#75888836');
    for (const [a, b, w] of [[0.1, 1.82, 5], [1.96, 2.8, 3], [2.86, 4.75, 6], [5.14, 6.23, 4]]) {
      arc(96, 97, 69, a, b, w, '#46505080');
      arc(96, 94, 68, a, b, w * .75, '#fffbeac9');
    }
    for (const [x, y, r] of [[34, 145, 5], [45, 151, 2], [151, 40, 3]]) {
      arc(x, y, r, 0, 6.29, 2, '#4e616280');
      arc(x, y, r, 3, 5, 2, '#ffffffcc');
    }
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(.1, .1),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  ring.position.set(coffee.x - .086, glassY + .0005, coffee.z + .065);
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 2;
  scene.add(ring);

  // One upright plane, facing the camera in azimuth, with two slowly curling wisps.
  steam = new THREE.Mesh(new THREE.PlaneGeometry(.15, .21), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { seconds: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float seconds;
      float plume(float phase, float offset) {
        float y = vUv.y;
        float t = 11. * y - seconds * 1.8 + phase;
        float x = vUv.x - .5 - offset - (.025 + .075*y)*sin(t) - .13*y*sin(.46*t + phase);
        float d = x / (.032 + .085*y);
        return exp(-d*d) * (.72 + .28*sin(t*.67));
      }
      void main() {
        float fade = smoothstep(0., .13, vUv.y) * (1. - smoothstep(.22, 1., vUv.y));
        gl_FragColor = vec4(.32, .112, .038, .52 * fade * (plume(0., -.069) + plume(2.2, .069)));
        #include <colorspace_fragment>
      }`,
  }));
  steam.material.forceSinglePass = true;
  steam.position.copy(coffee);
  steam.position.y += .105;
  steam.renderOrder = 3;
  scene.add(steam);
}

export function updateSteam(camera, seconds) {
  if (!steam) return false;
  steam.rotation.y = Math.atan2(camera.position.x - steam.position.x, camera.position.z - steam.position.z);
  if (motion.matches || steam.position.distanceToSquared(camera.position) > 12) return false;
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (!frustum.intersectsObject(steam)) return false;
  steam.material.uniforms.seconds.value = seconds;
  return true;
}
