// The golden thread. Whoever leads sews one behind them; anyone chasing who drives along it is pulled
// faster. The better the leader's line, the better the road they lay for the pack.
import { THREAD } from './config.js';

export class GoldenThread {
  constructor() {
    this.stitches = [];
    this.serial = 0;
    this.last = null;
  }

  step(leader, karts, time) {
    if (leader && !leader.air && leader.speed > 6) {
      const far = !this.last || Math.hypot(leader.x - this.last.x, leader.z - this.last.z) >= THREAD.spacing;
      if (far) this.sew(leader, time);
    }
    for (const kart of karts) kart.onThread = kart !== leader && !kart.finished && this.under(kart, time);
  }

  sew(leader, time) {
    const stitch = { x: leader.x, y: leader.y, z: leader.z, yaw: leader.heading, time, id: this.serial };
    this.serial += 1;
    this.last = stitch;
    this.stitches.push(stitch);
    if (this.stitches.length > THREAD.max) this.stitches.shift();
  }

  under(kart, time) {
    for (const stitch of this.stitches) {
      if (time - stitch.time < 0.3) continue;
      const dx = stitch.x - kart.x;
      const dz = stitch.z - kart.z;
      if (dx * dx + dz * dz < THREAD.reach * THREAD.reach && Math.cos(stitch.yaw - kart.heading) > 0.6) return true;
    }
    return false;
  }
}
