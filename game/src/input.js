// input.js — keyboard and mouse: WASD or arrows to move, Shift to sprint, X to
// pass, E for the through ball, hold Space to charge a rising shot aimed with
// the mouse, Q to slide in, C to switch man, T for tactics, P to pause.

export function createInput(canvas, worldFromPixel) {
  const keys = new Set();
  const state = {
    mousePixelX: 640,
    mousePixelY: 360,
    mouseDown: false,
    passPressed: false,
    throughPressed: false,
    tacklePressed: false,
    switchPressed: false,
    shootHeld: false,
    shootReleased: false,
    pausePressed: false,
    tacticsPressed: false,
    mutePressed: false,
    confirmPressed: false,
    formationPressed: false,
    mentalityPressed: false,
    substitutePressed: false,
  };

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === 'x' || key === 'j') state.passPressed = true;
    if (key === 'e' || key === 'k') state.throughPressed = true;
    if (key === 'q') state.tacklePressed = true;
    if (key === 'c' || key === 'l') state.switchPressed = true;
    if (key === ' ') state.shootHeld = true;
    if (key === 'p' || key === 'escape') state.pausePressed = true;
    if (key === 't') state.tacticsPressed = true;
    if (key === 'm') state.mutePressed = true;
    if (key === 'enter') state.confirmPressed = true;
    if (key === 'f') state.formationPressed = true;
    if (key === 'g') state.mentalityPressed = true;
    if (key === 's' && keys.has('shift')) state.substitutePressed = true;
    if (key === 'b') state.substitutePressed = true;
  }

  function onKeyUp(event) {
    const key = event.key.toLowerCase();
    keys.delete(key);
    if (key === ' ' && state.shootHeld) {
      state.shootHeld = false;
      state.shootReleased = true;
    }
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    state.mousePixelX = (event.clientX - rect.left) * (canvas.width / rect.width);
    state.mousePixelY = (event.clientY - rect.top) * (canvas.height / rect.height);
  }

  function onMouseDown(event) {
    onMouseMove(event);
    state.mouseDown = true;
    state.confirmPressed = true;
  }

  function onMouseUp() {
    state.mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  function readFrame() {
    let moveX = 0;
    let moveY = 0;
    if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
    if (keys.has('d') || keys.has('arrowright')) moveX += 1;
    if (keys.has('w') || keys.has('arrowup')) moveY -= 1;
    if (keys.has('s') || keys.has('arrowdown')) moveY += 1;
    const magnitude = Math.sqrt(moveX * moveX + moveY * moveY);
    if (magnitude > 1) {
      moveX /= magnitude;
      moveY /= magnitude;
    }
    const aim = worldFromPixel(state.mousePixelX, state.mousePixelY);
    const frame = {
      moveX,
      moveY,
      sprint: keys.has('shift'),
      passPressed: state.passPressed,
      throughPressed: state.throughPressed,
      tacklePressed: state.tacklePressed,
      switchPressed: state.switchPressed,
      shootHeld: state.shootHeld,
      shootReleased: state.shootReleased,
      aimX: aim.x,
      aimY: aim.y,
      curl: moveX * 0.9,
      mousePixelX: state.mousePixelX,
      mousePixelY: state.mousePixelY,
      mouseDown: state.mouseDown,
      pausePressed: state.pausePressed,
      tacticsPressed: state.tacticsPressed,
      mutePressed: state.mutePressed,
      confirmPressed: state.confirmPressed,
      formationPressed: state.formationPressed,
      mentalityPressed: state.mentalityPressed,
      substitutePressed: state.substitutePressed,
      keysDown: new Set(keys),
    };
    state.passPressed = false;
    state.throughPressed = false;
    state.tacklePressed = false;
    state.switchPressed = false;
    state.shootReleased = false;
    state.pausePressed = false;
    state.tacticsPressed = false;
    state.mutePressed = false;
    state.confirmPressed = false;
    state.formationPressed = false;
    state.mentalityPressed = false;
    state.substitutePressed = false;
    return frame;
  }

  return { readFrame };
}

export const CONTROL_LINES = [
  'Move WASD / Arrows · Sprint Shift',
  'Pass X · Through ball E · Switch C',
  'Hold Space: rising shot, mouse aims, A/D curls',
  'Slide tackle Q · Tactics T · Pause P · Mute M',
  'F formation · G mentality · B substitute',
];
