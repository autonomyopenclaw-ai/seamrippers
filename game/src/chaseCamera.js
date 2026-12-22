// The camera on a string behind your kart: lags into corners, widens with speed, shakes on a hit.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, wrapAngle } from './random.js';

export class ChaseCamera {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.1, 1500);
    this.yaw = null;
    this.y = 0;
    this.shake = 0;
    this.fov = 64;
    this.orbit = 0;
  }

  kick(amount) {
    this.shake = Math.max(this.shake, amount);
  }

  snap(kart) {
    this.yaw = kart.heading;
    this.y = kart.y;
  }

  /** Before the lights: a swoop from in front of the grid, past every face, to your own back bumper. */
  flyIn(kart, t) {
    const { camera } = this;
    const ease = t * t * (3 - 2 * t);
    const from = { x: kart.x, y: kart.y, z: kart.z };
    const end = camera.position.clone();
    const look = camera.quaternion.clone();
    const [fx, fz] = [Math.sin(kart.yaw), Math.cos(kart.yaw)];
    const swing = Math.sin(ease * Math.PI) * 9;
    const front = 27 - ease * 6;
    camera.position.set(from.x + fx * front + fz * (3.5 + swing), from.y + 4.4 + ease * 2, from.z + fz * front - fx * (3.5 + swing));
    camera.lookAt(from.x + fx * 5 - fz * -3, from.y + 1.2, from.z + fz * 5 - fx * 3);
    camera.position.lerp(end, ease);
    camera.quaternion.slerp(look, ease);
  }

  /** mode: 'chase', 'back' (looking behind) or 'orbit' (after the finish). */
  step(kart, dt, mode = 'chase') {
    if (this.yaw === null) this.snap(kart);
    const boosting = kart.boost > 0 && kart.spin <= 0;
    this.yaw += wrapAngle(kart.heading - kart.slide * 0.35 - this.yaw) * (1 - Math.exp(-dt * 6.5));
    this.y = lerp(this.y, kart.y, 1 - Math.exp(-dt * (kart.air ? 5 : 11)));
    this.fov = lerp(this.fov, 62 + clamp(kart.speed / 33, 0, 1) * 6 + (boosting ? 11 : 0), 1 - Math.exp(-dt * 5));
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.orbit = mode === 'orbit' ? this.orbit + dt * 0.55 : 0;
    // The finish cuts to a camera out in front, looking back at you and the arch, then drifts round.
    const yaw = this.yaw + (mode === 'back' ? Math.PI : 0) + (mode === 'orbit' ? 2.86 + this.orbit * 0.35 : 0);
    const far = mode === 'orbit' ? 8 : 7.4 + (boosting ? 0.7 : 0);
    const high = mode === 'orbit' ? 2.7 : 4.0;
    const wobble = this.shake * 0.35;
    const { camera } = this;
    camera.position.set(
      kart.x - Math.sin(yaw) * far + Math.sin(kart.x * 9) * wobble,
      this.y + high + Math.cos(kart.z * 11) * wobble,
      kart.z - Math.cos(yaw) * far,
    );
    const ahead = mode === 'orbit' ? 0 : 7;
    camera.lookAt(kart.x + Math.sin(yaw) * ahead, this.y + (mode === 'orbit' ? 2.0 : 1.15), kart.z + Math.cos(yaw) * ahead);
    camera.rotateZ(kart.slide * 0.07);
    camera.fov = this.fov;
    camera.updateProjectionMatrix();
  }
}
