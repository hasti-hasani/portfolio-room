// The outfits share Mara's facial geometry. These offsets align the posed
// MATRIX and HOODY meshes to the Sleep dress eyelid coordinates in millimetres.
const eyeOrigins = {
  MATRIX: [1653.3, 4.6],
  HOODY: [1552, -2.6],
};

export function wardrobeBlink(model, title) {
  const [eyeHeight, faceDepth] = eyeOrigins[title] ?? [1655, 0];
  const parts = [];
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const name = mesh.material.name;
    const lashes = name.startsWith('Mara:skin_14');
    const eye = name.startsWith('Mara:eye2_');
    if (!lashes && !eye && !name.startsWith('Mara:face2_')) return;
    const position = mesh.geometry.attributes.position;
    const vertices = [];
    for (let i = 0; i < position.count; i++) {
      const x = Math.abs(position.getX(i)) * 1000;
      const y = position.getY(i) * 1000 - eyeHeight;
      const z = position.getZ(i) * 1000 - faceDepth;
      if (eye) {
        vertices.push([i, position.getY(i), position.getZ(i), 0, -.003]);
        continue;
      }
      if (x < 16 || x > 55 || z < 26 || y < -14 || y > 17) continue;
      const u = (x - 34) / 15;
      const width = Math.max(0, 1 - u*u);
      const seam = -3.8 + 2*u*u + 1.4*u;
      const upper = y > -1.5 + 1.8*u;
      const edge = upper ? 6.2 - 6*u*u + 1.8*u : -6 + 3.8*u*u + u;
      const outside = (upper ? 1 : -1) * (y - edge);
      const falloff = Math.max(0, 1 - Math.max(0, outside) / 10);
      const weight = Math.min(1, width * 3) * (lashes ? 1 : falloff);
      if (!weight) continue;
      const target = seam + (lashes ? -.25 * Math.max(0, z - 46) : (.4 * Math.max(0, outside) - .42) * (upper ? 1 : -1));
      vertices.push([i, position.getY(i), position.getZ(i), (target-y)*weight/1000, .0015*width*weight]);
    }
    parts.push({position, vertices});
  });
  return amount => {
    for (const {position, vertices} of parts) {
      for (const [i,y,z,dy,dz] of vertices) {
        position.setY(i,y + amount*dy);
        position.setZ(i,z + amount*dz);
      }
      position.needsUpdate = true;
    }
  };
}
