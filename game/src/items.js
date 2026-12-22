// The sewing basket: patch boxes on the road, what comes out of them, and everything thrown, dropped or let loose.
// The further back you are, the better the basket treats you.
import { LOOSE } from './config.js';
import { clamp, lerp } from './random.js';
import { giveBoost, hitKart } from './kartPhysics.js';

// odds: weight when leading, mid-pack, and last.
export const ITEMS = {
  zip: { name: 'Zipper', hint: 'A burst of speed', uses: 1, odds: [2, 4, 1] },
  triplezip: { name: 'Triple Zip', hint: 'Three bursts', uses: 3, odds: [0, 2, 5] },
  dart: { name: 'Pin Dart', hint: 'Flies straight, bounces off the fence', uses: 1, odds: [3, 4, 1] },
  needle: { name: 'Homing Needle', hint: 'Hunts the kart ahead', uses: 1, odds: [0, 4, 3] },
  snag: { name: 'Snag Button', hint: 'Drop it behind you', uses: 1, odds: [5, 2, 0] },
  thimble: { name: 'Thimble', hint: 'Blocks one hit', uses: 1, odds: [4, 2, 1] },
  yarn: { name: 'Yarn Ball', hint: 'Rolls the road and bowls karts over', uses: 1, odds: [0, 1, 4] },
  moths: { name: 'Moth Swarm', hint: 'Nibbles the leader slow', uses: 1, odds: [0, 1, 3] },
};
export const ITEM_IDS = Object.keys(ITEMS);

const BOX_RETURN = 5;
const LOOSE_RETURN = 9;

export class ItemSystem {
  constructor(track, random, emit) {
    this.track = track;
    this.random = random;
    this.emit = emit;
    this.boxes = track.boxSpots.map((spot) => ({ ...spot, wait: 0 }));
    this.looseButtons = track.looseSpots.map((spot) => ({ ...spot, wait: 0 }));
    this.things = [];
    this.serial = 0;
  }

  /** Draws an item for a kart in the given place, 1 being the leader. */
  draw(place, field) {
    const back = field > 1 ? (place - 1) / (field - 1) : 0;
    const weights = ITEM_IDS.map((id) => {
      const [lead, mid, last] = ITEMS[id].odds;
      return back < 0.5 ? lerp(lead, mid, back * 2) : lerp(mid, last, back * 2 - 1);
    });
    let roll = this.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < weights.length; i += 1) {
      roll -= weights[i];
      if (roll <= 0) return ITEM_IDS[i];
    }
    return 'zip';
  }

  step(karts, dt, time) {
    this.collect(karts, dt);
    for (const thing of this.things) this.move(thing, karts, dt);
    this.things = this.things.filter((thing) => !thing.gone);
    for (const roller of this.track.rollers) {
      const p = this.track.rollerAt(roller, time);
      for (const kart of karts) {
        if (Math.hypot(kart.x - p.x, kart.z - p.z) < 2.3 && kart.y - p.y < 1.6) hitKart(kart, this.emit, 'roller');
      }
    }
  }

  collect(karts, dt) {
    for (const box of this.boxes) {
      box.wait = Math.max(0, box.wait - dt);
      if (box.wait > 0) continue;
      for (const kart of karts) {
        if (Math.hypot(kart.x - box.x, kart.z - box.z) > 2.1 || Math.abs(kart.y - box.y) > 2.4) continue;
        box.wait = BOX_RETURN;
        this.emit('box', kart, box);
        if (!kart.item && kart.roulette <= 0 && !kart.finished) {
          kart.roulette = 1.1;
          kart.pending = this.draw(kart.place, karts.length);
        }
        break;
      }
    }
    for (const button of this.looseButtons) {
      button.wait = Math.max(0, button.wait - dt);
      if (button.wait > 0) continue;
      for (const kart of karts) {
        if (Math.hypot(kart.x - button.x, kart.z - button.z) > 1.8 || Math.abs(kart.y - button.y) > 2) continue;
        button.wait = LOOSE_RETURN;
        kart.loose = Math.min(LOOSE.max, kart.loose + 1);
        this.emit('loose', kart, button);
        break;
      }
    }
    for (const kart of karts) {
      if (kart.roulette <= 0) continue;
      kart.roulette -= dt;
      if (kart.roulette <= 0) {
        kart.item = kart.pending;
        kart.uses = ITEMS[kart.item].uses;
        this.emit('gotItem', kart, kart.item);
      }
    }
  }

  use(kart, karts, backwards = false) {
    if (!kart.item || kart.spin > 0) return false;
    const id = kart.item;
    kart.uses -= 1;
    if (kart.uses <= 0) kart.item = null;
    this.emit('useItem', kart, id);
    const aim = backwards ? -1 : 1;
    const fx = Math.sin(kart.heading) * aim;
    const fz = Math.cos(kart.heading) * aim;
    if (id === 'zip' || id === 'triplezip') giveBoost(kart, 1.25, 'zip');
    else if (id === 'thimble') kart.shield = true;
    else if (id === 'dart') this.add('dart', kart, { x: kart.x + fx * 2.6, z: kart.z + fz * 2.6, vx: fx * 62, vz: fz * 62, life: 4 });
    else if (id === 'snag') this.add('snag', kart, { x: kart.x - Math.sin(kart.heading) * 3, z: kart.z - Math.cos(kart.heading) * 3, life: 70, arm: 0.5 });
    else if (id === 'needle') this.add('needle', kart, { x: kart.x + fx * 3, z: kart.z + fz * 3, s: kart.s + 3, lat: kart.spot.lat, target: karts.find((k) => k.place === kart.place - 1 && !k.finished) ?? null, life: 9 });
    else if (id === 'yarn') this.add('yarn', kart, { x: kart.x + fx * 4, z: kart.z + fz * 4, s: kart.s + 4, lat: clamp(kart.spot.lat, -6, 6), life: 11, struck: [kart.index] });
    else if (id === 'moths') this.add('moths', kart, { x: kart.x, z: kart.z, target: karts.reduce((best, k) => (!k.finished && k !== kart && (!best || k.place < best.place) ? k : best), null), life: 12 });
    return true;
  }

  add(kind, owner, extra) {
    this.things.push({ kind, owner, id: this.serial, age: 0, y: owner.y, hint: owner.hint, yaw: owner.heading, ...extra });
    this.serial += 1;
  }

  move(thing, karts, dt) {
    thing.age += dt;
    thing.life -= dt;
    if (thing.life <= 0) thing.gone = true;
    else if (thing.kind === 'dart') this.moveDart(thing, karts, dt);
    else if (thing.kind === 'needle') this.moveNeedle(thing, karts, dt);
    else if (thing.kind === 'yarn') this.moveYarn(thing, karts, dt);
    else if (thing.kind === 'moths') this.moveMoths(thing, dt);
    else this.strike(thing, karts, 1.9);
  }

  strike(thing, karts, reach) {
    for (const kart of karts) {
      if (kart === thing.owner && thing.age < (thing.kind === 'snag' ? 0.8 : 0.5)) continue;
      if (Math.hypot(kart.x - thing.x, kart.z - thing.z) > reach || Math.abs(kart.y - thing.y) > 2.2) continue;
      if (hitKart(kart, this.emit, thing) || thing.kind === 'snag') thing.gone = true;
      return kart;
    }
    return null;
  }

  settle(thing) {
    const spot = this.track.probe(thing.x, thing.z, thing.hint);
    thing.hint = spot.hint;
    thing.y = spot.y;
    return spot;
  }

  moveDart(dart, karts, dt) {
    dart.x += dart.vx * dt;
    dart.z += dart.vz * dt;
    const spot = this.settle(dart);
    if (spot.beyond > 0) {
      const { path, i } = spot;
      const side = Math.sign(spot.lat);
      const nx = -path.tz[i] * side;
      const nz = path.tx[i] * side;
      const into = dart.vx * nx + dart.vz * nz;
      if (into > 0) {
        dart.vx -= 2 * into * nx;
        dart.vz -= 2 * into * nz;
        dart.bounces = (dart.bounces ?? 0) + 1;
        this.emit('ping', dart);
        if (dart.bounces > 4) dart.gone = true;
      }
    }
    dart.yaw = Math.atan2(dart.vx, dart.vz);
    this.strike(dart, karts, 1.8);
  }

  moveNeedle(needle, karts, dt) {
    const { target } = needle;
    const close = target && !target.finished && Math.hypot(target.x - needle.x, target.z - needle.z) < 26;
    if (close) {
      const want = Math.atan2(target.x - needle.x, target.z - needle.z);
      needle.yaw = want;
      needle.x += Math.sin(want) * 52 * dt;
      needle.z += Math.cos(want) * 52 * dt;
      const m = this.track.main.locate(needle.x, needle.z);
      needle.s = m.s;
      needle.lat = m.lat;
    } else {
      needle.s = (needle.s + 56 * dt) % this.track.length;
      needle.lat = lerp(needle.lat, this.track.line[this.track.main.index(Math.round(needle.s / this.track.main.step))], dt * 3);
      const p = this.track.main.place(needle.s, needle.lat);
      Object.assign(needle, { x: p.x, z: p.z, yaw: p.yaw, hint: p.i });
    }
    this.settle(needle);
    if (target) target.warned = 0.25;
    this.strike(needle, karts, 1.8);
  }

  moveYarn(yarn, karts, dt) {
    yarn.s = (yarn.s + 47 * dt) % this.track.length;
    const near = karts.filter((k) => !yarn.struck.includes(k.index) && k !== yarn.owner)
      .map((k) => ({ k, gap: (k.s - yarn.s + this.track.length) % this.track.length }))
      .filter((o) => o.gap < 30).sort((a, b) => a.gap - b.gap)[0];
    yarn.lat = clamp(lerp(yarn.lat, near ? near.k.spot.lat : 0, dt * 1.8), -7, 7);
    const p = this.track.main.place(yarn.s, yarn.lat);
    Object.assign(yarn, { x: p.x, z: p.z, yaw: p.yaw, hint: p.i });
    this.settle(yarn);
    for (const kart of karts) {
      if (yarn.struck.includes(kart.index)) continue;
      if (Math.hypot(kart.x - yarn.x, kart.z - yarn.z) < 3.1 && Math.abs(kart.y - yarn.y) < 3) {
        yarn.struck.push(kart.index);
        hitKart(kart, this.emit, yarn);
      }
    }
  }

  moveMoths(moths, dt) {
    const { target } = moths;
    if (!target || target.finished) {
      moths.gone = true;
      return;
    }
    const dx = target.x - moths.x;
    const dz = target.z - moths.z;
    const d = Math.hypot(dx, dz);
    const go = Math.min(d, 85 * dt);
    moths.x += (dx / (d || 1)) * go;
    moths.z += (dz / (d || 1)) * go;
    moths.y = lerp(moths.y, target.y, dt * 4);
    target.warned = 0.25;
    if (d < 3) {
      moths.gone = true;
      if (target.shield) {
        target.shield = false;
        this.emit('blocked', target, moths);
      } else {
        target.moth = 4;
        this.emit('mothed', target, moths);
      }
    }
  }
}
