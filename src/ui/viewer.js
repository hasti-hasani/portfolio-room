// The 3D garment viewer inside the panel: a CLO3D .glb (or a stand-in dress) turning slowly, drag to rotate.
// Its code (orbit controls, glTF loader) is downloaded only the first time someone opens it.
import * as THREE from 'three';
import dracoScript from 'three/addons/libs/draco/gltf/draco_decoder.js?url';
import dracoWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import dracoWrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import { h } from '../util.js';

const viewers = new Map();
let dracoLoader;
const dracoFiles = {
  'draco_decoder.js': dracoScript,
  'draco_decoder.wasm': dracoWasm,
  'draco_wasm_wrapper.js': dracoWrapper,
};
const shortHairFlyaways = new Set(['Material_Hair_276921', 'Material_Hair_276936']);

export function setViewerColors(target, colors) {
  const v = viewers.get(target);
  if (!v) return;
  v.colors = colors;
  if (v.avatar) applyColors(v.avatar, colors);
}

export function setViewerFaceFocus(target, focused) {
  const v = viewers.get(target);
  if (!v || Boolean(v.faceFocus) === focused) return;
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
      if (material.name.startsWith('Material_Hair_')) {
        if (shortHairFlyaways.has(material.name)) {
          object.visible = false;
          continue;
        }
        if (!material.userData.hairTint) {
          const tint = material.userData.hairTint = { value: new THREE.Color() };
          const strength = material.userData.hairStrength = { value: 0 };
          const shortHairCap = material.name === 'Material_Hair_276928';
          // The short bob exports its strand ribbons as untextured meshes with root-to-tip UVs.
          const shortHairStrands = !material.map;
          // Depth-test overlapping hair cards and retain soft strand edges with MSAA.
          material.side = THREE.DoubleSide;
          material.transparent = false;
          material.depthWrite = true;
          material.blending = THREE.NoBlending;
          material.alphaTest = shortHairCap ? 0.08 : shortHairStrands ? 0.12 : 0.22;
          material.alphaToCoverage = true;
          if (material.normalMap) material.normalScale.multiplyScalar(0.7);
          material.onBeforeCompile = shader => {
            shader.uniforms.hairTint = tint;
            shader.uniforms.hairStrength = strength;
            if (shortHairCap) {
              // Lift the backing mesh slightly so it clears the posed scalp.
              shader.vertexShader = shader.vertexShader.replace('#include <skinning_vertex>', `
                #include <skinning_vertex>
                transformed += normalize(objectNormal) * 0.003;
              `);
            }
            if (shortHairStrands) {
              shader.vertexShader = 'varying float atelierStrandTip;\n' +
                shader.vertexShader.replace('#include <uv_vertex>', `
                  #include <uv_vertex>
                  atelierStrandTip = clamp(-uv.y, 0.0, 1.0);
                `);
              shader.fragmentShader = 'varying float atelierStrandTip;\n' + shader.fragmentShader;
            }
            shader.fragmentShader = 'uniform vec3 hairTint;\nuniform float hairStrength;\n' +
              shader.fragmentShader.replace('#include <map_fragment>', `
                #include <map_fragment>
                float strandShade = 0.38;
                #ifdef USE_MAP
                  vec4 strand = texture2D(map, vMapUv);
                  float strandLight = sqrt(dot(strand.rgb, vec3(0.2126, 0.7152, 0.0722)));
                  strandShade = mix(0.24, 0.82, strandLight * smoothstep(0.18, 0.9, strand.a));
                #endif
                ${shortHairStrands ? 'strandShade = mix(0.54, 0.27, smoothstep(0.32, 1.0, atelierStrandTip));' : ''}
                diffuseColor.rgb = mix(diffuseColor.rgb, hairTint * strandShade, hairStrength);
              `).replace('#include <alphatest_fragment>', `
                #ifdef USE_ALPHATEST
                  ${shortHairStrands ? 'diffuseColor.a *= smoothstep(0.015, 0.14, atelierStrandTip);' : ''}
                  float edgeWidth = clamp(fwidth(diffuseColor.a), 0.015, 0.15);
                  diffuseColor.a = smoothstep(alphaTest - edgeWidth, alphaTest + edgeWidth, diffuseColor.a);
                  if (diffuseColor.a <= 0.0) discard;
                #endif
              `);
          };
          material.customProgramCacheKey = () => shortHairCap ? 'atelier-short-hair-cap' : shortHairStrands ? 'atelier-short-hair-strands' : 'atelier-hair';
          material.needsUpdate = true;
        }
        material.userData.hairTint.value.set(hair || '#ffffff');
        material.userData.hairStrength.value = hair ? 1 : 0;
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
  const current = () => viewers.get(target) === v && request === v.request;
  try {
    const ready = await v.ready;
    if (!current()) return false;
    const { load, show } = ready;
    const models = await Promise.all([item.avatar, item.model].map(load));
    if (!current() || (beforeShow && !await beforeShow())) return false;
    if (!current()) return false;
    show(models, item);
    return true;
  } catch {
    return false;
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
    };
    v.fit = fit;
    const show = ([avatar, garment], { fitScale, fitOffsetY }) => {
      const firstLook = !v.model;
      v.model?.removeFromParent();
      v.platform?.removeFromParent();
      disposeModel(v.platform);
      // Widen fitted garments around the shared origin while preserving their length.
      if (fitScale) garment.scale.set(fitScale[0], 1, fitScale[1]);
      if (fitOffsetY !== undefined) garment.position.y = fitOffsetY;
      const obj = new THREE.Group().add(avatar, garment);
      v.avatar = avatar;
      applyColors(v.avatar, v.colors ?? { skin: '#ffffff', eyes: null, hair: null });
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
      v.model = obj;
      s.add(obj, base);
      fit(firstLook);
      r.render(s, cam);
    };
    const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
    if (!active()) return;
    dracoLoader ??= new DRACOLoader(new THREE.LoadingManager().setURLModifier(url => dracoFiles[url] ?? url));
    const loader = new GLTFLoader().setDRACOLoader(dracoLoader);
    const load = url => {
      if (!v.assets.has(url)) {
        v.assets.set(url, loader.loadAsync(url).then(({ scene }) => scene).catch(error => {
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
    const tick = () => {
      v.raf = requestAnimationFrame(tick);
      controls.update();
      r.render(s, cam);
    };
    v.raf = requestAnimationFrame(tick);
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
    viewers.delete(host);
    cancelAnimationFrame(v.raf);
    v.ro?.disconnect();
    v.controls?.dispose();
    for (const asset of v.assets.values()) void asset.then(disposeModel, () => {});
    disposeModel(v.platform);
    v.r?.dispose();
    v.r?.forceContextLoss();
    v.el.remove();
  }
}
