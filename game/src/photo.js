// ?shot=1&track=meadow&racer=clementine&seed=3&at=22 plays a real race forward to that second with a rival brain
// at your wheel, then holds the frame: how the screenshots in this repository are taken.
import { STEP } from './config.js';

export function takePhoto(query, { stage, showScreen }) {
  const at = Number(query.get('at') ?? 20);
  const game = stage({ trackId: query.get('track') ?? 'meadow', player: query.get('racer') ?? 'clementine', level: query.get('level') ?? 'denim', seed: Number(query.get('seed') ?? 1) });
  const { race, view, hud } = game;
  showScreen(null);
  const advance = (seconds) => {
    const until = race.clock + seconds;
    while (race.clock < until) {
      race.step(null);
      // Drawing state only matters near the held frame.
      if (until - race.clock < 6) {
        view.step(STEP, race.player.finished && query.has('orbit') ? 'orbit' : 'chase');
        hud.step(STEP);
      }
    }
    view.render(innerWidth, innerHeight);
  };
  advance(at - race.clock);
  window.photo = { race, view, advance, ready: true };
}
