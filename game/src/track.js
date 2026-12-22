// The course as the simulation sees it: the main loop, its shortcuts, what surface lies under a
// point, where the pins fence you in, and the racing line the rivals learn from.
import { clamp, lerp } from './random.js';
import { Path } from './path.js';

export const VERGE = 6.5; // felt between the ribbon's piping and the pin fence
export const RAMP_LENGTH = 9;

export class Track {
  constructor(def) {
    this.def = def;
    this.main = new Path(def.points, true);
    this.length = this.main.length;
    this.cuts = (def.cuts ?? []).map((cut) => this.buildCut(cut));
    this.zips = def.zips.map((z) => this.feature(z, { half: 2.2, long: 7 }));
    this.ramps = def.ramps.map((r) => this.feature(r, { long: RAMP_LENGTH }));
    // Every shortcut opens with a zipper of its own: you pay in nerve, not speed.
    this.cuts.forEach((cut) => {
      const spot = cut.path.place(cut.path.length * 0.42);
      this.zips.push({ ...spot, s: lerp(cut.from, cut.to, 0.42), lat: 0, half: 2.2, long: 7, cut });
    });
    this.rollers = (def.rollers ?? []).map((r) => this.feature(r, { period: r.period }));
    this.boxSpots = def.boxes.flatMap((at) => [-5.4, -1.8, 1.8, 5.4].map((lat) => this.feature({ at, lat }, {})));
    this.looseSpots = def.looseRows.flatMap((row) => [0, 1, 2, 3, 4].map((k) => {
      const s = row.at * this.length + k * 4.5;
      return { s, lat: row.lat, ...this.main.place(s, row.lat) };
    }));
    this.line = this.solveRacingLine();
  }

  feature(spec, extra) {
    const s = spec.at * this.length;
    const lat = spec.lat ?? 0;
    return { ...extra, ...spec, s, lat, ...this.main.place(s, lat), ...(spec.half ? { half: spec.half } : extra.half ? { half: extra.half } : {}) };
  }

  buildCut(cut) {
    const from = cut.from * this.length;
    const to = cut.to * this.length;
    const a = this.main.place(from);
    const b = this.main.place(to);
    const points = [[a.x, a.z, a.y, cut.half], ...cut.via.map((v) => [v[0], v[1], v[2], cut.half]), [b.x, b.z, b.y, cut.half]];
    return { from, to, half: cut.half, path: new Path(points, false) };
  }

  /** Slides the centre line sideways until it bends as little as the ribbon allows: the fast way round. */
  solveRacingLine() {
    const { main } = this;
    const n = main.count;
    const off = new Float64Array(n);
    const px = (i) => main.x[i] - main.tz[i] * off[i];
    const pz = (i) => main.z[i] + main.tx[i] * off[i];
    for (let pass = 0; pass < 500; pass += 1) {
      for (let i = 0; i < n; i += 1) {
        const a = main.index(i - 5);
        const b = main.index(i + 5);
        const mx = (px(a) + px(b)) / 2 - main.x[i];
        const mz = (pz(a) + pz(b)) / 2 - main.z[i];
        const want = -mx * main.tz[i] + mz * main.tx[i];
        const room = main.half[i] - 3.2;
        off[i] = clamp(lerp(off[i], want, 0.5), -room, room);
      }
    }
    return off;
  }

  /** What lies under (x, z): lap distance, side offset, height, road or felt, and how far past the fence. */
  probe(x, z, hint = -1) {
    const m = this.main.locate(x, z, hint);
    const spot = { s: m.s, lat: m.lat, y: m.y, half: m.half, road: Math.abs(m.lat) <= m.half, beyond: Math.abs(m.lat) - m.half - VERGE, cut: null, path: this.main, i: m.i, hint: m.i };
    if (!spot.road) {
      for (const cut of this.cuts) {
        const c = cut.path.locate(x, z);
        if (c.over > 0) continue;
        const past = Math.abs(c.lat) - c.half;
        const inside = past <= 0;
        if (inside || past < Math.abs(m.lat) - m.half) {
          const t = clamp(c.s / cut.path.length, 0, 1);
          const s = lerp(cut.from, cut.to, t);
          const near = clamp((Math.abs(m.lat) - m.half) / 5, 0, 1);
          // The fence is wherever you are outside both corridors.
          const beyond = Math.min(spot.beyond, past - 1.6);
          Object.assign(spot, { s, lat: c.lat, y: lerp(m.y, c.y, m.d < 40 ? near : 1), half: c.half, road: inside, beyond, cut, path: cut.path, i: c.i, hint: this.main.index(Math.round(s / this.main.step)) });
        }
      }
    }
    spot.y += this.rampHeight(x, z);
    if (!spot.road) spot.y -= 0.1;
    return spot;
  }

  rampHeight(x, z) {
    for (const ramp of this.ramps) {
      const dx = x - ramp.x;
      const dz = z - ramp.z;
      const along = dx * Math.sin(ramp.yaw) + dz * Math.cos(ramp.yaw);
      const side = -dx * Math.cos(ramp.yaw) + dz * Math.sin(ramp.yaw);
      if (along >= 0 && along <= RAMP_LENGTH && Math.abs(side) <= ramp.half) return ramp.rise * (along / RAMP_LENGTH) ** 1.4;
    }
    return 0;
  }

  /** True when a kart at (x, z) is on zipper z. */
  onZip(zip, x, z) {
    const dx = x - zip.x;
    const dz = z - zip.z;
    const along = dx * Math.sin(zip.yaw) + dz * Math.cos(zip.yaw);
    const side = -dx * Math.cos(zip.yaw) + dz * Math.sin(zip.yaw);
    return Math.abs(along) < zip.long / 2 + 0.6 && Math.abs(side) < zip.half + 0.5;
  }

  rollerAt(roller, time) {
    const reach = this.main.half[roller.i] - 1.5;
    return this.main.place(roller.s, Math.sin((time / roller.period) * Math.PI * 2) * reach);
  }

  /** Ground height for scenery and terrain far from the road, where no kart ever drives. */
  roadNear(x, z) {
    const m = this.main.locate(x, z);
    let best = { y: m.y, gap: Math.abs(m.d) - m.half, half: m.half, lat: m.lat };
    let sum = 0;
    let total = 0;
    for (let i = 0; i < this.main.count; i += 3) {
      const d2 = (x - this.main.x[i]) ** 2 + (z - this.main.z[i]) ** 2;
      const w = 1 / (d2 * d2 + 1);
      sum += this.main.y[i] * w;
      total += w;
    }
    const mixed = sum / total;
    for (const cut of this.cuts) {
      const c = cut.path.locate(x, z);
      if (c.d - c.half < best.gap) {
        const near = clamp((m.d - m.half) / 5, 0, 1);
        best = { y: lerp(m.y, c.y, near), gap: c.d - c.half, half: c.half, lat: c.lat };
      }
    }
    return { ...best, mixed };
  }
}
