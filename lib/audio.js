// Shared WebAudio synth — cute chiptune SFX (no assets)
(function (global) {
  'use strict';
  let ctx = null, muted = false, master = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function setMuted(m) { muted = m; }

  function play(type, opts) {
    if (muted) return;
    const a = ensure();
    if (!a) return;
    const t = a.currentTime;
    const o = opts || {};
    const base = o.freq || 440;
    const dur = o.dur || 0.15;
    const typeWave = o.wave || 'sine';
    const vol = o.vol || 0.35;

    if (type === 'jump') {
      beep({ f0: 480, f1: 880, dur: 0.14, wave: 'square', vol: 0.22, t });
    } else if (type === 'coin') {
      beep({ f0: 900, f1: 1350, dur: 0.12, wave: 'triangle', vol: 0.28, t });
      setTimeout(() => beep({ f0: 1350, f1: 1700, dur: 0.1, wave: 'triangle', vol: 0.25, t: a.currentTime }), 60);
    } else if (type === 'match') {
      beep({ f0: 620, f1: 990, dur: 0.12, wave: 'triangle', vol: 0.3, t });
      setTimeout(() => beep({ f0: 990, f1: 1240, dur: 0.14, wave: 'triangle', vol: 0.28, t: a.currentTime }), 70);
    } else if (type === 'boo') {
      beep({ f0: 220, f1: 160, dur: 0.22, wave: 'sawtooth', vol: 0.22, t });
    } else if (type === 'hit') {
      beep({ f0: 300, f1: 110, dur: 0.2, wave: 'square', vol: 0.3, t });
    } else if (type === 'slice') {
      beep({ f0: 700, f1: 240, dur: 0.07, wave: 'sawtooth', vol: 0.25, t });
    } else if (type === 'catch') {
      beep({ f0: 760, f1: 1180, dur: 0.11, wave: 'triangle', vol: 0.26, t });
    } else if (type === 'win') {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep({ f0: f, f1: f * 1.26, dur: 0.22, wave: 'triangle', vol: 0.3, t: a.currentTime }), i * 120));
    } else if (type === 'lose') {
      [420, 340, 260].forEach((f, i) => setTimeout(() => beep({ f0: f, f1: f * 0.8, dur: 0.25, wave: 'sawtooth', vol: 0.24, t: a.currentTime }), i * 150));
    } else if (type === 'click') {
      beep({ f0: 700, f1: 900, dur: 0.05, wave: 'square', vol: 0.14, t });
    } else if (type === 'whoosh') {
      beep({ f0: 300, f1: 900, dur: 0.16, wave: 'sine', vol: 0.16, t });
    }
  }

  function beep(o) {
    const a = ctx; if (!a) return;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = o.wave;
    osc.frequency.setValueAtTime(o.f0, o.t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), o.t + o.dur);
    g.gain.setValueAtTime(o.vol, o.t);
    g.gain.exponentialRampToValueAtTime(0.001, o.t + o.dur);
    osc.connect(g); g.connect(master);
    osc.start(o.t); osc.stop(o.t + o.dur + 0.02);
  }

  global.CUTE = global.CUTE || {};
  global.CUTE.audio = { ensure, setMuted, play };
})(typeof window !== 'undefined' ? window : globalThis);
