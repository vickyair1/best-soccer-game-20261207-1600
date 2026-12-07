// audio.js — a synthesized stadium: a crowd bed that swells with the play, the
// referee's whistle, boot on ball, the ping of the post and the roar when the
// net ripples. No audio files — every sound is built from oscillators and noise.

export function createAudioEngine() {
  let context = null;
  let masterGain = null;
  let crowdGain = null;
  let muted = false;
  let started = false;

  function ensureContext() {
    if (context) return true;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      context = new AudioCtor();
      masterGain = context.createGain();
      masterGain.gain.value = 0.5;
      masterGain.connect(context.destination);
      startCrowdBed();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startCrowdBed() {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(3);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    crowdGain = context.createGain();
    crowdGain.gain.value = 0.05;
    source.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(masterGain);
    source.start();
  }

  function tone(frequency, seconds, type, volume, slideTo) {
    if (!ensureContext() || muted) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.value = frequency;
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + seconds);
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start();
    oscillator.stop(context.currentTime + seconds);
  }

  function noiseBurst(seconds, volume, filterFrequency) {
    if (!ensureContext() || muted) return;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(seconds);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency || 1200;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    source.start();
  }

  return {
    unlock() {
      if (ensureContext() && context.state === 'suspended') context.resume();
    },
    setMuted(value) {
      muted = value;
      if (masterGain) masterGain.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    setCrowdExcitement(level) {
      if (!started || !crowdGain) return;
      crowdGain.gain.value = 0.04 + level * 0.16;
    },
    whistle(long) {
      tone(2300, long ? 0.7 : 0.25, 'square', 0.06, 2100);
      tone(2350, long ? 0.7 : 0.25, 'square', 0.04, 2150);
    },
    kick(power) {
      noiseBurst(0.08, 0.12 + power * 0.1, 700);
      tone(90, 0.1, 'sine', 0.14, 55);
    },
    postPing() {
      tone(1560, 0.5, 'sine', 0.1, 1480);
      tone(2340, 0.3, 'sine', 0.05, 2200);
    },
    goalRoar() {
      noiseBurst(1.6, 0.3, 1600);
      tone(392, 0.5, 'triangle', 0.08);
      tone(523, 0.6, 'triangle', 0.08);
      tone(659, 0.8, 'triangle', 0.09);
    },
    saveGasp() {
      noiseBurst(0.5, 0.18, 1000);
      tone(330, 0.3, 'sine', 0.05, 262);
    },
    tackleThud() {
      noiseBurst(0.12, 0.14, 500);
    },
    uiClick() {
      tone(660, 0.06, 'sine', 0.05);
    },
  };
}
