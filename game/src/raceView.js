// Draws a Race: owns the three.js scene, moves each model to match its kart, and turns events into sparks and lint.
import * as THREE from '../vendor/three.module.min.js';
import { SPIN, THREAD } from './config.js';
import { ChaseCamera } from './chaseCamera.js';
import { ItemMeshes, flutter } from './itemMeshes.js';
import { createKartModel } from './kartModel.js';
import { MeshBuilder } from './meshBuilder.js';
import { MOODS } from './moods.js';
import { Particles } from './particles.js';
import { clamp, lerp } from './random.js';
import { createScenery } from './scenery.js';
import { createTrackMesh } from './trackMesh.js';

const rgb = (hex) => new THREE.Color(hex).toArray();
export const SPARKS = ['#ffffff', '#38d4ff', '#ffa21f', '#ff48e0'];
const SPARK_RGB = SPARKS.map(rgb);
const CONFETTI = ['#ff4d6a', '#ffd23e', '#3fb8ff', '#59e07a', '#ff8ad8', '#ffffff'].map(rgb);
const TRAIL_MAX = 900;

export class RaceView {
  constructor(renderer, race) {
    this.renderer = renderer;
    this.race = race;
    this.mood = MOODS[race.track.def.mood];
    this.scene = new THREE.Scene();
    this.rig = new ChaseCamera();
    this.time = 0;
    this.buildLight();
    this.trackMesh = createTrackMesh(race.track, this.mood);
    this.scenery = createScenery(race.track, this.mood);
    this.scene.add(this.trackMesh.group, this.scenery.group, this.scenery.sky);
    this.models = race.karts.map((kart) => this.addKart(kart));
    this.items = new ItemMeshes(this.scene, race, this.mood);
    this.particles = new Particles();
    this.scene.add(this.particles.mesh);
    this.buildThread();
    this.buildTrails();
    race.listeners.push((kind, ...args) => this.onEvent(kind, ...args));
    this.focus = race.player ?? race.karts[0];
    this.rig.snap(this.focus);
  }

  buildLight() {
    const { mood, scene } = this;
    scene.fog = new THREE.Fog(mood.fog, mood.fogNear, mood.fogFar);
    scene.add(new THREE.HemisphereLight(mood.fill, mood.ground, mood.fillPower));
    const sun = new THREE.DirectionalLight(mood.sun, mood.sunPower);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 320 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.06;
    scene.add(sun, sun.target);
    this.sun = sun;
  }

  addKart(kart) {
    const model = createKartModel(kart.racer);
    const thimble = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.95, 3.1, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: '#d9ecff', metalness: 0.4, roughness: 0.15, transparent: true, opacity: 0.3, side: THREE.DoubleSide, emissive: '#7fc4ff', emissiveIntensity: 0.4, depthWrite: false }),
    );
    thimble.position.y = 1.5;
    thimble.visible = false;
    model.root.add(thimble);
    this.scene.add(model.root);
    return { ...model, thimble, swarm: null, roll: 0, pitch: 0, lastY: kart.y, spinWheel: 0 };
  }

  addGhost(racer) {
    this.ghost = createKartModel(racer, true);
    this.scene.add(this.ghost.root);
  }

  buildThread() {
    const dash = new MeshBuilder().add(new THREE.CapsuleGeometry(0.17, 1.15, 3, 8), '#ffffff', { r: [Math.PI / 2, 0, 0] }).build();
    this.threadMesh = new THREE.InstancedMesh(dash, new THREE.MeshStandardMaterial({ color: '#ffc21a', emissive: '#ff9d00', emissiveIntensity: 0.75, roughness: 0.4 }), THREAD.max);
    this.threadMesh.frustumCulled = false;
    this.threadMesh.count = 0;
    this.scene.add(this.threadMesh);
  }

  buildTrails() {
    const dash = new THREE.PlaneGeometry(0.2, 0.85).rotateX(-Math.PI / 2);
    this.trails = new THREE.InstancedMesh(dash, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), TRAIL_MAX);
    this.trails.frustumCulled = false;
    this.trailNext = 0;
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < TRAIL_MAX; i += 1) {
      this.trails.setMatrixAt(i, hide);
      this.trails.setColorAt(i, new THREE.Color('#ffffff'));
    }
    this.scene.add(this.trails);
    this.holder = new THREE.Object3D();
  }

  /** Drifting tyres sew running stitches in the kart's own colour. */
  sewTrail(kart, model) {
    const travelled = (model.sewn ?? 0) + Math.abs(kart.speed) / 60;
    model.sewn = travelled;
    if (travelled < 1.35) return;
    model.sewn = 0;
    const yaw = kart.yaw - kart.slide;
    for (const side of [-1, 1]) {
      const x = kart.x - Math.sin(yaw) * 1 - Math.cos(yaw) * side;
      const z = kart.z - Math.cos(yaw) * 1 + Math.sin(yaw) * side;
      this.holder.position.set(x, kart.y + 0.05, z);
      this.holder.rotation.set(0, kart.heading, 0);
      this.holder.scale.setScalar(1);
      this.holder.updateMatrix();
      this.trails.setMatrixAt(this.trailNext, this.holder.matrix);
      this.trails.setColorAt(this.trailNext, new THREE.Color(kart.racer.body));
      this.trailNext = (this.trailNext + 1) % TRAIL_MAX;
    }
    this.trails.instanceMatrix.needsUpdate = true;
    this.trails.instanceColor.needsUpdate = true;
  }

  burst(x, y, z, count, colors, speed, options) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * 6.283;
      const up = Math.random();
      const v = speed * (0.4 + Math.random() * 0.6);
      this.particles.spawn(x, y, z, Math.cos(a) * v, up * v, Math.sin(a) * v, colors[i % colors.length], options);
    }
  }

  onEvent(kind, kart, extra) {
    const mine = kart === this.focus;
    if (kind === 'hit') {
      this.burst(kart.x, kart.y + 1.2, kart.z, 34, CONFETTI, 11, { life: 0.8, size: 0.6, shape: 1, drop: 14 });
      if (mine) this.rig.kick(1);
    } else if (kind === 'box') this.burst(extra.x, extra.y + 1.5, extra.z, 22, CONFETTI, 10, { life: 0.7, size: 0.4, shape: 2, drop: 16 });
    else if (kind === 'loose') this.burst(extra.x, extra.y + 1, extra.z, 7, [rgb('#ffd23e')], 6, { life: 0.4, size: 0.35 });
    else if (kind === 'blocked') this.burst(kart.x, kart.y + 1.4, kart.z, 24, [rgb('#dff1ff')], 12, { life: 0.5, size: 0.5 });
    else if (kind === 'driftBoost') this.burst(kart.x, kart.y + 0.4, kart.z, 18, [SPARK_RGB[extra]], 9, { life: 0.5, size: 0.55 });
    else if (kind === 'land') this.burst(kart.x, kart.y + 0.2, kart.z, 12, [rgb('#ffffff')], 5, { life: 0.5, size: 0.9, shape: 0, drop: 1 });
    else if (kind === 'fence' && mine) this.rig.kick(0.4);
    else if (kind === 'finish' && mine) this.partyUntil = this.time + 6;
  }

  confetti(kart, count = 260) {
    for (let i = 0; i < count; i += 1) {
      this.particles.spawn(kart.x + (Math.random() - 0.5) * 24, kart.y + 4 + Math.random() * 6, kart.z + (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6, CONFETTI[i % CONFETTI.length], { life: 2.6, size: 0.42, shape: 2, drop: 6 });
    }
  }

  step(dt, cameraMode) {
    this.time += dt;
    this.race.karts.forEach((kart, i) => this.stepKart(kart, this.models[i], dt));
    this.items.step(this.time, this.rig.camera.position);
    this.stepThread();
    if (this.time < (this.partyUntil ?? 0)) this.confetti(this.focus, 5);
    this.particles.step(dt);
    this.scenery.step(this.time);
    this.trackMesh.zipperMap.offset.y = -this.time * 1.8;
    this.rig.step(this.focus, dt, cameraMode);
    const { race } = this;
    if (race.phase === 'countdown' && race.clock < -1.3) this.rig.flyIn(this.focus, clamp((race.clock + 3.1) / 1.8, 0, 1));
    else this.clearLens();
    const f = this.focus;
    this.sun.target.position.set(f.x + Math.sin(f.heading) * 26, f.y, f.z + Math.cos(f.heading) * 26);
    this.sun.position.copy(this.sun.target.position).add(new THREE.Vector3(...this.mood.sunFrom).multiplyScalar(150));
    this.scenery.sky.position.copy(this.rig.camera.position);
  }

  /** Hides any rival so close to the lens that you could not see the road. */
  clearLens() {
    const eye = this.rig.camera.position;
    this.race.karts.forEach((kart, i) => {
      if (kart !== this.focus && Math.hypot(kart.x - eye.x, kart.z - eye.z) < 4.2) this.models[i].root.visible = false;
    });
  }

  stepKart(kart, model, dt) {
    const { root, body, head, wheels, flames } = model;
    const spun = kart.spin > 0 ? 1 - kart.spin / SPIN.time : 0;
    const hop = kart.hop > 0 ? Math.sin((kart.hop / 0.22) * Math.PI) * 0.45 : 0;
    root.position.set(kart.x, kart.y + hop, kart.z);
    // One hit, one full turn: eased so it whips round and settles facing forward.
    root.rotation.set(0, kart.yaw - kart.slide + (kart.spin > 0 ? Math.PI * 2 * (1 - (1 - spun) ** 2) : 0), 0);
    const climb = (kart.y - model.lastY) / dt;
    model.lastY = kart.y;
    model.pitch = lerp(model.pitch, clamp(-Math.atan2(climb, Math.max(8, kart.speed)), -0.5, 0.5), 1 - Math.exp(-dt * 9));
    model.roll = lerp(model.roll, kart.steer * 0.09 + kart.slide * 0.22, 1 - Math.exp(-dt * 9));
    root.rotation.order = 'YXZ';
    root.rotation.x = model.pitch + (kart.trick ? Math.sin(Math.min(1, kart.airTime * 1.8) * Math.PI) * -0.6 : 0);
    body.rotation.z = model.roll;
    body.position.y = Math.sin(this.time * 34 + kart.index) * 0.012 * (1 + kart.speed / 20);
    head.rotation.set(0, -kart.steer * 0.4 - kart.slide * 0.5, -kart.steer * 0.12);
    model.spinWheel += (kart.speed / 0.5) * dt;
    for (const w of wheels) {
      w.wheel.rotation.x = model.spinWheel;
      if (w.front) w.steer.rotation.y = -kart.steer * 0.4 + kart.slide * 0.6;
    }
    const lit = kart.boost > 0 && kart.spin <= 0;
    flames.forEach((f) => {
      f.visible = lit;
      f.scale.set(1, 0.8 + Math.random() * 0.7, 1);
    });
    root.visible = !(kart.guard > 0 && kart.spin <= 0 && Math.sin(this.time * 38) > 0.35);
    model.thimble.visible = kart.shield;
    model.thimble.rotation.y = this.time * 2;
    if (kart.moth > 0.05 && !model.swarm && kart.item !== undefined && this.race.phase !== 'countdown') {
      model.swarm = this.items.makeSwarm();
      model.swarm.position.y = 2.2;
      root.add(model.swarm);
    }
    if (model.swarm) {
      model.swarm.visible = kart.moth > 0;
      flutter(model.swarm, this.time, 1.5);
    }
    this.trailParticles(kart, model, lit);
  }

  trailParticles(kart, model, lit) {
    const back = kart.yaw - kart.slide;
    const at = (side, behind) => [kart.x - Math.sin(back) * behind - Math.cos(back) * side, kart.y + 0.25, kart.z - Math.cos(back) * behind + Math.sin(back) * side];
    const r = () => Math.random() - 0.5;
    if (kart.drift && !kart.air) {
      this.sewTrail(kart, model);
      const color = SPARK_RGB[kart.tier];
      for (const side of [-1.05, 1.05]) {
        const [x, y, z] = at(side, 1.5);
        for (let k = 0; k < (kart.tier ? 3 : 1); k += 1) this.particles.spawn(x, y, z, r() * 7 + Math.sin(kart.heading) * kart.speed * 0.45, 2 + Math.random() * 5, r() * 7 + Math.cos(kart.heading) * kart.speed * 0.45, color, { life: 0.34, size: kart.tier ? 0.62 : 0.3, drop: 20 });
      }
    }
    if (lit) {
      const [x, y, z] = at(r() * 1.6, 2.4);
      this.particles.spawn(x, y + 0.5, z, r() * 2, 1, r() * 2, SPARK_RGB[2], { life: 0.35, size: 0.9, shape: 0, drop: -2 });
    }
    if (!kart.onRoad && !kart.air && kart.speed > 8 && Math.random() < 0.6) {
      const [x, y, z] = at(r() * 2, 1.4);
      this.particles.spawn(x, y, z, r() * 3, 2.5, r() * 3, rgb(this.mood.quilt[0]), { life: 0.6, size: 0.9, shape: 0, drop: 4 });
    }
    if (kart.onThread && Math.random() < 0.5) {
      const [x, y, z] = at(r() * 1.8, 1);
      this.particles.spawn(x, y, z, r() * 2, 3, r() * 2, rgb('#ffd23e'), { life: 0.5, size: 0.5, drop: 3 });
    }
  }

  stepThread() {
    const { stitches } = this.race.thread;
    const { holder } = this;
    stitches.forEach((stitch, i) => {
      const fresh = clamp((stitches.length - i) / 3, 0.2, 1);
      const old = clamp(i / 24, 0, 1);
      holder.position.set(stitch.x, stitch.y + 0.13, stitch.z);
      holder.rotation.set(0, stitch.yaw, 0);
      holder.scale.set(fresh, fresh, fresh * Math.max(old, 0.001));
      holder.updateMatrix();
      this.threadMesh.setMatrixAt(i, holder.matrix);
    });
    this.threadMesh.count = stitches.length;
    this.threadMesh.instanceMatrix.needsUpdate = true;
  }

  moveGhost(pose) {
    if (!this.ghost) return;
    this.ghost.root.visible = Boolean(pose);
    if (!pose) return;
    this.ghost.root.position.set(pose[0], pose[1], pose[2]);
    this.ghost.root.rotation.y = pose[3];
  }

  render(width, height) {
    const { camera } = this.rig;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    this.particles.material.uniforms.scale.value = (height * this.renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    this.renderer.render(this.scene, camera);
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    });
    this.sun.shadow.map?.dispose();
  }
}
