// pitch.js — the ground itself: dimensions, markings, zones and geometry helpers.
// Coordinates are metres, origin at the centre spot, x toward the east goal,
// y toward the south touchline. The renderer maps metres to pixels.

export const PITCH = {
  length: 105,
  width: 68,
  goalWidth: 7.32,
  goalDepth: 2.4,
  barHeight: 2.44,
  penaltySpot: 11,
  boxDepth: 16.5,
  boxWidth: 40.32,
  sixYardDepth: 5.5,
  sixYardWidth: 18.32,
  centreCircle: 9.15,
  cornerArc: 1,
  runOff: 6,
};

export const HALF_LENGTH = PITCH.length / 2;
export const HALF_WIDTH = PITCH.width / 2;

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function distanceBetween(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleTo(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

export function goalMouth(sideSign) {
  return {
    x: sideSign * HALF_LENGTH,
    leftPost: { x: sideSign * HALF_LENGTH, y: -PITCH.goalWidth / 2 },
    rightPost: { x: sideSign * HALF_LENGTH, y: PITCH.goalWidth / 2 },
    centre: { x: sideSign * HALF_LENGTH, y: 0 },
  };
}

export function insidePenaltyBox(point, sideSign) {
  const depthFromGoal = HALF_LENGTH - Math.abs(point.x);
  const inDepth = depthFromGoal <= PITCH.boxDepth && Math.sign(point.x) === sideSign;
  return inDepth && Math.abs(point.y) <= PITCH.boxWidth / 2;
}

export function thirdOfPitch(point, attackSign) {
  const progress = (point.x * attackSign + HALF_LENGTH) / PITCH.length;
  if (progress < 1 / 3) return 'defensive';
  if (progress > 2 / 3) return 'final';
  return 'middle';
}

export function channelOf(point) {
  const absY = Math.abs(point.y);
  if (absY < 9) return 'central';
  if (absY < 22) return 'half-space';
  return point.y < 0 ? 'left-wing' : 'right-wing';
}

export function expectedGoalsValue(shotPoint, attackSign, bigChance) {
  const goal = goalMouth(attackSign);
  const dist = distanceBetween(shotPoint, goal.centre);
  const toLeft = angleTo(shotPoint, goal.leftPost);
  const toRight = angleTo(shotPoint, goal.rightPost);
  let angle = Math.abs(toRight - toLeft);
  if (angle > Math.PI) angle = 2 * Math.PI - angle;
  const distanceTerm = Math.exp(-0.11 * dist);
  const angleTerm = Math.min(1, angle / 0.55);
  let xg = 0.62 * distanceTerm * angleTerm + 0.02;
  if (bigChance) xg *= 1.7;
  return clamp(xg, 0.01, 0.92);
}

export function markingLines() {
  return [
    { kind: 'outline' },
    { kind: 'halfway' },
    { kind: 'centre-circle', radius: PITCH.centreCircle },
    { kind: 'centre-spot' },
    { kind: 'penalty-box', side: -1 },
    { kind: 'penalty-box', side: 1 },
    { kind: 'six-yard-box', side: -1 },
    { kind: 'six-yard-box', side: 1 },
    { kind: 'penalty-spot', side: -1 },
    { kind: 'penalty-spot', side: 1 },
    { kind: 'penalty-arc', side: -1 },
    { kind: 'penalty-arc', side: 1 },
    { kind: 'corner-arc', corner: 'nw' },
    { kind: 'corner-arc', corner: 'ne' },
    { kind: 'corner-arc', corner: 'sw' },
    { kind: 'corner-arc', corner: 'se' },
  ];
}
