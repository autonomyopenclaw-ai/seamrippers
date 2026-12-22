// The look of everything from the sewing basket: patch boxes, loose buttons, and what karts throw at each other.
import * as THREE from '../vendor/three.module.min.js';
import { MeshBuilder, buttonParts, feltMaterial } from './meshBuilder.js';
import { patchBoxTexture, yarnTexture } from './textures.js';

/** A cube puffed out like a cushion. */
function cushionGeometry(size) {
  const geometry = new THREE.BoxGeometry(size, size, size, 8, 8, 8);
  const p = geometry.attributes.position;
  const h = size / 2;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i) / h, p.getY(i) / h, p.getZ(i) / h];
    const pull = 1 - 0.2 * Math.max(x * x * y * y, y * y * z * z, x * x * z * z);
    p.setXYZ(i, x * h * pull, y * h * pull, z * h * pull);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class ItemMeshes {
  constructor(scene, race, mood) {
    this.scene = scene;
    this.race = race;
    this.felt = feltMaterial();
    this.live = new Map();
    this.holder = new THREE.Object3D();
    const face = patchBoxTexture();
    this.boxes = this.pool(cushionGeometry(2.4), new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: '#ffffff', emissiveIntensity: 0.32, roughness: 0.7 }), race.items.boxes.length);
    const loose = new MeshBuilder();
    buttonParts(loose, 0.62, 0.2, '#ffd23e', '#c07c08');
    this.loose = this.pool(loose.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: '#ffb000', emissiveIntensity: 0.25 }), race.items.looseButtons.length);
    this.shapes = this.buildShapes(mood);
    this.rollers = race.track.rollers.map(() => this.addRoller());
  }

  pool(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
    mesh.count = count;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  buildShapes() {
    const steel = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.25, emissive: '#8899bb', emissiveIntensity: 0.25 });
    const dart = new MeshBuilder();
    dart.add(new THREE.CylinderGeometry(0.09, 0.09, 1.9, 8), '#eef3ff', { p: [0, 0, 0.1], r: [Math.PI / 2, 0, 0] });
    dart.add(new THREE.ConeGeometry(0.09, 0.5, 8), '#eef3ff', { p: [0, 0, 1.3], r: [Math.PI / 2, 0, 0] });
    dart.add(new THREE.SphereGeometry(0.46, 16, 12), '#ff2f55', { p: [0, 0, -0.95] });
    const needle = new MeshBuilder();
    needle.add(new THREE.ConeGeometry(0.2, 2.8, 10), '#f4f8ff', { p: [0, 0, 0.8], r: [Math.PI / 2, 0, 0] });
    needle.add(new THREE.TorusGeometry(0.28, 0.1, 8, 18), '#f4f8ff', { p: [0, 0, -0.8], r: [0, Math.PI / 2, 0], s: [1, 0.7, 1.5] });
    for (let k = 0; k < 8; k += 1) needle.add(new THREE.SphereGeometry(0.13, 8, 6), '#ff3fd0', { p: [Math.sin(k * 0.9) * 0.3, Math.cos(k * 0.8) * 0.18, -1.2 - k * 0.26] });
    const snag = new MeshBuilder();
    buttonParts(snag, 1.0, 0.34, '#c03bff', '#3a0a5a');
    const ball = new THREE.SphereGeometry(2.1, 28, 20);
    const yarnMap = yarnTexture();
    const mothBody = new THREE.BufferGeometry();
    mothBody.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, 0.7, 0.25, 0.4, 0.5, 0.2, -0.45, 0, 0, 0.25, -0.5, 0.2, -0.45, -0.7, 0.25, 0.4], 3));
    mothBody.computeVertexNormals();
    return {
      dart: () => new THREE.Mesh(dart.build(), steel),
      needle: () => new THREE.Mesh(needle.build(), steel),
      snag: () => {
        const mesh = new THREE.Mesh(snag.build(), this.felt);
        mesh.rotation.set(0, 0, Math.PI / 2);
        return mesh;
      },
      yarn: () => new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ map: yarnMap, bumpMap: yarnMap, bumpScale: 4, color: '#ff4d8d', roughness: 1 })),
      moths: () => {
        const swarm = new THREE.Group();
        const wing = new THREE.MeshBasicMaterial({ color: '#f2e2b0', side: THREE.DoubleSide });
        for (let k = 0; k < 9; k += 1) swarm.add(new THREE.Mesh(mothBody, wing));
        return swarm;
      },
    };
  }

  /** A bobbin that rolls from one edge of the road to the other. */
  addRoller() {
    const b = new MeshBuilder();
    const lie = [Math.PI / 2, 0, 0];
    b.add(new THREE.CylinderGeometry(0.95, 0.95, 2.4, 22), '#ff8a2a', { r: lie });
    for (let k = 0; k < 7; k += 1) b.add(new THREE.TorusGeometry(0.96, 0.1, 6, 22), k % 2 ? '#ffb469' : '#ff8a2a', { p: [0, 0, -0.9 + k * 0.3] });
    for (const z of [-1.35, 1.35]) {
      b.add(new THREE.CylinderGeometry(1.45, 1.45, 0.3, 24), '#f2d5a0', { p: [0, 0, z], r: lie });
      for (let k = 0; k < 5; k += 1) b.add(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 10), '#7a4f2a', { p: [Math.cos(k * 1.257) * 0.85, Math.sin(k * 1.257) * 0.85, z], r: lie });
    }
    const mesh = new THREE.Mesh(b.build(), this.felt);
    mesh.castShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  place(mesh, i, x, y, z, turn, size, tilt = 0) {
    const { holder } = this;
    holder.position.set(x, y, z);
    holder.rotation.set(tilt, turn, 0);
    holder.scale.setScalar(size);
    holder.updateMatrix();
    mesh.setMatrixAt(i, holder.matrix);
  }

  step(time, eye) {
    const { items, track } = this.race;
    items.boxes.forEach((box, i) => {
      const inLens = Math.hypot(box.x - eye.x, box.z - eye.z) < 4.5;
      const grow = inLens ? 0 : box.wait > 0 ? Math.max(0, 1 - box.wait * 3) : 1;
      this.place(this.boxes, i, box.x, box.y + 1.7 + Math.sin(time * 2.6 + i) * 0.18, box.z, time * 1.4 + i, Math.max(0.001, grow), 0.25);
    });
    this.boxes.instanceMatrix.needsUpdate = true;
    items.looseButtons.forEach((button, i) => this.place(this.loose, i, button.x, button.y + 0.85, button.z, time * 3 + i * 0.4, button.wait > 0 ? 0.001 : 1));
    this.loose.instanceMatrix.needsUpdate = true;
    this.rollers.forEach((mesh, i) => {
      const roller = track.rollers[i];
      const p = track.rollerAt(roller, this.race.time);
      mesh.position.set(p.x, p.y + 1.45, p.z);
      mesh.rotation.set(0, p.yaw, Math.sin((this.race.time / roller.period) * Math.PI * 2) * 5, 'YXZ');
    });
    this.stepThings(time);
  }

  stepThings(time) {
    const seen = new Set();
    for (const thing of this.race.items.things) {
      seen.add(thing.id);
      let mesh = this.live.get(thing.id);
      if (!mesh) {
        mesh = new THREE.Group();
        mesh.add(this.shapes[thing.kind]());
        mesh.traverse((o) => { o.castShadow = true; });
        this.scene.add(mesh);
        this.live.set(thing.id, mesh);
      }
      const lift = { dart: 0.9, needle: 1.2, snag: 0.35, yarn: 2, moths: 2.4 }[thing.kind];
      mesh.position.set(thing.x, thing.y + lift, thing.z);
      mesh.rotation.y = thing.yaw;
      const inner = mesh.children[0];
      if (thing.kind === 'yarn') inner.rotation.x = time * 16;
      if (thing.kind === 'dart') inner.rotation.z = time * 20;
      if (thing.kind === 'moths') flutter(inner, time, 1.3);
    }
    for (const [id, mesh] of this.live) {
      if (seen.has(id)) continue;
      this.scene.remove(mesh);
      this.live.delete(id);
    }
  }

  makeSwarm() {
    return this.shapes.moths();
  }
}

export function flutter(swarm, time, spread) {
  swarm.children.forEach((moth, k) => {
    moth.position.set(Math.sin(time * 3 + k * 1.7) * spread, Math.sin(time * 4.4 + k * 2.3) * spread * 0.6, Math.cos(time * 3.6 + k * 1.1) * spread);
    moth.rotation.y = time * 2 + k;
    moth.scale.set(0.35 + 0.65 * Math.abs(Math.sin(time * 22 + k)), 1, 1);
  });
}
