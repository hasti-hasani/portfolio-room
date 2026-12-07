// The 3D garment viewer inside the panel: a CLO3D .glb (or a stand-in dress) turning slowly, drag to rotate.
// Its code (orbit controls, glTF loader) is downloaded only the first time someone opens it.
import * as THREE from 'three';
import dracoScript from 'three/addons/libs/draco/gltf/draco_decoder.js?url';
import dracoWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import dracoWrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import { h } from '../util.js';
import { C } from '../config.js';
import { dressGeometry } from '../world/rack.js';

const viewers = new Map();
let dracoLoader;
const dracoFiles = {
  'draco_decoder.js': dracoScript,
  'draco_decoder.wasm': dracoWasm,
  'draco_wasm_wrapper.js': dracoWrapper,
};

function placeholderDress(item) {
  return new THREE.Mesh(dressGeometry(item.length, item.flare), new THREE.MeshStandardMaterial({ color: item.color || '#e8b9b5', roughness: 0.7, side: THREE.DoubleSide }));
}

export function wearGarment(target, item) {
  const v = viewers.get(target);
  if (!v) return;
  v.garment = item;
  if (!v.characterHeight) return;
  if (v.dress) {
    v.dress.removeFromParent();
    disposeModel(v.dress);
  }

  // Tailored to the base character, in fractions of her height. Width and
  // depth are independent so the bust does not inherit the width of the arms.
  const height = v.characterHeight;
  const hem = 0.75 - item.length * 0.42;
  const profile = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.127 + 0.055 * item.flare, hem, 0.089 + 0.026 * item.flare),
    new THREE.Vector3(0.114 + 0.025 * item.flare, THREE.MathUtils.lerp(hem, 0.54, 0.55), 0.089),
    new THREE.Vector3(0.113, 0.54, 0.087),
    new THREE.Vector3(0.092, 0.60, 0.075),
    new THREE.Vector3(0.083, 0.64, 0.073),
    new THREE.Vector3(0.097, 0.70, 0.088),
    new THREE.Vector3(0.100, 0.755, 0.082),
  ]);

  const geometry = new THREE.PlaneGeometry(1, 1, 96, 64);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const sections = profile.getPoints(64);
  for (let i = 0; i < position.count; i++) {
    const section = sections[Math.round(uv.getY(i) * 64)];
    const angle = uv.getX(i) * Math.PI * 2;
    const x = Math.sin(angle), z = Math.cos(angle);
    const skirt = THREE.MathUtils.smoothstep(0.54 - section.y, 0, 0.54 - hem);
    const pleat = (0.0045 * Math.cos(angle * 10) + 0.002 * Math.sin(angle * 17)) * skirt;
    const neckline = Math.pow(THREE.MathUtils.smoothstep(section.y, 0.70, 0.755), 2)
      * (0.013 * z * z + 0.006 * z);
    position.setXYZ(i,
      x * (section.x + pleat) * height,
      (section.y - 0.5 - neckline + 0.002 * skirt * Math.cos(angle * 10)) * height,
      z * (section.z + pleat) * height);
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.85, side: THREE.DoubleSide });
  v.dress = new THREE.Mesh(geometry, material);
  v.scene.add(v.dress);
}

export function twirlViewer(target, reducedMotion) {
  const viewer = viewers.get(target);
  if (!viewer?.model || !viewer.controls.enabled || viewer.twirl) return;
  const { controls } = viewer;
  controls.update();
  viewer.twirl = { angle: controls.getAzimuthalAngle(), started: performance.now(), reducedMotion };
}

export function openViewer(item, target, { character = false, rotating = true } = {}) {
  if (viewers.get(target)?.item === item) return;
  disposeViewer(target);
  const msg = h('div', { class: 'msg', role: 'status' }, item.model ? 'Loading model…' : '');
  const el = h('div', { class: 'viewer' }, msg);
  target.append(el);
  const v = { el, item, rotating, raf: 0 };
  viewers.set(target, v);
  const active = () => viewers.get(target) === v;

  Promise.all([import('three/addons/controls/OrbitControls.js'), import('three/addons/loaders/GLTFLoader.js')]).then(async ([{ OrbitControls }, { GLTFLoader }]) => {
    if (!active()) return;
    const r = v.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    el.prepend(r.domElement);
    const s = v.scene = new THREE.Scene();
    s.add(new THREE.HemisphereLight(0xffffff, 0xe8d5cc, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2);
    key.position.set(2, 3, 2);
    s.add(key);
    const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    cam.position.set(character ? 0.48 : 0.18, character ? 0.12 : 0.04, 1);
    const controls = v.controls = new OrbitControls(cam, r.domElement);
    controls.enableDamping = true;
    controls.autoRotate = v.rotating;
    controls.autoRotateSpeed = 1.5;
    if (character) {
      controls.enablePan = false;
      controls.enableZoom = false;
      const elevation = Math.atan2(cam.position.y, Math.hypot(cam.position.x, cam.position.z));
      controls.minPolarAngle = controls.maxPolarAngle = Math.PI / 2 - elevation;
    }
    let radius;
    const fit = () => {
      if (!radius) return;
      const vertical = THREE.MathUtils.degToRad(cam.fov / 2);
      const halfAngle = Math.min(vertical, Math.atan(Math.tan(vertical) * cam.aspect));
      const dist = radius * 1.05 / Math.sin(halfAngle);
      if (!character) cam.position.set(0.18, 0.04, 1);
      cam.position.setLength(dist);
      cam.near = dist / 100; cam.far = dist * 10;
      cam.updateProjectionMatrix();
    };
    const show = obj => {
      const b = new THREE.Box3().setFromObject(obj);
      if (character) v.characterHeight = b.max.y - b.min.y;
      const sphere = b.getBoundingSphere(new THREE.Sphere());
      obj.position.sub(sphere.center);
      radius = sphere.radius;
      if (character) {
        const feet = b.min.y - sphere.center.y;
        const baseRadius = v.characterHeight * 0.235;
        const thickness = v.characterHeight * 0.024;
        // Cylinder material groups are the side, top and bottom respectively.
        const base = v.platform = new THREE.Mesh(
          new THREE.CylinderGeometry(baseRadius, baseRadius * 0.96, thickness, 64),
          [C.wood, C.woodLight, C.wood].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.68 })),
        );
        base.position.y = feet - thickness / 2;
        s.add(base);
        radius = Math.max(radius, Math.hypot(baseRadius, feet - thickness));
      }
      fit();
      s.add(obj);
      v.model = obj;
      if (v.garment) wearGarment(target, v.garment);
    };
    if (item.model) {
      const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
      if (!active()) return;
      dracoLoader ??= new DRACOLoader(new THREE.LoadingManager().setURLModifier(url => dracoFiles[url] ?? url));
      new GLTFLoader().setDRACOLoader(dracoLoader).load(item.model,
        gltf => {
          if (!active()) { disposeModel(gltf.scene); return; }
          show(gltf.scene);
          msg.remove();
        },
        undefined,
        () => {
          if (!active()) return;
          msg.textContent = 'Could not load the model.';
          if (!character) show(placeholderDress(item));
        });
    } else {
      show(placeholderDress(item));
      msg.remove();
    }
    v.ro = new ResizeObserver(() => {
      const w = el.clientWidth, hh = el.clientHeight;
      if (!w || !hh) return;
      r.setSize(w, hh, false);
      cam.aspect = w / hh;
      cam.updateProjectionMatrix();
      fit();
    });
    v.ro.observe(el);
    const tick = now => {
      v.raf = requestAnimationFrame(tick);
      if (v.twirl) {
        const { angle, started, reducedMotion } = v.twirl;
        const progress = reducedMotion ? 1 : THREE.MathUtils.clamp((now - started) / 1400, 0, 1);
        const turn = reducedMotion ? Math.PI / 2 : 2 * Math.PI;
        const heading = angle + turn * THREE.MathUtils.smoothstep(progress, 0, 1);
        const radius = Math.hypot(cam.position.x, cam.position.z);
        cam.position.x = radius * Math.sin(heading);
        cam.position.z = radius * Math.cos(heading);
        controls.enabled = progress === 1;
        controls.enableDamping = false;
        controls.update();
        controls.enableDamping = true;
        if (progress === 1) v.twirl = null;
      } else {
        controls.update();
      }
      r.render(s, cam);
    };
    v.raf = requestAnimationFrame(tick);
  }).catch(() => { msg.textContent = 'Could not load the 3D viewer — check your connection.'; });
}

function disposeModel(model) {
  model?.traverse(obj => {
    if (!obj.isMesh) return;
    obj.geometry.dispose();
    for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  });
}

export function disposeViewer(target) {
  for (const host of target ? [target] : viewers.keys()) {
    const v = viewers.get(host);
    if (!v) continue;
    viewers.delete(host);
    cancelAnimationFrame(v.raf);
    v.ro?.disconnect();
    v.controls?.dispose();
    disposeModel(v.model);
    disposeModel(v.dress);
    disposeModel(v.platform);
    v.r?.dispose();
    v.r?.forceContextLoss();
    v.el.remove();
  }
}
