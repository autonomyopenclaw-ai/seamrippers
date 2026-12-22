// Sews many coloured primitives into one geometry, so a kart or a tree costs a single draw call,
// and holds the shared felt material with its soft, fuzzy rim of light.
import * as THREE from '../vendor/three.module.min.js';
import { feltTexture } from './textures.js';

const scratch = new THREE.Object3D();

export class MeshBuilder {
  constructor() {
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.color = [];
  }

  /** at: { p: [x,y,z], r: [x,y,z], s: number | [x,y,z] } */
  add(geometry, color, at = {}) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    scratch.position.set(...(at.p ?? [0, 0, 0]));
    scratch.rotation.set(...(at.r ?? [0, 0, 0]));
    const s = at.s ?? 1;
    scratch.scale.set(...(Array.isArray(s) ? s : [s, s, s]));
    scratch.updateMatrix();
    const placed = flat.clone().applyMatrix4(scratch.matrix);
    const c = new THREE.Color(color);
    const count = placed.attributes.position.count;
    for (let i = 0; i < count * 3; i += 1) {
      this.position.push(placed.attributes.position.array[i]);
      this.normal.push(placed.attributes.normal.array[i]);
    }
    for (let i = 0; i < count; i += 1) {
      this.uv.push(placed.attributes.uv ? placed.attributes.uv.array[i * 2] * 3 : 0, placed.attributes.uv ? placed.attributes.uv.array[i * 2 + 1] * 3 : 0);
      this.color.push(c.r, c.g, c.b);
    }
    return this;
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    return geometry;
  }
}

let weave = null;

/** Cloth that catches light round its edges, the way felt fuzz does. */
export function feltMaterial(options = {}) {
  weave ??= feltTexture();
  const { rim = 0.55, lift = 0.06, ...rest } = options;
  const material = new THREE.MeshStandardMaterial({ map: weave, bumpMap: weave, bumpScale: 1.2, roughness: 0.88, metalness: 0, vertexColors: true, ...rest });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float fuzz = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6);
      outgoingLight += (diffuseColor.rgb * 0.8 + 0.12) * fuzz * ${rim.toFixed(2)} + diffuseColor.rgb * ${lift.toFixed(2)};
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => `felt${rim}/${lift}`;
  return material;
}

/** A box with rounded edges, centred on the origin. */
export function softBox(w, h, d, r = 0.12) {
  const shape = new THREE.Shape();
  const x = w / 2 - r;
  const y = h / 2 - r;
  shape.absarc(x, y, r * 0.6, 0, Math.PI / 2);
  shape.absarc(-x, y, r * 0.6, Math.PI / 2, Math.PI);
  shape.absarc(-x, -y, r * 0.6, Math.PI, Math.PI * 1.5);
  shape.absarc(x, -y, r * 0.6, Math.PI * 1.5, Math.PI * 2);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, d - r * 0.8), bevelEnabled: true, bevelSize: r * 0.4, bevelThickness: r * 0.4, bevelSegments: 3, curveSegments: 5 });
  geometry.translate(0, 0, -Math.max(0.01, d - r * 0.8) / 2);
  return geometry;
}

/** A coat button standing on its edge: axis along x. */
export function buttonParts(builder, radius, thick, color, dark, at = [0, 0, 0]) {
  const turn = [0, 0, Math.PI / 2];
  builder.add(new THREE.CylinderGeometry(radius, radius, thick, 22), dark, { p: at, r: turn });
  for (const side of [-1, 1]) {
    const x = at[0] + side * thick * 0.5;
    builder.add(new THREE.CylinderGeometry(radius * 0.78, radius * 0.78, 0.05, 20), color, { p: [x, at[1], at[2]], r: turn });
    for (let k = 0; k < 4; k += 1) {
      const a = k * 1.571 + 0.785;
      builder.add(new THREE.CylinderGeometry(radius * 0.13, radius * 0.13, 0.03, 8), dark, { p: [x + side * 0.03, at[1] + Math.sin(a) * radius * 0.34, at[2] + Math.cos(a) * radius * 0.34], r: turn });
    }
  }
}
