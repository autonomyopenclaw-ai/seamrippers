// Sparks, lint, flame and confetti: one pool of points drawn in a single call.
import * as THREE from '../vendor/three.module.min.js';

const SIZE = 2600;

export class Particles {
  constructor() {
    this.next = 0;
    this.data = Array.from({ length: SIZE }, () => ({ life: 0, span: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, drop: 0, size: 1, fade: 1 }));
    this.position = new Float32Array(SIZE * 3);
    this.color = new Float32Array(SIZE * 3);
    this.look = new Float32Array(SIZE * 3); // size, opacity, shape
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3));
    geometry.setAttribute('tint', new THREE.BufferAttribute(this.color, 3));
    geometry.setAttribute('look', new THREE.BufferAttribute(this.look, 3));
    this.geometry = geometry;
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { scale: { value: 600 } },
      vertexShader: `attribute vec3 tint; attribute vec3 look; varying vec3 vTint; varying vec2 vLook; uniform float scale;
        void main() { vTint = tint; vLook = look.yz; vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p; gl_PointSize = look.y <= 0.0 ? 0.0 : min(90.0, look.x * scale / max(0.1, -p.z)); }`,
      fragmentShader: `varying vec3 vTint; varying vec2 vLook;
        void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float a;
          if (vLook.y < 0.5) a = smoothstep(1.0, 0.2, length(p));
          else if (vLook.y < 1.5) { a = max(smoothstep(0.35, 0.0, abs(p.x) * (1.0 + 4.0 * abs(p.y))), smoothstep(0.35, 0.0, abs(p.y) * (1.0 + 4.0 * abs(p.x)))); a = max(a * step(length(p), 1.0), smoothstep(0.5, 0.0, length(p))); }
          else a = step(max(abs(p.x), abs(p.y) * 1.7), 0.95);
          if (a * vLook.x < 0.02) discard;
          gl_FragColor = vec4(vTint, a * vLook.x);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Points(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  /** shape: 0 soft puff, 1 star spark, 2 snip of cloth */
  spawn(x, y, z, vx, vy, vz, color, { life = 0.5, size = 0.4, drop = 12, shape = 1 } = {}) {
    const i = this.next;
    this.next = (this.next + 1) % SIZE;
    Object.assign(this.data[i], { life, span: life, x, y, z, vx, vy, vz, drop, size });
    this.color.set(color, i * 3);
    this.look[i * 3 + 2] = shape;
  }

  step(dt) {
    for (let i = 0; i < SIZE; i += 1) {
      const p = this.data[i];
      if (p.life <= 0) {
        this.look[i * 3 + 1] = 0;
        continue;
      }
      p.life -= dt;
      p.vy -= p.drop * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      this.position.set([p.x, p.y, p.z], i * 3);
      this.look[i * 3] = p.size;
      this.look[i * 3 + 1] = Math.max(0, Math.min(1, (p.life / p.span) * 1.6));
    }
    for (const name of ['position', 'tint', 'look']) this.geometry.attributes[name].needsUpdate = true;
  }
}
