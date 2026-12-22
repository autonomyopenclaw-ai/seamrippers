// The Three-Spool Cup: one race on each course, points for every place, and a champion at the end.
import { POINTS } from './config.js';

export class GrandPrix {
  constructor(tracks) {
    this.tracks = tracks;
    this.round = 0;
    this.points = {};
    this.gained = {};
  }

  get track() {
    return this.tracks[this.round];
  }

  get finished() {
    return this.round >= this.tracks.length - 1;
  }

  score(results) {
    this.gained = {};
    for (const { kart, place } of results) {
      const won = POINTS[place - 1] ?? 0;
      this.gained[kart.racer.id] = won;
      this.points[kart.racer.id] = (this.points[kart.racer.id] ?? 0) + won;
    }
  }

  standings(racers) {
    return racers.map((racer) => ({ racer, points: this.points[racer.id] ?? 0, gained: this.gained[racer.id] ?? 0 })).sort((a, b) => b.points - a.points || b.gained - a.gained);
  }
}
