// A quiet word in your first race: each lesson appears when it first matters, and goes once you have done it.
const KEY = 'seamrippers.taught';
const LONGEST = 6;

const LESSONS = [
  { id: 'start', when: (kart, race) => race.phase === 'countdown', done: (kart, race) => race.phase !== 'countdown', text: 'Hold W as the last bead lights, not before' },
  { id: 'item', when: (kart) => Boolean(kart.item), done: (kart) => !kart.item, text: 'Press E or click to use your item' },
  { id: 'charge', when: (kart) => kart.drift !== 0, done: (kart) => kart.boost > 0 && kart.boostKind === 'drift', text: 'Keep drifting until the sparks change colour, then let go' },
  { id: 'air', when: (kart) => kart.air && kart.airTime > 0.05, done: (kart) => kart.trick, text: 'Tap Space in the air for a boost when you land' },
  { id: 'drift', when: (kart, race) => race.time > 6 && Math.abs(kart.steer) > 0.8 && kart.speed > 20, done: (kart) => kart.drift !== 0, text: 'Hold Space while you steer to drift' },
  { id: 'thread', when: (kart) => kart.onThread, done: () => false, text: 'You are on the golden thread: stay on it and it pulls you faster' },
  { id: 'felt', when: (kart) => !kart.onRoad && !kart.air && kart.speed > 6, done: (kart) => kart.onRoad, text: 'Felt is slow. Press R if you are stuck' },
];

export class Coach {
  constructor(race) {
    this.race = race;
    this.lesson = null;
    this.left = 0;
    this.taught = new Set();
    try {
      this.taught = new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
    } catch {
      // No store: the lessons simply come round again.
    }
  }

  /** Returns what to say now, or an empty string. */
  step(kart, dt) {
    const { race, lesson } = this;
    if (lesson) {
      this.left -= dt;
      if (this.left <= 0 || lesson.done(kart, race) || kart.finished) this.finish(lesson);
      return lesson.text;
    }
    if (!kart.finished) this.lesson = LESSONS.find((l) => !this.taught.has(l.id) && l.when(kart, race)) ?? null;
    this.left = LONGEST;
    return this.lesson?.text ?? '';
  }

  finish(lesson) {
    this.lesson = null;
    this.taught.add(lesson.id);
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.taught]));
    } catch {
      // As above.
    }
  }
}
