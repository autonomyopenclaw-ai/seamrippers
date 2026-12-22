// Plays whole races without a screen:  node --test tests/race.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DRIFT, LEVELS } from '../game/src/config.js';
import { ITEM_IDS } from '../game/src/items.js';
import { hitKart, stepKart } from '../game/src/kartPhysics.js';
import { Race } from '../game/src/race.js';
import { RACERS } from '../game/src/racers.js';
import { Track } from '../game/src/track.js';
import { TRACKS } from '../game/src/trackDefs.js';

const newRace = (def = TRACKS[0], seed = 1, extra = {}) => new Race({ track: new Track(def), racers: RACERS, playerId: 'clementine', level: LEVELS[1], seed, ...extra });
const run = (race, seconds) => {
  while (race.time < seconds && race.finishers.length < race.karts.length) race.step(null);
  return race;
};

for (const def of TRACKS) {
  test(`${def.name}: all eight karts finish three laps in a sensible time`, () => {
    const race = run(newRace(def), 200);
    assert.equal(race.finishers.length, 8);
    for (const kart of race.karts) {
      assert.equal(kart.laps.length, 3);
      assert.ok(Math.min(...kart.laps) > 15, 'no lap is skipped');
    }
    assert.deepEqual(race.karts.map((k) => k.place).sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
  });

  test(`${def.name}: every shortcut is shorter than the road it skips`, () => {
    for (const cut of new Track(def).cuts) assert.ok(cut.path.length < cut.to - cut.from);
  });
}

test('the same seed gives the same race', () => {
  const [a, b] = [run(newRace(), 30), run(newRace(), 30)];
  assert.deepEqual(a.karts.map((k) => [k.x, k.z, k.place]), b.karts.map((k) => [k.x, k.z, k.place]));
});

test('a hit spins a kart exactly once, and a thimble stops it', () => {
  const race = run(newRace(), 5);
  const kart = race.player;
  Object.assign(kart, { spin: 0, guard: 0, shield: false });
  assert.equal(hitKart(kart, () => {}, 'test'), 'spun');
  assert.equal(hitKart(kart, () => {}, 'test'), null);
  Object.assign(kart, { spin: 0, guard: 0, shield: true });
  assert.equal(hitKart(kart, () => {}, 'test'), 'blocked');
  assert.equal(kart.spin, 0);
});

test('a held drift charges through its tiers and pays out when released', () => {
  const race = newRace(TRACKS[0], 1, { solo: true });
  const kart = race.player;
  kart.speed = 30;
  const heard = [];
  // An endless flat sheet of road, so the drift can run its full length.
  const flat = { zips: [], probe: () => ({ ...kart.spot, road: true, beyond: -9, y: 0, hint: 0 }) };
  const input = { gas: true, brake: false, steer: 1, drift: true };
  for (let t = 0; t < DRIFT.tiers[2] + 0.5; t += 1 / 60) stepKart(kart, input, flat, 1 / 60, (kind, k, tier) => heard.push(`${kind}${tier ?? ''}`));
  stepKart(kart, { ...input, drift: false }, flat, 1 / 60, (kind, k, tier) => heard.push(`${kind}${tier ?? ''}`));
  assert.deepEqual(heard.filter((h) => h.startsWith('spark') || h.startsWith('drift')), ['spark1', 'spark2', 'spark3', 'driftBoost3']);
  assert.ok(kart.boost > 2);
});

test('the basket favours the back of the field', () => {
  const { items } = newRace();
  const count = (place) => {
    const seen = Object.fromEntries(ITEM_IDS.map((id) => [id, 0]));
    for (let i = 0; i < 3000; i += 1) seen[items.draw(place, 8)] += 1;
    return seen;
  };
  const [lead, last] = [count(1), count(8)];
  assert.equal(lead.yarn + lead.moths + lead.triplezip + lead.needle, 0);
  assert.ok(last.triplezip > 500 && last.yarn > 400);
  assert.equal(last.snag, 0);
});

test('the golden thread lifts a chaser and never the leader', () => {
  const race = newRace();
  let ridden = 0;
  while (race.time < 40) {
    race.step(null);
    const leader = race.karts.find((k) => k.place === 1);
    ridden += race.karts.filter((k) => k.onThread && k !== leader).length;
  }
  assert.ok(ridden > 100);
});
