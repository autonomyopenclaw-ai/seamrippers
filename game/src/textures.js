// Every cloth in the game, painted onto canvases at start-up: weave, quilt, ribbon road, zipper tape, checks, labels.
import * as THREE from '../vendor/three.module.min.js';
import { createRandom } from './random.js';

const FONT = '"Arial Rounded MT Bold", "Varela Round", Nunito, "Trebuchet MS", sans-serif';

export function paint(width, height, draw, { repeat = true, color = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Threads over and under, plus a little fuzz, drawn over whatever colour is already there. */
function weaveOver(g, w, h, strength, seed = 5, gap = 4) {
  const random = createRandom(seed);
  for (let y = 0; y < h; y += gap) {
    for (let x = 0; x < w; x += gap) {
      const over = (x / gap + y / gap) % 2 === 0;
      const v = strength * (0.5 + random() * 0.8);
      g.fillStyle = over ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${v})`;
      g.fillRect(x, y, over ? gap : gap - 1, over ? gap - 1 : gap);
    }
  }
}

export function stitchLine(g, x0, y0, x1, y1, color, width, dash = 16, gap = 10) {
  g.save();
  g.lineCap = 'round';
  g.setLineDash([dash, gap + width]);
  g.strokeStyle = 'rgba(0,0,0,0.28)';
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x0 + 1.5, y0 + 2);
  g.lineTo(x1 + 1.5, y1 + 2);
  g.stroke();
  g.strokeStyle = color;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.restore();
}

export const feltTexture = () => paint(256, 256, (g, w, h) => {
  g.fillStyle = '#f4f4f4';
  g.fillRect(0, 0, w, h);
  weaveOver(g, w, h, 0.07, 11, 4);
});

const PATTERNS = {
  plain() {},
  dots(g, s, c) {
    g.fillStyle = c;
    for (let y = 0; y < 5; y += 1) for (let x = 0; x < 5; x += 1) {
      g.beginPath();
      g.arc((x + (y % 2 ? 0.75 : 0.25)) * (s / 5), (y + 0.5) * (s / 5), s * 0.045, 0, 7);
      g.fill();
    }
  },
  gingham(g, s, c) {
    g.fillStyle = c;
    g.globalAlpha = 0.45;
    for (let i = 0; i < 5; i += 1) {
      g.fillRect(i * (s / 5), 0, s / 10, s);
      g.fillRect(0, i * (s / 5), s, s / 10);
    }
  },
  stripes(g, s, c) {
    g.fillStyle = c;
    for (let i = 0; i < 6; i += 1) g.fillRect(i * (s / 6), 0, s / 14, s);
  },
  daisies(g, s, c) {
    for (let k = 0; k < 7; k += 1) {
      const x = ((k * 0.37 + 0.12) % 0.86) * s + s * 0.07;
      const y = ((k * 0.61 + 0.2) % 0.86) * s + s * 0.07;
      g.fillStyle = c;
      for (let p = 0; p < 6; p += 1) {
        g.beginPath();
        g.arc(x + Math.cos(p * 1.047) * s * 0.035, y + Math.sin(p * 1.047) * s * 0.035, s * 0.024, 0, 7);
        g.fill();
      }
      g.fillStyle = '#ffd24a';
      g.beginPath();
      g.arc(x, y, s * 0.022, 0, 7);
      g.fill();
    }
  },
};

/** The land itself: 6 by 6 patches in the course's colours, each with its own print, joined by running stitch. */
export function quiltTexture(colors, prints, thread, seed) {
  return paint(1536, 1536, (g, w) => {
    const random = createRandom(seed);
    const n = 6;
    const s = w / n;
    let last = -1;
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        let pick = Math.floor(random() * colors.length);
        if (pick === last) pick = (pick + 1) % colors.length;
        last = pick;
        g.save();
        g.translate(x * s, y * s);
        g.beginPath();
        g.rect(0, 0, s, s);
        g.clip();
        g.fillStyle = colors[pick];
        g.fillRect(0, 0, s, s);
        PATTERNS[random.pick(Object.keys(PATTERNS))](g, s, prints[Math.floor(random() * prints.length)]);
        g.globalAlpha = 1;
        // Puffed edges, as padding pulls the cloth down at the seams.
        for (const [x0, y0, x1, y1] of [[0, 0, s * 0.16, 0], [s, 0, s * 0.84, 0], [0, 0, 0, s * 0.16], [0, s, 0, s * 0.84]]) {
          const shade = g.createLinearGradient(x0, y0, x1, y1);
          shade.addColorStop(0, 'rgba(0,0,20,0.34)');
          shade.addColorStop(1, 'rgba(0,0,20,0)');
          g.fillStyle = shade;
          g.fillRect(0, 0, s, s);
        }
        const glow = g.createRadialGradient(s * 0.45, s * 0.4, 0, s * 0.5, s * 0.5, s * 0.6);
        glow.addColorStop(0, 'rgba(255,255,255,0.16)');
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = glow;
        g.fillRect(0, 0, s, s);
        g.restore();
      }
    }
    weaveOver(g, w, w, 0.045, seed, 4);
    for (let i = 0; i < n; i += 1) {
      stitchLine(g, i * s + 11, 6, i * s + 11, w, thread, 5, 18, 12);
      stitchLine(g, 6, i * s + 11, w, i * s + 11, thread, 5, 18, 12);
    }
  });
}

/** The road: one long ribbon, a stitched hem down each side and a broken centre line. v runs along the lap. */
export function ribbonTexture(base, band, thread) {
  return paint(1024, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = band;
    g.globalAlpha = 0.55;
    for (const x of [0.2, 0.8]) g.fillRect(w * x - 26, 0, 52, h);
    g.globalAlpha = 1;
    weaveOver(g, w, h, 0.055, 23, 4);
    for (const x of [0.045, 0.955]) stitchLine(g, w * x, 8, w * x, h, thread, 11, 40, 13);
    stitchLine(g, w * 0.5, 20, w * 0.5, h * 0.75, thread, 13, 78, 37);
  });
}

export const linenTexture = (base) => paint(256, 256, (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  weaveOver(g, w, h, 0.13, 31, 8);
  for (const x of [0.1, 0.9]) stitchLine(g, w * x, 8, w * x, h, '#ffffff', 8, 26, 16);
});

export const checkTexture = () => paint(512, 128, (g, w, h) => {
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 16; x += 1) {
    g.fillStyle = (x + y) % 2 ? '#17142b' : '#fffaf0';
    g.fillRect(x * 32, y * 32, 32, 32);
  }
  weaveOver(g, w, h, 0.06, 3, 4);
});

/** Zipper tape seen from above: brass teeth up the middle and arrows that scroll the way you should go. */
export const zipperTexture = () => paint(256, 256, (g, w, h) => {
  const tape = g.createLinearGradient(0, 0, w, 0);
  tape.addColorStop(0, '#ff3d2e');
  tape.addColorStop(0.5, '#ff9a1f');
  tape.addColorStop(1, '#ff3d2e');
  g.fillStyle = tape;
  g.fillRect(0, 0, w, h);
  weaveOver(g, w, h, 0.08, 9, 4);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let k = 0; k < 2; k += 1) {
    const y = k * 128 + 30;
    for (const [color, width] of [['#7a1608', 30], ['#fff3a8', 20]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(44, y + 56);
      g.lineTo(128, y);
      g.lineTo(212, y + 56);
      g.stroke();
    }
  }
  g.fillStyle = '#ffd766';
  for (let y = 0; y < h; y += 16) {
    g.fillRect(4, y, 18, 9);
    g.fillRect(w - 22, y, 18, 9);
  }
});

/** The face of a patch box: four prints, a ribbon tied both ways and a big button knot. */
export const patchBoxTexture = () => paint(256, 256, (g, w) => {
  const colors = ['#ff4f79', '#ffc42e', '#2fc6f2', '#7a5cff'];
  colors.forEach((c, i) => {
    g.save();
    g.translate((i % 2) * 128, Math.floor(i / 2) * 128);
    g.fillStyle = c;
    g.fillRect(0, 0, 128, 128);
    Object.values(PATTERNS)[1 + (i % 3)](g, 128, 'rgba(255,255,255,0.6)');
    g.restore();
  });
  g.fillStyle = '#ffffff';
  g.fillRect(108, 0, 40, w);
  g.fillRect(0, 108, w, 40);
  for (const o of [114, 142]) {
    stitchLine(g, o, 0, o, w, '#ff4f79', 3, 9, 6);
    stitchLine(g, 0, o, w, o, '#ff4f79', 3, 9, 6);
  }
  paintButton(g, 128, 128, 58, '#ffe14d', '#b8780a');
  weaveOver(g, w, w, 0.05, 2, 4);
}, { repeat: false });

export function paintButton(g, x, y, r, color, dark) {
  g.fillStyle = dark;
  g.beginPath();
  g.arc(x, y + r * 0.08, r, 0, 7);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r * 0.95, 0, 7);
  g.fill();
  g.strokeStyle = dark;
  g.globalAlpha = 0.5;
  g.lineWidth = r * 0.09;
  g.beginPath();
  g.arc(x, y, r * 0.68, 0, 7);
  g.stroke();
  g.globalAlpha = 1;
  g.fillStyle = dark;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    g.beginPath();
    g.arc(x + dx * r * 0.24, y + dy * r * 0.24, r * 0.13, 0, 7);
    g.fill();
  }
}

export const buttonTexture = (color, dark) => paint(256, 256, (g, w) => {
  g.clearRect(0, 0, w, w);
  paintButton(g, 128, 126, 120, color, dark);
}, { repeat: false });

export const numberTexture = (racer) => paint(256, 256, (g, w) => {
  g.fillStyle = racer.trim;
  g.beginPath();
  g.arc(128, 128, 126, 0, 7);
  g.fill();
  g.save();
  g.setLineDash([18, 13]);
  g.lineCap = 'round';
  g.lineWidth = 8;
  g.strokeStyle = racer.body;
  g.beginPath();
  g.arc(128, 128, 106, 0, 7);
  g.stroke();
  g.restore();
  g.fillStyle = racer.trim === '#3a2a55' ? '#ffffff' : '#251a3d';
  g.font = `900 ${racer.number > 9 ? 118 : 150}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(racer.number), 128, 136, w * 0.7);
}, { repeat: false });

export const bannerTexture = (text, base, ink) => paint(1536, 256, (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < 48; x += 1) for (const row of [0, 1]) {
    g.fillStyle = (x + row) % 2 ? '#17142b' : '#fffaf0';
    g.fillRect(x * 32, row * 16, 32, 16);
    g.fillRect(x * 32, h - 32 + row * 16, 32, 16);
  }
  weaveOver(g, w, h, 0.05, 8, 4);
  stitchLine(g, 20, 46, w, 46, ink, 5, 20, 12);
  stitchLine(g, 20, h - 46, w, h - 46, ink, 5, 20, 12);
  g.font = `900 138px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 26;
  g.strokeStyle = '#231437';
  g.strokeText(text, w / 2, h / 2 + 6, w * 0.92);
  g.fillStyle = ink;
  g.fillText(text, w / 2, h / 2 + 6, w * 0.92);
}, { repeat: false });

export const chevronTexture = (base, ink) => paint(256, 128, (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = ink;
  g.lineWidth = 26;
  g.lineJoin = 'round';
  for (const x of [40, 120, 200]) {
    g.beginPath();
    g.moveTo(x - 16, 22);
    g.lineTo(x + 22, 64);
    g.lineTo(x - 16, 106);
    g.stroke();
  }
  weaveOver(g, w, h, 0.05, 8, 4);
}, { repeat: false });

/** Yarn wound round and round: arcs laid over each other at changing angles. */
export const yarnTexture = () => paint(512, 256, (g, w, h) => {
  g.fillStyle = '#d8d8d8';
  g.fillRect(0, 0, w, h);
  const random = createRandom(77);
  for (let k = 0; k < 46; k += 1) {
    const x = random() * w;
    const y = random() * h;
    const a = random() * 3.14;
    for (let j = -4; j <= 4; j += 1) {
      g.strokeStyle = j % 2 ? '#ffffff' : '#a9a9a9';
      g.lineWidth = 5;
      for (const wrap of [-w, 0, w]) {
        g.beginPath();
        g.ellipse(x + wrap + Math.cos(a + 1.57) * j * 6, y + Math.sin(a + 1.57) * j * 6, 90, 22, a, 0.3, 2.9);
        g.stroke();
      }
    }
  }
});
