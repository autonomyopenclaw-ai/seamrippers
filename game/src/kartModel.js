// A kart and its driver: a stuffed body shell with running stitches, coat buttons for wheels,
// a bobbin of thread for a motor, and a sewn animal at the wheel.
import * as THREE from '../vendor/three.module.min.js';
import { MeshBuilder, buttonParts, feltMaterial, softBox } from './meshBuilder.js';
import { numberTexture } from './textures.js';

const ball = (r, w = 18, h = 13) => new THREE.SphereGeometry(r, w, h);
const DARK = '#231a35';
const STEEL = '#cfd6e6';

function shellGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-1.42, 0.42);
  s.lineTo(1.35, 0.36);
  s.quadraticCurveTo(1.78, 0.4, 1.7, 0.62);
  s.quadraticCurveTo(1.45, 0.92, 0.72, 0.98);
  s.quadraticCurveTo(0.42, 1.0, 0.36, 0.74);
  s.lineTo(-0.5, 0.7);
  s.quadraticCurveTo(-0.62, 1.12, -0.95, 1.16);
  s.quadraticCurveTo(-1.55, 1.12, -1.55, 0.8);
  s.closePath();
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 1.05, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.2, bevelSegments: 4, curveSegments: 8 });
  geometry.translate(0, 0, -0.525);
  geometry.rotateY(-Math.PI / 2);
  return geometry;
}

function buildBody(racer) {
  const b = new MeshBuilder();
  b.add(softBox(1.5, 0.24, 2.7, 0.16), DARK, { p: [0, 0.4, 0] });
  b.add(shellGeometry(), racer.body);
  // Side pods, trimmed.
  for (const x of [-0.92, 0.92]) {
    b.add(softBox(0.42, 0.42, 1.25, 0.2), racer.trim, { p: [x, 0.56, -0.02] });
    b.add(softBox(0.12, 0.13, 1.0, 0.08), racer.body, { p: [x * 1.24, 0.6, -0.02] });
    for (let k = 0; k < 6; k += 1) b.add(new THREE.BoxGeometry(0.035, 0.035, 0.17), '#ffffff', { p: [x * 0.79, 0.86 + (k > 3 ? 0.02 : 0), 0.62 + k * 0.16] });
  }
  // A stripe of trim over the nose with stitches each side.
  b.add(softBox(0.36, 0.08, 0.95, 0.06), racer.trim, { p: [0, 0.98, 1.05], r: [0.24, 0, 0] });
  for (const x of [-0.27, 0.27]) for (let k = 0; k < 4; k += 1) b.add(new THREE.BoxGeometry(0.045, 0.05, 0.15), '#ffffff', { p: [x, 1.05 - k * 0.055, 0.78 + k * 0.2], r: [0.26, 0, 0] });
  // Safety-pin bumper.
  b.add(new THREE.TorusGeometry(0.72, 0.07, 8, 18, Math.PI), STEEL, { p: [0, 0.44, 1.35], r: [Math.PI / 2, 0, 0] });
  b.add(softBox(1.7, 0.16, 0.2, 0.08), STEEL, { p: [0, 0.44, -1.62] });
  // Seat back that carries the number.
  b.add(softBox(1.12, 0.95, 0.26, 0.2), racer.body, { p: [0, 1.32, -0.86], r: [-0.14, 0, 0] });
  // Bobbin motor behind the seat, wound with the racer's own thread.
  const lie = [0, 0, Math.PI / 2];
  b.add(new THREE.CylinderGeometry(0.33, 0.33, 0.9, 18), racer.trim, { p: [0, 0.82, -1.62], r: lie });
  for (let k = 0; k < 6; k += 1) b.add(new THREE.TorusGeometry(0.335, 0.035, 6, 18), racer.body, { p: [-0.36 + k * 0.145, 0.82, -1.62], r: [0, Math.PI / 2, 0] });
  for (const x of [-0.52, 0.52]) b.add(new THREE.CylinderGeometry(0.46, 0.46, 0.13, 20), '#f2d5a0', { p: [x, 0.82, -1.62], r: lie });
  // Thimble exhausts.
  for (const x of [-0.78, 0.78]) {
    b.add(new THREE.CylinderGeometry(0.2, 0.15, 0.55, 14, 1, true), STEEL, { p: [x, 0.74, -1.55], r: [-Math.PI / 2 + 0.2, 0, 0] });
    b.add(new THREE.CircleGeometry(0.17, 14), DARK, { p: [x, 0.77, -1.7], r: [0.2, Math.PI, 0] });
  }
  // Steering button on its column.
  b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), STEEL, { p: [0, 1.12, 0.42], r: [-1.0, 0, 0] });
  b.add(new THREE.TorusGeometry(0.25, 0.055, 8, 18), DARK, { p: [0, 1.27, 0.25], r: [-0.55, 0, 0] });
  return b.build();
}

const EARS = {
  fox(b, r) {
    for (const x of [-1, 1]) {
      b.add(new THREE.ConeGeometry(0.24, 0.55, 4), r.fur, { p: [x * 0.36, 0.6, 0], r: [0, 0.78, x * -0.25] });
      b.add(new THREE.ConeGeometry(0.13, 0.34, 4), DARK, { p: [x * 0.36, 0.62, 0.1], r: [0, 0.78, x * -0.25] });
    }
    b.add(ball(0.24), '#fff6e6', { p: [0, -0.14, 0.5], s: [1.1, 0.75, 1.2] });
  },
  bear(b, r) {
    for (const x of [-1, 1]) {
      b.add(ball(0.22), r.fur, { p: [x * 0.44, 0.47, 0], s: [1, 1, 0.6] });
      b.add(ball(0.12), '#e8b98a', { p: [x * 0.44, 0.47, 0.09], s: [1, 1, 0.6] });
    }
    b.add(ball(0.27), '#e8b98a', { p: [0, -0.14, 0.46], s: [1.1, 0.8, 0.9] });
  },
  frog(b, r) {
    for (const x of [-1, 1]) b.add(ball(0.25), r.fur, { p: [x * 0.32, 0.5, 0.12] });
    b.add(new THREE.TorusGeometry(0.3, 0.035, 6, 14, Math.PI), DARK, { p: [0, -0.06, 0.5], r: [0.2, 0, Math.PI] });
  },
  rabbit(b, r) {
    for (const x of [-1, 1]) {
      b.add(ball(0.17), r.fur, { p: [x * 0.24, 0.92, -0.05], s: [0.85, 2.9, 0.6], r: [0, 0, x * -0.16] });
      b.add(ball(0.1), '#ff8fc0', { p: [x * 0.245, 0.92, 0.06], s: [0.85, 3.2, 0.5], r: [0, 0, x * -0.16] });
    }
    b.add(ball(0.2), '#ffffff', { p: [0, -0.14, 0.5], s: [1.2, 0.8, 0.8] });
  },
  cat(b, r) {
    for (const x of [-1, 1]) b.add(new THREE.ConeGeometry(0.24, 0.42, 4), r.fur, { p: [x * 0.37, 0.56, 0], r: [0, 0.78, x * -0.32] });
    b.add(ball(0.2), '#b9a6dd', { p: [0, -0.14, 0.5], s: [1.2, 0.75, 0.8] });
    for (const x of [-1, 1]) for (const y of [-0.1, -0.2]) b.add(new THREE.BoxGeometry(0.42, 0.018, 0.018), '#ffffff', { p: [x * 0.42, y, 0.52], r: [0, x * 0.4, x * y] });
  },
  mouse(b, r) {
    for (const x of [-1, 1]) {
      b.add(ball(0.36), r.fur, { p: [x * 0.52, 0.48, -0.04], s: [1, 1, 0.35] });
      b.add(ball(0.24), '#ff9ec2', { p: [x * 0.52, 0.48, 0.07], s: [1, 1, 0.3] });
    }
    b.add(ball(0.2), r.fur, { p: [0, -0.12, 0.52], s: [0.9, 0.8, 1.2] });
  },
  elephant(b, r) {
    for (const x of [-1, 1]) {
      b.add(ball(0.42), r.fur, { p: [x * 0.68, 0.08, -0.08], s: [0.95, 1.15, 0.25], r: [0, x * 0.35, 0] });
      b.add(ball(0.3), '#f2b9c9', { p: [x * 0.69, 0.08, 0.01], s: [0.9, 1.15, 0.22], r: [0, x * 0.35, 0] });
    }
    for (let k = 0; k < 5; k += 1) b.add(ball(0.17 - k * 0.015), r.fur, { p: [0, -0.1 - k * 0.12, 0.56 + Math.sin(k * 0.8) * 0.13] });
  },
  dragon(b, r) {
    for (const x of [-1, 1]) b.add(new THREE.ConeGeometry(0.1, 0.42, 8), '#ffe9b0', { p: [x * 0.32, 0.62, -0.1], r: [-0.4, 0, x * -0.3] });
    for (let k = 0; k < 4; k += 1) b.add(new THREE.ConeGeometry(0.13, 0.3, 4), r.trim, { p: [0, 0.6 - k * 0.24, -0.22 - k * 0.12], r: [-0.5 - k * 0.4, 0, 0] });
    b.add(ball(0.27), r.fur, { p: [0, -0.12, 0.5], s: [1.1, 0.75, 1] });
  },
};

function buildDriver(racer) {
  const b = new MeshBuilder();
  b.add(ball(0.5), racer.fur, { p: [0, -0.68, -0.05], s: [0.95, 1, 0.8] });
  b.add(ball(0.32), '#fff3df', { p: [0, -0.66, 0.18], s: [0.95, 1.1, 0.7] });
  for (const x of [-1, 1]) b.add(new THREE.CapsuleGeometry(0.12, 0.42, 4, 10), racer.fur, { p: [x * 0.4, -0.62, 0.3], r: [1.2, 0, x * 0.5] });
  // Scarf.
  b.add(new THREE.TorusGeometry(0.34, 0.12, 8, 18), racer.trim, { p: [0, -0.4, 0], r: [Math.PI / 2, 0, 0] });
  b.add(softBox(0.24, 0.1, 0.62, 0.06), racer.trim, { p: [0.26, -0.34, -0.55], r: [0.25, -0.25, 0] });
  b.add(ball(0.58, 24, 18), racer.fur, { s: [1.06, 0.95, 0.98] });
  EARS[racer.animal](b, racer);
  const eyeY = racer.animal === 'frog' ? 0.52 : 0.1;
  const eyeZ = racer.animal === 'frog' ? 0.33 : 0.5;
  for (const x of [-1, 1]) {
    b.add(ball(0.125), '#130d1f', { p: [x * (racer.animal === 'frog' ? 0.32 : 0.23), eyeY, eyeZ], s: [1, 1.1, 0.5] });
    b.add(ball(0.04, 8, 6), '#ffffff', { p: [x * 0.23 + 0.045, eyeY + 0.05, eyeZ + 0.06] });
  }
  if (racer.animal !== 'elephant' && racer.animal !== 'frog') b.add(ball(0.075), racer.animal === 'rabbit' || racer.animal === 'mouse' ? '#ff5c93' : '#130d1f', { p: [0, -0.02, racer.animal === 'mouse' ? 0.76 : 0.72] });
  // The seam up the back of the head.
  for (let k = 0; k < 6; k += 1) {
    const a = 0.35 + k * 0.32;
    b.add(new THREE.BoxGeometry(0.17, 0.03, 0.03), '#ffffff', { p: [0, Math.cos(a) * 0.555, -Math.sin(a) * 0.575], r: [-a, 0, 0] });
  }
  return b.build();
}

function buildWheel(racer, radius, width) {
  const b = new MeshBuilder();
  buttonParts(b, radius, width, racer.trim, DARK);
  return b.build();
}

let cloth = null;
let flame = null;
const cache = new Map();

/** Returns { root, body, head, wheels, flames } for a racer; geometry is shared between copies. */
export function createKartModel(racer, ghost = false) {
  cloth ??= feltMaterial({ lift: 0.2 });
  flame ??= new THREE.MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
  if (!cache.has(racer.id)) {
    cache.set(racer.id, { body: buildBody(racer), head: buildDriver(racer), front: buildWheel(racer, 0.46, 0.38), rear: buildWheel(racer, 0.56, 0.46), badge: new THREE.MeshStandardMaterial({ map: numberTexture(racer), emissiveMap: numberTexture(racer), emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.8, transparent: true, alphaTest: 0.5 }) });
  }
  const parts = cache.get(racer.id);
  const skin = ghost ? new THREE.MeshBasicMaterial({ color: '#bfefff', transparent: true, opacity: 0.28, depthWrite: false }) : cloth;
  const mesh = (geometry, material = skin) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = !ghost;
    m.receiveShadow = !ghost;
    return m;
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(mesh(parts.body));
  const head = mesh(parts.head);
  head.position.set(0, 2.06, -0.28);
  body.add(head);
  const badge = mesh(new THREE.CircleGeometry(0.45, 26), ghost ? skin : parts.badge);
  badge.position.set(0, 1.37, -1.06);
  badge.rotation.set(0.14, Math.PI, 0, 'YXZ');
  badge.castShadow = false;
  body.add(badge);
  const wheels = [[-0.98, 0.46, 0.98, true], [0.98, 0.46, 0.98, true], [-1.02, 0.56, -1.0, false], [1.02, 0.56, -1.0, false]].map(([x, y, z, front]) => {
    const steer = new THREE.Group();
    steer.position.set(x, y, z);
    const wheel = mesh(front ? parts.front : parts.rear);
    steer.add(wheel);
    root.add(steer);
    return { steer, wheel, front, radius: y };
  });
  const flames = [-0.78, 0.78].map((x) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.5, 12, 1, true), flame);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(x, 0.78, -2.4);
    cone.visible = false;
    body.add(cone);
    return cone;
  });
  return { root, body, head, wheels, flames };
}
