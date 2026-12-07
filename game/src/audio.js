// Kestrel Derby — synthesized stadium sound: boot on ball, referee
// whistle, woodwork, and a crowd that swells when a goal goes in.
// No audio assets; everything is WebAudio oscillators and noise.

export function createStadiumAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startCrowdBed();
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startCrowdBed() {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(3);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.015;
    source.connect(filter).connect(crowdGain).connect(master);
    source.start();
  }

  function thump(freq, seconds, gainValue) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.4), ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  function whistleBlast(seconds) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    const wobble = ctx.createOscillator();
    const wobbleGain = ctx.createGain();
    wobble.frequency.value = 38;
    wobbleGain.gain.value = 260;
    wobble.connect(wobbleGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02);
    gain.gain.setValueAtTime(0.06, ctx.currentTime + seconds - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(master);
    osc.start();
    wobble.start();
    osc.stop(ctx.currentTime + seconds);
    wobble.stop(ctx.currentTime + seconds);
  }

  function crowdRoar(seconds, peak) {
    if (!ensure() || !crowdGain) return;
    const now = ctx.currentTime;
    crowdGain.gain.cancelScheduledValues(now);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
    crowdGain.gain.exponentialRampToValueAtTime(peak, now + 0.25);
    crowdGain.gain.exponentialRampToValueAtTime(0.02, now + seconds);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    setCrowdLevel(level) {
      if (!ctx || !crowdGain) return;
      const target = 0.012 + level * 0.05;
      crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
    },
    kick(hard) {
      thump(hard ? 150 : 110, hard ? 0.16 : 0.1, hard ? 0.5 : 0.28);
    },
    tackle() {
      thump(90, 0.12, 0.3);
    },
    post() {
      if (!ensure()) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 1180;
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.connect(gain).connect(master);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
      crowdRoar(1.4, 0.09);
    },
    whistle(short) {
      whistleBlast(short ? 0.22 : 0.55);
    },
    goal() {
      crowdRoar(3.2, 0.22);
      thump(196, 0.4, 0.3);
      setTimeout(() => thump(262, 0.4, 0.3), 140);
      setTimeout(() => thump(392, 0.6, 0.34), 280);
    },
    save() {
      crowdRoar(1.1, 0.08);
    },
  };
}
