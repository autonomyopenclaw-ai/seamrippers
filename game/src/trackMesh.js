// The course you see: ribbon road, corded piping along both edges, zipper pads, ramps, the pin fence,
// corner boards, and the start arch with its chequered line.
import * as THREE from '../vendor/three.module.min.js';
import { MeshBuilder, feltMaterial, softBox } from './meshBuilder.js';
import { createRandom } from './random.js';
import { bannerTexture, checkTexture, chevronTexture, linenTexture, ribbonTexture, zipperTexture } from './textures.js';
import { RAMP_LENGTH, VERGE } from './track.js';

const shadowed = (mesh, cast = true) => {
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
};

/** A strip that follows a path between two side offsets, with v running along it. */
function stripGeometry(path, left, right, lift, tile, height = () => 0) {
  const count = path.closed ? path.count + 1 : path.count;
  const across = 6;
  const position = [];
  const uv = [];
  const index = [];
  for (let k = 0; k < count; k += 1) {
    const i = path.index(k);
    for (let c = 0; c <= across; c += 1) {
      const t = c / across;
      const lat = left(i) + (right(i) - left(i)) * t;
      const x = path.x[i] - path.tz[i] * lat;
      const z = path.z[i] + path.tx[i] * lat;
      position.push(x, path.y[i] + lift + height(x, z), z);
      uv.push(t, (k * path.step) / tile);
      if (k < count - 1 && c < across) {
        const a = k * (across + 1) + c;
        const b = a + across + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Corded piping: a half-round tube in alternating colours along one edge of the ribbon. */
function pipingGeometry(path, side, radius, colors, skip) {
  const [first, second] = colors.map((c) => new THREE.Color(c));
  const position = [];
  const normal = [];
  const color = [];
  const ring = 6;
  const point = (i, r) => {
    const a = (r / ring) * Math.PI;
    const lat = side * (path.half[i] + 0.15) + Math.cos(a) * radius;
    return { x: path.x[i] - path.tz[i] * lat, y: path.y[i] - 0.05 + Math.sin(a) * radius * 0.9, z: path.z[i] + path.tx[i] * lat, nx: -path.tz[i] * Math.cos(a), ny: Math.sin(a), nz: path.tx[i] * Math.cos(a) };
  };
  const last = path.closed ? path.count : path.count - 1;
  for (let k = 0; k < last; k += 1) {
    const i = path.index(k);
    const j = path.index(k + 1);
    if (skip(i, side)) continue;
    const c = Math.floor(k / 2) % 2 ? first : second;
    for (let r = 0; r < ring; r += 1) {
      const quad = [point(i, r), point(j, r), point(i, r + 1), point(i, r + 1), point(j, r), point(j, r + 1)];
      for (const p of quad) {
        position.push(p.x, p.y, p.z);
        normal.push(p.nx, p.ny, p.nz);
        color.push(c.r, c.g, c.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

function buildRibbon(group, track, mood) {
  const { main } = track;
  const road = new THREE.MeshStandardMaterial({ map: ribbonTexture(mood.road, mood.band, mood.hem), roughness: 0.92, side: THREE.DoubleSide });
  group.add(shadowed(new THREE.Mesh(stripGeometry(main, (i) => -main.half[i], (i) => main.half[i], 0, 14), road), false));
  const crosses = (i, side) => {
    const lat = side * (main.half[i] + 0.4);
    const x = main.x[i] - main.tz[i] * lat;
    const z = main.z[i] + main.tx[i] * lat;
    return track.cuts.some((cut) => {
      const c = cut.path.locate(x, z);
      return c.over <= 0 && Math.abs(c.lat) < c.half;
    });
  };
  const cord = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: mood.glow ? mood.piping[0] : '#000000', emissiveIntensity: mood.glow * 0.25, side: THREE.DoubleSide });
  for (const side of [-1, 1]) group.add(shadowed(new THREE.Mesh(pipingGeometry(main, side, 0.5, mood.piping, crosses), cord)));
  for (const cut of track.cuts) {
    const { path } = cut;
    const linen = new THREE.MeshStandardMaterial({ map: linenTexture(mood.cut), roughness: 1, side: THREE.DoubleSide });
    group.add(shadowed(new THREE.Mesh(stripGeometry(path, (i) => -path.half[i], (i) => path.half[i], -0.03, 5), linen), false));
    const onMain = (i, side) => {
      const lat = side * path.half[i];
      const m = main.locate(path.x[i] - path.tz[i] * lat, path.z[i] + path.tx[i] * lat);
      return Math.abs(m.lat) < m.half + 0.5;
    };
    for (const side of [-1, 1]) group.add(shadowed(new THREE.Mesh(pipingGeometry(path, side, 0.3, [mood.cut, '#ffffff'], onMain), cord)));
  }
}

function buildPads(group, track) {
  const map = zipperTexture();
  map.repeat.set(1, 1.5);
  const material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const zip of track.zips) {
    const { path } = zip.cut ? zip.cut : { path: track.main };
    const at = path.locate(zip.x, zip.z);
    const steps = 5;
    const position = [];
    const uv = [];
    const index = [];
    for (let k = 0; k <= steps; k += 1) {
      for (const side of [-1, 1]) {
        const p = path.place(at.s - zip.long / 2 + (k / steps) * zip.long, at.lat + side * zip.half);
        position.push(p.x, p.y + 0.05, p.z);
        uv.push(side < 0 ? 0 : 1, k / steps);
      }
      if (k < steps) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material));
  }
  return map;
}

function buildRamps(group, track, mood) {
  const map = chevronTexture(mood.piping[0], '#ffffff');
  map.center.set(0.5, 0.5);
  map.rotation = Math.PI / 2;
  const top = new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide });
  const sideCloth = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide });
  for (const ramp of track.ramps) {
    const steps = 8;
    const position = [];
    const uv = [];
    const index = [];
    const skirt = [];
    const base = (x, z) => track.main.locate(x, z, ramp.i).y;
    const corner = (k, side) => {
      const along = (k / steps) * RAMP_LENGTH;
      const x = ramp.x + Math.sin(ramp.yaw) * along - Math.cos(ramp.yaw) * side * ramp.half;
      const z = ramp.z + Math.cos(ramp.yaw) * along + Math.sin(ramp.yaw) * side * ramp.half;
      const y0 = base(x, z);
      return { x, z, y0: y0 - 0.1, y: y0 + ramp.rise * (k / steps) ** 1.4 + 0.04 };
    };
    for (let k = 0; k <= steps; k += 1) {
      for (const side of [-1, 1]) {
        const c = corner(k, side);
        position.push(c.x, c.y, c.z);
        uv.push(side < 0 ? 0 : 1, k / steps);
        if (k < steps) {
          const d = corner(k + 1, side);
          skirt.push(c.x, c.y0, c.z, d.x, d.y0, d.z, c.x, c.y, c.z, c.x, c.y, c.z, d.x, d.y0, d.z, d.x, d.y, d.z);
        }
      }
      if (k < steps) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3);
    }
    const [a, b] = [corner(steps, -1), corner(steps, 1)];
    skirt.push(a.x, a.y0, a.z, b.x, b.y0, b.z, a.x, a.y, a.z, a.x, a.y, a.z, b.x, b.y0, b.z, b.x, b.y, b.z);
    const slope = new THREE.BufferGeometry();
    slope.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    slope.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    slope.setIndex(index);
    slope.computeVertexNormals();
    group.add(shadowed(new THREE.Mesh(slope, top)));
    const walls = new THREE.BufferGeometry();
    walls.setAttribute('position', new THREE.Float32BufferAttribute(skirt, 3));
    walls.computeVertexNormals();
    group.add(shadowed(new THREE.Mesh(walls, sideCloth)));
  }
}

/** Dressmaking pins every few metres with thread strung between them, open wherever two corridors meet. */
function buildFence(group, track, mood) {
  const posts = [];
  const runs = [];
  const line = (path, margin, inOther) => {
    for (const side of [-1, 1]) {
      let last = null;
      const gap = 3;
      for (let k = 0; k <= path.count - (path.closed ? 0 : 1); k += gap) {
        const i = path.index(k);
        const lat = side * (path.half[i] + margin);
        const p = { x: path.x[i] - path.tz[i] * lat, y: path.y[i], z: path.z[i] + path.tx[i] * lat };
        if (inOther(p)) {
          last = null;
          continue;
        }
        posts.push(p);
        if (last && Math.hypot(last.x - p.x, last.z - p.z) < 14) runs.push([last, p]);
        last = p;
      }
    }
  };
  line(track.main, VERGE + 0.7, (p) => track.cuts.some((cut) => {
    const c = cut.path.locate(p.x, p.z);
    return c.over <= 0 && Math.abs(c.lat) < c.half + 2;
  }));
  for (const cut of track.cuts) line(cut.path, 2.3, (p) => {
    const m = track.main.locate(p.x, p.z);
    return Math.abs(m.lat) < m.half + VERGE + 0.4;
  });
  const random = createRandom(4);
  const needle = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.05, 2.3, 6).translate(0, 1.1, 0), new THREE.MeshStandardMaterial({ color: '#dfe5f2', metalness: 0.6, roughness: 0.3 }), posts.length);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.36, 10, 7).translate(0, 2.35, 0), new THREE.MeshStandardMaterial({ roughness: 0.25, emissive: '#ffffff', emissiveIntensity: mood.glow * 0.35 }), posts.length);
  const m = new THREE.Matrix4();
  posts.forEach((p, i) => {
    m.makeRotationFromEuler(new THREE.Euler(random.range(-0.1, 0.1), 0, random.range(-0.1, 0.1)));
    m.setPosition(p.x, p.y - 0.1, p.z);
    needle.setMatrixAt(i, m);
    heads.setMatrixAt(i, m);
    heads.setColorAt(i, new THREE.Color(mood.pins[i % mood.pins.length]));
  });
  group.add(shadowed(needle), shadowed(heads));
  const wire = [];
  for (const [a, b] of runs) for (const h of [0.95, 1.65]) wire.push(a.x, a.y + h, a.z, b.x, b.y + h, b.z, a.x, a.y + h + 0.1, a.z, a.x, a.y + h + 0.1, a.z, b.x, b.y + h, b.z, b.x, b.y + h + 0.1, b.z);
  const strands = new THREE.BufferGeometry();
  strands.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  group.add(new THREE.Mesh(strands, new THREE.MeshBasicMaterial({ color: mood.wire, side: THREE.DoubleSide })));
}

/** Arrow boards on the outside of every real corner. */
function buildCornerBoards(group, track, mood) {
  const { main } = track;
  const right = new THREE.MeshStandardMaterial({ map: chevronTexture('#fff8e8', mood.piping[0]), roughness: 0.8, emissive: '#ffffff', emissiveMap: chevronTexture('#fff8e8', mood.piping[0]), emissiveIntensity: mood.glow * 0.4 });
  const board = new THREE.PlaneGeometry(4.2, 2.1);
  let skip = 0;
  for (let i = 0; i < main.count; i += 1) {
    skip -= 1;
    if (skip > 0 || Math.abs(main.bend[i]) < 1 / 34) continue;
    skip = 6;
    const side = -Math.sign(main.bend[i]);
    const p = main.place(i * main.step, side * (main.half[i] + VERGE + 1.8));
    if (track.cuts.some((cut) => {
      const c = cut.path.locate(p.x, p.z);
      return c.over <= 3 && Math.abs(c.lat) < c.half + 4;
    })) continue;
    const mesh = new THREE.Mesh(board, right);
    mesh.position.set(p.x, p.y + 3.5, p.z);
    mesh.rotation.y = p.yaw + Math.PI + side * 0.5;
    if (side > 0) mesh.rotation.z = Math.PI;
    group.add(shadowed(mesh));
  }
}

function buildStart(group, track, mood) {
  const { main } = track;
  const start = main.place(0);
  const half = main.half[0];
  const check = checkTexture();
  const line = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 - 0.4, 4.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: check, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  line.position.set(start.x, start.y + 0.04, start.z);
  line.rotation.y = start.yaw;
  group.add(shadowed(line, false));

  const arch = new THREE.Group();
  arch.position.set(start.x, start.y, start.z);
  arch.rotation.y = start.yaw + Math.PI;
  const b = new MeshBuilder();
  const reach = half + 3.2;
  for (const x of [-1, 1]) {
    // Two giant spools hold up the banner.
    const thread = x < 0 ? '#ff3b4e' : '#2fb6ff';
    for (const y of [0.35, 8.9]) b.add(new THREE.CylinderGeometry(1.9, 1.9, 0.7, 28), '#f2d5a0', { p: [x * reach, y, 0] });
    b.add(new THREE.CylinderGeometry(1.35, 1.35, 8, 28), thread, { p: [x * reach, 4.6, 0] });
    for (let k = 0; k < 22; k += 1) b.add(new THREE.TorusGeometry(1.37, 0.13, 5, 22), k % 2 ? thread : x < 0 ? '#ff6474' : '#62cbff', { p: [x * reach, 0.95 + k * 0.35, 0], r: [Math.PI / 2 + 0.06, 0, 0] });
    b.add(new THREE.SphereGeometry(0.8, 18, 14), '#ffd23e', { p: [x * reach, 9.8, 0] });
  }
  arch.add(shadowed(new THREE.Mesh(b.build(), feltMaterial())));
  const banner = new THREE.Mesh(softBox(reach * 2 - 2.4, 3.3, 0.3, 0.1), new THREE.MeshStandardMaterial({ color: '#5a2ea6' }));
  banner.position.y = 7.3;
  arch.add(shadowed(banner));
  const face = new THREE.MeshStandardMaterial({ map: bannerTexture('SEAMRIPPERS', '#6b35c4', '#ffe14d'), roughness: 0.8, emissive: '#ffffff', emissiveMap: bannerTexture('SEAMRIPPERS', '#6b35c4', '#ffe14d'), emissiveIntensity: 0.38 + mood.glow * 0.25 });
  for (const back of [0, Math.PI]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2 - 2.6, 3.2), face);
    plane.position.set(0, 7.3, back ? -0.2 : 0.2);
    plane.rotation.y = back;
    arch.add(plane);
  }
  group.add(arch);

  // Grid boxes: a stitched bracket in front of each starting place.
  const mark = new MeshBuilder();
  for (let i = 0; i < 8; i += 1) {
    const back = 6 + Math.floor(i / 2) * 6.5 + (i % 2) * 2.4;
    const p = main.place(track.length - back + 2.4, i % 2 ? 3.6 : -3.6);
    mark.add(new THREE.BoxGeometry(3.4, 0.05, 0.28), '#ffffff', { p: [p.x, p.y + 0.03, p.z], r: [0, p.yaw, 0] });
    for (const side of [-1.6, 1.6]) {
      const q = main.place(track.length - back + 1.5, (i % 2 ? 3.6 : -3.6) + side);
      mark.add(new THREE.BoxGeometry(0.28, 0.05, 1.8), '#ffffff', { p: [q.x, q.y + 0.03, q.z], r: [0, q.yaw, 0] });
    }
  }
  group.add(shadowed(new THREE.Mesh(mark.build(), feltMaterial({ rim: 0 })), false));
}

/** Pennants on a sagging string, across the road at a few points of the lap. */
function buildBunting(group, track, mood) {
  const b = new MeshBuilder();
  const flag = new THREE.BufferGeometry();
  flag.setAttribute('position', new THREE.Float32BufferAttribute([-0.62, 0, 0, 0, -1.35, 0, 0.62, 0, 0, 0.62, 0, 0, 0, -1.35, 0, -0.62, 0, 0], 3));
  flag.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  for (const at of [0.03, 0.06, 0.48, 0.66, 0.9, 0.965]) {
    const s = at * track.length;
    const mid = track.main.place(s);
    const span = mid.half + VERGE + 0.7;
    for (const side of [-1, 1]) {
      const p = track.main.place(s, side * span);
      b.add(new THREE.CylinderGeometry(0.2, 0.26, 9.4, 10), '#ffffff', { p: [p.x, p.y + 4.6, p.z] });
      b.add(new THREE.SphereGeometry(0.52, 14, 10), mood.pins[1], { p: [p.x, p.y + 9.5, p.z] });
    }
    const n = 19;
    for (let k = 0; k < n; k += 1) {
      const t = ((k + 0.5) / n) * 2 - 1;
      const p = track.main.place(s, t * span);
      b.add(flag, mood.pins[k % mood.pins.length], { p: [p.x, mid.y + 7.4 + t * t * 1.8, p.z], r: [0, mid.yaw, -t * 0.18], s: 1.15 });
    }
  }
  group.add(shadowed(new THREE.Mesh(b.build(), feltMaterial({ rim: 0.2 }))));
}

/** Everything fixed to the course. Returns { group, zipperMap } so the pads can scroll. */
export function createTrackMesh(track, mood) {
  const group = new THREE.Group();
  buildRibbon(group, track, mood);
  const zipperMap = buildPads(group, track);
  buildRamps(group, track, mood);
  buildFence(group, track, mood);
  buildCornerBoards(group, track, mood);
  buildStart(group, track, mood);
  buildBunting(group, track, mood);
  return { group, zipperMap };
}
