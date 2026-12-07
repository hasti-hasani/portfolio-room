// The window: a mountain resort outside, a steel frame, glass, and tulle curtains.
import * as THREE from 'three';
import { C, Z, T, WIN } from '../config.js';
import { rnd } from '../util.js';
import { canvasTex, plane, part } from '../core/build.js';
import { mat, brass } from '../core/materials.js';
import { scene } from '../core/renderer.js';

import { buildLeaves } from './leaves.js';

export let sky, nightSky, tulleMat;

export function buildWindow() {
  buildLeaves();
  const centerX = (WIN.x0 + WIN.x1) / 2;
  const centerY = (WIN.y0 + WIN.y1) / 2;
  const sceneryRadius = 32;
  const halfArc = Math.PI / 2;
  const sceneryWidth = 2 * halfArc * sceneryRadius;
  const sceneryHeight = 72;
  const imageWidth = 30;
  const sceneryZ = -Z - T / 2 - 0.1 - sceneryRadius;
  const loader = new THREE.TextureLoader();
  function sceneryMaterial(time) {
    const map = loader.load(import.meta.env.BASE_URL + 'assets/textures/window-' + time + '.jpg');
    map.colorSpace = THREE.SRGBColorSpace;
    // Extend the landscape for oblique views while keeping the main image framed head-on.
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    map.repeat.set(sceneryWidth / imageWidth, sceneryHeight / (imageWidth * 1.052));
    map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);
    return new THREE.MeshBasicMaterial({ map, toneMapped: false });
  }
  // Give the mountains enough depth to move past the window bars as the viewer walks.
  const scenery = new THREE.PlaneGeometry(sceneryWidth, sceneryHeight, 96, 1);
  const vertices = scenery.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const angle = vertices.getX(i) / sceneryRadius;
    vertices.setX(i, sceneryRadius * Math.sin(angle));
    vertices.setZ(i, sceneryRadius * (1 - Math.cos(angle)));
  }
  function backdrop(material) {
    const mesh = new THREE.Mesh(scenery, material);
    mesh.position.set(centerX, centerY, sceneryZ);
    mesh.userData.noPick = true;
    scene.add(mesh);
    return mesh;
  }
  sky = backdrop(sceneryMaterial('day'));
  sky.receiveShadow = false;
  const nightMaterial = sceneryMaterial('night');
  nightMaterial.transparent = true;
  nightMaterial.opacity = 0;
  nightMaterial.depthWrite = false;
  nightSky = backdrop(nightMaterial);
  nightSky.receiveShadow = false;
  // Draw the night layer before the glass regardless of view angle.
  nightSky.renderOrder = -1;

  const wz0 = -Z - T / 2 - 0.03, wz1 = -Z - T / 2 + 0.03;
  // a slim white steel frame with a grid of panes, like an old workshop window: 3 across, 4 high
  const steel = mat(C.trim, { roughness: 0.4 });   // painted white, like the trim
  const PANES = { cols: 3, rows: 4 }, BAR = 0.022, EDGE = 0.045;
  part(scene, steel, WIN.x0, WIN.x0 + EDGE, WIN.y0, WIN.y1, wz0, wz1, 0.004);
  part(scene, steel, WIN.x1 - EDGE, WIN.x1, WIN.y0, WIN.y1, wz0, wz1, 0.004);
  part(scene, steel, WIN.x0, WIN.x1, WIN.y1 - EDGE, WIN.y1, wz0, wz1, 0.004);
  part(scene, steel, WIN.x0, WIN.x1, WIN.y0, WIN.y0 + EDGE, wz0, wz1, 0.004);
  for (let i = 1; i < PANES.cols; i++) {
    const x = WIN.x0 + (WIN.x1 - WIN.x0) * i / PANES.cols;
    part(scene, steel, x - BAR / 2, x + BAR / 2, WIN.y0, WIN.y1, wz0 + 0.01, wz1 - 0.01, 0.003);
  }
  for (let i = 1; i < PANES.rows; i++) {
    const y = WIN.y0 + (WIN.y1 - WIN.y0) * i / PANES.rows;
    part(scene, steel, WIN.x0, WIN.x1, y - BAR / 2, y + BAR / 2, wz0 + 0.01, wz1 - 0.01, 0.003);
  }
  part(scene, C.trim, WIN.x0 - 0.06, WIN.x1 + 0.06, WIN.y0 - 0.04, WIN.y0 + 0.003, -Z - 0.12, -Z + 0.12);   // sill, its top 3 mm above the wall under the window so the two don't flicker
  const glass = plane(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0,
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false }), (WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, -Z - T / 2);
  glass.userData.noPick = true;

  // tulle curtains
  const ROD_Y = 2.64, CURTAIN_H = ROD_Y - 0.015;   // the curtains fall all the way to the floor
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, WIN.x1 - WIN.x0 + 0.6, 12), brass());
  rod.rotation.z = Math.PI / 2;
  rod.position.set((WIN.x0 + WIN.x1) / 2, ROD_Y, -Z + 0.16);   // far enough out that the curtains clear the window sill
  scene.add(rod);
  // Sheer tulle: a fine diagonal net with uneven slub threads
  const tulleTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = 'rgba(255, 255, 255, .3)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255, 255, 255, .9)'; g.lineWidth = 1.2;
    for (let i = -h; i < w + h; i += 8) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
      g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke();
    }
    for (let x = 0; x < w; x += 3 + ((x * 7) % 9)) { g.fillStyle = `rgba(255, 255, 255, ${0.2 + ((x * 13) % 10) / 25})`; g.fillRect(x, 0, 1.5, h); }
  }, [6, 14]);
  for (let i = 0; i < 64 * 64; i++) rnd();   // keeps the seeded sequence of the old curtain-shadow texture, so the folds, plants and garments below stay as they were
  tulleMat = mat(0xffffff, { map: tulleTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1, emissive: 0xfff4e6, emissiveIntensity: 0.12 });

  // Uneven folds that deepen and fan out toward the hem; the top edge is at y = 0, so it sways from the rod
  function curtainGeometry(w, h) {
    const geo = new THREE.PlaneGeometry(w, h, 72, 30);
    geo.translate(0, -h / 2, 0);
    const pos = geo.attributes.position, ph = [rnd() * 6, rnd() * 6, rnd() * 6];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), down = -y / h;
      const fold = 0.55 * Math.sin(x * 29 + ph[0]) + 0.3 * Math.sin(x * 61 + ph[1] + down * 2) + 0.4 * Math.sin(x * 13 + ph[2]);
      pos.setXYZ(i,
        x * (1 + 0.14 * down) + 0.006 * Math.sin(y * 4 + x * 9),
        y + (down > 0.99 ? 0.012 * Math.sin(x * 37 + ph[1]) : 0),   // a slightly uneven hem
        fold * (0.01 + 0.022 * down));
    }
    geo.computeVertexNormals();
    return geo;
  }
  for (const cx of [WIN.x0 - 0.04, WIN.x1 + 0.04]) {
    const c = new THREE.Mesh(curtainGeometry(0.58, CURTAIN_H), tulleMat);
    c.position.set(cx, ROD_Y, -Z + 0.17);
    c.userData.noPick = true;   // casts no shadow: sheer tulle barely would, and its folds are thousands of triangles
    scene.add(c);
  }
}
