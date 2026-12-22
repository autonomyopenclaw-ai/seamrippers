// Every tuning number the simulation shares. Units are metres, seconds and radians.
export const STEP = 1 / 60;
export const LAPS = 3;
export const GRID_SIZE = 8;

export const DRIVE = {
  topSpeed: 33,
  accel: 21,
  brake: 38,
  reverse: 9,
  coast: 9,
  turnRate: 1.75,
  grip: 9,
  gravity: 30,
  radius: 1.35,
};

export const DRIFT = {
  minSpeed: 15,
  turnRate: 1.55,
  slide: 0.42,
  hop: 4.2,
  // Seconds of drift that earn each colour of spark, and the boost each one pays.
  tiers: [0.7, 1.6, 2.7],
  payout: [0.8, 1.4, 2.2],
};

export const BOOST = { speed: 45, accel: 70 };
export const OFFROAD = { cap: 16, drag: 30 };
export const SPIN = { time: 1.0, keep: 0.25, guard: 1.8 };
export const THREAD = { spacing: 2.4, max: 230, reach: 1.7, bonus: 0.09 };
export const LOOSE = { max: 10, bonus: 0.006, lostOnHit: 3 };
export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

export const LEVELS = [
  { id: 'cotton', name: 'Cotton', note: 'gentle rivals', pace: 0.9, items: 0.6, drift: 0.35 },
  { id: 'denim', name: 'Denim', note: 'a proper race', pace: 0.95, items: 0.85, drift: 0.75 },
  { id: 'leather', name: 'Leather', note: 'no mercy', pace: 0.995, items: 1, drift: 1 },
];
