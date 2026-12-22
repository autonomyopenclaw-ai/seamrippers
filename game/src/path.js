// A smooth line through control points, resampled to even spacing, with everything the
// race needs to ask of it: where a point lies along it, how far to the side, how sharply it bends.
// Side offsets ("lat") are positive to the driver's right.
import { clamp } from './random.js';

function catmull(a, b, c, d, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

export class Path {
  /** points: [x, z, y, halfWidth] each; closed loops join the last to the first. */
  constructor(points, closed, spacing = 2) {
    this.closed = closed;
    const dense = [];
    const count = points.length;
    const at = (i) => (closed ? points[(i + count) % count] : points[clamp(i, 0, count - 1)]);
    const spans = closed ? count : count - 1;
    for (let i = 0; i < spans; i += 1) {
      for (let k = 0; k < 40; k += 1) {
        const t = k / 40;
        dense.push([0, 1, 2, 3].map((axis) => catmull(at(i - 1)[axis], at(i)[axis], at(i + 1)[axis], at(i + 2)[axis], t)));
      }
    }
    dense.push(closed ? dense[0].slice() : at(count - 1).slice());
    this.resample(dense, spacing);
  }

  resample(dense, spacing) {
    const reach = [0];
    for (let i = 1; i < dense.length; i += 1) reach.push(reach[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    this.length = reach[reach.length - 1];
    const cells = Math.round(this.length / spacing);
    this.count = this.closed ? cells : cells + 1;
    this.step = this.length / cells;
    for (const key of ['x', 'z', 'y', 'half', 'tx', 'tz', 'bend']) this[key] = new Float64Array(this.count);
    let j = 0;
    for (let i = 0; i < this.count; i += 1) {
      const want = i * this.step;
      while (j < reach.length - 2 && reach[j + 1] < want) j += 1;
      const t = clamp((want - reach[j]) / (reach[j + 1] - reach[j] || 1), 0, 1);
      ['x', 'z', 'y', 'half'].forEach((key, axis) => {
        this[key][i] = dense[j][axis] + (dense[j + 1][axis] - dense[j][axis]) * t;
      });
    }
    for (let i = 0; i < this.count; i += 1) {
      const a = this.index(i - 1);
      const b = this.index(i + 1);
      const dx = this.x[b] - this.x[a];
      const dz = this.z[b] - this.z[a];
      const size = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / size;
      this.tz[i] = dz / size;
    }
    for (let i = 0; i < this.count; i += 1) {
      const a = this.index(i - 2);
      const b = this.index(i + 2);
      // Positive bend turns right.
      this.bend[i] = -(this.tz[a] * this.tx[b] - this.tx[a] * this.tz[b]) / (4 * this.step);
    }
  }

  index(i) {
    return this.closed ? ((i % this.count) + this.count) % this.count : clamp(i, 0, this.count - 1);
  }

  /** The nearest place on the path. With a hint only nearby samples are searched, so a kart never skips to another stretch. */
  locate(x, z, hint = -1, window = 24) {
    let best = 0;
    let bestD = Infinity;
    const from = hint < 0 ? 0 : hint - window;
    const to = hint < 0 ? this.count - 1 : hint + window;
    for (let k = from; k <= to; k += 1) {
      const i = this.index(k);
      const dx = x - this.x[i];
      const dz = z - this.z[i];
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    const dx = x - this.x[best];
    const dz = z - this.z[best];
    const along = dx * this.tx[best] + dz * this.tz[best];
    const next = this.index(best + (along > 0 ? 1 : -1));
    const t = Math.min(1, Math.abs(along) / this.step);
    return {
      i: best,
      s: best * this.step + clamp(along, -this.step, this.step),
      lat: -dx * this.tz[best] + dz * this.tx[best],
      over: Math.abs(along) - this.step,
      d: Math.sqrt(bestD),
      y: this.y[best] + (this.y[next] - this.y[best]) * t,
      half: this.half[best] + (this.half[next] - this.half[best]) * t,
    };
  }

  /** World position and heading at distance s along the path, lat metres to the right. */
  place(s, lat = 0) {
    const f = s / this.step;
    const i = Math.floor(f);
    const t = f - i;
    const a = this.index(i);
    const b = this.index(i + 1);
    const tx = this.tx[a] + (this.tx[b] - this.tx[a]) * t;
    const tz = this.tz[a] + (this.tz[b] - this.tz[a]) * t;
    return {
      x: this.x[a] + (this.x[b] - this.x[a]) * t - tz * lat,
      z: this.z[a] + (this.z[b] - this.z[a]) * t + tx * lat,
      y: this.y[a] + (this.y[b] - this.y[a]) * t,
      half: this.half[a],
      yaw: Math.atan2(tx, tz),
      i: a,
    };
  }
}
