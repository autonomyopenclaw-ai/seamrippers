// The world around the course: rolling quilt, sky with a button for a sun, cotton clouds on strings,
// pom-pom trees, thread spools, pincushion hills and the crowd at the start.
import * as THREE from '../vendor/three.module.min.js';
import { MeshBuilder, buttonParts, feltMaterial } from './meshBuilder.js';
import { createRandom, lerp, smooth } from './random.js';
import { buttonTexture, quiltTexture, yarnTexture } from './textures.js';
import { VERGE } from './track.js';

const REACH = 170;

function bounds(track) {
  const { x, z } = track.main;
  return { x0: Math.min(...x) - REACH, x1: Math.max(...x) + REACH, z0: Math.min(...z) - REACH, z1: Math.max(...z) + REACH };
}

const hill = (x, z) => 5 + 6 * Math.sin(x * 0.021 + 1) * Math.cos(z * 0.024) + 3.5 * Math.sin(x * 0.05 + z * 0.043);

function groundHeight(track, x, z) {
  const near = track.roadNear(x, z);
  const edge = near.gap - VERGE;
  const beside = near.y - (near.gap < -0.8 ? 0.45 : 0.1);
  if (edge < 1) return beside;
  return lerp(lerp(beside, near.mixed, smooth(1, 14, edge)), near.mixed * 0.6 + hill(x, z), smooth(3, 48, edge));
}

function createQuilt(track, mood, box) {
  const w = box.x1 - box.x0;
  const d = box.z1 - box.z0;
  const nx = Math.round(w / 2.6);
  const nz = Math.round(d / 2.6);
  const geometry = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
  geometry.translate((box.x0 + box.x1) / 2, 0, (box.z0 + box.z1) / 2);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, groundHeight(track, x, z));
    uv.setXY(i, x / 66, z / 66);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: quiltTexture(mood.quilt, mood.prints, mood.seam, 12), roughness: 1 }));
  mesh.receiveShadow = true;
  return mesh;
}

function createSky(mood) {
  const uniforms = Object.fromEntries(['top', 'mid', 'low'].map((name, i) => [name, { value: new THREE.Color(mood.sky[i]) }]));
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, top, smoothstep(0.16, 0.75, h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const group = new THREE.Group();
  group.add(sky);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(62, 48), new THREE.MeshBasicMaterial({ map: buttonTexture(...mood.disc), transparent: true, fog: false, toneMapped: false, depthWrite: false }));
  for (const yaw of [0.55, 0.55 + Math.PI]) {
    const face = disc.clone();
    face.position.set(Math.sin(yaw) * 600, 230, Math.cos(yaw) * 600);
    face.lookAt(0, 0, 0);
    group.add(face);
    if (mood.glow < 0.5) break;
  }
  if (mood.glow > 0.5) {
    // Sequins for stars.
    const random = createRandom(9);
    const stars = [];
    for (let i = 0; i < 900; i += 1) {
      const a = random() * 6.283;
      const h = 0.12 + random() * 0.85;
      const r = Math.sqrt(1 - h * h);
      stars.push(Math.cos(a) * r * 650, h * 650, Math.sin(a) * r * 650);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
    group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#fff3c4', size: 3.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));
  }
  return group;
}

/** Scatters copies of a set of geometries over open ground. spots: [{ x, y, z, size, turn, tint }] */
function plant(group, parts, spots) {
  const holder = new THREE.Object3D();
  for (const { geometry, material, tinted } of parts) {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    spots.forEach((spot, i) => {
      holder.position.set(spot.x, spot.y, spot.z);
      holder.rotation.set(spot.lean ?? 0, spot.turn, spot.lean ?? 0);
      holder.scale.setScalar(spot.size);
      holder.updateMatrix();
      mesh.setMatrixAt(i, holder.matrix);
      if (tinted) mesh.setColorAt(i, new THREE.Color(spot.tint));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
}

function findSpots(track, box, random, count, clear, far, sizes, tints, taken) {
  const spots = [];
  for (let tries = 0; spots.length < count && tries < count * 30; tries += 1) {
    const x = random.range(box.x0 + 20, box.x1 - 20);
    const z = random.range(box.z0 + 20, box.z1 - 20);
    const near = track.roadNear(x, z);
    const size = random.range(...sizes);
    if (near.gap < VERGE + clear * size || near.gap > far) continue;
    if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < (t.room + clear * size))) continue;
    const spot = { x, z, y: groundHeight(track, x, z) - 0.2, size, turn: random() * 6.28, tint: random.pick(tints) };
    spots.push(spot);
    taken.push({ x, z, room: clear * size });
  }
  return spots;
}

function plantWorld(group, track, mood, box) {
  const random = createRandom(31);
  const taken = [];
  const felt = feltMaterial();
  const yarn = yarnTexture();
  const fluffy = new THREE.MeshStandardMaterial({ map: yarn, bumpMap: yarn, bumpScale: 3, roughness: 1 });

  // Pincushion hills first, as they need the most room.
  const cushion = new MeshBuilder();
  const lobe = new THREE.SphereGeometry(1, 40, 18, 0, 6.2832, 0, 1.6);
  const at = lobe.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const a = Math.atan2(at.getZ(i), at.getX(i));
    const r = 1 - 0.13 * Math.abs(Math.cos(a * 4)) ** 6;
    at.setXYZ(i, at.getX(i) * r, at.getY(i) * 0.72, at.getZ(i) * r);
  }
  lobe.computeVertexNormals();
  cushion.add(lobe, '#ffffff');
  const pins = new MeshBuilder();
  for (let k = 0; k < 9; k += 1) {
    const a = k * 2.4;
    const t = 0.25 + (k % 3) * 0.24;
    const p = [Math.cos(a) * t, 0.72 * Math.sqrt(1 - t * t) + 0.16, Math.sin(a) * t];
    pins.add(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5), '#e6ebf5', { p, r: [Math.sin(a) * t, 0, -Math.cos(a) * t] });
    pins.add(new THREE.SphereGeometry(0.055, 10, 8), mood.pins[k % mood.pins.length], { p: [p[0] * 1.24, p[1] + 0.2, p[2] * 1.24] });
  }
  plant(group, [{ geometry: cushion.build(), material: felt, tinted: true }, { geometry: pins.build(), material: felt }], findSpots(track, box, random, 16, 1.15, 130, [11, 24], mood.hills, taken));

  // Spools of thread, standing like silos.
  const reel = new MeshBuilder();
  reel.add(new THREE.CylinderGeometry(1, 1, 2.5, 22), '#ffffff', { p: [0, 1.7, 0] });
  for (let k = 0; k < 9; k += 1) reel.add(new THREE.TorusGeometry(1.0, 0.1, 4, 16), k % 2 ? '#ffffff' : '#dcdcdc', { p: [0, 0.6 + k * 0.275, 0], r: [1.62, 0, 0] });
  const wood = new MeshBuilder();
  for (const y of [0.2, 3.15]) wood.add(new THREE.CylinderGeometry(1.45, 1.45, 0.42, 24), '#eec98d', { p: [0, y, 0] });
  wood.add(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 14), '#7a4f2a', { p: [0, 3.38, 0] });
  plant(group, [{ geometry: reel.build(), material: felt, tinted: true }, { geometry: wood.build(), material: felt }], findSpots(track, box, random, 34, 1.7, 80, [1.5, 3.4], mood.trees, taken));

  // Pom-pom trees on knitting-needle trunks.
  const pom = new THREE.SphereGeometry(1.9, 20, 13);
  const pp = pom.attributes.position;
  for (let i = 0; i < pp.count; i += 1) {
    const k = 1 + 0.07 * Math.sin(pp.getX(i) * 9) * Math.sin(pp.getY(i) * 8 + 1) * Math.sin(pp.getZ(i) * 9);
    pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * k + 5.2, pp.getZ(i) * k);
  }
  pom.computeVertexNormals();
  const trunk = new MeshBuilder().add(new THREE.CylinderGeometry(0.2, 0.28, 4, 10), '#f6e2bd', { p: [0, 2, 0] }).build();
  plant(group, [{ geometry: pom, material: fluffy, tinted: true }, { geometry: trunk, material: felt }], findSpots(track, box, random, 230, 2.0, 105, [0.75, 1.9], mood.trees, taken));

  // Buttons half sunk in the cloth, like flowers.
  const button = new MeshBuilder();
  buttonParts(button, 1.2, 0.34, '#ffffff', '#c9c9c9', [0, 0.75, 0]);
  plant(group, [{ geometry: button.build(), material: felt, tinted: true }], findSpots(track, box, random, 130, 1.0, 40, [0.7, 1.6], mood.pins, taken));
  return { fluffy };
}

function createClouds(mood) {
  const random = createRandom(6);
  const b = new MeshBuilder();
  for (let k = 0; k < 26; k += 1) {
    const a = random() * 6.28;
    const r = random.range(150, 420);
    const [x, y, z] = [Math.cos(a) * r, random.range(62, 120), Math.sin(a) * r];
    const s = random.range(6, 12);
    for (let j = 0; j < 6; j += 1) b.add(new THREE.SphereGeometry(1, 12, 9), mood.clouds, { p: [x + (j - 2.5) * s * 0.72, y + Math.sin(j * 1.3) * s * 0.25, z + Math.cos(j * 2.2) * s * 0.4], s: s * (0.75 + 0.35 * Math.sin((j / 5) * 3.14)) });
    b.add(new THREE.CylinderGeometry(0.22, 0.22, 260, 5), '#ffffff', { p: [x, y + 130, z] });
  }
  const mesh = new THREE.Mesh(b.build(), feltMaterial({ rim: 0.3, fog: false, emissive: mood.clouds, emissiveIntensity: 0.18 }));
  return mesh;
}

/** Two banks of stuffed spectators along the start straight. They hop: see step(). */
function createCrowd(track, mood) {
  const group = new THREE.Group();
  const stand = new MeshBuilder();
  const seats = [];
  const random = createRandom(14);
  for (const side of [-1, 1]) {
    for (let block = -3; block < 5; block += 1) {
      const s = track.length + block * 11 + 3;
      for (let row = 0; row < 3; row += 1) {
        const p = track.main.place(s, side * (track.main.half[0] + VERGE + 4 + row * 2.2));
        stand.add(new THREE.BoxGeometry(2.2, 1.5 + row * 1.5, 10.4), row % 2 ? mood.piping[0] : '#fff6e4', { p: [p.x, p.y + 0.4 + row * 0.75, p.z], r: [0, p.yaw, 0] });
        for (let k = 0; k < 6; k += 1) {
          if (random() < 0.12) continue;
          const q = track.main.place(s + (k - 2.5) * 1.65, side * (track.main.half[0] + VERGE + 4 + row * 2.2));
          seats.push({ x: q.x, y: q.y + 1.8 + row * 1.5, z: q.z, turn: q.yaw + side * Math.PI / 2, beat: random() * 6.28, tint: random.pick([...mood.trees, ...mood.pins]) });
        }
      }
    }
  }
  const bench = new THREE.Mesh(stand.build(), feltMaterial());
  bench.castShadow = bench.receiveShadow = true;
  group.add(bench);
  const fan = new MeshBuilder();
  fan.add(new THREE.SphereGeometry(0.52, 10, 7), '#ffffff', { p: [0, 0.75, 0] });
  fan.add(new THREE.SphereGeometry(0.5, 8, 6), '#ffffff', { s: [0.9, 1.05, 0.8] });
  for (const x of [-1, 1]) {
    fan.add(new THREE.SphereGeometry(0.2, 7, 5), '#ffffff', { p: [x * 0.38, 1.2, 0] });
    fan.add(new THREE.SphereGeometry(0.08, 5, 4), '#120c1e', { p: [x * 0.18, 0.85, 0.47] });
    fan.add(new THREE.CapsuleGeometry(0.11, 0.5, 2, 6), '#ffffff', { p: [x * 0.55, 0.5, 0.1], r: [0, 0, x * -0.6] });
  }
  const fans = new THREE.InstancedMesh(fan.build(), feltMaterial(), seats.length);
  seats.forEach((seat, i) => fans.setColorAt(i, new THREE.Color(seat.tint)));
  fans.castShadow = true;
  fans.frustumCulled = false;
  group.add(fans);
  const holder = new THREE.Object3D();
  const step = (time) => {
    seats.forEach((seat, i) => {
      holder.position.set(seat.x, seat.y + Math.max(0, Math.sin(time * 6 + seat.beat)) * 0.45, seat.z);
      holder.rotation.set(0, seat.turn, Math.sin(time * 3 + seat.beat) * 0.12);
      holder.updateMatrix();
      fans.setMatrixAt(i, holder.matrix);
    });
    fans.instanceMatrix.needsUpdate = true;
  };
  step(0);
  return { group, step };
}

/** Builds the whole backdrop. Returns { group, sky, step(time) }. */
export function createScenery(track, mood) {
  const group = new THREE.Group();
  const box = bounds(track);
  group.add(createQuilt(track, mood, box));
  plantWorld(group, track, mood, box);
  group.add(createClouds(mood));
  const crowd = createCrowd(track, mood);
  group.add(crowd.group);
  return { group, sky: createSky(mood), step: crowd.step };
}
