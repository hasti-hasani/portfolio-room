// The open clothing rack on the west wall (opens CLO3D Garments), with garments that swing when picked.
import * as THREE from 'three';
import P from '../content.js';
import { C, HQ } from '../config.js';
import { rnd } from '../util.js';
import { part, rod3, addCollider } from '../core/build.js';
import { mat, brass, LINEN } from '../core/materials.js';
import { scene } from '../core/renderer.js';
import { makeInteractive } from '../systems/interactives.js';

export const hangers = [];
export const rackSway = { t: 99 };   // seconds since the garments were last touched

// A simple dress shape, also the stand-in in the 3D viewer until a CLO3D model is added
export function dressGeometry(height = 1.1, flare = 1) {
  const pts = [[0.3, 0], [0.26, 0.18], [0.2, 0.42], [0.13, 0.58], [0.115, 0.64], [0.14, 0.74], [0.15, 0.84], [0.12, 0.92], [0.07, 0.97], [0.0, 0.98]]
    .map(([r, y]) => new THREE.Vector2(r * 1.1 * (1 + (flare - 1) * Math.max(0, 1 - y / 0.58)), y * height));
  const geo = new THREE.LatheGeometry(pts, 32);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {   // soft pleats toward the hem
    const x = pos.getX(i), y = pos.getY(i), zz = pos.getZ(i);
    const k = 1 + 0.07 * Math.sin(Math.atan2(zz, x) * 7) * Math.pow(1 - y / height, 2);
    pos.setX(i, x * k); pos.setZ(i, zz * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// The garments swing a little on their hangers when picked, then settle
export function updateRack(dt) {
  rackSway.t += dt;
  hangers.forEach((hg, i) => { hg.rotation.z = 0.05 * Math.sin(rackSway.t * 4.2 + i * 0.9) * Math.exp(-rackSway.t * 1.2); });
}
export const rackMoving = () => Math.exp(-rackSway.t * 1.2) > 0.01;

export function buildRack() {
  const rack = new THREE.Group();
  scene.add(rack);
  const RZ0 = 0.9, RZ1 = 2.2, RX = -2.62, RAIL_Y = 1.7;
  const rackBrass = brass(), hangerWood = mat(C.wood, { roughness: HQ ? 0.44 : 0.6 });   // with the oak: its roughness × 0.6, as when it had a map
  for (const z of [RZ0 + 0.03, RZ1 - 0.03]) {
    part(rack, C.woodLight, RX - 0.22, RX + 0.22, 0, 0.04, z - 0.025, z + 0.025, 0.01);
    rod3([RX, 0.04, z], [RX, RAIL_Y, z], 0.012, rackBrass, rack);
  }
  rod3([RX, RAIL_Y, RZ0 + 0.01], [RX, RAIL_Y, RZ1 - 0.01], 0.011, rackBrass, rack);
  part(rack, C.woodLight, RX - 0.19, RX + 0.19, 0.18, 0.21, RZ0 + 0.06, RZ1 - 0.06, 0.008);
  // folded fabric on the shelf
  [[1.13, C.blue], [1.13, C.cream], [1.47, C.sage], [1.85, C.blush], [1.85, C.pink], [1.85, C.cream]].reduce((y, [z, col], i, a) => {
    const y0 = i && a[i - 1][0] === z ? y : 0.21;
    part(rack, mat(col, LINEN), RX - 0.15, RX + 0.15, y0, y0 + 0.045, z - 0.13, z + 0.13, 0.015);
    return y0 + 0.045;
  }, 0.21);
  // Trace both faces of the cloth from the neckline to the hem.
  function garmentSurface(g, phase) {
    const dress = g.w === DRESS;
    const coat = g.w === COAT;
    return (angle, t) => {
      const u = Math.sin(angle);
      const front = Math.cos(angle);
      const row = g.w.findIndex(([level]) => level > t);
      const [a, w0] = g.w[row < 0 ? g.w.length - 2 : row - 1];
      const [b, w1] = g.w[row < 0 ? g.w.length - 1 : row];
      const width = THREE.MathUtils.lerp(w0, w1, (t - a) / (b - a));
      const neck = Math.max(0, 1 - (u / .46) ** 2);
      const scoop = front > 0 ? (dress ? .095 : .056) : .018;
      const shoulder = .012 + .049 * Math.abs(u) ** 1.6 + neck * scoop;
      const hem = .007 * Math.sin(phase + 13*u) + .007 * u;
      const fullness = dress ? .007 + .017 * Math.max(0, t - .34) : .008;
      const folds = Math.sin(u * 15 + phase + .65*t) + .38 * Math.sin(u * 28 - t);
      const depth = g.d * (.48 + .52 * Math.min(1, t * 7)) + fullness * folds;
      const waist = dress ? .018 * Math.exp(-(((t - .34) / .08) ** 2)) : 0;
      return new THREE.Vector3(
        u * width + .009 * t * Math.sin(phase + t * 4),
        -.1 - shoulder * (1 - t) - t * (g.len + hem),
        front * (depth - waist) + (coat ? .006 : .003) * Math.sin(t * 9 + phase)
      );
    };
  }

  function drape(surface, around, rows) {
    const geometry = new THREE.CylinderGeometry(1, 1, 1, around, rows, true);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const angle = (i % (around + 1)) * 2 * Math.PI / around;
      const t = Math.floor(i / (around + 1)) / rows;
      const point = surface(angle, t);
      positions.setXYZ(i, point.x, point.y, point.z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  function piping(group, points, radius, material) {
    const path = new THREE.CatmullRomCurve3(points);
    const geometry = new THREE.TubeGeometry(path, points.length * 2, radius, 5);
    group.add(new THREE.Mesh(geometry, material));
  }

  const DRESS = [[0,.165],[.16,.18],[.34,.126],[.46,.165],[1,.282]];
  const SHIRT = [[0,.182],[.18,.188],[.7,.162],[1,.18]];
  const COAT = [[0,.19],[.2,.194],[.45,.17],[1,.218]];
  const gColor = i => P.garments?.[i]?.color || ['#e8b9b5', '#b7cbb0', '#c2d6e2'][i];
  // side by side as on a real rail, each turned a touch differently; the first three take their colours from content.js
  const GARMENTS = [
    { len: 1.0, w: DRESS, d: 0.05, col: gColor(0) },
    { len: 0.68, w: SHIRT, d: 0.045, sleeve: 0.56, col: '#f6efe4' },
    { len: 0.82, w: COAT, d: 0.07, sleeve: 0.6, col: '#cdb79e' },
    { len: 0.9, w: DRESS, d: 0.045, col: gColor(1) },
    { len: 0.64, w: SHIRT, d: 0.04, sleeve: 0.22, col: '#ffffff' },
    { len: 1.05, w: COAT, d: 0.075, sleeve: 0.64, col: '#8692ad' },
    { len: 0.7, w: SHIRT, d: 0.045, sleeve: 0.55, col: gColor(2) },
  ];
  GARMENTS.forEach((g, i) => {
    const hg = new THREE.Group();   // pivots on the rail, so it can swing
    hg.position.set(RX + (rnd() - 0.5) * 0.03, RAIL_Y, RZ0 + 0.13 + i * (RZ1 - RZ0 - 0.26) / (GARMENTS.length - 1));
    hg.rotation.y = .57 + .05 * i + (rnd() - .5) * .08;
    rack.add(hg);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 5, 14, Math.PI + 0.5), rackBrass);
    hook.rotation.z = -0.5;
    hook.rotation.y = -hg.rotation.y;
    rod3([0, -.09, 0], [-.02 * Math.cos(hg.rotation.y), 0, -.02 * Math.sin(hg.rotation.y)], .003, rackBrass, hg);
    hg.add(hook);
    for (const s of [-1, 1]) rod3([0, -0.09, 0], [s * 0.168, -0.156, 0], 0.007, hangerWood, hg);
    const cloth = mat(new THREE.Color(g.col), { ...LINEN, side: THREE.DoubleSide });
    const surface = garmentSurface(g, rnd() * 6);
    hg.add(new THREE.Mesh(drape(surface, 64, 24), cloth));
    const trim = mat(new THREE.Color(g.col).multiplyScalar(.68), { side: THREE.DoubleSide });
    piping(hg, Array.from({length: 33}, (_, j) => surface(j * Math.PI / 16, 0)), .004, trim);

    if (g.w === DRESS) {
      for (const t of [.325, .35]) {
        piping(hg, Array.from({length: 33}, (_, j) => surface(j * Math.PI / 16, t)), .005, trim);
      }
    } else {
      const placket = t => surface(0, t).add(new THREE.Vector3(0, 0, .002));
      piping(hg, Array.from({length: 18}, (_, j) => placket(j / 17)), .004, trim);
      for (let j = 0; j < 5; j++) {
        const button = new THREE.Mesh(new THREE.SphereGeometry(.007, 8, 6), rackBrass);
        button.position.copy(placket(.21 + j * .15));
        button.scale.z = .55;
        hg.add(button);
      }
      for (const side of [-1, 1]) {
        const sleeve = (angle, t) => {
          const width = THREE.MathUtils.lerp(.063, .036, t);
          const elbow = .016 * Math.sin(Math.PI * t);
          return new THREE.Vector3(
            side * (.155 + .069 * Math.sin(t * 1.9) + elbow) + width * Math.sin(angle),
            -.144 - g.sleeve * t - .034 * Math.abs(Math.sin(angle)) * (1-t),
            .015 + .024 * t + width * .68 * Math.cos(angle) + .005 * Math.sin(15*t + side)
          );
        };
        hg.add(new THREE.Mesh(drape(sleeve, 18, 14), cloth));
        piping(hg, Array.from({length: 19}, (_, j) => sleeve(j * Math.PI / 9, .95)), .004, trim);
        const collar = new THREE.BufferGeometry();
        const tip = g.w === COAT ? -.31 : -.215;
        collar.setAttribute('position', new THREE.Float32BufferAttribute([
          0,-.167,.041, side*.072,-.109,.029, side*.107,-.172,.071, side*.045,tip,.078
        ], 3));
        collar.setIndex([0,1,2,0,2,3]);
        collar.computeVertexNormals();
        hg.add(new THREE.Mesh(collar, trim));
      }
    }
    hg.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    hangers.push(hg);
  });
  addCollider(-3, -2.36, RZ0 - 0.05, RZ1 + 0.05);
  makeInteractive(rack, 'garments', 'CLO3D Garments', [RX, 2.0, 1.55], [-0.95, 1.55, RX, 1.15, 1.55]);
}
