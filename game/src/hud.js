// What you read while racing: place, lap, clock, item hoop, buttons, speed, the map, the running order and big calls.
import { DRIFT, LOOSE } from './config.js';
import { ITEMS, ITEM_IDS } from './items.js';
import { drawItem } from './itemArt.js';
import { clamp } from './random.js';

const $ = (id) => document.getElementById(id);
export const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;
export function clock(seconds) {
  if (seconds === null || seconds === undefined) return '-:--.--';
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
}

export class Hud {
  /** coach, when given, whispers first-race lessons along the bottom of the screen. */
  constructor(race, portraits, coach = null) {
    this.race = race;
    this.portraits = portraits;
    this.coach = coach;
    this.itemCanvas = $('item-art');
    this.map = $('minimap');
    this.lines = $('speedlines');
    this.shown = null;
    this.callTime = 0;
    this.rows = race.karts.map((kart) => this.addRow(kart));
    this.mapShape = this.fitMap();
    $('hud').classList.toggle('solo', race.solo);
    $('call').className = '';
    $('tip').textContent = '';
    for (const id of ['bead0', 'bead1', 'bead2']) $(id).className = 'bead';
    $('beads').className = '';
    race.listeners.push((kind, ...args) => this.onEvent(kind, ...args));
  }

  addRow(kart) {
    if (kart.index === 0) $('order').innerHTML = '';
    const row = document.createElement('div');
    row.className = `row${kart.isPlayer ? ' you' : ''}`;
    row.style.setProperty('--c', kart.racer.body);
    row.innerHTML = `<b></b><img alt="" src="${this.portraits[kart.racer.id]}"><span>${kart.racer.name}</span>`;
    $('order').append(row);
    return row;
  }

  fitMap() {
    const { main } = this.race.track;
    const [x0, x1] = [Math.min(...main.x), Math.max(...main.x)];
    const [z0, z1] = [Math.min(...main.z), Math.max(...main.z)];
    const size = this.map.width;
    const scale = (size - 46) / Math.max(x1 - x0, z1 - z0);
    return { scale, at: (x, z) => [size / 2 - (x - (x0 + x1) / 2) * scale, size / 2 - (z - (z0 + z1) / 2) * scale] };
  }

  /** A big stitched call across the middle of the screen. */
  call(text, tone = '', seconds = 1.3) {
    const el = $('call');
    el.textContent = text;
    el.className = '';
    void el.offsetWidth;
    el.className = `show ${tone}`;
    this.callTime = seconds;
  }

  onEvent(kind, kart, extra) {
    if (kind === 'go') this.call('GO!', 'go', 1);
    if (!kart?.isPlayer) return;
    if (kind === 'lap') this.call(extra === this.race.laps ? 'FINAL LAP' : `LAP ${extra}`, extra === this.race.laps ? 'hot' : '', 1.8);
    else if (kind === 'cleanStart') this.call('CLEAN START!', 'go', 1.2);
    else if (kind === 'stall') this.call('TOO SOON!', 'bad', 1);
    else if (kind === 'hit') this.call('SNAGGED!', 'bad', 1);
    else if (kind === 'blocked') this.call('BLOCKED!', 'go', 0.9);
    else if (kind === 'mothed') this.call('MOTHS!', 'bad', 1.1);
    else if (kind === 'trickBoost') this.call('FLOURISH!', '', 0.8);
    else if (kind === 'finish') this.call(this.race.solo ? 'FINISH!' : `FINISH! ${ordinal(extra)}`, 'go finish', 60);
  }

  step(dt) {
    const { race } = this;
    const kart = race.player ?? race.order[0];
    this.callTime -= dt;
    if (this.callTime <= 0) $('call').classList.remove('show');
    this.stepBeads();
    $('place').innerHTML = `${kart.place}<sup>${ordinal(kart.place).replace(/\d+/, '')}</sup>`;
    $('place').dataset.place = kart.place;
    $('field').textContent = `of ${race.karts.length}`;
    $('lap').innerHTML = `<small>LAP</small>${Math.min(race.laps, Math.max(1, kart.lap + 1))}<i>/${race.laps}</i>`;
    $('time').textContent = clock(kart.finished ? kart.finishTime : race.time);
    $('loose').textContent = `${kart.loose}`;
    $('loose-wrap').classList.toggle('full', kart.loose >= LOOSE.max);
    $('speed').textContent = Math.round(Math.abs(kart.speed) * 3.1);
    $('speed-fill').style.transform = `scaleX(${clamp(Math.abs(kart.speed) / 46, 0, 1)})`;
    $('speed-fill').classList.toggle('boost', kart.boost > 0);
    const tierAt = kart.tier ? DRIFT.tiers[kart.tier - 1] : 0;
    const tierTo = DRIFT.tiers[kart.tier] ?? DRIFT.tiers[2];
    $('drift').className = kart.drift ? `on t${kart.tier}` : '';
    $('drift-fill').style.transform = `scaleX(${kart.tier === 3 ? 1 : clamp((kart.charge - tierAt) / (tierTo - tierAt), 0, 1)})`;
    $('thread').classList.toggle('on', kart.onThread);
    $('warn').classList.toggle('on', kart.warned > 0);
    $('wrong').classList.toggle('on', kart.wrongWay > 0.8);
    const advice = this.coach?.step(kart, dt) ?? '';
    if ($('tip').textContent !== advice) $('tip').textContent = advice;
    this.stepGap(kart);
    this.stepItem(kart);
    this.stepOrder();
    this.drawMap(kart);
    this.drawLines(kart);
  }

  /** Seconds to the kart you are chasing or, once you lead, to the one chasing you. */
  stepGap(me) {
    const { race } = this;
    const leading = me.place === 1;
    const rival = race.order[leading ? 1 : me.place - 2];
    const el = $('gap');
    el.hidden = !rival || race.time < 3 || me.finished;
    if (el.hidden) return;
    const seconds = Math.abs(rival.progress - me.progress) / Math.max(12, leading ? rival.speed : me.speed);
    el.style.setProperty('--c', rival.racer.body);
    el.textContent = seconds < 0.1 ? `Level with ${rival.racer.name}` : `${leading ? '+' : '-'}${seconds.toFixed(1)}s ${rival.racer.name}`;
  }

  stepBeads() {
    const { race } = this;
    const beads = $('beads');
    beads.classList.toggle('on', race.clock < 0.7);
    for (let k = 0; k < 3; k += 1) $(`bead${k}`).className = `bead${race.clock > -3 + k ? ' lit' : ''}${race.clock >= 0 ? ' go' : ''}`;
  }

  stepItem(kart) {
    const spinning = kart.roulette > 0;
    const id = spinning ? ITEM_IDS[Math.floor(kart.roulette * 16) % ITEM_IDS.length] : kart.item;
    if (id !== this.shown) {
      this.shown = id;
      drawItem(this.itemCanvas, id);
    }
    $('item').hidden = kart.finished;
    $('item').className = spinning ? 'spin' : kart.item ? 'ready' : '';
    $('item-name').textContent = !spinning && kart.item ? ITEMS[kart.item].name : '';
    $('item-uses').textContent = kart.item && kart.uses > 1 ? `x${kart.uses}` : '';
  }

  stepOrder() {
    this.race.order.forEach((kart, i) => {
      const row = this.rows[kart.index];
      row.style.transform = `translateY(${i * 38}px)`;
      row.firstChild.textContent = i + 1;
    });
  }

  drawMap(me) {
    const g = this.map.getContext('2d');
    const { track, items } = this.race;
    const { at, scale } = this.mapShape;
    g.clearRect(0, 0, this.map.width, this.map.height);
    g.lineJoin = g.lineCap = 'round';
    const trace = (path, width, color, dash = []) => {
      g.setLineDash(dash);
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      for (let i = 0; i < path.count; i += 3) g.lineTo(...at(path.x[i], path.z[i]));
      if (path.closed) g.closePath();
      g.stroke();
    };
    trace(track.main, 19 * scale + 9, '#23143c');
    for (const cut of track.cuts) trace(cut.path, 6, '#ffb52e', [2, 9]);
    trace(track.main, 19 * scale + 2, '#ffffff');
    trace(track.main, 2, '#b9a7e0', [7, 8]);
    g.setLineDash([]);
    const start = track.main.place(0);
    const [sx, sy] = at(start.x, start.z);
    g.save();
    g.translate(sx, sy);
    g.rotate(-start.yaw);
    g.fillStyle = '#ff3b4e';
    g.fillRect(-12, -3, 24, 6);
    g.restore();
    for (const thing of items.things) {
      if (thing.kind === 'snag') continue;
      g.fillStyle = '#ff2f8d';
      const [x, y] = at(thing.x, thing.z);
      g.fillRect(x - 4, y - 4, 8, 8);
    }
    const dots = [...this.race.karts].sort((a) => (a === me ? 1 : -1));
    for (const kart of dots) {
      const [x, y] = at(kart.x, kart.z);
      const r = kart === me ? 13 : 9;
      g.fillStyle = kart === me ? '#ffffff' : '#23143c';
      g.beginPath();
      g.arc(x, y, r + 3, 0, 7);
      g.fill();
      g.fillStyle = kart.racer.body;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
  }

  /** Threads of light streaming past while a boost burns. */
  drawLines(kart) {
    const { lines } = this;
    const g = lines.getContext('2d');
    const w = lines.width;
    const h = lines.height;
    g.clearRect(0, 0, w, h);
    if (kart.boost <= 0 || kart.spin > 0) return;
    g.lineCap = 'round';
    for (let k = 0; k < 34; k += 1) {
      const a = Math.random() * 6.283;
      const r0 = 0.62 + Math.random() * 0.25;
      const r1 = r0 + 0.1 + Math.random() * 0.3;
      g.strokeStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.4})`;
      g.lineWidth = 1 + Math.random() * 2.5;
      g.beginPath();
      g.moveTo(w / 2 + Math.cos(a) * r0 * w * 0.55, h * 0.46 + Math.sin(a) * r0 * h * 0.62);
      g.lineTo(w / 2 + Math.cos(a) * r1 * w * 0.55, h * 0.46 + Math.sin(a) * r1 * h * 0.62);
      g.stroke();
    }
  }
}
