// Embervale — keyboard + mouse input. Tracks held keys, click positions in
// world space, and one-shot action requests the game loop consumes.
export class Input {
  constructor(canvas) {
    this.keys = Object.create(null);
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.clicked = null; // {x, y} in screen space, consumed by the game
    this.pressed = new Set(); // keys pressed since last consume
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.keys[k]) this.pressed.add(k);
      this.keys[k] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = e.clientX - r.left;
      this.mouseY = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = e.clientX - r.left;
      this.mouseY = e.clientY - r.top;
      this.mouseDown = true;
      this.clicked = { x: this.mouseX, y: this.mouseY };
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    window.addEventListener('blur', () => {
      this.keys = Object.create(null);
      this.mouseDown = false;
    });
  }

  held(...names) {
    return names.some((n) => this.keys[n]);
  }

  // True once per physical press; the game calls this every tick.
  wasPressed(name) {
    if (this.pressed.has(name)) {
      this.pressed.delete(name);
      return true;
    }
    return false;
  }

  takeClick() {
    const c = this.clicked;
    this.clicked = null;
    return c;
  }

  endTick() {
    this.pressed.clear();
  }
}
