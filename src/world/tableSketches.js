import * as THREE from 'three';
import { canvasTex, rod3 } from '../core/build.js';
import { mat } from '../core/materials.js';

const sketches = [
  {
    contours: [
      'M34 247 Q116 237 246 247 M56 258 Q132 250 226 253',
      'M90 104 Q128 85 168 105 Q169 119 130 122 Q90 120 90 104 Z',
      'M90 107 Q96 126 89 146 Q72 169 78 205 Q85 239 128 239 Q171 239 182 211 Q192 183 174 151 Q163 130 168 107',
      'M167 133 C207 118 221 155 207 181 Q195 198 183 194 M174 143 Q202 131 202 158 Q201 175 186 181',
      'M97 109 Q135 98 160 109 M96 151 Q81 176 87 204 M165 172 Q176 206 151 226',
      'M184 229 C184 212 200 203 213 210 C232 199 250 215 245 235 Q240 251 222 251 Q192 258 184 229 Z',
      'M216 213 Q212 199 219 193 M218 204 Q233 191 241 197 Q233 207 218 204',
    ],
    shading: [[108, 215, 12, 11], [158, 192, 11, 12], [166, 252, 30, 6], [228, 239, 9, 6]],
  },
  {
    contours: [
      'M21 190 L43 171 61 176 87 133 97 143 131 95 151 124 167 130 191 151 213 140 261 177',
      'M129 98 L118 138 106 153 101 180 M151 125 L135 159 150 149 166 174 M87 135 L82 166 69 179',
      'M22 218 Q81 191 122 202 T262 202 M16 241 Q57 213 104 222 Q151 225 176 214 Q217 200 264 218',
      'M19 262 Q67 243 93 248 Q118 251 145 240 M137 279 Q173 263 215 267 L263 250',
      'M54 264 L54 165 M54 179 L36 212 48 205 32 228 51 220 36 242 70 236 58 221 73 224 60 205 67 210 54 179',
      'M231 126 Q239 117 250 122 M31 116 Q48 108 61 113 M186 101 Q205 90 224 96',
    ],
    shading: [[118, 166, 12, 10], [157, 165, 12, 11], [59, 227, 7, 10], [190, 238, 35, 8]],
  },
];

export function addTableSketches(scene, x, y, z) {
  const deskItems = new THREE.Group();
  deskItems.position.set(x, y, z);
  deskItems.rotation.y = Math.PI / 2; // the drawings face the couch
  scene.add(deskItems);
  sketches.forEach(({ contours, shading }, index) => {
    const map = canvasTex(280, 340, ctx => {
      ctx.fillStyle = index ? '#f8efd9' : '#ece2ce';
      ctx.fillRect(0, 0, 280, 340);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [i, line] of contours.entries()) {
        const path = new Path2D(line);
        ctx.strokeStyle = i % 3 === 0 ? '#504943da' : '#625950a0';
        ctx.lineWidth = i % 3 === 0 ? 2.1 : 1.55;
        ctx.stroke(path);
        ctx.save();
        ctx.translate(1.4, -.9);
        ctx.strokeStyle = '#65575138';
        ctx.lineWidth = .9;
        ctx.stroke(path);
        ctx.restore();
      }
      for (const [x, y, width, height] of shading) {
        for (let i = 0; i < 18; i++) {
          const dx = Math.sin(i * 2.39) * width;
          const dy = Math.cos(i * 4.13) * height;
          ctx.beginPath();
          ctx.moveTo(x + dx - 5, y + dy + 4);
          ctx.lineTo(x + dx + 4 + i % 4, y + dy - 6);
          ctx.strokeStyle = i % 3 ? '#6c5b504d' : '#5f50466e';
          ctx.lineWidth = .85 + (i % 4) * .17;
          ctx.stroke();
        }
      }
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(.156, .19), mat(0xffffff, { map }));
    sheet.position.set(index ? .036 : -.053, .0015 + index * .001, index ? .018 : -.022);
    sheet.rotation.set(-Math.PI / 2, 0, index ? -.22 : .28);
    deskItems.add(sheet);
  });

  // Separate shafts, tips and caps at the height of the glass.
  const pencil = mat(0xd39a46), wood = mat(0xe6bc8d), graphite = mat(0x302a31);
  rod3([.149,.005,-.088],[.167,.005,.035],.0037,pencil,deskItems);
  rod3([.167,.005,.035],[.168,.005,.043],.0024,wood,deskItems);
  rod3([.168,.005,.043],[.169,.005,.046],.0012,graphite,deskItems);
  rod3([.148,.005,-.097],[.149,.005,-.088],.0038,mat(0xbd7984),deskItems);

  const ink = mat(0x243349), metal = mat(0xc3bbc0,{metalness:.55,roughness:.3});
  rod3([.176,.005,-.052],[.191,.005,.068],.0045,ink,deskItems);
  rod3([.191,.005,.068],[.192,.005,.077],.0025,metal,deskItems);
  rod3([.178,.009,-.041],[.182,.009,-.017],.0014,metal,deskItems);
}
