// A rival at the wheel. It gets the same pedals and wheel as you: it reads the racing line ahead,
// drifts when the bend is long enough to pay, dodges snags, and picks its moment to use an item.
import { clamp, wrapAngle } from './random.js';

export class AiDriver {
  constructor(kart, track, level, random) {
    this.kart = kart;
    this.track = track;
    this.level = level;
    this.random = random;
    this.lane = ((kart.index % 4) - 1.5) * 2.1;
    this.wander = this.lane;
    this.goal = null;
    this.boxes = [];
    this.nerve = random();
    this.hold = random.range(0.8, 2.5);
    this.route = null;
    this.lastLap = -1;
    this.dodge = 0;
    this.rest = 0;
  }

  /** Decides once a lap, at the mouth of each shortcut, whether to take it. */
  chooseRoute() {
    const { kart, track } = this;
    for (const cut of track.cuts) {
      const gap = cut.from - kart.s;
      if (gap > 0 && gap < 22 && this.lastLap !== kart.lap) {
        this.lastLap = kart.lap;
        const eager = kart.boost > 0.4 || kart.item === 'zip' ? 0.25 : 0;
        this.route = this.random() < 0.22 * this.level.drift + eager ? cut : null;
      }
    }
    if (this.route && kart.s > this.route.to - 4) this.route = null;
  }

  aim(reach) {
    const { kart, track } = this;
    if (this.route && kart.s > this.route.from - 12) {
      const cut = this.route;
      const here = kart.spot.cut === cut ? cut.path.locate(kart.x, kart.z).s : Math.max(0, kart.s - cut.from) * (cut.path.length / (cut.to - cut.from));
      if (here + reach < cut.path.length) return cut.path.place(here + reach * 0.8);
    }
    const s = kart.s + reach;
    const { main } = track;
    const i = main.index(Math.round(s / main.step));
    const room = main.half[i] - 2.8;
    const line = this.goal ? this.goal.lat : clamp(track.line[i], -room + 1.5, room - 1.5) + this.wander;
    return main.place(s, clamp(line + this.dodge, -room, room));
  }

  /** Something worth steering for on the next stretch: a zipper, or a patch box when the hands are empty. */
  seekGoal() {
    const { kart, track } = this;
    const reachable = (thing) => {
      const gap = thing.s - kart.s;
      return !thing.cut && !(thing.wait > 0) && gap > 6 && gap < 46 && Math.abs(thing.lat - kart.spot.lat) < gap * 0.22;
    };
    const near = (list) => list.filter(reachable).sort((a, b) => Math.abs(a.lat - kart.spot.lat - this.lane * 0.4) - Math.abs(b.lat - kart.spot.lat - this.lane * 0.4))[0];
    this.goal = near(track.zips) ?? (kart.item || kart.roulette > 0 ? null : near(this.boxes)) ?? null;
  }

  /** Total turn, in radians, over the next stretch: positive bends right. */
  bendAhead(from, metres) {
    const { main } = this.track;
    const start = Math.round((this.kart.s + from) / main.step);
    const steps = Math.round(metres / main.step);
    let sum = 0;
    for (let k = 0; k < steps; k += 1) sum += main.bend[main.index(start + k)] * main.step;
    return sum;
  }

  drive(race, dt) {
    const { kart, track } = this;
    this.chooseRoute();
    this.lookOut(race, dt);
    this.boxes = race.items.boxes;
    this.seekGoal();
    const target = this.aim(9 + Math.max(0, kart.speed) * 0.42);
    const want = Math.atan2(target.x - kart.x, target.z - kart.z);
    const error = wrapAngle(want - kart.yaw);
    const steer = clamp(-error * 3.2, -1, 1);

    const bend = this.bendAhead(2, 34);
    this.rest = Math.max(0, this.rest - dt);
    let drift = kart.drift !== 0;
    if (!drift && !this.route && !kart.air) drift = this.level.drift > 0.3 && Math.abs(bend) > 0.62 && Math.sign(bend) === Math.sign(steer) && Math.abs(steer) > 0.32 && this.rest <= 0 && kart.spot.lat * Math.sign(bend) < kart.spot.half - 4 && this.nerve < this.level.drift + 0.1;
    else if (drift && !kart.air) {
      const over = Math.abs(this.bendAhead(2, 16)) < 0.16 || error * kart.drift > 0.22 || kart.spot.lat * kart.drift > kart.spot.half - 2.6;
      if (over) {
        drift = false;
        this.rest = 0.7;
      }
    }
    if (kart.air) drift = kart.airTime > 0.12 && this.nerve < this.level.drift;

    const sharp = Math.abs(error) > 0.75 && kart.speed > 20;
    const input = { gas: !sharp, brake: sharp, steer, drift, use: this.wantsItem(race, dt), back: false };
    if (kart.speed < 3 && race.time > 2) kart.stuck += dt;
    else kart.stuck = 0;
    if (kart.stuck > 2) race.rescue(kart);
    return input;
  }

  lookOut(race, dt) {
    const { kart, track } = this;
    let dodge = 0;
    const ahead = (thing) => (thing.s ?? track.main.locate(thing.x, thing.z, thing.hint).s) - kart.s;
    for (const thing of race.items.things) {
      if (thing.kind !== 'snag') continue;
      const gap = ahead(thing);
      if (gap < 2 || gap > 26) continue;
      const side = track.main.locate(thing.x, thing.z, thing.hint).lat - kart.spot.lat;
      if (Math.abs(side) < 2.6) dodge -= (Math.sign(side) || 1) * 4;
    }
    for (const roller of track.rollers) {
      const gap = roller.s - kart.s;
      if (gap < 2 || gap > 34) continue;
      const p = track.rollerAt(roller, race.time + gap / Math.max(12, kart.speed));
      const side = track.main.locate(p.x, p.z, roller.i).lat - kart.spot.lat;
      if (Math.abs(side) < 4) dodge -= (Math.sign(side) || 1) * 5 * this.level.items;
    }
    for (const other of race.karts) {
      const gap = other.s - kart.s;
      if (other === kart || gap < 1 || gap > 11 || other.speed > kart.speed + 1) continue;
      const side = other.spot.lat - kart.spot.lat;
      if (Math.abs(side) < 2.4) dodge -= (Math.sign(side) || 1) * 3.4;
    }
    this.dodge += (dodge - this.dodge) * Math.min(1, dt * 4);
  }

  wantsItem(race, dt) {
    const { kart } = this;
    if (!kart.item) {
      this.hold = this.random.range(0.7, 2.8) / this.level.items;
      return false;
    }
    this.hold -= dt;
    if (this.hold > 0) return false;
    const straight = Math.abs(this.bendAhead(0, 30)) < 0.4;
    const rival = race.karts.find((k) => k.place === kart.place - 1);
    const gap = rival ? rival.progress - kart.progress : Infinity;
    if (kart.item === 'zip' || kart.item === 'triplezip') {
      if (!straight || kart.boost > 0.2) return false;
      this.hold = 1.2;
      return true;
    }
    if (kart.item === 'dart') return straight && gap < 30;
    if (kart.item === 'thimble') return kart.warned > 0 || this.hold < -3;
    if (kart.item === 'snag') return race.karts.some((k) => kart.progress - k.progress > 3 && kart.progress - k.progress < 22) || this.hold < -8;
    return true;
  }
}
