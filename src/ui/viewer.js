// The 3D garment viewer inside the panel: a CLO3D .glb (or a stand-in dress) turning slowly, drag to rotate.
// Its code (orbit controls, glTF loader) is downloaded only the first time someone opens it.
import * as THREE from 'three';
import dracoScript from 'three/addons/libs/draco/gltf/draco_decoder.js?url';
import dracoWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import dracoWrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import { wardrobeMotion } from './wardrobeMotion.js';
import { h } from '../util.js';

const viewers = new Map();
let dracoLoader;
const dracoFiles = {
  'draco_decoder.js': dracoScript,
  'draco_decoder.wasm': dracoWasm,
  'draco_wasm_wrapper.js': dracoWrapper,
};

export function setViewerColors(target, colors) {
  const v = viewers.get(target);
  if (!v) return;
  v.colors = colors;
  if (v.avatar) {
    applyColors(v.avatar, colors);
    v.motion?.react();
    v.redraw();
  }
}

export function setViewerFaceFocus(target, focused) {
  const v = viewers.get(target);
  if (!v || Boolean(v.faceFocus) === focused) return;
  v.motion?.sync();
  v.faceFocus = focused;
  v.fit?.(true);
}

function applyColors(avatar, { skin, eyes, hair }) {
  avatar.traverse(object => {
    if (!object.isMesh) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (/^Mara:(face2|body3|arm2|leg2)_/.test(material.name)) {
        material.color.set(skin);
      }
      if (/^(?:Material_)?Hair(?:_|$)/i.test(material.name)) {
        // Keep the sampled strand shading and transparency. Only the tint changes.
        if (!material.userData.hairTint) {
          const tint = material.userData.hairTint = { value: new THREE.Vector4() };
          material.onBeforeCompile = shader => {
            shader.uniforms.hairTint = tint;
            shader.fragmentShader = 'uniform vec4 hairTint;\n' +
              shader.fragmentShader.replace('#include <map_fragment>', `
                #include <map_fragment>
                float strand = sqrt(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
                diffuseColor.rgb = mix(diffuseColor.rgb, hairTint.rgb * (0.32 + 1.5 * strand), hairTint.a);
              `);
          };
          material.needsUpdate = true;
        }
        const color = new THREE.Color(hair || '#ffffff');
        material.userData.hairTint.value.set(color.r, color.g, color.b, hair ? 1 : 0);
      }
      if (!/^Mara:eye2_/.test(material.name) || !material.map) continue;
      if (!material.userData.iris) {
        const iris = material.userData.iris = { value: new THREE.Color() };
        const strength = material.userData.irisStrength = { value: 0 };
        material.onBeforeCompile = shader => {
          shader.uniforms.irisColor = iris;
          shader.uniforms.irisStrength = strength;
          shader.fragmentShader = 'uniform vec3 irisColor;\nuniform float irisStrength;\n' +
            shader.fragmentShader.replace('#include <map_fragment>', `
              #include <map_fragment>
              float irisMask = 1.0 - smoothstep(0.18, 0.22, length(fract(vMapUv) - vec2(0.5)));
              float irisLight = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
              vec3 tintedIris = irisColor * irisLight * 3.0;
              diffuseColor.rgb = mix(diffuseColor.rgb, tintedIris, irisMask * irisStrength);
            `);
        };
        material.needsUpdate = true;
      }
      material.userData.iris.value.set(eyes || '#ffffff');
      material.userData.irisStrength.value = eyes ? 0.65 : 0;
    }
  });
}

export async function openViewer(item, target, { beforeShow } = {}) {
  let v = viewers.get(target);
  if (!v) {
    v = createViewer(target);
    viewers.set(target, v);
  }
  const request = v.request = Symbol();
  v.motion?.pause();
  v.pending = item.model;
  const current = () => viewers.get(target) === v && request === v.request;
  try {
    const ready = await v.ready;
    if (!current()) return false;
    const { load, show } = ready;
    const model = await load(item.model);
    if (!current() || (beforeShow && !await beforeShow())) return false;
    if (!current()) return false;
    show(model, item.title);
    v.displayed = item.model;
    return true;
  } catch {
    return false;
  } finally {
    if (current()) v.pending = null;
    // Keep only the visible outfit and the latest in-flight selection.
    for (const [url, asset] of v.assets) {
      if (url === v.displayed || url === v.pending) continue;
      v.assets.delete(url);
      void asset.then(disposeModel, () => {});
    }
  }
}

function createViewer(target) {
  const el = h('div', { class: 'viewer' });
  target.append(el);
  const v = { el, raf: 0, assets: new Map() };
  const active = () => viewers.get(target) === v;

  v.ready = Promise.all([import('three/addons/controls/OrbitControls.js'), import('three/addons/loaders/GLTFLoader.js')]).then(async ([{ OrbitControls }, { GLTFLoader }]) => {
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
    cam.position.set(0.48, 0.12, 1);
    const controls = v.controls = new OrbitControls(cam, r.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    // OrbitControls emits changes during inertia too. Stop once the pose settles.
    const draw = () => {
      v.raf = 0;
      if (!active() || !v.model) return;
      controls.update();
      v.motion?.update();
      r.render(s, cam);
    };
    v.redraw = () => {
      if (!v.raf && active()) v.raf = requestAnimationFrame(draw);
    };
    controls.addEventListener('change', v.redraw);
    r.domElement.addEventListener('webglcontextrestored', v.redraw);
    let radius;
    let face;
    let fittedDistance;
    const bodyDirection = cam.position.clone().normalize();
    const fit = (resetDirection = false) => {
      if (!radius) return;
      const focus = v.faceFocus ? face : null;
      const vertical = THREE.MathUtils.degToRad(cam.fov / 2);
      const halfAngle = Math.min(vertical, Math.atan(Math.tan(vertical) * cam.aspect));
      const frameRadius = focus?.radius ?? radius;
      const defaultDistance = frameRadius * 1.05 / Math.sin(halfAngle);
      const zoom = !resetDirection && fittedDistance
        ? cam.position.distanceTo(controls.target) / fittedDistance : 1;
      fittedDistance = defaultDistance;
      controls.minDistance = frameRadius * 1.25;
      controls.maxDistance = defaultDistance * 1.8;
      const dist = THREE.MathUtils.clamp(defaultDistance * zoom, controls.minDistance, controls.maxDistance);
      const direction = resetDirection
        ? (focus?.direction ?? bodyDirection).clone()
        : cam.position.clone().sub(controls.target).normalize();
      if (focus) controls.target.copy(focus.center);
      else controls.target.set(0, 0, 0);
      const polar = Math.PI / 2 - Math.asin((focus?.direction ?? bodyDirection).y);
      controls.minPolarAngle = controls.maxPolarAngle = polar;
      cam.position.copy(controls.target).addScaledVector(direction, dist);
      cam.near = controls.minDistance / 100;
      cam.far = controls.maxDistance + radius * 2;
      cam.updateProjectionMatrix();
      controls.update();
      v.redraw();
    };
    v.fit = fit;
    const show = (avatar, title) => {
      v.motion?.dispose();
      const firstLook = !v.model;
      v.model?.removeFromParent();
      v.platform?.removeFromParent();
      disposeModel(v.platform);
      const obj = new THREE.Group().add(avatar);
      if (title === 'Long dress') {
        avatar.traverse(mesh => {
          // Only the two printed skirt panels use this material.
          if (!mesh.isMesh || mesh.material.name !== 'Material_Graphic_127425') return;
          // Keep the texture cutouts while letting the visible fabric write depth.
          mesh.material.alphaTest = 0.5;
          mesh.material.transparent = false;
          mesh.material.depthWrite = true;
          mesh.material.needsUpdate = true;
        });
      }
      v.avatar = avatar;
      applyColors(v.avatar, v.colors ?? { skin: '#ffffff', eyes: null });
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj, true);
      const height = b.max.y - b.min.y;
      const sphere = b.getBoundingSphere(new THREE.Sphere());
      const head = v.avatar.getObjectByName('Head');
      const leftEye = v.avatar.getObjectByName('Left_eye');
      const rightEye = v.avatar.getObjectByName('Right_eye');
      face = null;
      if (head && leftEye && rightEye) {
        const headCenter = head.getWorldPosition(new THREE.Vector3());
        const eyes = leftEye.getWorldPosition(new THREE.Vector3())
          .lerp(rightEye.getWorldPosition(new THREE.Vector3()), 0.5);
        const direction = eyes.clone().sub(headCenter).setY(0).normalize();
        const center = headCenter.lerp(eyes, 0.5).sub(sphere.center);
        center.y -= height * 0.015;
        face = { center, direction, radius: height * 0.125 };
      }
      obj.position.sub(sphere.center);
      const feet = b.min.y - sphere.center.y;
      const baseRadius = height * 0.235;
      const thickness = height * 0.024;
      const base = v.platform = new THREE.Mesh(
        new THREE.CylinderGeometry(baseRadius, baseRadius * 0.96, thickness, 64),
        [0xc98e98, 0xf2cdd0, 0xbd808a].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.68 })),
      );
      base.position.y = feet - thickness / 2;
      radius = Math.max(sphere.radius, Math.hypot(baseRadius, feet - thickness));
      const pivot = new THREE.Group();
      pivot.add(obj);
      v.model = pivot;
      s.add(pivot, base);
      v.motion = wardrobeMotion(v, controls, title);
      fit(firstLook);
      // Draw before dismissing the loading lights or opening the curtains.
      cancelAnimationFrame(v.raf);
      draw();
    };
    const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
    if (!active()) return;
    dracoLoader ??= new DRACOLoader(new THREE.LoadingManager().setURLModifier(url => dracoFiles[url] ?? url));
    const loader = new GLTFLoader().setDRACOLoader(dracoLoader);
    const loadGarment = async url => {
      const files = await import('../systems/garmentFiles.js').catch(() => null);
      if (!files) return loader.loadAsync(url);
      const data = await files.garmentFile(url);
      return loader.parseAsync(data, THREE.LoaderUtils.extractUrlBase(url));
    };
    const load = url => {
      if (!v.assets.has(url)) {
        v.assets.set(url, loadGarment(url).then(({ scene }) => scene).catch(error => {
          v.assets.delete(url);
          throw error;
        }));
      }
      return v.assets.get(url);
    };
    v.ro = new ResizeObserver(() => {
      const w = el.clientWidth, hh = el.clientHeight;
      if (!w || !hh) return;
      r.setSize(w, hh, false);
      cam.aspect = w / hh;
      cam.updateProjectionMatrix();
      fit();
    });
    v.ro.observe(el);
    return { load, show };
  });
  return v;
}

function disposeModel(model) {
  model?.traverse(obj => {
    if (!obj.isMesh) return;
    obj.geometry.dispose();
    if (obj.isSkinnedMesh) obj.skeleton.dispose();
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
    v.motion?.dispose();
    viewers.delete(host);
    cancelAnimationFrame(v.raf);
    v.ro?.disconnect();
    v.controls?.dispose();
    for (const asset of v.assets.values()) void asset.then(disposeModel, () => {});
    v.assets.clear();
    disposeModel(v.platform);
    v.r?.dispose();
    v.r?.forceContextLoss();
    v.el.remove();
  }
}
