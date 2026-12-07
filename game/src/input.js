// Kestrel Derby — keyboard and mouse: movement keys, sprint, pass,
// through ball, the held shot charge, tackling, switching, and the
// mouse aim that points passes and shots where the player looks.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, clicked: false, moved: false };
  let shootWasHeld = false;

  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  function axis() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  return {
    mouse,
    // One frame of intent for the match simulation.
    frame() {
      const move = axis();
      const shootHeld = keys.has('Space');
      const shootReleased = shootWasHeld && !shootHeld;
      shootWasHeld = shootHeld;
      const frameInput = {
        moveX: move.x,
        moveY: move.y,
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        passPressed: pressed.has('KeyX') || mouse.clicked,
        throughPressed: pressed.has('KeyE'),
        shootHeld,
        shootReleased,
        tacklePressed: pressed.has('KeyX') || pressed.has('KeyK'),
        switchPressed: pressed.has('KeyC') || pressed.has('Tab'),
        aim: { active: mouse.moved, x: mouse.x, y: mouse.y },
      };
      pressed.clear();
      mouse.clicked = false;
      return frameInput;
    },
    takePress(code) {
      const had = pressed.has(code);
      if (had) pressed.delete(code);
      return had;
    },
    clearFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
