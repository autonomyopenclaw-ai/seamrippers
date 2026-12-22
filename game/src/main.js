// Boots the game and runs the clock: which screen is up, which race is on, and fixed steps between frames.
import * as THREE from '../vendor/three.module.min.js';
import { Sound } from './audio.js';
import { Coach } from './coach.js';
import { LAPS, LEVELS, STEP } from './config.js';
import { GhostRecorder } from './ghost.js';
import { GrandPrix } from './grandPrix.js';
import { Hud, clock, ordinal } from './hud.js';
import { Input } from './input.js';
import { Menus, showScreen } from './menus.js';
import { takePhoto } from './photo.js';
import { takePortraits } from './portraits.js';
import { Race } from './race.js';
import { RaceView } from './raceView.js';
import { RACERS } from './racers.js';
import { Track } from './track.js';
import { TRACKS } from './trackDefs.js';

const canvas = document.getElementById('stage');
const query = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: query.has('shot') });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;

const input = new Input(canvas);
const sound = new Sound();
const portraits = takePortraits(renderer);
const choice = { mode: 'cup', racer: 'clementine', track: 'meadow', level: 'denim' };
const tracks = new Map();
let game = null; // the race on screen: { race, view, hud, ghost, demo }
let cup = null;
let paused = false;
let sharp = Math.min(devicePixelRatio || 1, 2);

const menus = new Menus(portraits, choice, {
  click: () => { sound.wake(); sound.click(); },
  start: startChosen,
  resume: () => setPaused(false),
  restart: () => startRace(game.race.track.def.id),
  quit: goToTitle,
  next: nextAfterResults,
});

/** The race on screen, for tests that play the game from outside. */
export const current = () => game;

function trackFor(id) {
  if (!tracks.has(id)) tracks.set(id, new Track(TRACKS.find((def) => def.id === id)));
  return tracks.get(id);
}

/** Puts a race on the stage. With no player it is the demonstration that runs behind the menus. */
function stage({ trackId, player, level = choice.level, seed = Math.floor(Math.random() * 1e6), solo = false }) {
  game?.view.dispose();
  const race = new Race({ track: trackFor(trackId), racers: RACERS, playerId: player, level: LEVELS.find((l) => l.id === level), seed, solo, laps: player ? LAPS : 99 });
  const view = new RaceView(renderer, race);
  const coach = query.has('shot') ? null : new Coach(race);
  const hud = player ? new Hud(race, portraits.face, coach) : null;
  race.listeners.push((kind, ...args) => player && sound.onEvent(kind, ...args));
  game = { race, view, hud, demo: !player, after: 0, ghost: null, beads: 0 };
  if (solo) {
    race.items.boxes.length = 0;
    Object.assign(race.player, { item: 'triplezip', uses: 3 });
    game.ghost = new GhostRecorder(trackId);
    const old = RACERS.find((r) => r.id === game.ghost.best?.racerId);
    if (old) view.addGhost(old);
  }
  if (!player) for (let i = 0; i < 60 * 9; i += 1) race.step(null);
  resize();
  return game;
}

function startRace(trackId) {
  sound.wake();
  paused = false;
  stage({ trackId, player: choice.racer, solo: choice.mode === 'trial' });
  canvas.dataset.racing = 'yes';
  sound.hurry = false;
  sound.play(game.race.track.def.mood);
  showScreen(null);
}

function startChosen() {
  cup = choice.mode === 'cup' ? new GrandPrix(TRACKS.map((t) => t.id)) : null;
  startRace(cup ? cup.track : choice.track);
}

function goToTitle() {
  paused = false;
  cup = null;
  canvas.dataset.racing = '';
  stage({ trackId: TRACKS[Math.floor(Math.random() * TRACKS.length)].id, player: null });
  sound.play('menu');
  showScreen('title');
}

function setPaused(on) {
  paused = on;
  sound.drive(null);
  showScreen(on ? 'pause' : null);
}

function finishRace() {
  const { race, ghost } = game;
  canvas.dataset.racing = '';
  sound.drive(null);
  const results = race.results();
  const row = ({ kart, time, best }) => ({ name: kart.racer.name, id: kart.racer.id, color: kart.racer.body, you: kart.isPlayer, main: clock(time), side: best ? `best lap ${clock(best)}` : '' });
  const you = race.player;
  if (race.solo) {
    const old = ghost.best?.time;
    const record = ghost.finish(you.finishTime, you.racer.id);
    menus.showResults({ title: record ? 'New best!' : 'Time Trial', note: old ? `Best before this run: ${clock(old)}` : 'Your first ghost is sewn. Race it.', rows: [row(results[0])], next: 'Run it again' });
    return;
  }
  if (cup) {
    cup.score(results);
    const table = cup.standings(RACERS).map(({ racer, points, gained }) => ({ name: racer.name, id: racer.id, color: racer.body, you: racer === you.racer, main: `${points} pts`, side: `+${gained}` }));
    const rank = table.findIndex((r) => r.you) + 1;
    menus.showResults({ title: cup.finished ? (rank === 1 ? 'You win the cup!' : `${ordinal(rank)} in the cup`) : `${ordinal(you.place)} place`, note: cup.finished ? 'Final standings' : `Race ${cup.round + 1} of ${cup.tracks.length}: standings`, rows: table, next: cup.finished ? 'New cup' : 'Next race' });
    return;
  }
  menus.showResults({ title: you.place === 1 ? 'You win!' : `${ordinal(you.place)} place`, note: race.track.def.name, rows: results.map(row), next: 'Race again' });
}

function nextAfterResults() {
  if (cup && !cup.finished) {
    cup.round += 1;
    startRace(cup.track);
  } else if (cup) startChosen();
  else startRace(game.race.track.def.id);
}

function handleKeys() {
  if (input.tapped('KeyM')) sound.setMuted(!sound.muted);
  if (!game || game.demo) return;
  const racing = !document.getElementById('results').classList.contains('on');
  if (racing && (input.tapped('Escape') || input.tapped('KeyP'))) setPaused(!paused);
  if (input.tapped('KeyT')) {
    input.mouseSteer = !input.mouseSteer;
    game.hud.call(input.mouseSteer ? 'MOUSE STEERING ON' : 'MOUSE STEERING OFF', '', 1);
  }
  if (racing && !paused && input.tapped('KeyR') && game.race.phase === 'racing') game.race.rescue(game.race.player);
}

function stepGame(first) {
  const { race, ghost } = game;
  if (!game.demo && race.phase === 'countdown') {
    const lit = Math.floor(race.clock + 4);
    if (lit > game.beads && lit <= 3) {
      game.beads = lit;
      sound.bead();
    }
  }
  race.step(game.demo ? null : input.read(first));
  if (ghost && race.phase === 'racing') ghost.step(race.player, race.time);
  if (!game.demo && race.player.finished) {
    game.after += STEP;
    if (game.after > 3.4 && !game.shown) {
      game.shown = true;
      finishRace();
    }
  }
}

let last = performance.now();
let owed = 0;
let slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, now - last) / 1000); // the first frame can be stamped before boot ended
  last = now;
  handleKeys();
  if (game && !paused) {
    owed += dt;
    let first = true;
    while (owed >= STEP) {
      stepGame(first);
      owed -= STEP;
      first = false;
    }
    if (!first) input.endFrame();
    const { race, view, hud, ghost } = game;
    const me = race.player;
    if (game.demo && Math.floor(view.time / 9) !== game.cut) {
      game.cut = Math.floor(view.time / 9);
      view.focus = race.karts[game.cut % race.karts.length];
      view.rig.snap(view.focus);
    }
    if (me?.lap === race.laps - 1) sound.hurry = true;
    if (ghost) view.moveGhost(race.phase === 'racing' ? ghost.pose(race.time) : null);
    view.step(dt || 0.001, me?.finished ? 'orbit' : !game.demo && input.held('back') ? 'back' : 'chase');
    hud?.step(dt);
    if (!game.demo && !game.shown) sound.drive(me);
    view.render(innerWidth, innerHeight);
    watchSpeed(dt);
  } else input.endFrame();
}

/** Drops the drawing resolution a notch when the machine cannot keep up. */
function watchSpeed(dt) {
  slow = dt > 1 / 40 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 70 && sharp > 0.75) {
    sharp = Math.max(0.75, sharp * 0.8);
    slow = 0;
    resize();
  }
}

function resize() {
  renderer.setPixelRatio(sharp);
  renderer.setSize(innerWidth, innerHeight, false);
  const lines = document.getElementById('speedlines');
  lines.width = innerWidth;
  lines.height = innerHeight;
}
addEventListener('resize', resize);
addEventListener('blur', () => {
  if (game && !game.demo && game.race.phase !== 'done' && !paused && !query.has('shot')) setPaused(true);
});
for (const kind of ['keydown', 'pointerdown']) addEventListener(kind, () => sound.wake());

if (query.has('shot')) takePhoto(query, { stage, showScreen, menus });
else {
  goToTitle();
  requestAnimationFrame(frame);
}
document.getElementById('loading').remove();
