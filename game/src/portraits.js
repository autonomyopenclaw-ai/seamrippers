// Photographs each racer once at start-up, for the menu cards and the running order.
import * as THREE from '../vendor/three.module.min.js';
import { createKartModel } from './kartModel.js';
import { RACERS } from './racers.js';

export function takePortraits(renderer) {
  const size = 256;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7ab8', 2.2));
  const key = new THREE.DirectionalLight('#fff3df', 2.6);
  key.position.set(3, 6, 8);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  const target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const pixels = new Uint8Array(size * size * 4);
  const shots = { face: {}, kart: {} };
  const old = renderer.getClearAlpha();
  renderer.setClearAlpha(0);
  for (const racer of RACERS) {
    const model = createKartModel(racer);
    scene.add(model.root);
    for (const [kind, from, look] of [['face', [1.1, 2.6, 3.7], [0, 2.24, -0.2]], ['kart', [5.4, 4.0, 7.4], [0, 1.25, 0]]]) {
      camera.position.set(...from);
      camera.lookAt(...look);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      const image = g.createImageData(size, size);
      for (let y = 0; y < size; y += 1) image.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
      g.putImageData(image, 0, 0);
      shots[kind][racer.id] = canvas.toDataURL();
    }
    scene.remove(model.root);
  }
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(old);
  target.dispose();
  return shots;
}
