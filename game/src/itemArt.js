// Flat drawings of every item, for the hoop in the corner of the screen and the how-to-play cards.
import { paintButton } from './textures.js';

const line = (g, color, width, ...points) => {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};

function zipper(g, x, tilt = 0) {
  g.save();
  g.translate(x, 50);
  g.rotate(tilt);
  g.fillStyle = '#ff4a2e';
  g.fillRect(-15, -40, 30, 80);
  g.fillStyle = '#ffe07a';
  for (let k = 0; k < 9; k += 1) g.fillRect(k % 2 ? -1 : -9, -38 + k * 8.6, 10, 5);
  line(g, '#ffffff', 7, [-12, 8], [0, -8], [12, 8]);
  line(g, '#ffffff', 7, [-12, 28], [0, 12], [12, 28]);
  g.fillStyle = '#dfe6f5';
  g.beginPath();
  g.roundRect(-9, -44, 18, 22, 6);
  g.fill();
  g.restore();
}

const ART = {
  zip: (g) => zipper(g, 50, 0.3),
  triplezip(g) {
    for (const x of [19, 50, 81]) {
      g.save();
      g.translate(x, 50);
      g.scale(0.82, 0.92);
      g.translate(-50, -50);
      zipper(g, 50);
      g.restore();
    }
  },
  dart(g) {
    line(g, '#8b97b8', 9, [28, 72], [80, 20]);
    line(g, '#f4f7ff', 5, [28, 72], [80, 20]);
    g.fillStyle = '#ff2f55';
    g.beginPath();
    g.arc(28, 72, 18, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)';
    g.beginPath();
    g.arc(22, 66, 5, 0, 7);
    g.fill();
  },
  needle(g) {
    g.strokeStyle = '#ff3fd0';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(26, 28);
    g.bezierCurveTo(-8, 60, 40, 60, 24, 92);
    g.stroke();
    line(g, '#8b97b8', 13, [24, 24], [72, 74]);
    line(g, '#f4f7ff', 8, [24, 24], [74, 76]);
    line(g, '#f4f7ff', 4, [74, 76], [88, 90]);
    line(g, '#40507a', 4, [26, 26], [35, 35]);
  },
  snag: (g) => paintButton(g, 50, 50, 40, '#c03bff', '#4a0f74'),
  thimble(g) {
    const steel = g.createLinearGradient(20, 0, 80, 0);
    steel.addColorStop(0, '#8fa4c8');
    steel.addColorStop(0.4, '#ffffff');
    steel.addColorStop(1, '#7f94ba');
    g.fillStyle = steel;
    g.beginPath();
    g.moveTo(18, 88);
    g.lineTo(30, 28);
    g.quadraticCurveTo(50, 2, 70, 28);
    g.lineTo(82, 88);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(50,70,120,.5)';
    for (let y = 0; y < 4; y += 1) for (let x = 0; x < 5; x += 1) {
      g.beginPath();
      g.arc(34 + x * 8 + (y % 2) * 3, 30 + y * 12, 2.6, 0, 7);
      g.fill();
    }
    g.fillRect(16, 80, 68, 5);
  },
  yarn(g) {
    g.fillStyle = '#ff4d8d';
    g.beginPath();
    g.arc(48, 48, 38, 0, 7);
    g.fill();
    g.save();
    g.clip();
    g.lineWidth = 4;
    for (let k = -4; k < 5; k += 1) {
      g.strokeStyle = k % 2 ? '#ffb0cd' : '#c81f5e';
      g.beginPath();
      g.ellipse(48 + k * 8, 48, 16, 42, 0.6, 0, 7);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = '#ff4d8d';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(70, 78);
    g.quadraticCurveTo(86, 96, 95, 80);
    g.stroke();
  },
  moths(g) {
    for (const [x, y, s] of [[32, 34, 1], [68, 50, 1.15], [36, 74, 0.85]]) {
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      for (const side of [-1, 1]) {
        g.fillStyle = '#ecd9a0';
        g.beginPath();
        g.ellipse(side * 12, -4, 13, 8, side * -0.5, 0, 7);
        g.fill();
        g.fillStyle = '#c69a4e';
        g.beginPath();
        g.ellipse(side * 9, 8, 8, 6, side * 0.6, 0, 7);
        g.fill();
      }
      g.fillStyle = '#5a3b1c';
      g.beginPath();
      g.ellipse(0, 1, 3.5, 11, 0, 0, 7);
      g.fill();
      g.restore();
    }
  },
};

export function drawItem(canvas, id) {
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.scale(canvas.width / 100, canvas.height / 100);
  if (id) ART[id](g);
}
