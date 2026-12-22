// How a kart drives: throttle, steering, the hop-and-drift that charges a boost, ramps and air tricks,
// felt that drags, pins that fence, and hits that spin you exactly once.
import { BOOST, DRIFT, DRIVE, LOOSE, OFFROAD, SPIN, THREAD } from './config.js';
import { clamp, lerp, wrapAngle } from './random.js';
import { VERGE } from './track.js';

export function createKart(racer, index) {
  return {
    racer, index, isPlayer: false,
    x: 0, y: 0, z: 0, vy: 0, yaw: 0, heading: 0, speed: 0, steer: 0,
    drift: 0, charge: 0, tier: 0, slide: 0,
    boost: 0, boostKind: '', spin: 0, guard: 0, moth: 0, shield: false,
    air: false, airTime: 0, trick: false, onRoad: true, onThread: false, draft: 0,
    item: null, uses: 0, roulette: 0, loose: 0,
    hint: -1, spot: null, s: 0, progress: 0, lap: 0, place: index + 1,
    lapStart: 0, laps: [], finished: false, finishTime: 0, stuck: 0, zipLock: 0, wrongWay: 0,
  };
}

export function placeKart(kart, track, s, lat) {
  const p = track.main.place(s, lat);
  Object.assign(kart, { x: p.x, z: p.z, yaw: p.yaw, heading: p.yaw, speed: 0, vy: 0, hint: p.i });
  kart.spot = track.probe(kart.x, kart.z, kart.hint);
  kart.y = kart.spot.y;
  kart.s = kart.spot.s;
}

/** Fastest this kart may go right now, before zips. */
export function topSpeed(kart) {
  let top = DRIVE.topSpeed * kart.racer.speed * (kart.pace ?? 1) * (1 + kart.loose * LOOSE.bonus);
  if (kart.onThread) top *= 1 + THREAD.bonus;
  if (kart.draft > 0.6) top *= 1.05;
  if (kart.moth > 0) top *= 0.8;
  return top;
}

export function giveBoost(kart, seconds, kind) {
  kart.boost = Math.max(kart.boost, seconds);
  kart.boostKind = kind;
}

/** Spins the kart once. Returns 'blocked' by a thimble, 'spun', or null while it is still guarded. */
export function hitKart(kart, emit, cause) {
  if (kart.guard > 0 || kart.spin > 0) return null;
  if (kart.shield) {
    kart.shield = false;
    kart.guard = 0.8;
    emit('blocked', kart, cause);
    return 'blocked';
  }
  kart.spin = SPIN.time;
  kart.guard = SPIN.time + SPIN.guard;
  kart.speed *= SPIN.keep;
  kart.boost = 0;
  endDrift(kart, false);
  const lost = Math.min(kart.loose, LOOSE.lostOnHit);
  kart.loose -= lost;
  emit('hit', kart, cause);
  return 'spun';
}

function endDrift(kart, pay, emit) {
  if (pay && kart.tier > 0) {
    giveBoost(kart, DRIFT.payout[kart.tier - 1], 'drift');
    emit('driftBoost', kart, kart.tier);
  }
  kart.drift = 0;
  kart.charge = 0;
  kart.tier = 0;
}

/** Advances one kart by dt. input: { gas, brake, steer (-1 left .. 1 right), drift }. */
export function stepKart(kart, input, track, dt, emit) {
  const spun = kart.spin > 0;
  kart.spin = Math.max(0, kart.spin - dt);
  kart.guard = Math.max(0, kart.guard - dt);
  kart.moth = Math.max(0, kart.moth - dt);
  kart.boost = Math.max(0, kart.boost - dt);
  kart.zipLock = Math.max(0, kart.zipLock - dt);
  kart.bumpLock = Math.max(0, (kart.bumpLock ?? 0) - dt);
  kart.steer = lerp(kart.steer, spun ? 0 : input.steer, 1 - Math.exp(-dt * 11));

  steerAndDrift(kart, input, spun, dt, emit);
  changeSpeed(kart, input, spun, dt);

  const fx = Math.sin(kart.heading);
  const fz = Math.cos(kart.heading);
  kart.x += fx * kart.speed * dt;
  kart.z += fz * kart.speed * dt;
  followGround(kart, track, dt, emit);
  keepInsidePins(kart, track, emit);
  readPads(kart, track, emit);
}

function steerAndDrift(kart, input, spun, dt, emit) {
  const v = Math.abs(kart.speed);
  const grip = kart.racer.grip;
  if (!spun && input.drift && !kart.drift && !kart.air && v > DRIFT.minSpeed && Math.abs(input.steer) > 0.3 && !kart.driftHeld) {
    kart.drift = Math.sign(input.steer);
    kart.charge = 0;
    kart.tier = 0;
    kart.hop = 0.22;
    emit('hop', kart);
  }
  if (input.drift && !kart.driftHeld && kart.air && kart.airTime > 0.08 && !kart.trick) {
    kart.trick = true;
    emit('trick', kart);
  }
  kart.driftHeld = input.drift;
  kart.hop = Math.max(0, (kart.hop ?? 0) - dt);

  if (kart.drift && (!input.drift || v < DRIFT.minSpeed * 0.8)) endDrift(kart, input.drift === false, emit);
  if (kart.drift) {
    // Steering into the slide tightens it and charges faster; steering out opens the arc.
    const lean = kart.steer * kart.drift;
    kart.yaw -= kart.drift * DRIFT.turnRate * grip * (0.62 + 0.52 * lean) * dt;
    if (!kart.air) kart.charge += dt * (0.8 + 0.45 * Math.max(0, lean));
    const tier = DRIFT.tiers.filter((t) => kart.charge >= t).length;
    if (tier > kart.tier) {
      kart.tier = tier;
      emit('spark', kart, tier);
    }
  } else if (!spun) {
    const bite = clamp(v / 9, 0, 1) * lerp(1, 0.78, clamp(v / DRIVE.topSpeed, 0, 1));
    kart.yaw -= kart.steer * DRIVE.turnRate * grip * bite * Math.sign(kart.speed || 1) * dt * (kart.air ? 0.45 : 1);
  }
  kart.slide = lerp(kart.slide, kart.drift * DRIFT.slide, 1 - Math.exp(-dt * 8));
  const grab = kart.drift ? DRIVE.grip * 0.62 : DRIVE.grip;
  kart.heading += wrapAngle(kart.yaw - kart.heading) * (1 - Math.exp(-dt * grab));
}

function changeSpeed(kart, input, spun, dt) {
  const top = topSpeed(kart);
  if (kart.boost > 0 && !spun) {
    const goal = Math.max(BOOST.speed, top + 6);
    kart.speed = Math.min(goal, kart.speed + BOOST.accel * dt);
    return;
  }
  if (spun) {
    kart.speed *= Math.exp(-dt * 1.2);
    return;
  }
  if (input.brake && kart.speed > 0.5) kart.speed -= DRIVE.brake * dt;
  else if (input.brake) kart.speed = Math.max(-DRIVE.reverse, kart.speed - DRIVE.accel * 0.6 * dt);
  else if (input.gas) {
    if (kart.speed < top) kart.speed += DRIVE.accel * kart.racer.accel * (1.15 - 0.8 * clamp(kart.speed / top, 0, 1)) * dt;
  } else kart.speed -= Math.sign(kart.speed) * Math.min(Math.abs(kart.speed), DRIVE.coast * dt);
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 14 * dt);
  if (!kart.onRoad && !kart.air && kart.speed > OFFROAD.cap) kart.speed = Math.max(OFFROAD.cap, kart.speed - OFFROAD.drag * dt);
}

function followGround(kart, track, dt, emit) {
  const spot = track.probe(kart.x, kart.z, kart.hint);
  const before = kart.spot;
  kart.hint = spot.hint;
  kart.spot = spot;
  kart.onRoad = spot.road;
  const climb = before ? clamp((spot.y - before.y) / dt, -14, 14) : 0;
  if (!kart.air) {
    if (spot.y < kart.y - 0.45) {
      kart.air = true;
      kart.airTime = 0;
      kart.trick = false;
      kart.vy = Math.max(kart.vy, 0) + 3.4;
    } else {
      kart.vy = clamp(climb, 0, 9);
      kart.y = spot.y;
    }
  }
  if (kart.air) {
    kart.airTime += dt;
    kart.vy -= DRIVE.gravity * dt;
    kart.y += kart.vy * dt;
    if (kart.y <= spot.y) {
      kart.y = spot.y;
      kart.vy = 0;
      kart.air = false;
      emit('land', kart, kart.airTime);
      if (kart.trick && kart.spin <= 0) {
        giveBoost(kart, 0.8, 'trick');
        emit('trickBoost', kart);
      }
      kart.trick = false;
    }
  }
}

function keepInsidePins(kart, track, emit) {
  const { spot } = kart;
  if (spot.beyond <= 0) return;
  const { path, i } = spot;
  // Push back across the fence line and slide along it, losing speed for how squarely it was struck.
  const side = Math.sign(spot.lat);
  const nx = -path.tz[i] * side;
  const nz = path.tx[i] * side;
  kart.x -= nx * spot.beyond;
  kart.z -= nz * spot.beyond;
  const into = Math.sin(kart.heading) * nx + Math.cos(kart.heading) * nz;
  if (into * Math.sign(kart.speed || 1) > 0) {
    const forward = Math.sin(kart.heading) * path.tx[i] + Math.cos(kart.heading) * path.tz[i] >= 0 ? 1 : -1;
    const along = Math.atan2(path.tx[i] * forward, path.tz[i] * forward) ;
    const struck = Math.abs(into);
    if (struck > 0.25 && Math.abs(kart.speed) > 9) emit('fence', kart, struck);
    kart.speed *= 1 - struck * 0.55;
    const inward = wrapAngle(along - kart.heading);
    kart.heading += inward * 0.6;
    kart.yaw += wrapAngle(along - kart.yaw) * 0.35;
    if (struck > 0.5) endDrift(kart, false, emit);
  }
}

function readPads(kart, track, emit) {
  if (kart.air || kart.spin > 0 || kart.zipLock > 0) return;
  for (const zip of track.zips) {
    if (track.onZip(zip, kart.x, kart.z)) {
      giveBoost(kart, 1.05, 'zip');
      kart.zipLock = 0.6;
      emit('zip', kart);
      return;
    }
  }
}

/** Shoves overlapping karts apart, the lighter one further. */
export function bumpKarts(karts, emit) {
  for (let a = 0; a < karts.length; a += 1) {
    for (let b = a + 1; b < karts.length; b += 1) {
      const p = karts[a];
      const q = karts[b];
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const d = Math.hypot(dx, dz) || 0.01;
      const gap = DRIVE.radius * 2 - d;
      if (gap <= 0 || Math.abs(p.y - q.y) > 1.8) continue;
      const share = q.racer.weight / (p.racer.weight + q.racer.weight);
      const nx = dx / d;
      const nz = dz / d;
      p.x -= nx * gap * share;
      p.z -= nz * gap * share;
      q.x += nx * gap * (1 - share);
      q.z += nz * gap * (1 - share);
      const closing = (Math.sin(p.heading) * p.speed - Math.sin(q.heading) * q.speed) * nx + (Math.cos(p.heading) * p.speed - Math.cos(q.heading) * q.speed) * nz;
      if (closing > 3) {
        if (!(p.bumpLock > 0)) emit('bump', p, q);
        p.bumpLock = 0.4;
        const lead = Math.sin(p.heading) * nx + Math.cos(p.heading) * nz;
        if (lead > 0.6) {
          p.speed -= closing * 0.45 * share;
          q.speed += closing * 0.35 * (1 - share);
        }
      }
    }
  }
}

export { VERGE };
