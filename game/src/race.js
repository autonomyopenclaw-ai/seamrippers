// One race from the grid to the results: countdown, laps, places, the finish. Knows nothing of drawing or sound;
// it only reports what happened through emit(kind, ...).
import { DRIVE, GRID_SIZE, LAPS, STEP } from './config.js';
import { AiDriver } from './aiDriver.js';
import { GoldenThread } from './goldenThread.js';
import { ItemSystem } from './items.js';
import { bumpKarts, createKart, giveBoost, placeKart, stepKart } from './kartPhysics.js';
import { createRandom } from './random.js';

export const COUNTDOWN = 3.6;
const IDLE = { gas: false, brake: false, steer: 0, drift: false, use: false };

export class Race {
  /** options: { track, racers, playerId, level, seed, laps, solo } */
  constructor({ track, racers, playerId = null, level, seed = 1, laps = LAPS, solo = false }) {
    this.track = track;
    this.level = level;
    this.laps = laps;
    this.solo = solo;
    this.random = createRandom(seed);
    this.listeners = [];
    this.time = 0;
    this.clock = -COUNTDOWN;
    this.phase = 'countdown';
    this.finishers = [];
    this.emit = (kind, ...args) => this.listeners.forEach((fn) => fn(kind, ...args));
    this.items = new ItemSystem(track, this.random, this.emit);
    this.thread = new GoldenThread();
    this.karts = this.fillGrid(racers, playerId);
    this.player = this.karts.find((k) => k.isPlayer) ?? null;
    this.drivers = this.karts.map((k) => new AiDriver(k, track, level, this.random));
    this.rank();
  }

  fillGrid(racers, playerId) {
    const you = racers.find((r) => r.id === playerId);
    const others = racers.filter((r) => r !== you);
    for (let i = others.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.random() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    // You start sixth: enough road ahead to earn it.
    const grid = this.solo ? [you] : others.slice(0, GRID_SIZE - (you ? 1 : 0));
    if (you && !this.solo) grid.splice(5, 0, you);
    return grid.map((racer, i) => {
      const kart = createKart(racer, i);
      kart.isPlayer = racer === you;
      const back = 6 + Math.floor(i / 2) * 6.5 + (i % 2) * 2.4;
      placeKart(kart, this.track, this.track.length - back, i % 2 ? 3.6 : -3.6);
      kart.progress = -back;
      return kart;
    });
  }

  /** Advances one fixed step. playerInput is null when a rival brain should drive the player's kart. */
  step(playerInput) {
    const dt = STEP;
    this.clock += dt;
    if (this.phase === 'countdown') {
      this.readStartThrottle(playerInput);
      if (this.clock >= 0) this.go();
    }
    if (this.phase === 'countdown') return;
    this.time += dt;
    const leader = this.solo ? null : this.karts.find((k) => k.place === 1);
    this.karts.forEach((kart, i) => {
      const human = kart.isPlayer && playerInput && !kart.finished;
      let input = human ? playerInput : this.drivers[i].drive(this, dt);
      if (kart.stall > 0) {
        kart.stall -= dt;
        input = IDLE;
      }
      kart.warned = Math.max(0, (kart.warned ?? 0) - dt);
      if (!human) kart.pace = kart.finished ? 0.5 : this.paceFor(kart);
      if (input.use && !kart.finished) this.items.use(kart, this.karts, input.back);
      stepKart(kart, input, this.track, dt, this.emit);
      this.trackProgress(kart, dt);
    });
    bumpKarts(this.karts, this.emit);
    this.feelDraft(dt);
    this.thread.step(leader && !leader.finished ? leader : null, this.karts, this.time);
    this.items.step(this.karts, dt, this.time);
    this.rank();
  }

  readStartThrottle(input) {
    // Press the gas as the last bead drops, not before: a clean start pays out as a boost.
    if (!this.player || !input) return;
    if (input.gas && this.gasAt === undefined) this.gasAt = this.clock;
    if (!input.gas) this.gasAt = undefined;
  }

  go() {
    this.phase = 'racing';
    this.emit('go');
    for (const kart of this.karts) {
      if (kart.isPlayer && this.gasAt !== undefined) {
        if (this.gasAt > -1.15) {
          giveBoost(kart, 1.1, 'start');
          this.emit('cleanStart', kart);
        } else {
          kart.speed = 0;
          kart.stall = 1.1;
          this.emit('stall', kart);
        }
      } else if (!kart.isPlayer && this.random() < 0.3 * this.level.drift) giveBoost(kart, 0.6, 'start');
    }
  }

  /** Rivals ease off when far ahead of you and lift when far behind, within a few per cent. */
  paceFor(kart) {
    const base = this.level.pace;
    if (!this.player || kart.isPlayer) return base;
    const gap = kart.progress - this.player.progress;
    return base * (1 - Math.max(-0.05, Math.min(0.06, gap / 1600)));
  }

  trackProgress(kart, dt) {
    const L = this.track.length;
    let ds = kart.spot.s - kart.s;
    if (ds > L / 2) ds -= L;
    if (ds < -L / 2) ds += L;
    kart.s = kart.spot.s;
    kart.progress += ds;
    kart.wrongWay = ds < -0.05 && kart.speed > 4 ? kart.wrongWay + dt : 0;
    const lap = Math.floor(kart.progress / L);
    if (lap > kart.lap && !kart.finished) {
      kart.lap = lap;
      kart.laps.push(this.time - kart.lapStart);
      kart.lapStart = this.time;
      if (lap >= this.laps) this.finish(kart);
      else this.emit('lap', kart, lap + 1);
    }
  }

  finish(kart) {
    kart.finished = true;
    kart.finishTime = this.time;
    this.finishers.push(kart);
    kart.place = this.finishers.length;
    this.emit('finish', kart, kart.place);
    if (kart.isPlayer || this.finishers.length === this.karts.length) this.phase = 'done';
  }

  rank() {
    const order = [...this.finishers, ...this.karts.filter((k) => !k.finished).sort((a, b) => b.progress - a.progress)];
    order.forEach((kart, i) => {
      if (kart.place !== i + 1 && kart.isPlayer && this.phase === 'racing') this.emit('place', kart, i + 1, kart.place);
      kart.place = i + 1;
    });
    this.order = order;
  }

  /** Sitting close behind another kart fills your draft; full, it lifts your top speed. */
  feelDraft(dt) {
    for (const kart of this.karts) {
      const near = this.karts.some((o) => {
        if (o === kart || o.speed < 20) return false;
        const dx = o.x - kart.x;
        const dz = o.z - kart.z;
        const along = dx * Math.sin(kart.heading) + dz * Math.cos(kart.heading);
        const side = Math.abs(dx * Math.cos(kart.heading) - dz * Math.sin(kart.heading));
        return along > 2.5 && along < 13 && side < 1.7;
      });
      kart.draft = near ? Math.min(1, kart.draft + dt * 1.2) : Math.max(0, kart.draft - dt * 2);
    }
  }

  rescue(kart) {
    const L = this.track.length;
    const s = ((kart.progress % L) + L) % L;
    const { progress } = kart;
    placeKart(kart, this.track, s, 0);
    Object.assign(kart, { progress, stuck: 0, drift: 0, charge: 0, tier: 0, air: false, guard: 1.5, speed: DRIVE.topSpeed * 0.3 });
    this.emit('rescue', kart);
  }

  /** Final order with times; anyone still out is given a time from how far they had left. */
  results() {
    return this.order.map((kart, i) => ({
      kart,
      place: i + 1,
      time: kart.finished ? kart.finishTime : this.time + (this.laps * this.track.length - kart.progress) / (DRIVE.topSpeed * 0.93),
      best: kart.laps.length ? Math.min(...kart.laps) : null,
    }));
  }
}
