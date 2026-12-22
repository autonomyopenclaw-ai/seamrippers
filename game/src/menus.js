// Every screen that is not the race: title, garage, how to play, pause and results.
import { LEVELS } from './config.js';
import { readBest } from './ghost.js';
import { clock, ordinal } from './hud.js';
import { drawItem } from './itemArt.js';
import { ITEMS } from './items.js';
import { MOODS } from './moods.js';
import { RACERS } from './racers.js';
import { TRACKS } from './trackDefs.js';
import { Path } from './path.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['title', 'garage', 'howto', 'pause', 'results'];
export const MODES = [
  { id: 'cup', name: 'Three-Spool Cup', note: 'Three courses, points for every place' },
  { id: 'single', name: 'Single Race', note: 'Pick a course, beat seven rivals' },
  { id: 'trial', name: 'Time Trial', note: 'You, three zips and your own ghost' },
];

export function showScreen(name) {
  for (const id of SCREENS) $(id).classList.toggle('on', id === name);
  $('hud').classList.toggle('on', name === null || name === 'pause');
}

export class Menus {
  constructor(portraits, choice, actions) {
    this.portraits = portraits;
    this.choice = choice;
    this.actions = actions;
    this.buildGarage();
    this.buildHowTo();
    const wire = { 'play-cup': () => this.open('cup'), 'play-single': () => this.open('single'), 'play-trial': () => this.open('trial'), 'open-howto': () => showScreen('howto'), 'close-howto': () => showScreen('title'), 'garage-back': () => showScreen('title'), start: actions.start, resume: actions.resume, restart: actions.restart, quit: actions.quit, 'results-next': actions.next, 'results-quit': actions.quit };
    for (const [id, act] of Object.entries(wire)) $(id).addEventListener('click', () => {
      actions.click();
      act();
    });
  }

  open(mode) {
    this.choice.mode = mode;
    const { name, note } = MODES.find((m) => m.id === mode);
    $('garage-mode').textContent = name;
    $('garage-note').textContent = note;
    $('track-pick').classList.toggle('locked', mode === 'cup');
    $('level-pick').classList.toggle('hidden', mode === 'trial');
    this.refresh();
    showScreen('garage');
  }

  buildGarage() {
    const add = (parent, html, act, className) => {
      const button = document.createElement('button');
      button.className = className;
      button.innerHTML = html;
      button.addEventListener('click', () => {
        this.actions.click();
        act();
        this.refresh();
      });
      $(parent).append(button);
      return button;
    };
    this.racerCards = RACERS.map((racer) => {
      const card = add('racer-pick', `<img alt="" src="${this.portraits.kart[racer.id]}"><b>${racer.name}</b>`, () => { this.choice.racer = racer.id; }, 'racer');
      card.style.setProperty('--c', racer.body);
      return card;
    });
    this.trackCards = TRACKS.map((def) => {
      const card = add('track-pick', `<canvas width="380" height="136"></canvas><b>${def.name}</b><small>${def.note}</small><em></em>`, () => { this.choice.track = def.id; }, 'track');
      drawCourse(card.firstChild, def);
      return card;
    });
    this.levelCards = LEVELS.map((level) => add('level-pick', `<b>${level.name}</b><small>${level.note}</small>`, () => { this.choice.level = level.id; }, 'level'));
  }

  refresh() {
    const { choice } = this;
    this.racerCards.forEach((card, i) => card.classList.toggle('picked', RACERS[i].id === choice.racer));
    this.levelCards.forEach((card, i) => card.classList.toggle('picked', LEVELS[i].id === choice.level));
    this.trackCards.forEach((card, i) => {
      card.classList.toggle('picked', choice.mode === 'cup' || TRACKS[i].id === choice.track);
      const best = choice.mode === 'trial' ? readBest(TRACKS[i].id) : null;
      card.querySelector('em').textContent = choice.mode === 'cup' ? `Race ${i + 1}` : best ? `Best ${clock(best.time)}` : '';
    });
    const racer = RACERS.find((r) => r.id === choice.racer);
    const bar = (label, v) => `<span>${label}</span><i><u style="width:${Math.round(v * 100)}%"></u></i>`;
    $('racer-info').innerHTML = `<h3>${racer.name}</h3><p>${racer.bio}</p><div class="stats" style="--c:${racer.body}">${bar('Top speed', (racer.speed - 0.93) / 0.13)}${bar('Acceleration', (racer.accel - 0.65) / 0.6)}${bar('Cornering', (racer.grip - 0.75) / 0.42)}${bar('Weight', racer.weight / 1.6)}</div>`;
  }

  buildHowTo() {
    for (const [id, item] of Object.entries(ITEMS)) {
      const card = document.createElement('div');
      card.innerHTML = `<canvas width="120" height="120"></canvas><b>${item.name}</b><small>${item.hint}</small>`;
      drawItem(card.firstChild, id);
      $('item-cards').append(card);
    }
  }

  /** rows: [{ name, id, color, you, main, side }] */
  showResults({ title, note, rows, next }) {
    $('results-title').textContent = title;
    $('results-note').textContent = note;
    $('results-next').textContent = next;
    $('results-rows').innerHTML = rows.map((row, i) => `<li class="${row.you ? 'you' : ''}" style="--c:${row.color};--i:${i}"><b>${ordinal(i + 1)}</b><img alt="" src="${this.portraits.face[row.id]}"><span>${row.name}</span><em>${row.side}</em><strong>${row.main}</strong></li>`).join('');
    showScreen('results');
  }
}

function drawCourse(canvas, def) {
  const g = canvas.getContext('2d');
  const mood = MOODS[def.mood];
  const path = new Path(def.points, true, 4);
  for (let y = 0; y < 3; y += 1) for (let x = 0; x < 8; x += 1) {
    g.fillStyle = mood.quilt[(x * 2 + y * 3) % mood.quilt.length];
    g.fillRect(x * 52, y * 50, 52, 50);
  }
  const [x0, x1] = [Math.min(...path.x), Math.max(...path.x)];
  const [z0, z1] = [Math.min(...path.z), Math.max(...path.z)];
  const scale = Math.min(340 / (x1 - x0), 112 / (z1 - z0));
  const trace = (width, color, dash) => {
    g.setLineDash(dash);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i < path.count; i += 1) g.lineTo(190 - (path.x[i] - (x0 + x1) / 2) * scale, 68 - (path.z[i] - (z0 + z1) / 2) * scale);
    g.closePath();
    g.stroke();
  };
  trace(11, mood.piping[0], []);
  trace(8, mood.road, []);
  trace(1.5, '#ffffff', [4, 4]);
}
