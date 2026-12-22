// The light and cloth of each course: sky, sun, quilt colours, ribbon, piping and scenery tints.
export const MOODS = {
  day: {
    sky: ['#2f8fee', '#8fd2ff', '#fff0d2'], fog: '#cfe9f7', fogNear: 130, fogFar: 430,
    sun: '#fff2d8', sunPower: 2.7, sunFrom: [0.45, 0.78, 0.35], fill: '#bfe3ff', ground: '#8fbf6a', fillPower: 1.25,
    quilt: ['#7ec850', '#5fb548', '#a5d95c', '#4aa860', '#8ed07a', '#c6e36a'], prints: ['#ffffff', '#fff3a0', '#3d9444', '#ff9ec0'], seam: '#fffbe8',
    road: '#454d86', band: '#5a64a6', hem: '#ffffff', cut: '#e2b06a', piping: ['#ff3b4e', '#ffffff'],
    pins: ['#ff4d6a', '#ffd23e', '#3fb8ff', '#ffffff', '#ff8a2a'], wire: '#fff6d8',
    trees: ['#ff7fae', '#ffd34f', '#59c96a', '#ff9950', '#ffffff', '#3fb4a2'], hills: ['#e8536b', '#5bb35b', '#f4a340'],
    disc: ['#ffe066', '#e39a10'], clouds: '#ffffff', glow: 0,
  },
  night: {
    sky: ['#0b0a2c', '#33206e', '#c04c9a'], fog: '#46307c', fogNear: 110, fogFar: 400,
    sun: '#c3ccff', sunPower: 1.9, sunFrom: [-0.5, 0.7, 0.4], fill: '#8d7bff', ground: '#4a2f80', fillPower: 1.5,
    quilt: ['#3c2a86', '#52309a', '#2c3a92', '#6a35a0', '#27508f', '#443aa8'], prints: ['#ffd86b', '#b79bff', '#66e0ff', '#ff8ad0'], seam: '#ffe9a8',
    road: '#8d80c8', band: '#a99be0', hem: '#fff6cf', cut: '#e98fc2', piping: ['#29e6e0', '#ffffff'],
    pins: ['#ffe27a', '#6ff2ff', '#ff8ad8', '#b8ff9a'], wire: '#ffe9a8',
    trees: ['#7d5cff', '#e75fc0', '#3fb7e8', '#5a48c8', '#ffb35c'], hills: ['#6b3bb8', '#2f5fb0', '#a83b94'],
    disc: ['#f7f0ff', '#a99ac8'], clouds: '#8d7ad0', glow: 0.75,
  },
  sunset: {
    sky: ['#3a5fb4', '#ff8f5a', '#ffe0a0'], fog: '#ffc796', fogNear: 130, fogFar: 440,
    sun: '#ffd9a0', sunPower: 2.8, sunFrom: [-0.6, 0.5, -0.45], fill: '#ffc9b0', ground: '#4a6090', fillPower: 1.15,
    quilt: ['#35609c', '#4678b4', '#2b4c82', '#5c8cc4', '#6f98c8', '#3a6aa6'], prints: ['#ffffff', '#f0a850', '#1e3866', '#c9dcf2'], seam: '#f5a94a',
    road: '#d9a566', band: '#e9bf86', hem: '#fffaf0', cut: '#e0633c', piping: ['#1d3b78', '#fff4de'],
    pins: ['#ff5a3c', '#ffd23e', '#ffffff', '#35d0c0'], wire: '#fff0cf',
    trees: ['#ff6d3a', '#ffb52e', '#e8436a', '#fff0d0', '#37a8a0'], hills: ['#c8553a', '#e08a3c', '#28508c'],
    disc: ['#ff7a3c', '#b83a10'], clouds: '#ffe3cf', glow: 0.1,
  },
};
