// Time-trial memory: records where you were ten times a second and keeps the best run on each course.
const KEY = 'seamrippers.best.';
const RATE = 10;

export class GhostRecorder {
  constructor(trackId) {
    this.trackId = trackId;
    this.frames = [];
    this.best = readBest(trackId);
  }

  step(kart, time) {
    if (this.frames.length <= time * RATE) this.frames.push([kart.x, kart.y, kart.z, kart.yaw - kart.slide].map((v) => Math.round(v * 100) / 100));
  }

  /** Where the best run was at this moment, or null when there is none. */
  pose(time) {
    const frames = this.best?.frames;
    if (!frames) return null;
    const f = time * RATE;
    const a = frames[Math.floor(f)];
    const b = frames[Math.floor(f) + 1];
    if (!a || !b) return null;
    const t = f % 1;
    const turn = Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3]));
    return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t).concat(a[3] + turn * t);
  }

  /** Saves the run when it beats the old one; returns true for a record. */
  finish(time, racerId) {
    if (this.best && this.best.time <= time) return false;
    try {
      localStorage.setItem(KEY + this.trackId, JSON.stringify({ time, racerId, frames: this.frames }));
    } catch {
      // A full or blocked store only costs the ghost, never the run.
    }
    return true;
  }
}

export function readBest(trackId) {
  try {
    return JSON.parse(localStorage.getItem(KEY + trackId));
  } catch {
    return null;
  }
}
