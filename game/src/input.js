// Keyboard and mouse, turned into the same few intentions the rivals use.
const KEYS = {
  gas: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  drift: ['Space', 'ShiftLeft', 'ShiftRight'], use: ['KeyE', 'Enter', 'ControlLeft'], back: ['KeyQ'],
};

export class Input {
  constructor(surface) {
    this.down = new Set();
    this.pressed = new Set();
    this.mouseSteer = false;
    this.pointer = 0;
    this.mouseDrift = false;
    this.click = false;
    addEventListener('keydown', (event) => {
      if (Object.values(KEYS).flat().includes(event.code) && !(event.target instanceof HTMLInputElement)) {
        if (surface.dataset.racing === 'yes') event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.down.add(event.code);
    });
    addEventListener('keyup', (event) => this.down.delete(event.code));
    addEventListener('blur', () => {
      this.down.clear();
      this.mouseDrift = false;
    });
    addEventListener('pointermove', (event) => {
      this.pointer = (event.clientX / innerWidth) * 2 - 1;
    });
    surface.addEventListener('pointerdown', (event) => {
      if (event.button === 0) this.click = true;
      if (event.button === 2) this.mouseDrift = true;
    });
    addEventListener('pointerup', (event) => {
      if (event.button === 2) this.mouseDrift = false;
    });
    surface.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  held(action) {
    return KEYS[action].some((code) => this.down.has(code));
  }

  /** True once per press. */
  tapped(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
    this.click = false;
  }

  read(consume) {
    const keys = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    const mouse = this.mouseSteer ? Math.max(-1, Math.min(1, this.pointer * 2.2)) : 0;
    const back = this.held('back') || this.held('brake');
    return {
      gas: this.held('gas') || (this.mouseSteer && !this.held('brake')),
      brake: this.held('brake'),
      steer: keys || (Math.abs(mouse) > 0.06 ? mouse : 0),
      drift: this.held('drift') || this.mouseDrift,
      use: consume && (KEYS.use.some((code) => this.pressed.has(code)) || this.click),
      back,
    };
  }
}
