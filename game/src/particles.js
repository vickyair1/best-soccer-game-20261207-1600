// particles.js — the visible joy: confetti cannons on a goal, grass kicked up
// by a sliding tackle, the net rippling as the ball hits it, and a crowd wave
// that rolls around the stands when the home end erupts.

export function createParticleField() {
  return { particles: [], netRipple: { sideSign: 0, strength: 0, age: 0 }, crowdWave: { origin: 0, age: 99 } };
}

export function burstConfetti(field, x, y, colours, rng, count) {
  for (let i = 0; i < count; i++) {
    field.particles.push({
      kind: 'confetti',
      x: x + rng.nextRange(-3, 3),
      y: y + rng.nextRange(-3, 3),
      z: rng.nextRange(1, 4),
      vx: rng.nextRange(-3.5, 3.5),
      vy: rng.nextRange(-3.5, 3.5),
      vz: rng.nextRange(2, 6),
      life: rng.nextRange(1.4, 2.6),
      age: 0,
      colour: rng.pick(colours),
      spin: rng.nextRange(-6, 6),
      angle: rng.nextRange(0, Math.PI),
    });
  }
}

export function kickUpGrass(field, x, y, rng, count) {
  for (let i = 0; i < count; i++) {
    field.particles.push({
      kind: 'grass',
      x, y, z: 0.1,
      vx: rng.nextRange(-2.4, 2.4),
      vy: rng.nextRange(-2.4, 2.4),
      vz: rng.nextRange(0.8, 2.6),
      life: rng.nextRange(0.35, 0.7),
      age: 0,
      colour: rng.pick(['#2e8b3a', '#3fa84c', '#256f2f']),
      spin: 0,
      angle: 0,
    });
  }
}

export function rippleNet(field, sideSign) {
  field.netRipple = { sideSign, strength: 1, age: 0 };
}

export function startCrowdWave(field, originX) {
  field.crowdWave = { origin: originX, age: 0 };
}

export function crowdWaveHeight(field, standX) {
  const wave = field.crowdWave;
  if (wave.age > 3.2) return 0;
  const travelled = wave.age * 26;
  const distance = Math.abs(standX - wave.origin);
  const band = Math.max(0, 1 - Math.abs(distance - travelled) / 7);
  return band * Math.max(0, 1 - wave.age / 3.2);
}

export function stepParticles(field, dt) {
  for (const particle of field.particles) {
    particle.age += dt;
    particle.vz -= 6.5 * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.z = Math.max(0, particle.z + particle.vz * dt);
    particle.angle += particle.spin * dt;
    particle.vx *= Math.max(0, 1 - dt * 1.4);
    particle.vy *= Math.max(0, 1 - dt * 1.4);
  }
  field.particles = field.particles.filter((p) => p.age < p.life);
  field.netRipple.age += dt;
  field.netRipple.strength = Math.max(0, 1 - field.netRipple.age * 1.6);
  field.crowdWave.age += dt;
}
