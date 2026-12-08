// camera.js — the broadcast camera: a side-on television view of the pitch
// that follows the ball, widens for the establishing shot, and pushes in
// close for penalties and celebrations. World metres go in, screen pixels
// come out, with depth so near players tower over far ones.

import { PITCH, HALF_LENGTH, HALF_WIDTH, clamp } from './pitch.js';

export const SCREEN = { width: 1280, height: 720, horizon: 238, floor: 712 };

const camera = {
  mode: 'close',
  centreX: 0,
  targetX: 0,
  zoom: 1,
};

export function setCameraMode(mode, centreX) {
  camera.mode = mode;
  if (typeof centreX === 'number') {
    camera.centreX = centreX;
    camera.targetX = centreX;
  }
}

export function cameraMode() {
  return camera.mode;
}

export function followBall(ballX, dt) {
  if (camera.mode === 'wide') {
    camera.targetX = 0;
  } else if (camera.mode === 'close') {
    camera.targetX = clamp(ballX * 0.82, -HALF_LENGTH + 24, HALF_LENGTH - 24);
  }
  const ease = dt ? Math.min(1, dt * 3.2) : 1;
  camera.centreX += (camera.targetX - camera.centreX) * ease;
}

export function snapCameraTo(ballX) {
  if (camera.mode === 'wide') camera.centreX = 0;
  else camera.centreX = clamp(ballX * 0.82, -HALF_LENGTH + 24, HALF_LENGTH - 24);
  camera.targetX = camera.centreX;
}

function depthT(worldY) {
  return clamp((worldY + HALF_WIDTH) / PITCH.width, 0, 1);
}

export function depthScale(worldY) {
  const t = depthT(worldY);
  if (camera.mode === 'wide') return 0.62 + t * 0.55;
  return 0.55 + t * 0.85;
}

function viewWidthMetres(t) {
  if (camera.mode === 'wide') return 138 - t * 34;
  if (camera.mode === 'penalty') return 74 - t * 22;
  return 92 - t * 34;
}

export function project(worldX, worldY, worldZ = 0) {
  const t = depthT(worldY);
  const groundY = SCREEN.horizon + Math.pow(t, 1.14) * (SCREEN.floor - SCREEN.horizon);
  const widthM = viewWidthMetres(t);
  const px = SCREEN.width / 2 + ((worldX - camera.centreX) / widthM) * SCREEN.width;
  const scale = depthScale(worldY);
  const py = groundY - worldZ * 26 * scale;
  return { x: px, y: py, groundY, scale, t };
}

export function metresToPixelsX(worldY) {
  return SCREEN.width / viewWidthMetres(depthT(worldY));
}

export function unproject(screenX, screenY) {
  let best = { x: camera.centreX, y: 0 };
  let bestErr = Infinity;
  for (let wy = -HALF_WIDTH; wy <= HALF_WIDTH; wy += 2) {
    const t = depthT(wy);
    const gy = SCREEN.horizon + Math.pow(t, 1.14) * (SCREEN.floor - SCREEN.horizon);
    const err = Math.abs(gy - screenY);
    if (err < bestErr) {
      bestErr = err;
      const widthM = viewWidthMetres(t);
      best = { x: camera.centreX + ((screenX - SCREEN.width / 2) / SCREEN.width) * widthM, y: wy };
    }
  }
  return best;
}

export function goalScreenGeometry(sideSign) {
  const nearPost = project(sideSign * HALF_LENGTH, PITCH.goalWidth / 2, 0);
  const farPost = project(sideSign * HALF_LENGTH, -PITCH.goalWidth / 2, 0);
  const barHeightPx = PITCH.barHeight * 26 * ((nearPost.scale + farPost.scale) / 2);
  return { nearPost, farPost, barHeightPx };
}
